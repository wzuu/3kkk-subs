import {createRemoteJWKSet,jwtVerify} from 'jose'
const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))
export async function googleAuth({env,url,req,one,q,issue,token,hash,check,time,headers}){
 const redirect_uri=url.origin+'/api/google/callback'
 const client_id=env.GOOGLE_CLIENT_ID
 if(url.pathname==='/api/google/start'){
 const state=token(),nonce=token()
 await q('INSERT INTO challenges VALUES(?,?,?)',await hash(state),nonce,time+300).run()
 const params=new URLSearchParams({state,nonce,client_id,redirect_uri,scope:'openid email profile',response_type:'code',prompt:'select_account'})
 return new Response(null,{status:302,headers:{...headers,location:'https://accounts.google.com/o/oauth2/v2/auth?'+params,'Set-Cookie':'__Host-gstate='+state+'; HttpOnly; Path=/; SameSite=Lax; Secure; Max-Age=300'}})
 }
 const state=url.searchParams.get('state')
 check(state&&state===req.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-gstate=([a-f0-9]+)/)?.[1])
 const stored=await one('DELETE FROM challenges WHERE k=? AND expires>? RETURNING digest',await hash(state),time)
 check(stored)
 const res=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({client_id,client_secret:env.GOOGLE_CLIENT_SECRET,redirect_uri,grant_type:'authorization_code',code:url.searchParams.get('code')})})
 check(res.ok)
 const {payload}=await jwtVerify((await res.json()).id_token,keys,{issuer:['accounts.google.com','https://accounts.google.com'],audience:client_id,algorithms:['RS256']})
 check(payload.nonce===stored.digest&&payload.sub&&payload.email_verified===true)
 const id='google:'+payload.sub
 await q('INSERT OR IGNORE INTO users(id,handle,alias,password,recovery,created,changed) VALUES(?,?,?,?,?,?,?)',crypto.randomUUID(),id,String(payload.name||'Google').slice(0,48),token(),token(),time,time).run()
 return issue((await one('SELECT id FROM users WHERE handle=?',id)).id,null,true)
}
