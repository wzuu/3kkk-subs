# Cloudflare 部署记录

站点 https://subs.3kkk.cn/ 使用 Worker `subs-3kkk`。代码入口为本目录 index.js，静态资源绑定 ASSETS 指向 dist。设置 run_worker_first 为 true，html_handling 为 auto-trailing-slash，not_found_handling 为 none，兼容日期 2025-10-01。本项目根目录的 worker.js 是浏览器 Service Worker，和这里的边缘入口作用不同。

精确路由 `subs.3kkk.cn/*` 在原有代理 DNS 前提供应用，未修改隧道、DNS 或其他主机名。删除该路由会恢复原隧道接收新请求。如需完全切回旧服务，请先为已安装的浏览器离线应用安排缓存清理和注销，避免仍由本地 Service Worker 响应。

## 账户版发布与维护

使用 Node 24 执行 npm ci、npm test、npm run build 和 npm run edge。将 cloudflare/bundle.mjs 作为 ES 模块入口，上传 dist 作为 ASSETS。D1 绑定 DB 对应 subs-3kkk-production，初次部署使用 schema.sql。设定每五分钟一次的 Cron Trigger。部署前记录当前版本，升级时保留数据库及所有密钥绑定。出现异常可在 Workers 部署历史回退兼容版本，回退代码不会回退 D1。

PEPPER 是服务端密码派生密钥。VAPID_PRIVATE 为 P-256 的私钥标量，VAPID_PUBLIC 为未压缩公钥，均用无填充 base64url。前两项只保存在 Worker Secrets。切勿随发布重建密钥。更换 PEPPER 会使旧密码失效，更换推送密钥需设备重新订阅。

第三方登录配置见下文。邮件需 EMAIL 发送绑定、MAIL_FROM 已授权发件地址和允许向用户发信的权限。未配置时对应入口隐藏。未开放外部收件人前请勿启用。

GET /api/health 检查 D1 可读性并显示上次调度时间（Unix 秒）。每五分钟调度一次，每批最多处理十个到期会话。若时间持续落后十五分钟，检查触发器和 Worker 日志中的 reminder-delivery-count。通知依赖浏览器授权、有效会话和推送服务，可能延迟或漏送。当前没有独立外部告警。正式扩大用户量前应做压力测试与推送重试队列。

游客数据仅保存在浏览器中。登录后选择合并才会迁入本机账单。账户同步上限 1500 条，云端账单供服务端计算提醒，未采用端到端加密。会话有效期 30 天。请保存一次性恢复码。修改密码会撤销其他会话。D1 保留最近八个非初始历史版本，删除账户会级联删除关联记录。历史版本与主库同库，另行导出 JSON 备份并妥善保管。

在安装 Python Playwright 和 Chromium 的环境下，启动本地联调服务后执行 python tests/browser.py 。脚本在两个独立浏览器上下文中注册随机测试账号、合并、同步和删除。仅向受控测试环境指定 SITE。

## 上线验收

本地联调服务启动后，可用 TEST_CONFLICT=1 python tests/browser.py 复测离线并发编辑，选择云端版本并再次支付，验证两端恢复同步。python tests/width.py 覆盖六档宽度的首页、设置页和添加表单，包括滚动条、溢出与原生滚动操作。默认可执行文件为 /usr/bin/chromium，也可以设置 CHROME_PATH。源码包包含 .github/workflows/checks.yml，在 GitHub 仓库根目录使用时会运行测试与构建，不会自动发布或访问正式账户。

生产环境检查 HTTPS 首页与 /api/health，确认 Worker 绑定和触发器，观察一次定时任务心跳。请在已授权的浏览器上单独测试 Web Push 送达。模拟推送测试只检查签名和失效订阅处理，无法代替真实网络、系统权限和设备节电模式下的送达测试。


4.2 使用单独的 send_email 绑定 FEEDBACK，destination_address 限制为 wzuu2026@gmail.com，发送身份 feedback@e.3kkk.cn。服务端发送失败会清除本次去重记录以支持重试。此绑定与原账户邮件分离。测试环境使用内存邮件接收器。AI 功能由浏览器直连用户自选 HTTPS 地址，Worker 不代理密钥或识别内容。

## 5.1 桌面小组件

生产地址保持为 `https://subs.3kkk.cn/`。支持 `?date=YYYY-MM-DD`、`?action=add`、`?bill=数字`、`#/alerts` 和 `#/me`。深链接只打开页面或编辑器，保存操作由用户完成。

桌面通过带凭据的 `POST https://id.3kkk.cn/api/widget-ticket` 取得一次性票据，授权来源固定为 `https://3kkk.cn`。小组件网关通过 Cloudflare Service Binding 调用内部接口，45 秒内兑换票据并复查原始会话。登录 Cookie 仅发送给账户中心，密钥保存在 Worker。票据记录复用 challenges 表和既有清理任务，不需要数据库迁移。

