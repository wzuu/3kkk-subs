import { destination } from "./destinations.js";
export function accountPage(url) {
  const nonce = crypto.randomUUID();
  const app =
    url.searchParams.get("app") === "asset"
      ? "asset"
      : url.searchParams.get("app") === "copy"
        ? "copy"
        : url.searchParams.get("app") === "subs"
          ? "subs"
          : "home";
  return new Response(
    `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>三块 · 账户中心</title>
<link rel="icon" href="/bills.svg"><link rel="apple-touch-icon" href="/icon-180.png">
<style nonce="${nonce}">
*{box-sizing:border-box}body{margin:0;background:#f4f7fc;color:#182b42;font:14px/1.65 system-ui,"PingFang SC",sans-serif}
#loading{text-align:center}[hidden]{display:none!important}header,.brand,.row,.person,.actions,nav a{display:flex;align-items:center;gap:12px}
header{height:74px;justify-content:space-between;border-bottom:1px solid #e2e8f1;background:white;padding:0 max(5vw,(100vw - 976px)/2)}
.brand{font-size:19px;font-weight:700}.brand span{font-weight:500;border-left:1px solid #d7dfe9;padding-left:14px;font-size:15px}
main{max-width:1024px;margin:48px auto;padding:0 24px;display:grid;grid-template-columns:216px minmax(0,1fr);gap:48px}
aside{min-width:0}.person{margin:6px 0 28px;padding-left:10px}.person div{min-width:0}.person b{display:block;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#avatar{flex:none;width:48px;height:48px;display:grid;place-items:center;border-radius:14px;object-fit:cover}
a{text-decoration:none;color:#425572}nav a{padding:12px 16px;border-radius:12px;margin:5px 0;font-weight:500}
nav a[aria-current]{color:#205cca;background:#e1ebff}a:hover{color:#205cca}svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}
h1{font-size:26px;margin:0 0 19px}h2{font-size:16px;margin:0 0 6px}p{margin:4px 0 16px;color:#5b6f88}small{color:#657893}
section{background:white;border:1px solid #e2e8f0;box-shadow:0 4px 16px #1e345304;border-radius:20px;margin-bottom:18px;padding:26px 28px}
.row{justify-content:space-between;padding:16px 0;border-bottom:1px solid #e9edf4;overflow-wrap:anywhere}
.row:last-child{border:0;padding-bottom:0}.row>span{color:#61738b;flex-shrink:0}.row b{font-weight:550}
button,input{font:inherit;border-radius:10px;border:1px solid #d7e0ec;background:white;color:inherit;padding:9px 16px}button{cursor:pointer;font-weight:550;flex-shrink:0}button:hover{filter:brightness(.96)}
input{display:block;min-width:0;width:100%;background:#fafbfd;padding:10px 12px}input:focus{outline:3px solid #2060da22;border-color:#4780e4}
label{display:block;margin:15px 0 6px;font-weight:500}.primary{background:#235fd1;color:white;border-color:transparent}.danger{color:#bb3743}

output:not(:empty){display:block;margin:0 0 16px;padding:14px 18px;border-radius:12px;background:#e2ecff;color:#1d509e;overflow-wrap:anywhere}
#devices small{display:block}dialog{width:min(400px,94vw);border:0;border-radius:20px;padding:26px;color:inherit;box-shadow:0 18px 80px #152f5525}
dialog::backdrop{background:#14213c55;backdrop-filter:blur(5px)}dialog .actions{justify-content:flex-end;margin-top:20px}
@media(max-width:740px){main{display:block;margin:20px auto;padding:0 14px}.person{margin:0}nav{display:flex;overflow:auto}nav a{padding:10px;white-space:nowrap}nav svg{display:none}section{padding:20px}h1{font-size:22px;margin:12px 0}}
#stores{margin-bottom:20px}button:disabled{opacity:.4;cursor:default}</style>
<header><div class="brand"><img src="/bills.svg" width="34" height="34" alt="">三块<span>账户中心</span></div><a href="${destination(app)}">← 返回${app === "copy" ? "随手复制" : app === "subs" ? "订阅" : "起始页"}</a></header>
<main id="member" hidden>
<aside><div class="person"><img id="avatar" alt="" src="/bills.svg" referrerpolicy="no-referrer"><div><b id="name"></b><small id="method"></small></div></div>
<nav aria-label="账户管理">
<a href="#profile"><svg viewBox="0 0 24 24"><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/></svg>个人资料</a>
<a href="#security"><svg viewBox="0 0 24 24"><path d="M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM8 11l3 3 5-5"/></svg>账户安全</a>
<a href="#sessions"><svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4M8 21h8"/></svg>设备管理</a>
<a href="#data"><svg viewBox="0 0 24 24"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/></svg>数据与隐私</a>
</nav></aside>
<article><h1 id="title">个人资料</h1>
<output role="status" id="status"></output>
<div data-panel="profile"><section><h2>显示昵称</h2><p>修改后，使用这个账户的站点将显示同一昵称。</p>
<form id="rename" class="actions"><input name="alias" id="alias" required maxlength="48" aria-label="昵称"><button class="primary">保存昵称</button></form></section>
<section><h2>账户信息</h2><div class="row"><span>登录方式</span><b id="provider"></b></div>
<div class="row"><span>账户标识</span><b id="handle"></b></div><div class="row"><span>注册日期</span><b id="created"></b></div>
<div class="row"><span>登录设备</span><a href="#sessions" id="count"></a></div></section></div>
<div data-panel="security" hidden><section id="external" hidden><h2>第三方登录</h2><p id="managed"></p><button id="reauth">重新验证身份</button></section>
<section id="local"><h2>更改密码</h2><p>修改后，其他设备将退出登录，并生成新的恢复密钥。</p>
<form id="password"><label for="old">当前密码</label><input id="old" type="password" autocomplete="current-password" required minlength="12" maxlength="128">
<label for="new">新密码</label><input id="new" type="password" autocomplete="new-password" required minlength="12" maxlength="128" placeholder="至少 12 位">
<label for="confirm">确认新密码</label><input id="confirm" type="password" autocomplete="new-password" required minlength="12" maxlength="128"><br><button class="primary">更新密码</button></form></section></div>
<div data-panel="sessions" hidden><section><h2>登录设备</h2><p>移除设备后，该设备需要重新登录。</p><div id="devices"></div></section>
<section><h2>当前浏览器</h2><p>退出后此浏览器上的三块站点将切换到游客模式。</p><button id="logout">退出当前浏览器</button></section>
<section><h2>退出全部设备</h2><p>包括当前浏览器。请先确认修改已同步。</p><button class="danger" id="all">退出全部设备</button></section></div>
<div data-panel="data" hidden><section><h2>云端存储</h2><p>显示已同步到云端的资料大小和版本，不含本机草稿、游客数据或尚未上传的改动。桌面和手动备份可分别清理。</p><div id="stores"></div><button id="refreshStores">刷新状态</button></section><section><h2>导出个人数据</h2><p>下载账户资料、当前账单、资产与票据、复制资料、桌面设置和手动备份。文件可能包含位置与金额，请妥善保管。</p><button id="export">下载 JSON 文件</button></section>
<section><h2>注销账户</h2><p>永久删除云端资料、账单、桌面配置与备份，并退出全部设备。浏览器中的游客数据不会被删除。</p><button class="danger" id="remove">注销账户</button></section></div>
</article></main>
<p id="loading">正在读取账户…</p>
<dialog id="modal"><form id="approve"><h2 id="question"></h2><p id="detail"></p><input id="proof" aria-label="身份验证" hidden autocomplete="current-password"><div class="actions"><button type="button" id="cancel">取消</button><button class="danger" id="action">确认</button></div></form></dialog>
<script nonce="${nonce}">
const el=id=>document.getElementById(id)
let uid,provider,task
const tell=text=>{el('status').textContent=text}
const login='/login?app=${app === "asset" ? "account-asset" : app === "copy" ? "account-copy" : app === "subs" ? "account-subs" : "account"}'
async function api(path,data){
 const r=await fetch('/api/'+path,{method:data?'POST':'GET',headers:{'Content-Type':'application/json','X-3KKK':'1'},body:data&&JSON.stringify({...data,uid})})
 const json=await r.json()
 if(r.status===401&&json.error==='expired')location.replace(login)
 if(!r.ok)throw Error(json.error)
 return json
}
function run(fn){return async event=>{
 event?.preventDefault()
 try{await fn(event)}catch(e){
 const msg=({credentials:'当前密码不正确。',conflict:'云端资料已更新，请刷新状态后重试。',reauth:'请在账户安全中重新验证身份，5 分钟内按弹窗提示输入确认词。',invalid:'请检查填写内容。',slowDown:'操作频繁，请稍后重试。'})[e.message]||'操作失败，请稍后再试。'
 el('loading').textContent=msg;tell(msg)
 }
}}
function tab(){
 const links=Array.from(document.querySelectorAll('nav a'))
 const active=links.find(a=>a.hash===location.hash)||links[0]
 for(const a of links)a.toggleAttribute('aria-current',a===active)
 el('title').textContent=active.textContent
 for(const panel of document.querySelectorAll('[data-panel]'))panel.hidden='#'+panel.dataset.panel!==active.hash
 tell('')
}
function confirmAction(title,details,fn,proof=false){
 task=fn
 el('question').textContent=title;el('detail').textContent=details
 el('proof').hidden=!proof;el('proof').required=proof;el('proof').type=provider?'text':'password';el('proof').value=''
 el('modal').showModal()
}
el('cancel').onclick=()=>el('modal').close()
el('approve').onsubmit=run(async()=>{const value=el('proof').value;el('proof').value='';el('modal').close();await task(value)})
const labels={desktop:'个人起始页',backup:'起始页手动备份',subs:'三块订阅',copy:'Copy 常用语',asset:'三块资产（含票据）'}
function formatSize(n){return n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(2)+' MB'}
function renderUsage(usage){
 el('stores').replaceChildren(...Object.entries(labels).map(([key,label])=>{
 const {bytes,version,history=0}=usage[key]
 const row=document.createElement('div'),info=document.createElement('div'),title=document.createElement('b'),meta=document.createElement('small'),button=document.createElement('button')
 row.className='row';title.textContent=label+' · '+formatSize(bytes+history)
 meta.textContent=(version?(bytes+history?'云端版本 v'+version:'云端已清空'):'暂无同步记录')+(history?' · 含历史 '+formatSize(history):'')
 info.append(title,document.createElement('br'),meta)
 button.className='danger';button.textContent='清理';button.disabled=!(bytes+history)
 button.setAttribute('aria-label','清理'+label)
 button.onclick=()=>confirmAction('清理「'+label+'」？','此操作不可撤销。'+(key==='subs'?'账单及全部历史版本将删除。':'')+'仅清理该项云端数据，设备同步后会更新。请先导出所需资料。'+(provider?'请在账户安全中重新验证后，5 分钟内输入 CLEAR。':'请输入当前密码。'),async password=>{
 await api('clear-store',{key,version,password});await load();tell(label+'已清理')
 },true)
 row.append(info,button);return row
 }))
}
el('refreshStores').onclick=run(async()=>{renderUsage((await api('account',{})).usage);tell('状态已刷新')})
const date=n=>new Date(n*1000).toLocaleDateString('zh-CN')
async function load(){
 const {user}=await api('session')
 if(!user)return location.replace(login)
 uid=user.id
 const {devices,created,usage}=await api('account',{})
 provider=user.handle.startsWith('google:')?'Google':user.handle.startsWith('github:')?'GitHub':''
 renderUsage(usage)
 const avatar=el('avatar')
 avatar.onerror=()=>{avatar.onerror=null;avatar.src='/bills.svg'}
 avatar.src=user.avatar||'/bills.svg'
 el('name').textContent=el('alias').value=user.alias
 el('method').textContent=el('provider').textContent=provider||'用户名与密码'
 el('handle').textContent=user.handle
 el('created').textContent=date(created)
 el('count').textContent=devices.length+' 个会话 ›'
 el('local').hidden=!!provider;el('external').hidden=!provider
 el('managed').textContent='本账户通过 '+provider+' 登录，密码由该服务管理。'
 el('devices').replaceChildren(...devices.map(d=>{
 const row=document.createElement('div'),text=document.createElement('div'),sub=document.createElement('small')
 row.className='row'
 const browser=['Edg','Firefox','Chrome','Safari'].find(b=>d.device.includes(b))||'浏览器'
 const os=['Android','iPhone','iPad','Windows','Mac','Linux'].find(o=>d.device.includes(o))
 text.textContent=[browser==='Edg'?'Edge':browser,os,d.id===user.sid?'当前设备':''].filter(Boolean).join(' · ')
 sub.textContent=date(d.created)+' 登录 · '+date(d.expires)+' 到期'
 text.append(sub);row.append(text)
 if(d.id!==user.sid){
 const button=document.createElement('button')
 button.textContent='移除'
 button.onclick=()=>confirmAction('移除设备？','此设备的登录会话将失效。',async()=>{await api('revoke',{id:d.id});await load();tell('设备已移除')})
 row.append(button)
 }
 return row
 }))
 el('member').hidden=false;el('loading').hidden=true
}
el('rename').onsubmit=run(async()=>{await api('rename',{alias:el('alias').value});await load();tell('昵称已保存')})
el('password').onsubmit=run(async e=>{
 if(el('new').value!==el('confirm').value)return tell('两次新密码不一致。')
 const {recovery}=await api('password',{password:el('old').value,newPassword:el('new').value})
 e.target.reset();await load();tell('密码已更新。请保存新恢复密钥，仅显示一次：'+recovery)
})
el('reauth').onclick=()=>location.assign('/oauth/'+provider.toLowerCase()+'/start?app=security')
async function logout(path){await api(path,{});location.replace('${destination(app)}')}
el('logout').onclick=()=>confirmAction('退出当前浏览器？','此浏览器上的三块站点将同步退出，请先确认修改已保存。',()=>logout('logout'))
el('all').onclick=()=>confirmAction('退出全部设备？','包括当前浏览器。',()=>logout('logout-all'))
el('export').onclick=run(async()=>{
 const data=await api('export',{})
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
 a.download='3kkk-account.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
})
el('remove').onclick=()=>confirmAction('永久注销三块账户？',provider?'请在重新验证身份后 5 分钟内输入 DELETE 确认。':'输入当前密码后，所有云端数据将被永久删除。',async password=>{await api('delete',{password});location.replace('https://3kkk.cn/')},true)
window.addEventListener('hashchange',tab)
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
window.addEventListener('focus',run(async()=>{if(uid&&(await api('session')).user?.id!==uid)location.reload()}))
tab();run(load)()
</script></html>`,
    {
      headers: {
        "Content-Type": "text/html;charset=utf-8",
        "Cache-Control": "no-store",
        "Referrer-Policy": "same-origin",
        "Content-Security-Policy":
          "default-src 'none'; img-src 'self' https://avatars.githubusercontent.com https://*.googleusercontent.com; connect-src 'self'; style-src 'nonce-" +
          nonce +
          "'; script-src 'nonce-" +
          nonce +
          "'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'",
      },
    },
  );
}
