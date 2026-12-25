import {test} from 'node:test'
import assert from 'node:assert/strict'
import {env} from './local.mjs'
import worker from '../cloudflare/index.js'
import {demo,local} from '../src/model.js'
import {clock,reminders,nextAlarm} from '../src/notify.js'
const settings=env()
function device(){
 let cookie='',uid=''
 return async function call(path,data={},expected=200){
 const get=path==='session',response=await worker.fetch(new Request('https://subs.3kkk.cn/api/'+path,{method:get?'GET':'POST',headers:{cookie,'X-3KKK':'1','Content-Type':'application/json',origin:'https://subs.3kkk.cn'},body:get?undefined:JSON.stringify({uid,...data})}),settings)
 assert.equal(response.status,expected,path)
 if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0]
 const json=await response.json()
 if(json.user)uid=json.user.id
 return json
 }
}
test('two devices, revisions, recovery, revocation, deletion',async()=>{
 const first=device(),second=device(),other=device()
 const auth={handle:'local-test',password:crypto.randomUUID()}
 const {user,recovery}=await first('register',auth)
 await second('login',auth)
 await first('save',{revision:0,bills:demo()})
 assert.equal((await second('pull')).bills.length,20)
 await second('save',{revision:0,bills:[]},409)
 await first('save',{revision:1,bills:[{}]},400)
 await first('save',{revision:1,bills:[]})
 assert.equal((await second('snapshot',{version:1})).bills.length,20)
 await other('register',{...auth,handle:'another'})
 await other('pull',{uid:user.id},401)
 await other('snapshot',{version:1},404)
 await second('revoke',{id:user.sid})
 await first('pull',{},401)
 const reset={...auth,password:crypto.randomUUID(),recovery}
 await first('recover',reset)
 await second('pull',{},401)
 await second('recover',reset,401)
 await first('delete',reset)
 await first('pull',{},401)
 assert.equal(settings.DB.prepare('select count(*) n from revisions').bind().first().n,0)
})
test('timezone and reminder windows',()=>{
 const prefs={zone:'Asia/Shanghai',minutes:540}
 const time=Date.parse('2026-12-23T23:00:00Z')/1000
 assert.equal(nextAlarm(time,prefs),time+7200)
 assert.equal(clock(time*1000,prefs.zone).minutes,420)
 const b={...demo()[0],nextDate:'2026-12-27',billingDay:27,remindBeforeDays:3}
 assert.equal(reminders([b],local('2026-12-24'),[])[0].days,3)
 assert.equal(reminders([{...b,payments:[{due:'2026-12-27'}]}],local('2026-12-24'),[]).length,0)
})

test('scheduled reminder produces a single encrypted push and clears expired endpoint',async t=>{
 const {runReminders,subscribe}=await import('../cloudflare/reminders.js')
 const {generateKeyPairSync,randomBytes}=await import('node:crypto')
 const pair=()=>{
 const {x,y,d}=generateKeyPairSync('ec',{namedCurve:'prime256v1'}).privateKey.export({format:'jwk'})
 return {pub:Buffer.concat([Buffer.from([4]),Buffer.from(x,'base64url'),Buffer.from(y,'base64url')]).toString('base64url'),priv:d}
 }
 const server=pair(),client=pair(),localEnv={...env(),VAPID_PUBLIC:server.pub,VAPID_PRIVATE:server.priv}
 const now=Math.floor(Date.now()/1000)
 const q=(sql,...params)=>localEnv.DB.prepare(sql).bind(...params)
 const day=new Date(now*1000).toISOString().slice(0,10)
 const bills=[{...demo()[0],billingDay:Number(day.slice(-2)),nextDate:day,remindBeforeDays:0}]
 q("INSERT INTO users(id,handle,password,recovery,alias,payload,created,changed) VALUES('a','test','x','x','test',?,?,?)",JSON.stringify(bills),now,now).run()
 q("INSERT INTO sessions(id,uid,digest,device,created,expires) VALUES('b','a','xx','mock',?,?)",now,now+86400).run()
 const push={endpoint:'https://fcm.googleapis.com/fcm/send/mock',keys:{p256dh:client.pub,auth:randomBytes(16).toString('base64url')}}
 const prefs={zone:'UTC',minutes:540,offsets:[0],zh:true,email:false}
 await subscribe(localEnv,{push,prefs},{id:'a',sid:'b'},now,{})
 q('UPDATE sessions SET notify_at=?',now).run()
 const mock=t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:410}))
 await runReminders(localEnv)
 await runReminders(localEnv)
 assert.equal(mock.mock.callCount(),1)
 const [url,init]=mock.mock.calls[0].arguments
 assert.equal(url,push.endpoint)
 assert.ok(new Headers(init.headers).get('authorization').includes('vapid'))
 assert.equal(q('SELECT push FROM sessions').first().push,null)
})
test('feedback is idempotent, validates input and expires',async()=>{
 const call=device(),id=crypto.randomUUID()
 const mail=[];settings.FEEDBACK={send:async m=>mail.push(m)};const row={id,body:'Test form',contact:''}
 await call('feedback',{...row,body:'  '},400)
 await call('feedback',{...row,contact:'invalid'},400)
 await call('feedback',row)
 await call('feedback',row)
 assert.equal(mail.length,1);assert.equal(mail[0].to,'wzuu2026@gmail.com'); const sql=s=>settings.DB.prepare(s).bind()
 assert.equal(sql('SELECT count(*) n FROM feedback').first().n,1)
 sql('UPDATE feedback SET created=0').run()
 await worker.scheduled({},settings)
 assert.equal(sql('SELECT count(*) n FROM feedback').first().n,0)
})

test('cloud sync preserves cancellation and calendar state for other devices',async()=>{
 const a=device(),b=device(),auth={handle:'cloud-trial',password:crypto.randomUUID()}
 await a('register',auth);await b('login',auth)
 const {exportInfo}=await import('../src/calendar.js')
 const trial={...demo().find(x=>x.isTrial),currency:'USD'}
 const calendar={...exportInfo(trial),status:'confirmed'}
 await a('save',{revision:0,bills:[{...trial,calendar,muted:true}]})
 const row=(await b('pull')).bills[0]
 assert.deepEqual(row.calendar,calendar);assert.ok(row.muted)
 await b('save',{revision:1,bills:[{...row,canceled:true,paused:true,isTrial:false}]})
 assert.ok((await a('pull')).bills[0].canceled)
 await a('delete',auth)
})