执行 `npm test`、`npm run build` 和 `npm run edge`，在已经授权的发布环境执行 `npx wrangler deploy --config wrangler.jsonc --keep-vars`，保留当前密钥和公开推送配置。上线后检查 `/api/health`、访客与登录两种授权响应、DB 和 FEEDBACK 绑定及每五分钟一次的定时任务。

## 三块账户中心

`id.3kkk.cn` 是同一个 Worker 新增的自定义域名，复用账户、会话和 PEPPER。生产订阅前端通过带凭据的 CORS 请求访问账户中心。旧订阅域名只保留健康检查和静态页面。升级后旧客户端需刷新并重新登录一次，原账号数据保留。若有旧会话推送订阅，重新登录后请在设备管理里撤销旧会话并检查通知。

1. 对既有 D1 运行 `npx wrangler d1 execute subs-3kkk-production --remote --file=cloudflare/desktop.sql`。再执行 `npx wrangler d1 execute subs-3kkk-production --remote --file=cloudflare/sync.sql`。新库直接使用 schema.sql。
2. 构建并部署本 Worker，检查 id 域名证书、根页面、/api/session 和订阅站，再发布起始页。保留现有绑定和密钥。
3. 在 GitHub 新建 OAuth App，主页 https://id.3kkk.cn/ ，回调 https://id.3kkk.cn/oauth/github/callback ，无需仓库和私有邮箱权限。将 GITHUB_CLIENT_ID、GITHUB_CLIENT_SECRET 存到 subs-3kkk 的 Secrets。
4. 在 Google Auth Platform 为外部用户配置同意屏幕，授权网域 3kkk.cn，权限 openid email profile。测试模式添加测试邮箱。创建 Web 应用客户端，授权重定向 URI https://id.3kkk.cn/oauth/google/callback ，无需 JavaScript 来源。将 GOOGLE_CLIENT_ID、GOOGLE_CLIENT_SECRET 存入同一 Worker 的 Secrets。
5. 每组配置齐全才显示对应入口。使用无痕窗口分别验证授权、取消、跨站登录和退出。身份以提供方和稳定用户 ID 唯一标识，邮箱相同也不会自动合并。不要将密钥放入前端、仓库或聊天。

新增子站时按需显式授权来源和接口，并接入登录状态刷新。禁止将根域通配符加入 CORS。起始页只能读取精简身份、请求小组件票据、退出及管理本人的桌面配置。登录后的桌面配置自动同步，手动云备份独立保存，两者均检查版本。游客数据默认只缓存在本地，迁入账户前需要用户明确选择。
生产 Workers 的 PBKDF2-SHA256 单次迭代上限为 100000，使用每个密码独立的 16 字节随机盐及服务端 PEPPER。Node 本地环境使用 600000 次，不要将本地测试账户直接导入生产库。

## 登录与账户管理

访客使用 /login，根路径保留为兼容入口。默认登录后返回 https://3kkk.cn/ ，订阅站使用 /login?app=subs。密码和 OAuth 共用固定回跳列表，新增站点需明确添加来源及目的地，不接受任意回跳网址。注册及重置密码后需先保存一次性恢复密钥。已登录用户通过 /account 管理账户，从订阅站访问使用 /account?app=subs。OAuth 提供方的回调地址保持不变。标识使用两库 public/bills.svg 与对应的 Apple 触屏图标。

### Copy 与账户头像

已有数据库先执行 cloudflare/copy.sql，再发布账户 Worker。新数据库使用 schema.sql。copy.3kkk.cn 通过 /login?app=copy 返回，/api/copy 按会话和用户 ID 隔离资料。版本不符返回 409。账户导出包含 Copy 资料，注销账户时级联删除。头像仅接受 GitHub 或 Google 返回的受信任地址，无头像时使用三块图标。

### 云端存储管理

账户中心「数据与隐私」显示起始页、手动备份、订阅（含历史）和 Copy 的有效负载字节数与云端版本。清理接口仅接受来自账户中心的请求，验证密码或近期第三方会话和 CLEAR 确认词，校验快照版本。清理后版本递增，桌面和 Copy 以 JSON null 表示重置，订阅在 D1 批处理中同步清除历史。浏览器的游客资料、本地壁纸和本地恢复点不在清理范围内。前端 src/shared-ui 源自 3kkk-startpage 的 packages/ui/core。

### 三块资产

升级已有数据库运行 cloudflare/assets.sql。仅 asset.3kkk.cn 可跨域请求 /api/asset 和 /api/profile。账本采用整本版本控制，10 MiB 上限，按片存入 D1，并在同一批事务中校验版本。摘要只含在用数量与保修日期。账户中心导出包含资产和附件，清理后保留新版本号。注销时级联清理。
