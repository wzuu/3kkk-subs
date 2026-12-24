import {iso,local} from './model.js'
import {occurs,paidOn,plusDays} from './engine.js'
export function reminders(bills,day,offsets){
 const hits=[]
 for(const b of bills){
 for(const n of [...new Set([b.remindBeforeDays,...offsets])].sort((a,b)=>a-b)){
 const d=plusDays(day,n)
 if(occurs(b,d)&&!paidOn(b,d)){hits.push({...b,date:iso(d),days:n});break}
 }
 }
 return hits.sort((a,b)=>a.days-b.days)
}
export function clock(ms,zone){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hourCycle:'h23',hour:'2-digit',minute:'2-digit'}).formatToParts(ms)
 const value=k=>parts.find(x=>x.type===k).value
 return {date:local(value('year')+'-'+value('month')+'-'+value('day')),minutes:+value('hour')*60+ +value('minute')}
}
export function nextAlarm(seconds,prefs){
 const {minutes}=clock(seconds*1000,prefs.zone)
 const delta=(prefs.minutes-minutes+1440)%1440||1440
 return Math.floor(seconds/60)*60+60*delta
}
