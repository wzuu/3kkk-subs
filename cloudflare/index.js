import { readAssets, writeAssets } from "./assets.js";
import { usage,clearStore } from "./storage.js"
import {accountPage} from './account.js'
import {summary,desktop,cors} from './widgets.js'
import site from './static.js'
import {z} from 'zod'
import {bill} from '../src/backup.js'
import {runReminders,subscribe,sendMail} from './reminders.js'
import {oauth} from './oauth.js'
import {identity} from './identity.js'
const encoder=new TextEncoder()
const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')
const token=(size=32)=>hex(crypto.getRandomValues(new Uint8Array(size)))
const digest=async input=>hex(await crypto.subtle.digest('SHA-256',encoder.encode(input)))
const now=()=>Math.floor(Date.now()/1000)
const life=30*86400
const sessionCookie=(central,value,ttl=life)=>(central?'__Host-3kkk=':'__Host-subs=')+value+'; Max-Age='+ttl+'; Path=/; HttpOnly; Secure; SameSite=Strict'
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"}
function reply(data,status=200,extra={}){return new Response(JSON.stringify(data),{status,headers:{...headers,...extra}})}
function fail(reason,status=400){throw reply({error:reason},status)}
const check=(cond,error='invalid',status=400)=>{if(!cond)fail(error,status)}
function equal(a,b){
 if(!a||!b||a.length!==b.length)return false
 let mismatch=0
 for(let i=0;i<a.length;i++)mismatch|=a.charCodeAt(i)^b.charCodeAt(i)
 return mismatch===0
}
async function derive(secret,pepper,salt,iterations){
 const key=await crypto.subtle.importKey('raw',encoder.encode(secret+'\0'+pepper),'PBKDF2',false,['deriveBits'])
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:encoder.encode(salt),iterations},key,256)
 return salt+'.'+hex(bits)
}
// Deployed Workers impose a 100,000-iteration limit. Keep the existing salt and PEPPER format.
const workFactor=typeof WebSocketPair==='undefined'?600000:100000
async function password(secret,pepper,salt=token(16)){
 return derive(secret,pepper,salt,workFactor)
}
async function verifyPassword(secret,pepper,stored){
 const salt=String(stored||'').split('.')[0]
 if(equal(stored,await password(secret,pepper,salt)))return {ok:true,upgrade:false}
 if(workFactor>100000&&equal(stored,await derive(secret,pepper,salt,100000)))return {ok:true,upgrade:true}
 return {ok:false,upgrade:false}
}
const secret=z.string().min(12).max(128)
const handle=z.string().trim().toLowerCase().min(3).max(128).refine(s=>/^[a-z0-9][a-z0-9_.-]{2,39}$/.test(s)||z.email().safeParse(s).success)
const ledger=z.array(bill).max(1500).refine(bs=>new Set(bs.map(b=>b.id)).size===bs.length)
const alias=z.string().trim().min(1).max(48)
async function api(req,env,url){
 const path=url.pathname.slice(5)
 const q=(sql,...args)=>env.DB.prepare(sql).bind(...args)
 const one=(sql,...args)=>q(sql,...args).first()
 const time=now()
 const caps={github:!!(env.GITHUB_CLIENT_ID&&env.GITHUB_CLIENT_SECRET),mail:!!(env.EMAIL&&env.MAIL_FROM),google:!!(env.GOOGLE_CLIENT_ID&&env.GOOGLE_CLIENT_SECRET),vapid:env.VAPID_PUBLIC||null}
 const hash=(s)=>digest(env.PEPPER+':'+s)
 async function limit(key,max,seconds=600){
 const k=await hash(key+':'+Math.floor(time/seconds))
 const result=await one('INSERT INTO limits VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=n+1 RETURNING n',k,time+seconds)
 check(result.n<=max,'slowDown',429)
 }
 const ip=req.headers.get('CF-Connecting-IP')||'local'
 const central=url.hostname==='id.3kkk.cn'
 const cookie=(...args)=>sessionCookie(central,...args)
 const sessionToken=req.headers.get('cookie')?.match(central?/(?:^|;\s*)__Host-3kkk=([a-f0-9]{64})(?:;|$)/:/(?:^|;\s*)__Host-subs=([a-f0-9]{64})(?:;|$)/)?.[1]
 async function session(){
 if(!sessionToken)return null
 const who=await one('SELECT s.id AS sid,u.id,u.alias,a.url AS avatar,u.handle,u.revision,u.changed,s.prefs FROM sessions s JOIN users u ON s.uid=u.id LEFT JOIN account_avatars a ON a.uid=u.id WHERE digest=? AND expires>?',await hash(sessionToken),time)
 if(who&&!who.avatar&&/^github:\d+$/.test(who.handle))who.avatar='https://avatars.githubusercontent.com/u/'+who.handle.slice(7)+'?s=96'
 return who
 }
 async function issue(uid,recovery,redirect=false){
 const id=token(12),raw=token()
 const device=(req.headers.get('user-agent')||'Browser').slice(0,180)
 await env.DB.batch([
 q('DELETE FROM sessions WHERE uid=? AND (expires<=? OR digest=?)',uid,time,await hash(sessionToken||'')),
 q('INSERT INTO sessions(id,uid,digest,device,created,expires) VALUES(?,?,?,?,?,?)',id,uid,await hash(raw),device,time,time+life)])
 if(redirect)return new Response(null,{status:303,headers:{...headers,location:redirect,'Set-Cookie':cookie(raw)}})
 const user=await one('SELECT id,handle,alias,revision,changed FROM users WHERE id=?',uid)
 return reply({user:{...user,sid:id},recovery},200,{'Set-Cookie':cookie(raw)})
 }
 if(path==='health'&&req.method==='GET'){
 const heartbeat=await one("SELECT updated FROM operational WHERE name='cron'")
 return reply({ok:true,release:"5.1",lastSchedulerRun:heartbeat?.updated??null})
 }
 // Exchange a host-only session for a single read. Never share the session cookie.
 if(path==='widget-ticket'&&req.method==='POST'){
   if(req.headers.get('Origin')!==desktop)return reply({error:'origin'},403)
   const user=await session()
   if(!user)return reply({authenticated:false},200,cors)
   await limit("desktop:"+user.sid,120,60)
   const ticket=token()
   await q('INSERT INTO challenges VALUES(?,?,?)','desktop:'+await digest(ticket),user.sid,time+45).run()
   return reply({authenticated:true,ticket},200,cors)
 }
 if(url.hostname==='widgets.internal' && req.method==='POST' && ['widgets/summary','auth/session'].includes(path)){
   const ticket=req.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
   check(ticket,'expired',401)
   const access=await one('DELETE FROM challenges WHERE k=? AND expires>? RETURNING digest','desktop:'+await digest(ticket),time)
   check(access,'expired',401)
   if(path==='auth/session'){
     const identity=await one('SELECT u.id,u.alias FROM sessions s JOIN users u ON s.uid=u.id WHERE s.id=? AND s.expires>?',access.digest,time)
     check(identity,'expired',401)
     return reply({authenticated:true,user:identity})
   }
   const user=await one('SELECT u.payload,s.prefs FROM sessions s JOIN users u ON s.uid=u.id WHERE s.id=? AND s.expires>?',access.digest,time)
   check(user,'expired',401)
   try{return reply(summary(JSON.parse(user.payload),JSON.parse(user.prefs||'{}'),url.searchParams))}
   catch(e){if(e instanceof RangeError)return reply({error:'invalid'},400);throw e}
 }
 if(path==='session'&&req.method==='GET')return reply({user:await session()??null,caps})
 const route=url.pathname.match(/^\/oauth\/(github|google)\/(start|callback)$/)
 if(central&&route&&req.method==='GET'){
 const [,provider,step]=route
 check(caps[provider],'disabled',404)
 await limit('oauth:'+ip,30)
 let reason='start',retry=''
 try{return await oauth({remember:app=>{if(['asset','account-asset','copy','account-copy','subs','account','account-subs','security'].includes(app))retry='&app='+app},stage:value=>{reason=value},env,url,req,one,q,issue,token,hash,check,time,headers,provider,step})}
 catch{
 // Only emit fixed stage codes. Never log request URLs, codes, tokens or provider responses.
 console.warn('oauth-failure',provider,reason)
 return new Response(null,{status:303,headers:{...headers,location:'/?error=oauth&reason='+reason+retry}})
 }
 }
 if(central&&path==='profile'&&req.method==='GET'){
 const user=await session()
 return reply({user:user?{id:user.id,alias:user.alias,...(user.avatar?{avatar:user.avatar}:{})}:null})
 }
 check(req.method==='POST','method',405)
 check((central||req.headers.get('Origin')===url.origin)&&req.headers.get('Content-Type')?.split(';')[0]==='application/json'&&req.headers.get('X-3KKK')==='1','origin',403)
 const size=path==='asset'?12*1024*1024:path==='copy'?1800000:['desktop','save'].includes(path)?750000:9000
 check(Number(req.headers.get('Content-Length')||0)<=size,'tooLarge',413)
 const stream=req.body?.getReader()
 check(stream)
 let count=0,text=''
 const dec=new TextDecoder()
 while(true){const {value,done}=await stream.read();if(done)break;count+=value.length;if(count>size){await stream.cancel();fail('tooLarge',413)}text+=dec.decode(value,{stream:true})}
 let data
 try{data=JSON.parse(text+dec.decode())}catch{fail('invalid')}
 check(data&&typeof data==='object')
 if(path==='feedback'){
 await limit('feedback:'+ip,6,3600)
 const {id,body,contact}=z.object({id:z.uuid(),body:z.string().trim().min(1).max(1500),contact:z.union([z.literal(''),z.email().max(180)])}).parse(data)
 const category=z.enum(['问题反馈','功能建议','其他意见']).default('问题反馈').parse(data.category)
 const row=await one('INSERT OR IGNORE INTO feedback VALUES(?,?,?,?) RETURNING id',id,body,contact,time)
 if(row){
 try{
 await env.FEEDBACK.send({from:'feedback@e.3kkk.cn',to:'wzuu2026@gmail.com',subject:'三块订阅 · '+category+' · '+id.slice(0,8),text:body+'\n\n联系邮箱 '+(contact||'未填写')+'\n编号 '+id})
 }catch{
 await q('DELETE FROM feedback WHERE id=?',id).run()
 fail('delivery',503)
 }
 }
 return reply({ok:true})
 }
 if(['register','login','recover','email-code'].includes(path)){
 await limit('auth:'+ip,40)
 const name=handle.parse(data.handle)
 await limit('handle:'+name,20)
 const found=await one('SELECT id,password,recovery FROM users WHERE handle=?',name)
 if(path==='email-code'){
 check(caps.mail&&z.email().safeParse(name).success)
 await limit('mail:'+name,3,1800)
 const code=String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,'0')
 await q('INSERT OR REPLACE INTO challenges VALUES(?,?,?)',await hash(name),await hash(name+code),time+600).run()
 await sendMail(env,name,'三块订阅 · 验证码',code+' · 10 分钟内有效 / valid for 10 minutes')
 return reply({ok:true})
 }
 const pass=secret.parse(data.password)
 if(path==='login'){
 const expected=found?.password||token(16)+'.'+token(32)
 const result=found?await verifyPassword(pass,env.PEPPER,expected):{ok:false,upgrade:false}
 if(!found)await password(pass,env.PEPPER,expected.split('.')[0])
 check(found&&result.ok,'credentials',401)
 if(result.upgrade)await q('UPDATE users SET password=? WHERE id=?',await password(pass,env.PEPPER),found.id).run()
 return issue(found.id)
 }
 const recovery=token(20),key=await hash(recovery)
 const mailAccount=name.includes('@')
 if(mailAccount&&(!data.recovery||path==='register')){
 check(caps.mail,'emailOff')
 const verified=await one('DELETE FROM challenges WHERE k=? AND digest=? AND expires>? RETURNING k',await hash(name),await hash(name+z.string().length(6).parse(data.code)),time)
 check(verified,'credentials',401)
 }
 if(path==='register'){
 await limit('register:'+ip,8,3600)
 check(!found,'taken',409)
 const id=crypto.randomUUID()
 const ok=await one('INSERT OR IGNORE INTO users(id,handle,alias,password,recovery,created,changed) VALUES(?,?,?,?,?,?,?) RETURNING id',id,name,name.split('@')[0].slice(0,48),await password(pass,env.PEPPER),key,time,time)
 check(ok,'taken',409)
 return issue(id,recovery)
 }
 check(found&&(mailAccount&&!data.recovery||equal(found.recovery,await hash(String(data.recovery)))),'credentials',401)
 const changed=await one('UPDATE users SET password=?, recovery=? WHERE id=? AND recovery=? RETURNING id',await password(pass,env.PEPPER),key,found.id,found.recovery)
 check(changed,'credentials',401)
 await q('DELETE FROM sessions WHERE uid=?',found.id).run()
 return issue(found.id,recovery)
 }
 const u=await session()
 if(path==='logout'){
 if(u)await q('DELETE FROM sessions WHERE id=?',u.sid).run()
 return reply({ok:true},200,{'Set-Cookie':cookie('',0)})
 }
 check(u&&u.id===data.uid,'expired',401)
 if(path==='logout-all'){
 await q('DELETE FROM sessions WHERE uid=?',u.id).run()
 return reply({ok:true},200,{'Set-Cookie':cookie('',0)})
 }
 if(path==='pull'){
 if(data.revision===u.revision)return reply({revision:u.revision,changed:u.changed})
 const row=await one('SELECT revision,payload,changed FROM users WHERE id=?',u.id)
 return reply({revision:row.revision,changed:row.changed,bills:JSON.parse(row.payload)})
 }
 await limit('user:'+u.id,160,60)
 if(central&&path==='asset'){
 if(data.summary===true){
 const row=await one('SELECT summary FROM asset_books WHERE uid=?',u.id)
 return reply(JSON.parse(row?.summary||'{}'))
 }
 if(data.payload===undefined)return reply(await readAssets(q,u.id,Number.isSafeInteger(data.version)?data.version:-1))
 check(typeof data.payload==='string')
 return reply(await writeAssets(env.DB,q,check,u.id,data.version,data.payload))
 }
 if(central&&(path==='desktop'||path==='copy')){
 // Select only fixed table names. Manual snapshots are independent of live updates.
 const table=path==='copy'?'copy_libraries':data.live===true?'desktop_sync':'desktop_configs'
 if(data.payload===undefined){
 const row=await one('SELECT version,CASE WHEN version=? THEN NULL ELSE payload END AS payload FROM '+table+' WHERE uid=?',Number.isSafeInteger(data.version)?data.version:-1,u.id)
 return reply(row||{version:0})
 }
 const version=z.number().int().nonnegative().parse(data.version)
 const payload=z.string().min(2).max(path==='copy'?1550000:700000).parse(data.payload)
 if(path==='copy'){
 check(encoder.encode(payload).length<=1550000,'tooLarge',413)
 let library
 try{library=JSON.parse(payload)}catch{fail('invalid')}
 check(Array.isArray(library?.items)&&Array.isArray(library.groups))
 }
 const saved=version===0?
 await one('INSERT OR IGNORE INTO '+table+'(uid,version,payload) VALUES(?,1,?) RETURNING version',u.id,payload):
 await one('UPDATE '+table+' SET payload=?,version=version+1 WHERE uid=? AND version=? RETURNING version',payload,u.id,version)
 check(saved,'conflict',409)
 return reply(saved)
 }
 if(path==='save'){
 const revision=z.number().int().nonnegative().parse(data.revision)
 const list=ledger.parse(data.bills)
 const payload=JSON.stringify(list)
 check(encoder.encode(payload).length<740000,'tooLarge',413)
 const result=await one('UPDATE users SET payload=?,revision=revision+1,changed=? WHERE id=? AND revision=? RETURNING revision,changed',payload,time,u.id,revision)
 if(!result)fail('conflict',409)
 return reply(result)
 }
 if(central&&req.headers.get('Origin')===url.origin&&path==='export'){
 const profile=await one('SELECT handle,alias,created,payload FROM users WHERE id=?',u.id)
 const desktop=await one('SELECT payload FROM desktop_sync WHERE uid=?',u.id)
 const backup=await one('SELECT payload FROM desktop_configs WHERE uid=?',u.id)
 const library=await one("SELECT payload FROM copy_libraries WHERE uid=?",u.id)
 const {payload,...personal}=profile
 const assets=await readAssets(q,u.id)
 return reply({profile:personal,asset:JSON.parse(assets.payload||'null'),copy:library?JSON.parse(library.payload):null,bills:JSON.parse(payload),desktop:desktop?JSON.parse(desktop.payload):null,backup:backup?JSON.parse(backup.payload):null})
 }
 if(path==='account'){
 const devices=(await q('SELECT id,created,device,expires FROM sessions WHERE uid=? AND expires>? ORDER BY created DESC',u.id,time).all()).results
 const backups=(await q('SELECT version,saved FROM revisions WHERE uid=? ORDER BY version DESC',u.id).all()).results
 const profile=central&&req.headers.get('Origin')===url.origin?await one('SELECT created FROM users WHERE id=?',u.id):null
 return reply({devices,backups,user:u,...profile,...(profile?{usage:await usage(one,u.id)}:{})})
 }
 if(path==='snapshot'){
 const r=await one('SELECT payload FROM revisions WHERE uid=? AND version=?',u.id,z.number().int().parse(data.version))
 check(r,'missing',404)
 return reply({bills:JSON.parse(r.payload)})
 }
 if(path==='revoke'){
 const target=z.string().parse(data.id)
 check(target!==u.sid)
 await q('DELETE FROM sessions WHERE id=? AND uid=?',target,u.id).run()
 return reply({ok:true})
 }
 if(path==='rename'){
 await q('UPDATE users SET alias=? WHERE id=?',alias.parse(data.alias),u.id).run()
 return reply({ok:true})
 }
 if(path==='notify'){
 await subscribe(env,data,u,time,caps)
 return reply({ok:true})
 }
 const clearing=path==='clear-store'&&central&&req.headers.get('Origin')===url.origin
 if(path==='delete'||path==='password'||clearing){
 await limit('reauth:'+u.id,8)
 const auth=await one('SELECT password FROM users WHERE id=?',u.id)
 if(/^(google|github):/.test(u.handle)){
 const device=await one('SELECT created FROM sessions WHERE id=?',u.sid)
 check((path==='delete'||clearing)&&device.created>time-300&&data.password===(clearing?'CLEAR':'DELETE'),'reauth',403)
 }else{
  const result=await verifyPassword(secret.parse(data.password),env.PEPPER,auth.password)
  check(result.ok,'credentials',403)
  if(result.upgrade){
   auth.password=await password(data.password,env.PEPPER)
   await q('UPDATE users SET password=? WHERE id=?',auth.password,u.id).run()
  }
 }
 if(clearing){
 await clearStore(data,u.id,time,q,env.DB,check)
 return reply({ok:true})
 }
 if(path==='delete'){
 await q('DELETE FROM users WHERE id=? AND password=?',u.id,auth.password).run()
 return reply({ok:true},200,{'Set-Cookie':cookie('',0)})
 }
 const recovery=token(20)
 await env.DB.batch([q('UPDATE users SET password=?,recovery=? WHERE id=?',await password(secret.parse(data.newPassword),env.PEPPER),await hash(recovery),u.id),q('DELETE FROM sessions WHERE uid=? AND id<>?',u.id,u.sid)])
 return reply({recovery})
 }
 fail('missing',404)
}
export default {
 async fetch(req,env,ctx){
 const url=new URL(req.url)
 if(url.protocol!=='https:'&&!env.DEV)return reply({error:'https'},403)
 const central=url.hostname==='id.3kkk.cn'
 const origin=req.headers.get('Origin')
 if(central){
 if(url.pathname==='/'||url.pathname==='/login'){
 if(!url.searchParams.has('app')&&req.headers.get('Referer')?.startsWith('https://subs.3kkk.cn/'))url.searchParams.set('app','subs')
 return identity(url)
 }
 if(url.pathname==='/account')return accountPage(url)
 if(['/bills.svg','/favicon.ico','/icon-180.png'].includes(url.pathname)){
 const asset=url.pathname==='/favicon.ico'?'/bills.svg':url.pathname
 return env.ASSETS.fetch(new Request(url.origin+asset))
 }
 if(url.pathname.startsWith('/api/')){
 const allowed=origin===url.origin||(origin==='https://asset.3kkk.cn'&&['/api/profile','/api/asset'].includes(url.pathname))||(origin==='https://copy.3kkk.cn'&&['/api/profile','/api/copy'].includes(url.pathname))||(origin==='https://subs.3kkk.cn'&&!['/api/asset','/api/desktop','/api/copy','/api/export','/api/clear-store'].includes(url.pathname))||(origin===desktop&&['/api/widget-ticket','/api/profile','/api/logout','/api/desktop'].includes(url.pathname))
 if(!allowed&&(origin||req.method!=='GET'))return reply({error:'origin'},403)
 const extra={'Vary':'Origin','Access-Control-Allow-Origin':origin||url.origin,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, X-3KKK'}
 const res=req.method==='OPTIONS'?new Response(null,{status:204}):await dispatch()
 for(const [key,value] of Object.entries(extra))res.headers.set(key,value)
 return res
 }
 if(!url.pathname.startsWith('/oauth/'))return reply({error:'missing'},404)
 }else{
 if(url.hostname==='widgets.internal'&&!['/api/widgets/summary','/api/auth/session'].includes(url.pathname))return reply({error:'missing'},404)
 if(url.hostname!=='widgets.internal'&&url.hostname!=='subs.3kkk.cn'&&!env.DEV)return new Response('Not found',{status:404})
 if(!url.pathname.startsWith('/api/'))return site.fetch(req,env)
 // Old clients must refresh before using the centralized session.
 if(!env.DEV&&url.hostname==='subs.3kkk.cn'&&url.pathname!=='/api/health')return reply({error:'upgrade'},410)
 }
 return dispatch()
 async function dispatch(){
 try{return await api(req,env,url)}
 catch(e){
 if(e instanceof Response)return e
 if(e instanceof z.ZodError)return reply({error:'invalid'},400)
 console.error('api-failure',/iteration counts above/.test(e.message)?'iteration-cap':e.name)
 return reply({error:'server'},503)
 }
 }
 },
 async scheduled(event,env,ctx){await runReminders(env)}
}
