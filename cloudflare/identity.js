import { destination } from "./destinations.js";
export function identity(url) {
  const app = url.searchParams.get("app");
  const target = destination(app);
  const route = [
    "asset",
    "account-asset",
    "copy",
    "account-copy",
    "subs",
    "account",
    "account-subs",
    "security",
  ].includes(app)
    ? app
    : "home";
  const nonce = crypto.randomUUID();
  return new Response(
    `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>登录三块</title><link rel="icon" href="/bills.svg"><link rel="apple-touch-icon" href="/icon-180.png">
<style nonce="${nonce}">
*{box-sizing:border-box}
:root{font:14px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;color:#142842;--muted:#61738b;--blue:#2462d6}
body{margin:0;min-height:100svh;display:grid;place-items:center;padding:32px;background:radial-gradient(ellipse at 10% 8%,#d9e9ff,transparent 60%),linear-gradient(145deg,#f8fafc,#edf3fa 65%,#dae5f4)}
main{display:grid;grid-template-columns:42% 58%;width:min(900px,100%);min-height:566px;border-radius:30px;background:white;box-shadow:0 28px 80px -30px #284e834d,0 2px 8px #15498b09;padding:10px}
aside{position:relative;isolation:isolate;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden;border-radius:22px;padding:30px;color:white;background:#3361a4}
.land{position:absolute;inset:0;height:100%;width:100%;z-index:-1}
.brand{font-size:21px;font-weight:700;display:flex;gap:10px;align-items:center;letter-spacing:2px}

article{padding:42px 13%;align-self:center;min-width:0}
h1{font-size:28px;line-height:1.3;letter-spacing:.02em;margin:0;overflow-wrap:anywhere}
p{color:var(--muted);margin:8px 0 26px}
button,input,a{font:inherit}button,summary,a{cursor:pointer}a{text-decoration:none}
button,.providers a{border:1px solid #dbe2ed;background:#fff;color:inherit;border-radius:12px;min-height:44px;font-weight:550;display:flex;gap:9px;align-items:center;justify-content:center;transition:background .15s}
button:hover,.providers a:hover{background:#f2f6fc}
.providers{display:flex;gap:12px}
.providers a{flex:1}
.providers svg{width:19px;height:19px}
.sep{display:flex;align-items:center;gap:14px;margin:20px 0;color:#72829a;font-size:12px}
.sep:before,.sep:after{content:"";height:1px;background:#e5eaf0;flex:1}
label{display:block;margin:15px 0 6px;font-weight:550;font-size:13px}
input{border:1px solid #dae2ec;background:#fbfcfe;padding:0 14px;width:100%;border-radius:11px;height:45px;color:inherit}
input:focus{background:white;border-color:#729ff7;outline:3px solid #3276ed16}input::placeholder{color:#8b98aa}
.primary{margin:22px 0 0;background:var(--blue);color:#fff;border:0;width:100%;box-shadow:0 5px 12px #2462d623}
.primary:hover{background:#194fb9}
.password{position:relative}.password input{padding-right:46px}
#eye{position:absolute;right:4px;top:2px;min-height:40px;width:40px;border:0;background:none;color:var(--muted)}
#eye[aria-pressed=true]{color:var(--blue)}
.links{display:flex;justify-content:space-between}#mode,#forgot{border:none;margin:13px 0 -10px;color:var(--blue);background:none;font-size:13px}
#mode:hover{text-decoration:underline}
small{display:block;margin-top:8px;color:var(--muted)}
output:not(:empty){display:block;background:#fff4e6;color:#8b4418;border-radius:12px;padding:12px;margin:12px 0;overflow-wrap:anywhere}
[hidden]{display:none!important}
@media(max-width:750px){body{padding:16px}main{display:block;max-width:460px}aside{padding:18px;flex-direction:row;align-items:center}article{padding:32px 6%}.land{height:350%;top:-125%}}
</style>
<main>
<aside>
<svg class="land" viewBox="0 0 380 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs>
<linearGradient id="sky" x2="0" y2="1"><stop stop-color="#336ab8"/><stop offset=".55" stop-color="#8cc5ed"/><stop offset="1" stop-color="#ffe7bf"/></linearGradient>
<radialGradient id="haze"><stop stop-color="#fff3d7" stop-opacity=".92"/><stop offset="1" stop-color="#ffe2c0" stop-opacity="0"/></radialGradient>
<linearGradient id="lake" x2="0" y2="1"><stop stop-color="#afd9ea"/><stop offset=".45" stop-color="#4e91bf"/><stop offset="1" stop-color="#1b456f"/></linearGradient>
<path id="fir" d="M0 0l-4 13 2-1-5 12 3-2-5 12 8-2v6h2v-6l8 2-5-12 3 2-5-12 2 1z"/>
<path id="bird" d="M0 0q7 1 10 6 1-6 9-10-7 6-8 13z"/>
</defs>
<path fill="url(#sky)" d="M0 0H380V343H0z"/>
<circle fill="url(#haze)" cx="246" cy="254" r="166"/>
<circle fill="#fffae6" cx="246" cy="254" r="44"/>
<g fill="#28507c"><use href="#bird" transform="translate(98 169) rotate(-12)"/><use href="#bird" transform="translate(127 147) scale(.7)"/><use href="#bird" transform="translate(153 163) scale(.48)"/></g>
<path fill="#a5bcd5" d="M0 190l51 48 23-9 80 53 32-13 30 12 84-40 24 4 56-38v146H0z"/>
<path fill="#779fc6" d="M0 210l34 17 50 32 46 11 47 34 23 1 31-12 49-12 42-33 18 2 40-28v118H0z"/>
<path fill="#527fb0" d="M0 250q55 5 111 41t108 26l76-32 25-1 60-29v90H0z"/>
<path fill="url(#lake)" d="M0 334h380v226H0z"/>
<path fill="#38699b" d="M380 261q-34 4-79 36t-117 39h196z"/>
<path fill="#2c598c" d="M0 237q48 26 80 61t122 51L0 353z"/>
<g fill="none" stroke="#fbe8cf" stroke-linecap="round"><path d="M219 342h53m-61 5h42m-32 6h55m-42 7h25m-40 8h34m-11 9h23" opacity=".8"/><path d="M68 368h84m36 22h98m-59 11h47m-153 12h49m-8 25h42m-24 21h80" opacity=".35"/></g>
<path fill="#1b4476" d="M380 291q-44 60-112 63l-24 5 136 9z"/>
<g fill="#163966"><path d="M0 337L62 364L116 394L169 404L0 421z"/>
${Array.from({ length: 24 }, (_, i) => '<use href="#fir" transform="translate(' + i * 5 + " " + (310 + i * 3.14 - ((i * 17) % 19)) + ") scale(" + (1.25 - i * 0.028) + ')"/>').join("")}</g>
<path fill="#112f58" d="M380 389q-45 9-64 44t-92 40l-67 50L0 459v101h380z"/>
<g fill="#102d53">
${Array.from({ length: 32 }, (_, i) => '<use href="#fir" transform="translate(' + (390 - i * 6) + " " + (338 + i * 4.6 - ((i * 23) % 36)) + ") scale(" + (2.65 - i * 0.05) + ')"/>').join("")}
</g>
<path fill="#0c2549" d="M0 401q43 22 73 60t148 48l159-27v78H0z"/>
</svg>
<div class="brand"><img width="36" height="36" alt="" src="/bills.svg">三块</div>
</aside>
<article>
<h1 id="name">登录三块</h1><p id="intro">选择登录方式，继续使用你的账户。</p>
<output role="status" id="status"></output>
<section id="guest" hidden>
<div id="social"><div class="providers">
<a hidden id="github" href="/oauth/github/start" aria-label="使用 GitHub 登录"><svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 250"><path fill="#161614" d="M128.001 0C57.317 0 0 57.307 0 128.001c0 56.554 36.676 104.535 87.535 121.46c6.397 1.185 8.746-2.777 8.746-6.158c0-3.052-.12-13.135-.174-23.83c-35.61 7.742-43.124-15.103-43.124-15.103c-5.823-14.795-14.213-18.73-14.213-18.73c-11.613-7.944.876-7.78.876-7.78c12.853.902 19.621 13.19 19.621 13.19c11.417 19.568 29.945 13.911 37.249 10.64c1.149-8.272 4.466-13.92 8.127-17.116c-28.431-3.236-58.318-14.212-58.318-63.258c0-13.975 5-25.394 13.188-34.358c-1.329-3.224-5.71-16.242 1.24-33.874c0 0 10.749-3.44 35.21 13.121c10.21-2.836 21.16-4.258 32.038-4.307c10.878.049 21.837 1.47 32.066 4.307c24.431-16.56 35.165-13.12 35.165-13.12c6.967 17.63 2.584 30.65 1.255 33.873c8.207 8.964 13.173 20.383 13.173 34.358c0 49.163-29.944 59.988-58.447 63.157c4.591 3.972 8.682 11.762 8.682 23.704c0 17.126-.148 30.91-.148 35.126c0 3.407 2.304 7.398 8.792 6.14C219.37 232.5 256 184.537 256 128.002C256 57.307 198.691 0 128.001 0m-80.06 182.34c-.282.636-1.283.827-2.194.39c-.929-.417-1.45-1.284-1.15-1.922c.276-.655 1.279-.838 2.205-.399c.93.418 1.46 1.293 1.139 1.931m6.296 5.618c-.61.566-1.804.303-2.614-.591c-.837-.892-.994-2.086-.375-2.66c.63-.566 1.787-.301 2.626.591c.838.903 1 2.088.363 2.66m4.32 7.188c-.785.545-2.067.034-2.86-1.104c-.784-1.138-.784-2.503.017-3.05c.795-.547 2.058-.055 2.861 1.075c.782 1.157.782 2.522-.019 3.08m7.304 8.325c-.701.774-2.196.566-3.29-.49c-1.119-1.032-1.43-2.496-.726-3.27c.71-.776 2.213-.558 3.315.49c1.11 1.03 1.45 2.505.701 3.27m9.442 2.81c-.31 1.003-1.75 1.459-3.199 1.033c-1.448-.439-2.395-1.613-2.103-2.626c.301-1.01 1.747-1.484 3.207-1.028c1.446.436 2.396 1.602 2.095 2.622m10.744 1.193c.036 1.055-1.193 1.93-2.715 1.95c-1.53.034-2.769-.82-2.786-1.86c0-1.065 1.202-1.932 2.733-1.958c1.522-.03 2.768.818 2.768 1.868m10.555-.405c.182 1.03-.875 2.088-2.387 2.37c-1.485.271-2.861-.365-3.05-1.386c-.184-1.056.893-2.114 2.376-2.387c1.514-.263 2.868.356 3.061 1.403"/></svg> GitHub</a>
<a hidden id="google" href="/oauth/google/start" aria-label="使用 Google 登录"><svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 262"><path fill="#4285f4" d="M255.878 133.451c0-10.734-.871-18.567-2.756-26.69H130.55v48.448h71.947c-1.45 12.04-9.283 30.172-26.69 42.356l-.244 1.622l38.755 30.023l2.685.268c24.659-22.774 38.875-56.282 38.875-96.027"/><path fill="#34a853" d="M130.55 261.1c35.248 0 64.839-11.605 86.453-31.622l-41.196-31.913c-11.024 7.688-25.82 13.055-45.257 13.055c-34.523 0-63.824-22.773-74.269-54.25l-1.531.13l-40.298 31.187l-.527 1.465C35.393 231.798 79.49 261.1 130.55 261.1"/><path fill="#fbbc05" d="M56.281 156.37c-2.756-8.123-4.351-16.827-4.351-25.82c0-8.994 1.595-17.697 4.206-25.82l-.073-1.73L15.26 71.312l-1.335.635C5.077 89.644 0 109.517 0 130.55s5.077 40.905 13.925 58.602z"/><path fill="#eb4335" d="M130.55 50.479c24.514 0 41.05 10.589 50.479 19.438l36.844-35.974C195.245 12.91 165.798 0 130.55 0C79.49 0 35.393 29.301 13.925 71.947l42.211 32.783c10.59-31.477 39.891-54.251 74.414-54.251"/></svg> Google</a>
</div><div class="sep">或使用密码登录</div></div>
<form id="auth" method="post">
<label for="handle" id="handleLabel">用户名或邮箱</label>
<input id="handle" name="handle" required autocomplete="username" placeholder="输入用户名或邮箱">
<small id="tip" hidden>3–40 位英文字母、数字、点、横线或下划线，以字母或数字开头。</small>
<label for="password">密码</label>
<div class="password">
<input id="password" name="password" required type="password" minlength="12" maxlength="128" autocomplete="current-password" placeholder="至少 12 位">
<button type="button" id="eye" aria-label="显示密码" aria-pressed="false"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M2 12Q12-4 22 12Q12 28 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></button>
</div>
<div hidden id="reset"><label for="key">恢复密钥</label><input name="recovery" id="key" autocomplete="off" placeholder="输入注册时保存的恢复密钥"></div>
<button class="primary" id="submit">登录</button>
<div class="links"><button type="button" id="mode">创建账户</button><button type="button" id="forgot">忘记密码？</button></div>
</form></section>
<section id="recovery" hidden><button class="primary" id="continue">已保存，继续</button></section>
</article></main>
<script nonce="${nonce}">
const el=id=>document.getElementById(id)
const tell=text=>el('status').textContent=text
let uid,register=false,social=false
const target='${target}'
const app='${route}'
const go=()=>location.replace(target)
el('continue').onclick=go
for(const provider of ['google','github'])el(provider).href+='?app='+app
el('eye').onclick=()=>{
 const show=el('password').type==='password'
 el('password').type=show?'text':'password'
 el('eye').setAttribute('aria-pressed',String(show))
 el('eye').setAttribute('aria-label',show?'隐藏密码':'显示密码')
}
el('forgot').onclick=()=>{
 el('mode').click()
 el('reset').hidden=false
 el('key').required=true
 el('name').textContent='找回账户'
 el('intro').textContent='使用恢复密钥重设密码，并退出其他设备。'
 el('submit').textContent='重置密码'
 el('tip').hidden=true
 el('password').placeholder='输入新密码，至少 12 位'
}
el('mode').onclick=()=>{
 el('password').placeholder='至少 12 位'
 el('reset').hidden=true
 el('key').required=false
 el('key').value=''
 el('forgot').hidden=!register
 register=!register
 tell('')
 el('name').textContent=register?'创建账户':'登录三块'
 el('intro').textContent=register?'使用用户名和密码创建三块账户。':'选择登录方式，继续使用你的账户。'
 el('handleLabel').textContent=register?'用户名':'用户名或邮箱'
 el('handle').placeholder=register?'输入用户名':'输入用户名或邮箱'
 el('password').autocomplete=register?'new-password':'current-password'
 el('tip').hidden=!register
 el('social').hidden=register||!social
 el('submit').textContent=register?'注册并登录':'登录'
 el('mode').textContent=register?'已有账户？返回登录':'创建账户'
 el('handle').focus()
}
async function api(path,data){
 const res=await fetch('/api/'+path,{method:data?'POST':'GET',headers:{'Content-Type':'application/json','X-3KKK':'1'},body:data&&JSON.stringify({...data,uid})})
 const json=await res.json()
 if(!res.ok)throw Error(json.error)
 return json
}
function run(fn){
 return async event=>{
 event?.preventDefault()
 try{await fn(event)}catch(e){tell(({emailOff:'暂未开放邮箱注册，请使用用户名注册。',origin:'请在 id.3kkk.cn 打开账户中心后重试。',server:'账户服务暂时不可用，请稍后重试。',credentials:'用户名、密码或恢复密钥有误',taken:'用户名已被使用',slowDown:'请稍后重试',invalid:'请检查用户名和密码格式'})[e.message]||'操作失败，请刷新后重试。')}
 }
}
async function render(){
 const {user,caps}=await api('session')
 uid=user?.id
 if(user&&!params.has('error'))return go()
 el('guest').hidden=false
 for(const id of ['google','github'])el(id).hidden=!caps[id]
 social=caps.github||caps.google
 el('social').hidden=!social||register
}
el('auth').onsubmit=run(async e=>{
 const mode=!el('reset').hidden?'recover':register?'register':'login'
 const fields=Object.fromEntries(new FormData(e.target))
 if(mode==='register'&&fields.handle.includes('@')){
   e.target.elements.handle.focus()
   return tell('请用用户名注册。使用 Google 登录请返回登录页。')
 }
 const result=await api(mode,fields)
 e.target.reset()
 if(!result.recovery)return go()
 uid=result.user.id
 el('guest').hidden=true
 el('name').textContent='保存恢复密钥'
 el('intro').textContent='忘记密码时可用它找回账户。密钥仅显示一次，请妥善保存。'
 tell(result.recovery)
 el('recovery').hidden=false
})
const params=new URLSearchParams(location.search)
if(params.get('error')==='oauth'){
 const reason=params.get('reason')
 const messages={
 cancelled:'你已取消授权。',provider:'第三方未批准授权。',state:'授权回调参数不完整，请重新登录。',
 cookie:'未收到登录 Cookie，请允许本站 Cookie，并在同一浏览器中完成授权。',
 expired:'授权已超时或使用过，请重新登录。',client:'第三方拒绝了应用凭据，请检查客户端配置。',
 redirect:'回调地址不匹配，请检查第三方应用配置。',request:'第三方未接受授权请求。',
 code:'GitHub 未接受授权码，请重新登录。',grant:'Google 未接受授权码，请重新登录。',
 identity:'第三方身份校验失败，请重新登录。',exchange:'无法连接第三方授权服务，请稍后重试。',
 database:'暂时无法读取授权记录。',account:'暂时无法保存账户。',session:'暂时无法创建登录会话。',start:'暂时无法发起授权。'
 }
 tell(Object.hasOwn(messages,reason)?messages[reason]+' ('+reason+')':'授权未完成，请重新登录。')
 history.replaceState(null,'','/login?app='+app)
}
run(render)()
window.addEventListener('focus',run(async()=>{
 const {user}=await api('session')
 if(user?.id!==uid)location.reload()
}))
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
</script></html>`,
    {
      headers: {
        "Content-Type": "text/html;charset=utf-8",
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
        "Content-Security-Policy":
          "default-src 'none'; connect-src 'self'; img-src 'self'; style-src 'nonce-" +
          nonce +
          "'; script-src 'nonce-" +
          nonce +
          "'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'",
      },
    },
  );
}
