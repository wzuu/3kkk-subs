import {z} from 'zod'
import {buildPushPayload} from '@block65/webcrypto-web-push'
import {clock,nextAlarm,reminders} from '../src/notify.js'
const key=n=>z.string().regex(new RegExp('^[A-Za-z0-9_-]{'+n+'}$'))
const subscription=z.object({endpoint:z.url().max(2048).refine(s=>{
 const u=new URL(s)
 return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&
 (['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com'].includes(u.hostname)||u.hostname.endsWith('.notify.windows.com')||u.hostname.endsWith('.push.apple.com'))
}),keys:z.object({p256dh:key(87),auth:key(22)})})
const days=z.array(z.number().int().min(0).max(30)).max(8)
const schema=z.object({policy:z.object({trial:days,manual:days,annual:days,auto:days,enabled:z.boolean()}).optional(),zone:z.string().max(80).refine(x=>{try{clock(Date.now(),x);return true}catch{return false}}),minutes:z.number().int().min(0).max(1439),offsets:z.array(z.number().int().min(0).max(30)).max(6),zh:z.boolean(),email:z.boolean()})
export async function subscribe(env,data,user,time,caps){
 const sub=data.push?subscription.parse(data.push):null
 const prefs=schema.parse(data.prefs)
 if(prefs.email&&(!caps.mail||!user.handle.includes('@')))throw new Response(null,{status:400})
 const active=sub||prefs.email
 await env.DB.prepare('UPDATE sessions SET push=?,prefs=?,notify_at=? WHERE id=? AND uid=?').bind(sub?JSON.stringify(sub):null,active?JSON.stringify(prefs):null,active?nextAlarm(time,prefs):null,user.sid,user.id).run()
}
export function sendMail(env,to,subject,text){return env.EMAIL.send({to,from:env.MAIL_FROM,subject,text})}
export async function runReminders(env){
 const now=Math.floor(Date.now()/1000)
 const q=(sql,...args)=>env.DB.prepare(sql).bind(...args)
 const result=await q('SELECT s.id,s.uid,s.push,s.prefs,s.notify_at,u.handle FROM sessions s JOIN users u ON s.uid=u.id WHERE s.notify_at<=? AND s.expires>? ORDER BY s.notify_at LIMIT 10',now,now).all()
 let errors=0
 for(const s of result.results){
 const prefs=JSON.parse(s.prefs)
 try{
 let next=nextAlarm(now,prefs)
 if(next-now<7200)next=nextAlarm(now+7200,prefs)
 const claimed=await q('UPDATE sessions SET notify_at=? WHERE id=? AND notify_at=? RETURNING id',next,s.id,s.notify_at).first()
 if(!claimed)continue
 const user=await q('SELECT payload FROM users WHERE id=?',s.uid).first()
 if(!user)continue
 const hits=reminders(JSON.parse(user.payload),clock(s.notify_at*1000,prefs.zone).date,prefs.offsets,prefs.policy)
 if(!hits.length)continue
 const body=prefs.zh?'有 '+hits.length+' 项账单提醒，点击查看。':hits.length+' bill reminder(s). Open to review.'
 if(prefs.email&&s.handle.includes('@'))await sendMail(env,s.handle,'三块订阅',body+'\nhttps://subs.3kkk.cn/')
 if(s.push){
 const sub=subscription.parse(JSON.parse(s.push))
 const payload=await buildPushPayload({data:{body},options:{ttl:3600}},sub,{publicKey:env.VAPID_PUBLIC,privateKey:env.VAPID_PRIVATE,subject:'https://subs.3kkk.cn/'})
 const r=await fetch(sub.endpoint,{...payload,redirect:'error',signal:AbortSignal.timeout(8000)})
 if([404,410].includes(r.status))await q('UPDATE sessions SET push=NULL,notify_at=? WHERE id=?',prefs.email?next:null,s.id).run()
 else if(!r.ok){
  errors++
  await q('UPDATE sessions SET notify_at=? WHERE id=?',s.notify_at,s.id).run()
 }
 }
 }catch{
  errors++
  await q('UPDATE sessions SET notify_at=? WHERE id=?',s.notify_at,s.id).run()
 }
 }
 await env.DB.batch(['sessions','limits','challenges'].map(t=>q('DELETE FROM '+t+' WHERE expires<=?',now)).concat(q("DELETE FROM feedback WHERE created<=?",now-90*86400),q("INSERT OR REPLACE INTO operational VALUES('cron',?,?)",now,errors)))
 if(errors)console.error('reminder-delivery-count',errors)
}
