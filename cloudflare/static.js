export default {async fetch(request,env){
 const url=new URL(request.url)
 if(url.hostname!=="subs.3kkk.cn"&&!env.DEV)return new Response("Not found",{status:404})
 if(url.protocol!=="https:"&&!env.DEV){url.protocol="https:";return Response.redirect(url.toString(),308)}
 if(!["GET","HEAD"].includes(request.method))return new Response("Method not allowed",{status:405,headers:{Allow:"GET, HEAD"}})
 const response=await env.ASSETS.fetch(request)
 const h=new Headers(response.headers)
 h.set("X-Content-Type-Options","nosniff")
 h.set("Referrer-Policy","no-referrer")
 h.set("X-Frame-Options","DENY")
 h.set("Content-Security-Policy","default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://avatars.githubusercontent.com https://*.googleusercontent.com; connect-src 'self' https:; worker-src 'self' blob:")
 if(url.pathname==="/sw.js" || url.pathname==="/") h.set("Cache-Control","no-cache, no-transform")
 return new Response(response.body,{status:response.status,headers:h})
}}
