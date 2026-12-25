import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {resolve} from 'node:path'
import worker from '../cloudflare/index.js'
export function env(){
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync('cloudflare/schema.sql','utf8'))
 const DB={prepare(s){const st=db.prepare(s);return{bind(...p){return {run:()=>st.run(...p),first:()=>st.get(...p),all:()=>({results:st.all(...p)})}}}},batch(sts){return sts.map(s=>s.run())}}
 return {DEV:true,FEEDBACK:{send:async()=>({})},DB,PEPPER:crypto.randomUUID(),VAPID_PUBLIC:'test',ASSETS:{fetch(req){
 let file=new URL(req.url).pathname
 if(file==='/')file='/index.html'
 const path=resolve('dist','.'+file)
 if(!path.startsWith(resolve('dist')+'/'))return new Response(null,{status:404})
 try{return new Response(readFileSync(path),{headers:{'Content-Type':({html:'text/html',js:'text/javascript',css:'text/css',webmanifest:'application/manifest+json',woff2:'font/woff2',svg:'image/svg+xml',png:'image/png'})[file.split('.').pop()]||'text/plain'}})}catch{return new Response(null,{status:404})}
 }}}
}
if(process.argv.includes('--serve')){
 const settings=env()
 createServer(async(req,res)=>{
 try{
 let data=''
 req.setEncoding('utf8')
 for await(const x of req)data+=x
 const response=await worker.fetch(new Request('http://localhost:4412'+req.url,{method:req.method,body:data||undefined,headers:req.headers}),settings)
 res.writeHead(response.status,Object.fromEntries(response.headers))
 res.end(Buffer.from(await response.arrayBuffer()))
 }catch(e){console.log(e.message);res.end()}
 }).listen(4412,'127.0.0.1')
}
