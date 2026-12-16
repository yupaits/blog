# 挪车联系页

面向移动端扫码访问的独立静态站点。页面源码与构建产物中不包含真实联系方式，真实号码只保存在部署平台的服务端环境变量中（Netlify 或 EdgeOne），由服务端函数按需返回。

## 隐私边界

- 静态产物只有页面结构与样式，没有任何真实电话、微信或邮箱。
- 公开接口只返回车主称呼（姓氏 + 先生/女士）、由号码派生出的掩码（如 `138******00`）和提示语。
- 访客点击“查看联系方式”后，需要完成一次简单的人机验证；验证通过后由 `/.netlify/functions/contact` 返回真实字段；EdgeOne 通过 rewrite 将该路径内部转发到 `/api/contact`。
- 验证票据使用 HMAC 签名并带过期时间，接口按 IP 做基础限流。
- 这能防止爬静态页面、查看源码和批量抓取。它不能阻止专门编写脚本逐题作答的定向抓取；如需更强保护，可在函数里接入 Cloudflare Turnstile/hCaptcha，或改用运营商隐私号。

## 环境变量

复制 `.env.example` 为 `.env` 后填写。所有变量都是服务端变量，**不要加 `VITE_` 前缀**。

| 变量 | 说明 |
| --- | --- |
| `MOVECAR_SURNAME` | 车主姓氏，可公开显示 |
| `MOVECAR_GENDER` | `male`/`female`（也接受 `先生`/`女士`、`男`/`女`），拼接到姓氏后；留空则只显示姓氏 |
| `MOVECAR_PHONE` | 真实手机号，仅服务端保存 |
| `MOVECAR_WECHAT` | 微信号，可选 |
| `MOVECAR_EMAIL` | 邮箱，可选 |
| `MOVECAR_MESSAGE` | 页面提示语，可选 |
| `MOVECAR_CHALLENGE_SECRET` | 验证票据签名密钥，必填，建议使用随机长字符串 |
| `MOVECAR_RATE_LIMIT` | 每个 IP 在窗口期内最多查询次数，默认 `5` |
| `MOVECAR_RATE_WINDOW_MS` | 限流窗口毫秒数，默认 `600000` |

Netlify 部署时在 `Site configuration → Environment variables` 配置同名变量；EdgeOne 部署时在 `项目设置 → 环境变量` 配置同名变量。建议只授权 Production，避免 Deploy Preview 继承真实号码。修改变量后需要重新部署。

## 本地运行

```bash
cp .env.example .env
npm install
npm run dev
```

`vite.config.js` 在本地开发时挂载了与 Netlify Functions 同路径的中间件，便于直接调试验证流程。生产环境由 Netlify Functions 或 EdgeOne Cloud Functions 接管。

## 主题与问候语

默认按规则自动选择主题：节假日优先，其次夜间（19:00–06:00），再按月份分春夏秋冬。点击右上角按钮可在自动、春、夏、秋、冬、夜、节之间循环切换，选择会保存在 `localStorage`。问候语按本地时间和节假日生成，每分钟刷新一次。

## 平台部署

### Netlify

新建站点并指向本仓库根目录；`netlify.toml` 已声明发布目录与 Functions 目录：

```toml
[build]
  command = "npm run build"
  publish = "dist"

[functions]
  directory = "netlify/functions"
```

Node 版本固定为 22。

### EdgeOne Makers

根目录 `edgeone.json` 已声明安装命令、构建命令、输出目录、重写规则和响应头：

- 生产分支：`movecar`
- 安装命令：`npm ci`
- 构建命令：`npm run build`
- 输出目录：`dist`
- 构建 Node：`22.21.1`
- 云函数入口：`cloud-functions/api/contact.js`，对应路由 `/api/contact`
- 兼容重写：`/.netlify/functions/contact` → `/api/contact`
- 函数运行时：EdgeOne Node.js v20；真实环境变量只配置到生产环境

`src/contact-handler.mjs` 是 Netlify 与 EdgeOne 共用的核心逻辑；`netlify/functions/contact.mjs` 和 `cloud-functions/api/contact.js` 分别负责适配 `process.env`/Netlify 请求头与 `context.env`/`context.clientIp`。

页面设置了 `noindex, nofollow`，避免搜索引擎收录。
