# 惠州轻食探店小程序 - 问题排查与解决方案

> 记录项目开发过程中遇到的问题、错误信息、排查步骤和最终解决方案。

---

## 2026-08-06 P3 真机调试验证 + P4 README 截图（全部完成）

### 任务背景
- 继续推进「数据完善 + 体验打磨」阶段，本次完成 P3（真机调试）和 P4（README 截图）。
- P1 封面图补充和 P2 坐标更新已在 2026-07-24 完成。

### 完成工作
1. **P3 真机调试**：手机端预览成功，餐厅列表、封面图、详情页、收藏、食记发布等功能验证通过。
2. **P4 README 截图**：5 张关键页面截图（首页、餐厅详情、收藏、食记发布、个人中心）已保存到 `docs/screenshots/`，README.md 截图章节已更新为正确的文件名。

---

## 2026-08-06 localtunnel 隧道方案不可靠（511 认证 + 502 断连）

### 现象
- 尝试使用 localtunnel 将后端（3001）和 MinIO（9002）暴露为公网 HTTPS 地址，供手机真机调试。
- 微信开发者工具模拟器请求报 `511 (Network Authentication Required)`。
- 电脑浏览器直接访问 localtunnel 地址报 `502 Bad Gateway`。

### 根因
1. **511 认证**：localtunnel 首次访问时要求输入"tunnel password"（运行 localtunnel 机器的公网 IP）。微信小程序 `wx.request` 无法处理 HTML 认证页面，直接收到 511 状态码。
2. **502 断连**：localtunnel 隧道不稳定，服务端与本地端连接容易断开。
3. **结论**：localtunnel 不适合微信小程序真机调试场景，放弃此方案。

### 解决方案
- 放弃 localtunnel，回到**局域网 IP 方案**（手机和电脑同一 WiFi + 防火墙规则）。

---

## 2026-08-06 编译产物地址未更新（build vs dev 模式 + 重复目录）

### 现象
- `.env.development` 已更新为 localtunnel 地址，但微信开发者工具请求的仍是旧地址 `http://192.168.3.131:3001`。
- 编译产物 `dist/dev/mp-weixin/config/index.js` 中 `API_BASE_URL` 未注入新值。

### 根因（两个问题叠加）
1. **存在两个 mini-app 目录**：
   - `d:\Trae CN\trdir\mini-app\`（IDE 打开的，误改）
   - `d:\Trae CN\trdir\hz-lightfood-miniprogram\mini-app\`（实际编译用的）
2. **build vs dev 模式**：
   - `npm run build:mp-weixin` 是生产模式，加载 `.env.production` 而非 `.env.development`。
   - `npm run dev:mp-weixin` 是开发模式，加载 `.env.development`。
   - 使用 `build:mp-weixin` 编译时环境变量未注入，产物中 `import.meta.env.VITE_API_BASE_URL` 变成 `{}.VITE_API_BASE_URL`（未定义）。

### 解决方案
1. 确认正确的项目目录：`d:\Trae CN\trdir\hz-lightfood-miniprogram\mini-app\`。
2. 更新正确目录下的 `.env.development`。
3. 使用 `npm run dev:mp-weixin`（而非 `build:mp-weixin`）编译，确保读取 `.env.development`。
4. **注意**：uni-app 的 watch 模式不会自动检测 `.env` 文件变化，修改 `.env` 后必须停止 dev server 重新启动。

### 验证
- 重新编译后，产物中 `API_BASE_URL = "http://192.168.10.247:3001"` ✅

---

## 2026-08-06 局域网 IP 变化导致真机无法连接（192.168.3.131 → 192.168.10.247）

### 现象
- 手机端真机预览报 `request:fail timeout`，请求 `http://192.168.3.131:3001` 超时。
- 电脑本地 `localhost:3001` 正常。

### 根因
- 电脑 WLAN IP 从 `192.168.3.131` 变为 `192.168.10.247`（路由器分配的 IP 变化）。
- `.env.development` 中仍是旧 IP `192.168.3.131`。

### 解决方案
1. 执行 `Get-NetIPAddress -AddressFamily IPv4` 确认当前 WLAN IP 为 `192.168.10.247`。
2. 更新 `mini-app/.env.development`：
   - `VITE_API_BASE_URL=http://192.168.10.247:3001`
   - `VITE_MINIO_PUBLIC_URL=http://192.168.10.247:9002`
3. 停止并重新运行 `npm run dev:mp-weixin` 编译。
4. 在微信开发者工具中重新编译（Ctrl+B）。

### 验证
- 手机浏览器访问 `http://192.168.10.247:3001/api/restaurants` 返回 JSON ✅
- 微信真机预览成功加载餐厅列表 ✅

---

## 2026-08-06 Windows 防火墙阻止手机访问后端和 MinIO

### 现象
- 电脑本地可访问 `http://192.168.10.247:3001`。
- 手机浏览器无法访问同一地址（超时）。
- `netstat` 显示 3001 和 9002 端口均在 `0.0.0.0` 监听。

### 根因
- Windows 防火墙没有 3001 和 9002 端口的入站规则，阻止了局域网内其他设备的连接。

### 解决方案
以管理员身份运行 PowerShell，添加防火墙规则：
```powershell
New-NetFirewallRule -DisplayName "惠州轻食探店-后端API-3001" -Direction Inbound -Protocol TCP -LocalPort 3001 -Action Allow -Profile Private
New-NetFirewallRule -DisplayName "惠州轻食探店-MinIO-9002" -Direction Inbound -Protocol TCP -LocalPort 9002 -Action Allow -Profile Private
```

### 安全说明
- `-Profile Private` 确保规则只在"专用网络"（家庭 WiFi）下生效，公共 WiFi 下自动关闭。
- 开发完成后应删除规则：
  ```powershell
  Remove-NetFirewallRule -DisplayName "惠州轻食探店-后端API-3001"
  Remove-NetFirewallRule -DisplayName "惠州轻食探店-MinIO-9002"
  ```

### 验证
- 手机浏览器访问后端和 MinIO 均成功 ✅
- 真机预览功能正常 ✅

---

## 2026-07-24 数据完善 + 体验打磨（P1/P2 完成，进入 P3 真机调试）

### 任务背景
- 继续推进「数据完善 + 体验打磨」阶段：
  1. P1 方案 B：收集/生成餐厅封面图并上传至 MinIO，更新数据库 `cover` 字段。
  2. P2：补充餐厅真实坐标（GCJ-02 火星坐标）。
  3. P3：真机调试验证（图片显示、收藏、食记发布、分享海报）。
  4. P4：截取关键页面截图并更新 README.md。
  5. P5（可选）：评估 AI 识菜、微信订阅消息、小程序正式发布可行性。

### 已完成工作
1. **P1 封面图补充**
   - 通过 `server/scripts/upload-restaurant-covers.js` 和 `upload-missing-covers.js` 从 Unsplash 下载真实食物照片，上传至 MinIO。
   - `docs/huizhou-restaurants-seed.json` 中 11 家餐厅的 `cover` 字段已更新为 `http://192.168.3.131:9002/lightfood/restaurant-covers/{id}.jpg`。
   - 执行 `npx prisma db seed` 同步到数据库，保留食记、收藏等关联数据。

2. **P2 坐标更新**
   - 通过 `server/scripts/update-seed-coordinates.py` 批量更新 11 家餐厅经纬度为 GCJ-02 火星坐标，精度到小数点后 6 位。
   - 数据库中 `lat`/`lng` 字段已同步更新。

3. **P4 README 截图占位**
   - 在 `README.md` 新增「页面截图」章节，列出首页、餐厅详情、我的收藏、食记发布、个人中心、成就分享 6 张截图占位。
   - 新增 `docs/screenshots/.gitkeep` 目录，用于存放真机截图。
   - 新增「后续规划（可选高级功能）」章节，评估 AI 识菜、订阅消息、正式发布可行性。

### 启动过程修复
- **现象**：`node dist/src/main` 启动后，3001 端口仅在 IPv6（`::`）监听，`localhost:3001`（IPv4）无法访问。
- **修复**：修改 `server/src/main.ts`，`app.listen(port, host)` 明确指定 `host = process.env.HOST ?? '0.0.0.0'`，重新 build 后启动，现在同时支持 IPv4/IPv6 访问。

### 当前服务状态
- Docker 容器运行中：`hz-lightfood-postgres`（5433）、`hz-lightfood-redis`（6380）、`hz-lightfood-minio`（9002/9003）。
- NestJS 后端已运行：`http://localhost:3001` 可正常响应 `/api/restaurants`。
- 当前电脑局域网 IP：`192.168.3.131`。
- `mini-app/.env.development` 与 `server/.env` 中的 MinIO/后端地址已同步为当前 IP。
- uni-app dev server 已编译完成：`mini-app/dist/dev/mp-weixin` 产物齐全。

### P3 真机调试 checklist
1. 确认手机与电脑连接同一 Wi-Fi，且在同一网段（`192.168.3.x`）。
2. 打开微信开发者工具 → 导入项目 → 选择 `mini-app/dist/dev/mp-weixin`。
3. 点击「真机调试」→ 扫码用微信打开小程序。
4. 按顺序验证：
   - [ ] 首页餐厅列表封面图是否正常显示（LocalImage 下载后渲染）。
   - [ ] 首页「每日轻食灵感」两张卡片是否正常显示封面与文案。
   - [ ] 餐厅详情页顶部封面图、收藏按钮、三档收藏切换是否正常。
   - [ ] 「我的收藏」三档 tab 切换，收藏店铺封面与信息是否正常。
   - [ ] 食记发布页选择照片、评分、提交后跳转与积分/成就提示是否正常。
   - [ ] 餐厅详情页/食记详情页点击右上角分享，分享卡片图片是否正常。
   - [ ] 成就页点击「分享成就」进入海报页，保存海报/转发给朋友是否正常。
5. 若出现图片空白，检查 Console 中 `[LocalImage]` 日志；若 API 无法连接，检查手机浏览器能否打开 `http://192.168.3.131:3001/api/restaurants`。

### P5 可选功能评估结论
| 功能 | 结论 |
|------|------|
| AI 识菜 | 可行，复杂度中。后端已预留 DashScope 配置，新增 `/api/ai/recognize-food` + 前端拍照入口即可。 |
| 微信订阅消息 | 可行，复杂度中。需小程序后台申请模板，后端调用 `subscribeMessage.send`。 |
| 小程序正式发布 | 可行但流程长，复杂度高。需企业/个体户主体、备案域名、HTTPS、公网存储。建议单独里程碑推进。 |

---

## 2026-07-24 手机端真机调试无法连接服务器

### 现象
- 微信开发者工具真机调试/预览时，手机端提示无法连接服务器。
- 电脑端访问 `http://localhost:3001` 正常。

### 排查过程
1. 检查端口监听：
   - `Get-NetTCPConnection -LocalPort 3001` → 仅在 IPv6（`::`）监听，IPv4 未监听。
   - 原因：`app.listen(port)` 在 Windows 某些环境下默认只绑定 IPv6。
2. 检查网络配置文件：
   - `Get-NetConnectionProfile` → WLAN 为 `Public`（公用网络），默认阻止入站连接。
3. 检查防火墙规则：
   - 只有 `NestJS Dev 3001` 规则，缺少 `MinIO Dev 9002` 规则。
4. 检查 MinIO 端口映射：
   - `Get-NetTCPConnection -LocalPort 9002` → 仅在 IPv6 监听。
   - MinIO 容器日志显示内部监听 `127.0.0.1:9000`。
5. 本机用局域网 IP 测试：
   - `http://192.168.3.131:3001/api/restaurants` ✅ 200
   - `http://192.168.3.131:9002/lightfood/restaurant-covers/hz-001.jpg` ✅ 200
   - 结论：服务本身可访问，手机无法访问是因为 Windows「公用网络」阻止入站 + 可能缺少 9002 防火墙规则。

### 已自动修复
1. 修改 `server/src/main.ts`，`app.listen(port, host)` 明确绑定 `0.0.0.0`。
2. 重新 `npm run build` + `node dist/src/main` 启动后端。
3. 修改 `server/docker-compose.yml` 中 MinIO command，增加 `--address ":9000"` 并重启 MinIO 容器。

### 需手动修复（需要管理员权限）
当前 PowerShell 未提升权限，以下命令执行失败，需要用户以管理员身份手动执行：

1. **将 WLAN 网络配置文件改为「专用网络」**：
   ```powershell
   Set-NetConnectionProfile -InterfaceAlias 'WLAN' -NetworkCategory Private
   ```
   如果命令失败（组策略限制），可通过 Windows 设置界面操作：
   `设置 → 网络和 Internet → WLAN → 点击当前 Wi-Fi → 网络配置文件 → 专用网络`。

2. **添加 MinIO 9002 端口防火墙入站规则**：
   ```powershell
   New-NetFirewallRule -DisplayName 'MinIO Dev 9002' -Direction Inbound -Protocol TCP -LocalPort 9002 -Action Allow -Profile Any
   ```

3. **（可选）临时关闭防火墙快速验证**：
   ```powershell
   NetSh Advfirewall set allprofiles state off
   # 验证完成后再打开
   NetSh Advfirewall set allprofiles state on
   ```

### 验证步骤
1. 手机和电脑连接同一 Wi-Fi。
2. 在手机浏览器中访问：
   - `http://192.168.3.131:3001/api/restaurants`
   - `http://192.168.3.131:9002/lightfood/restaurant-covers/hz-001.jpg`
3. 如果两个链接都能打开，说明网络层已通，回到微信开发者工具重新真机调试。
4. 如果浏览器能打开但小程序不行，检查：
   - `mini-app/.env.development` 中的 `VITE_API_BASE_URL` 是否为 `http://192.168.3.131:3001`
   - 微信开发者工具「详情 → 本地设置」是否关闭「不校验合法域名...」（开发测试建议开启）

---

## 2026-07-22 GitHub 仓库推送与任务链接整理

### 背景
- 用户希望把惠州轻食探店小程序项目代码推送到 GitHub，供招聘经理查看。
- 实际推送到了 `https://github.com/dxzxyn/fullstack-projects.git`，但该仓库还包含 RAG、AI 任务平台等其他项目。
- 用户需要整理出与「微信小程序开发」「微信小程序延续」「微信小程序继续延续」「惠州轻食小程序页面分享」相关的 GitHub 链接。

### 关键说明
- GitHub 仓库里没有直接以这些名字命名的「任务」或「标签」。
- 这些名字是我们开发过程中的会话/阶段划分，对应仓库里的**提交记录（commit）**和**文件目录**。
- 下面给出最合理的映射和可直接复制的 GitHub 链接。

### 任务与 GitHub 链接对应表

| 任务名称 | 对应内容 | GitHub 链接 |
|---|---|---|
| 微信小程序开发 | 小程序整体项目目录（uni-app + Vue3 + TS + Pinia + uView Plus） | https://github.com/dxzxyn/fullstack-projects/tree/master/mini-app |
| 微信小程序开发 | 后端服务目录（NestJS + Prisma） | https://github.com/dxzxyn/fullstack-projects/tree/master/server |
| 微信小程序开发 | 项目需求文档与种子数据 | https://github.com/dxzxyn/fullstack-projects/tree/master/docs |
| 微信小程序延续 | 食记发布页 + tabBar 修复（初始核心功能） | https://github.com/dxzxyn/fullstack-projects/commit/6f4cc2d |
| 微信小程序延续 | 每日轻食灵感推荐功能 | https://github.com/dxzxyn/fullstack-projects/commit/41a039e |
| 微信小程序继续延续 | 我的食记页面 + 绿叶积分获取逻辑 | https://github.com/dxzxyn/fullstack-projects/commit/c4019ae |
| 微信小程序继续延续 | 个人中心首页 + 用户档案 API | https://github.com/dxzxyn/fullstack-projects/commit/2eed219 |
| 惠州轻食小程序页面分享 | 成就分享卡片页面（海报 + 微信转发） | https://github.com/dxzxyn/fullstack-projects/blob/master/mini-app/src/pages/mine/achievement-share.vue |
| 惠州轻食小程序页面分享 | 餐厅详情页微信分享（onShareAppMessage） | https://github.com/dxzxyn/fullstack-projects/blob/master/mini-app/src/pages/detail/detail.vue |
| 惠州轻食小程序页面分享 | 食记详情页微信分享 | https://github.com/dxzxyn/fullstack-projects/blob/master/mini-app/src/pages/mine/food-log-detail.vue |
| 方案 A 收尾 | 绿叶积分与成就勋章激励闭环（含分享、商城、排行榜、任务中心） | https://github.com/dxzxyn/fullstack-projects/commit/1ff602b |

### 如何自己在 GitHub 上找到这些链接
1. 打开仓库首页：https://github.com/dxzxyn/fullstack-projects
2. 点击 `mini-app/` 进入小程序源码目录，浏览器地址栏就是「微信小程序开发」的目录链接。
3. 点击上方 **Commits** 标签，可看到所有提交记录，点击任意一条提交标题即可复制该提交的链接。
4. 点击任意文件（如 `mini-app/src/pages/mine/achievement-share.vue`），浏览器地址栏就是该文件的链接。
5. 如果需要把链接发给招聘经理，直接复制浏览器地址栏里的 URL 即可。

### 仓库访问权限
- 当前仓库为 `dxzxyn/fullstack-projects`。
- 建议确认仓库是 **Public（公开）**，否则招聘经理无法访问。
- 检查方式：打开仓库首页 → 右上角 Settings → 左侧 General → 底部 Danger Zone 上方查看 Visibility。

---

## 2026-07-20 实现成就分享卡片（方案 A 第 6 点）

### 任务背景
- 方案 A（绿叶积分与成就勋章激励闭环）继续推进：用户解锁成就后可生成分享卡片/海报，转发给朋友或保存到相册发布朋友圈，形成社交传播。

### 实现方案
1. **后端分享数据接口**
   - `server/src/users/users.service.ts` 新增 `getAchievementShare(userId, code)`：
     - 返回用户头像/昵称、指定成就信息、解锁状态、解锁时间、分享文案。
   - `server/src/users/users.controller.ts` 新增 `GET /api/users/:userId/achievements/:code/share`。

2. **前端分享页面**
   - `mini-app/src/api/achievement-share.ts`：封装分享数据接口及类型。
   - `mini-app/src/pages/mine/achievement-share.vue`：
     - 视觉卡片展示成就图标、名称、描述、用户昵称、解锁日期。
     - 隐藏 canvas（`type="2d"`）用于生成海报图片。
     - 「保存海报」按钮：canvas 绘制后调用 `uni.canvasToTempFilePath` + `uni.saveImageToPhotosAlbum`。
     - 「转发给朋友」按钮：调用 `uni.showShareMenu`，页面注册 `onShareAppMessage` 返回分享标题。
   - `mini-app/src/pages/mine/achievements.vue`：每个已解锁成就卡片新增「分享成就」入口。
   - `mini-app/src/pages.json` 注册 `pages/mine/achievement-share`。

3. **处理 canvas 2D 原生组件覆盖、分享按钮与返回页 404**
   - **问题 1：保存海报后页面无法点击**
     - 根因：微信小程序中 `<canvas type="2d">` 是原生组件，默认渲染在 webview 上层。即使设置 `opacity: 0` 和 `z-index: -1`，它仍会覆盖并拦截页面触控事件，导致保存海报后页面其他按钮无法点击。
     - 修复：优先使用 `wx.createOffscreenCanvas` 创建离屏 canvas，完全脱离 DOM，不占用页面层级。兜底方案才渲染一个 1×1 像素的页面内 canvas，并置于角落。
   - **问题 2：「转发给朋友」无法触发分享**
     - 根因：原实现使用 `uni.showShareMenu` 仅显示右上角分享按钮，不能主动弹出分享对话框；且在微信真机环境中可能触发 worker 文件系统错误。
     - 修复：将「转发给朋友」改为微信小程序官方分享按钮 `<button open-type="share">`，点击后自动触发分享对话框，并使用页面注册的 `onShareAppMessage` 返回分享标题。
   - **问题 3：从分享页返回成就页后 Console 报 404**
     - 根因：`achievements.vue` 在模块顶层调用 `getUserId()` 一次，返回分享页再回来时 `onShow` 触发的 `loadAchievements` 使用了空 userId，导致请求 `/api/users//achievements` 404。
     - 修复：每次 `loadAchievements` 都重新 `getUserId()`，并在 userId 为空时跳过请求，避免空 ID 调用后端。
   - 新增 8 秒超时保护，防止 canvas 查询或绘制挂死导致按钮一直处于「生成中」状态。
   - 新页面加入 `pages.json` 后同样遇到增量编译缓存问题，已按之前方案清理 `dist/dev/mp-weixin` 后完整编译。

### 验证状态
- ✅ 后端 `npm run build` 编译通过。
- ✅ `GET /api/users/:userId/achievements/:code/share` 返回分享数据。
- ✅ 前端 `npm run build:mp-weixin` 编译通过。
- ✅ `dist/dev/mp-weixin/pages/mine/achievement-share.*` 全部生成。
- ⏳ 待电脑端/手机端真机调试确认卡片样式、保存海报、转发分享。

### 涉及文件
- `server/src/users/users.service.ts`
- `server/src/users/users.controller.ts`
- `mini-app/src/api/achievement-share.ts`
- `mini-app/src/pages/mine/achievement-share.vue`
- `mini-app/src/pages/mine/achievements.vue`
- `mini-app/src/pages.json`

---

## 2026-07-20 实现积分任务中心（方案 A 第 5 点）

### 任务背景
- 方案 A（绿叶积分与成就勋章激励闭环）继续推进：上线「绿叶任务墙」，让用户清楚知道积分从哪里来，并引导完成打卡、发食记、提交新店等行为。

### 实现方案
1. **后端任务接口**
   - `server/src/users/users.service.ts` 新增 `getTasks(userId)`：
     - 查询用户今日打卡、健康目标、食记数、收藏数、已审核提交、成就数、连续打卡天数。
     - 返回 7 个任务及其完成状态、进度、奖励积分。
   - `server/src/users/users.controller.ts` 新增 `GET /api/users/tasks?userId=xxx`。

2. **前端任务中心页面**
   - `mini-app/src/api/task.ts`：封装 `getTaskCenter` 接口及类型。
   - `mini-app/src/pages/mine/tasks.vue`：
     - 顶部统计卡片显示已完成任务数。
     - 积分摘要：已获积分 / 待赚积分 / 全部积分。
     - 任务卡片展示图标、名称、描述、进度条、奖励积分、操作按钮。
     - 已完成任务置灰并显示「已完成」。
   - 入口接入：
     - `mini-app/src/pages/mine/mine.vue` 功能菜单新增「积分任务」。
   - `mini-app/src/pages.json` 注册 `pages/mine/tasks`。

3. **处理 Prisma 字段名问题**
   - 任务接口初版使用 `date` 和 `consecutiveDays`，但 `CheckIn` 模型实际字段为 `checkInDate`，且连续天数由业务逻辑计算得出，未在数据库中持久化。
   - 修复：改为查询 `checkInDate` 并在 `UsersService` 内复刻连续天数计算逻辑。

4. **处理增量编译缓存**
   - 新页面加入 `pages.json` 后，运行中的 dev server 增量编译只生成 `tasks.json`，缺少 `.js/.wxml/.wxss`。
   - 解决方案：停止 dev server，删除 `dist/dev/mp-weixin`，重新启动 `npm run dev:mp-weixin` 完整编译。

### 验证状态
- ✅ 后端 `npm run build` 编译通过。
- ✅ `GET /api/users/tasks?userId=xxx` 返回 7 个任务及完成状态。
- ✅ 前端 `npm run build:mp-weixin` 编译通过。
- ✅ `dist/dev/mp-weixin/pages/mine/tasks.*` 全部生成。
- ⏳ 待电脑端/手机端真机调试确认入口、任务状态、进度条、操作按钮跳转。

### 涉及文件
- `server/src/users/users.service.ts`
- `server/src/users/users.controller.ts`
- `mini-app/src/api/task.ts`
- `mini-app/src/pages/mine/tasks.vue`
- `mini-app/src/pages/mine/mine.vue`
- `mini-app/src/pages.json`

---

## 2026-07-20 实现成就排行榜（方案 A 延伸）

### 任务背景
- 方案 A（绿叶积分与成就勋章激励闭环）继续推进：在成就勋章基础上新增排行榜，形成社交激励，让用户看到自己在惠州轻食达人中的排名。

### 实现方案
1. **后端排行榜接口**
   - `server/src/users/users.service.ts` 新增 `getLeaderboard(type, limit, userId)`：
     - 支持 `achievements`（按解锁成就数）和 `points`（按总积分）两种排序维度。
     - 查询所有用户并聚合积分，按指定维度排序后返回前 N 名。
     - 同时根据传入的 `userId` 计算当前用户在全量榜中的真实排名，即使不在 Top N 也能返回。
   - `server/src/users/users.controller.ts` 新增 `GET /api/users/leaderboard?type=xxx&limit=xxx&userId=xxx`.

2. **前端排行榜页面**
   - `mini-app/src/api/leaderboard.ts`：封装 `getLeaderboard` 接口及类型。
   - `mini-app/src/pages/mine/leaderboard.vue`：
     - 顶部「轻食探索榜」标题卡片。
     - 「成就勋章榜」/「绿叶积分榜」切换。
     - 顶部当前用户排名卡片（即使不在 Top 20 也显示真实排名）。
     - Top 20 用户列表，前三名使用金/银/铜色标识；当前用户在列表中出现时高亮并显示「我」标签。
   - 入口接入：
     - `mini-app/src/pages/mine/mine.vue` 功能菜单新增「排行榜」。
     - `mini-app/src/pages/mine/achievements.vue` 顶部新增「轻食探索榜」入口横幅。
   - `mini-app/src/pages.json` 注册 `pages/mine/leaderboard`。

3. **修复排行榜当前用户卡片/高亮缺失问题**
   - **现象**：手机端切换到「绿叶积分榜」后，页面顶部没有「我」的当前排名卡片，列表中也没有「我」的高亮标签。
   - **根因**：排行榜接口只返回 Top 20 用户列表。当前用户的积分/成就数如果未进入前 20，就不会出现在列表中，前端从列表里查找当前用户自然找不到，导致卡片和高亮都未渲染。
   - **解决方案**：
     - 后端 `getLeaderboard` 增加 `userId` 参数，返回 `{ list: TopN[], currentUser: 当前用户全量排名 }`。
     - 前端使用 `currentUser` 独立渲染顶部卡片，并在 Top 20 列表中匹配到当前用户时高亮显示。

4. **处理增量编译缓存**
   - 新页面加入 `pages.json` 后，运行中的 `npm run dev:mp-weixin` 增量编译仅生成了 `leaderboard.json`，未生成 `.js/.wxml/.wxss`。
   - 解决方案：停止 dev server，删除 `dist/dev/mp-weixin` 目录，重新启动 `npm run dev:mp-weixin` 进行完整编译。

### 验证状态
- ✅ 后端 `npm run build` 编译通过。
- ✅ `GET /api/users/leaderboard?type=achievements` 返回按成就数排序的用户列表。
- ✅ `GET /api/users/leaderboard?type=points` 返回按积分排序的用户列表。
- ✅ 前端 `npm run build:mp-weixin` 编译通过。
- ✅ `dist/dev/mp-weixin/pages/mine/leaderboard.*` 全部生成。
- ⏳ 待电脑端/手机端真机调试确认入口、页面样式、标签切换、当前用户高亮。

### 涉及文件
- `server/src/users/users.service.ts`
- `server/src/users/users.controller.ts`
- `mini-app/src/api/leaderboard.ts`
- `mini-app/src/pages/mine/leaderboard.vue`
- `mini-app/src/pages/mine/mine.vue`
- `mini-app/src/pages/mine/achievements.vue`
- `mini-app/src/pages.json`

---

## 2026-07-20 实现绿叶积分商城（方案 A 第 4 点）

### 任务背景
- 方案 A（绿叶积分与成就勋章激励闭环）继续推进：新增积分商城，让用户可用绿叶积分兑换抵扣券、周边、双倍积分卡等奖励。

### 实现方案
1. **数据库迁移**
   - `server/prisma/schema.prisma` 新增 `RedemptionItem`（积分兑换商品）和 `UserRedemption`（用户兑换记录）模型。
   - 在 `User` 模型中添加反向关系 `redemptions UserRedemption[]`。
   - 执行 `npx prisma migrate dev --name add_redemption_tables` 创建数据库表。

2. **后端 RedemptionsModule**
   - `server/src/redemptions/redemptions.module.ts`：模块定义，应用启动时自动初始化默认商品。
   - `server/src/redemptions/redemptions.service.ts`：
     - `seedDefaultItems()`：初始化 5 个默认兑换商品（5元/10元抵扣券、环保餐具、帆布包、双倍积分卡）。
     - `getItems(userId)`：查询可兑换商品及当前用户已兑换数量。
     - `redeemItem(userId, itemId, quantity)`：校验库存、单人限兑、积分余额，事务内扣减库存并写入积分扣减记录。
     - `getMyRedemptions(userId)`：查询用户兑换历史。
   - `server/src/redemptions/redemptions.controller.ts`：
     - `GET /api/redemptions/items?userId=xxx`
     - `POST /api/redemptions/redeem?userId=xxx`
     - `GET /api/redemptions/my?userId=xxx`
   - `server/src/app.module.ts` 注册 `RedemptionsModule`。

3. **前端积分商城页面**
   - `mini-app/src/api/redemption.ts`：封装商品列表、兑换、我的兑换三个接口及类型。
   - `mini-app/src/pages/mine/points-store.vue`：
     - 顶部显示当前绿叶积分。
     - 「积分兑换」与「我的兑换」两个标签页。
     - 商品卡片展示图标、名称、描述、所需积分、库存/限兑状态。
     - 点击「立即兑换」弹出确认框，兑换成功后刷新积分与列表。
   - `mini-app/src/pages/mine/mine.vue`：功能入口新增「积分商城」菜单项。
   - `mini-app/src/pages.json` 注册 `pages/mine/points-store` 页面。

### 验证状态
- ✅ 后端 `npm run build` 编译通过。
- ✅ `GET /api/redemptions/items` 返回默认 5 个商品。
- ✅ 积分不足时 `POST /api/redemptions/redeem` 返回 400 提示。
- ✅ 正常兑换后扣减积分、生成兑换记录。
- ✅ 重复兑换触发单人限兑提示。
- ✅ `GET /api/redemptions/my` 返回兑换历史。
- ✅ 前端 `npm run build:mp-weixin` 编译通过，`npm run dev:mp-weixin` 启动成功。
- ⏳ 待电脑端/手机端真机调试确认页面样式、兑换交互、积分刷新。

### 涉及文件
- `server/prisma/schema.prisma`
- `server/src/app.module.ts`
- `server/src/redemptions/redemptions.module.ts`
- `server/src/redemptions/redemptions.service.ts`
- `server/src/redemptions/redemptions.controller.ts`
- `server/src/redemptions/dto/redeem.dto.ts`
- `mini-app/src/api/redemption.ts`
- `mini-app/src/pages/mine/points-store.vue`
- `mini-app/src/pages/mine/mine.vue`
- `mini-app/src/pages.json`

---

## 2026-07-20 全场景成就解锁弹窗闭环

### 任务背景
- 方案 A（绿叶积分与成就勋章激励闭环）继续推进：把单一场景的成就弹窗扩展到收藏、发布食记、每日打卡等所有用户行为，让激励反馈体验一致。

### 实现方案
1. **后端统一返回完整成就信息**
   - `server/src/favorites/favorites.service.ts`：`addFavorite` 返回 `reward.unlockedAchievements` 从 `string[]` 改为 `{ code, name, description, icon }[]`。
   - `server/src/food-logs/food-logs.service.ts`：`create` 与 `like` 返回的作者奖励均改为完整成就对象数组。
   - `server/src/submissions/submissions.service.ts`：`audit` 已返回完整对象，前端类型补齐为 `SubmissionReward`。
   - 统一通过 `prisma.achievement.findMany({ code: { in: newCodes } })` 查询成就元数据。

2. **前端类型补齐**
   - `mini-app/src/api/favorite.ts` 新增 `UnlockedAchievementInfo` 接口。
   - `mini-app/src/api/food-log.ts` 新增 `UnlockedAchievementInfo` 接口。
   - `mini-app/src/api/submission.ts` 新增 `SubmissionReward` 接口。
   - `mini-app/src/utils/reward.ts` 精简为只显示积分 toast，成就展示交由弹窗组件。

3. **前端页面接入 AchievementUnlockPopup**
   - `mini-app/src/pages/detail/detail.vue`：收藏成功后，若返回成就则弹出。
   - `mini-app/src/pages/foodlog/foodlog.vue`：发布食记成功后，若返回成就则弹出。
   - `mini-app/src/pages/mine/mine.vue`：每日打卡成功后弹出（已有）。

### 验证状态
- ✅ 后端 `npm run build` 编译通过。
- ✅ `POST /api/favorites` 返回完整成就信息（例如 `first_favorite`、`收藏初体验`）。
- ✅ `POST /api/food-logs` 返回完整成就信息（例如 `first_food_log`、`食记新手`）。
- ✅ `POST /api/check-ins` 返回完整成就信息（例如 `set_goal`、`健康起步`）。
- ✅ 前端 `npm run dev:mp-weixin` 重新编译成功。
- ⏳ 待电脑端/手机端真机调试确认各场景弹窗动画、关闭交互及积分 toast 顺序。

### 涉及文件
- `server/src/favorites/favorites.service.ts`
- `server/src/food-logs/food-logs.service.ts`
- `server/src/submissions/submissions.service.ts`
- `mini-app/src/api/favorite.ts`
- `mini-app/src/api/food-log.ts`
- `mini-app/src/api/submission.ts`
- `mini-app/src/utils/reward.ts`
- `mini-app/src/pages/detail/detail.vue`
- `mini-app/src/pages/foodlog/foodlog.vue`
- `mini-app/src/pages/mine/mine.vue`

---

## 2026-07-20 实现成就解锁动效弹窗

### 任务背景
- 方案 A（绿叶积分与成就勋章激励闭环）的收尾体验优化：用户解锁成就时，不再只显示一个 toast，而是弹出一个带放大/发光动画的勋章弹窗。

### 实现方案
1. **新增组件**：`mini-app/src/components/AchievementUnlockPopup.vue`
   - 支持传入多个成就，内部维护队列，依次展示。
   - 弹窗包含勋章图标、成就名称、描述、「收下勋章」按钮。
   - 使用 CSS `@keyframes` 实现勋章放大旋转入场和背景光晕脉冲动画。

2. **后端接口增强**：`server/src/check-ins/check-ins.service.ts`
   - `POST /api/check-ins` 返回的 `reward.unlockedAchievements` 从 `string[]` 改为完整对象数组 `{ code, name, description, icon }`。
   - 通过 `prisma.achievement.findMany` 查询本次新解锁成就的完整信息。

3. **前端集成**：`mini-app/src/pages/mine/mine.vue`
   - 引入 `AchievementUnlockPopup` 组件。
   - 打卡成功后，将 `reward.unlockedAchievements` 赋值给 `pendingAchievements`。
   - 弹窗组件监听 `achievements` 变化，自动弹出展示。

4. **类型更新**：`mini-app/src/api/check-in.ts`
   - 新增 `UnlockedAchievementInfo` 接口。
   - 更新 `CheckInResult.reward.unlockedAchievements` 类型。

### 验证状态
- ✅ 后端 `npm run build` 编译通过，`POST /api/check-ins` 返回完整成就信息。
- ✅ 前端 `npm run dev:mp-weixin` 自动重新编译，`AchievementUnlockPopup` 组件已生成到 `dist/dev/mp-weixin/components/`。
- ⏳ 待电脑端/手机端真机调试确认弹窗动画与关闭交互。

---

## 2026-07-20 清除微信开发者工具缓存后仍显示已打卡

### 现象
- 用户按建议清除微信开发者工具缓存并重新登录后，「我的」页面的「每日轻食打卡」仍显示「今日已打卡」，无法测试首次打卡触发的成就弹窗。

### 根因
- 微信开发者工具清除的是前端本地缓存（storage、openid 等），但**打卡记录存储在后端 PostgreSQL 数据库的 `check_ins` 表中**。
- 只要数据库里存在该用户今天的打卡记录，无论怎么清前端缓存，都会显示已打卡。

### 解决方案
1. **后端新增开发环境重置接口**：`POST /api/check-ins/reset?userId=xxx`
   - 删除该用户今日的 `check_in` 记录。
   - 删除今日因打卡产生的 `point_record` 记录。
   - 仅在非 `production` 环境可用。

2. **前端新增开发环境重置入口**：`mini-app/src/pages/mine/mine.vue`
   - 通过 `process.env.NODE_ENV === 'development'` 判断开发环境。
   - 在打卡卡片标题旁显示橙色「重置」按钮，点击调用 `resetTodayCheckIn`。
   - 重置成功后刷新用户档案，按钮恢复为「+2 积分」状态。

3. **修复顺带发现的语法问题**：
   - `handleUploadAvatar` 的 `try/catch/finally` 原本被编辑时误拆成了独立代码块，导致 Vue SFC 编译报错 `Unexpected token`。
   - 已修正为标准的一行 `} catch (error: any) {` / `} finally {` 写法。

### 涉及文件
- `server/src/check-ins/check-ins.service.ts`
- `server/src/check-ins/check-ins.controller.ts`
- `mini-app/src/api/check-in.ts`
- `mini-app/src/pages/mine/mine.vue`

---

## ⚠️ 每次启动项目前必须检查（置顶）

以下错误反复出现，根本原因多为**电脑局域网 IP 变化**或**防火墙/网络配置未放行端口**。启动项目前请按顺序检查：

1. **确认当前电脑 LAN IP**
   - 打开 PowerShell，执行：`Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -like '192.168*' -or $_.IPAddress -like '10.0*' } | Select-Object InterfaceAlias, IPAddress`
   - 记录 `WLAN` 或当前活动网卡对应的 IPv4 地址（例如 `192.168.2.100`）。

2. **同步更新所有 .env 文件中的 IP**
   - `mini-app/.env.development`：
     - `VITE_API_BASE_URL=http://<当前IP>:3001`
     - `VITE_MINIO_PUBLIC_URL=http://<当前IP>:9002`
   - `server/.env`：
     - `MINIO_PUBLIC_URL=http://<当前IP>:9002`
   - **注意**：修改 `.env` 后必须**重启前端 dev server 和后端 NestJS** 才能生效。

3. **确认 Windows 防火墙放行端口**
   - 需要放行入站端口：`3001`（NestJS 后端）、`9002`（MinIO）。
   - PowerShell 管理员权限执行：
     ```powershell
     New-NetFirewallRule -DisplayName "NestJS Dev 3001" -Direction Inbound -Protocol TCP -LocalPort 3001 -Action Allow -Profile Any
     New-NetFirewallRule -DisplayName "MinIO Dev 9002" -Direction Inbound -Protocol TCP -LocalPort 9002 -Action Allow -Profile Any
     ```

4. **确认手机和电脑在同一 Wi-Fi**
   - 手机设置 → WLAN → 查看 IP，应和电脑在同一网段（如 `192.168.2.x`）。

5. **确认后端监听在所有网卡**
   - NestJS 默认监听 `0.0.0.0:3001`，可以通过 `http://<当前IP>:3001/api/docs` 从本机访问测试。

### 常见错误与快速对应

| 错误现象 | 最可能原因 | 快速修复 |
|---|---|---|
| `net::ERR_CONNECTION_TIMED_OUT` / `net::ERR_CONNECTION_REFUSED` 访问 `192.168.x.x:3001` | 电脑 LAN IP 变了，或手机和电脑不在同一网段 | 重新执行 `ipconfig` / `Get-NetIPAddress`，更新 `.env` 文件 |
| 电脑端开发者工具偶发超时但 localhost 正常 | 开发者工具无法访问 LAN IP，`request.ts` 会回退到 localhost | 正常现象，只要 localhost 请求成功即可 |
| 手机端图片空白 | MinIO URL 仍是旧 IP | 更新 `server/.env` 的 `MINIO_PUBLIC_URL` 并重启后端；必要时更新数据库中旧图片 URL |
| 手机端所有 API 都无法连接 | 防火墙拦截 3001 端口，或网络为「公用网络」 | 添加防火墙规则；将网络改为「专用网络」 |

---

## 2026-07-20 LAN IP 变更导致开发者工具/真机无法连接后端

### 现象
- 电脑端微信开发者工具 Console 报错：
  - `GET http://192.168.2.103:3001/api/check-ins/status?userId=... net::ERR_CONNECTION_TIMED_OUT`
  - `POST http://192.168.2.103:3001/api/check-ins?userId=... net::ERR_CONNECTION_REFUSED`
  - 同时 `GET /api/users/me`、`GET /api/users/.../achievements` 也出现同样错误。
- 手机端真机调试完全无法连接服务器。
- 但直接访问 `http://localhost:3001/api/docs` 正常。

### 根因
- 电脑当前 WLAN IP 已从 `192.168.2.103` 变为 `192.168.2.100`。
- `mini-app/.env.development` 和 `server/.env` 中的 IP 仍是旧地址 `192.168.2.103`，导致请求发送到不存在的 IP。

### 解决方案
1. 执行 `Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -like '192.168*' -or $_.IPAddress -like '10.0*' } | Select-Object InterfaceAlias, IPAddress`，确认当前 WLAN IP 为 `192.168.2.100`。
2. 更新 `mini-app/.env.development`：
   - `VITE_API_BASE_URL=http://192.168.2.100:3001`
   - `VITE_MINIO_PUBLIC_URL=http://192.168.2.100:9002`
3. 更新 `server/.env`：
   - `MINIO_PUBLIC_URL=http://192.168.2.100:9002`
4. 重启后端 NestJS 和前段 uni-app dev server（修改 `.env` 不会热更新）。
5. 检查 Windows 防火墙是否放行 `3001` 和 `9002` 端口；本次检查发现只有 3001 规则，缺少 9002 规则，已记录需在管理员权限下补充。

### 预防措施
- 已置顶「每次启动项目前必须检查」清单，将「确认 LAN IP」列为第一项。
- 建议在每次启动项目前先执行 `ipconfig` 或 `Get-NetIPAddress`，确认 IP 未变后再启动服务。

---

## 2026-07-12 真机预览时食记/头像图片无法显示

### 现象
- 微信开发者工具中图片显示正常。
- 真机调试时，食记列表、食记详情页、个人中心头像等位置图片空白。
- 但点击空白处可以使用 `wx.previewImage` 查看大图。
- 后端返回的图片 URL 已正确配置为 `http://192.168.2.104:9002/...`。
- 手机浏览器可以直接访问该图片 URL。
- 电脑端真机调试 Network 面板中，Img 筛选后看不到任何图片请求。

### 排查过程
1. 确认后端 `MINIO_PUBLIC_URL` 已读取到 `http://192.168.2.104:9002`。
2. 确认手机和电脑在同一 Wi-Fi，且手机浏览器能打开图片 URL。
3. 关闭 Windows 防火墙测试，问题依旧。
4. 在真机 Console 中发现 `<image>` 组件触发 `image error` 事件，但 Network 面板未捕获到对应请求。

### 根因
微信小程序真机环境下，`<image>` 组件不能直接加载 `http://局域网IP:端口` 形式的网络图片。真机调试的 Network 面板不会显示被框架拦截的图片请求，但 `image` 的 `@error` 事件会触发。

### 解决方案
1. 新增 `mini-app/src/components/LocalImage.vue` 组件：
   - 接收网络图片 URL。
   - 使用 `uni.downloadFile` 下载到本地临时文件。
   - 用 `<image>` 组件显示本地临时路径 `wxfile://...`。
2. 新增 `mini-app/src/utils/image.ts`：
   - 提供 `normalizeImageUrl` / `normalizeImageUrls`。
   - 自动将旧数据中的 `http://localhost:9002` 替换为当前配置的 `VITE_MINIO_PUBLIC_URL`。
3. 在 `mini-app/.env.development` 中增加 `VITE_MINIO_PUBLIC_URL=http://192.168.2.104:9002`。
4. 将以下页面中的 `<image>` 替换为 `<LocalImage>`：
   - `pages/foodlog/foodlog.vue`
   - `pages/mine/food-logs.vue`
   - `pages/mine/food-log-detail.vue`
   - `pages/mine/mine.vue`
   - `pages/index/index.vue`
   - `pages/detail/detail.vue`
   - `pages/treasure/treasure.vue`

### 验证状态
- 已确认 `LocalImage` 能成功下载并显示图片（Console 出现 `[LocalImage] download response: 200 wxfile://...`）。
- 2026-07-12 真机调试验证完成，以下页面图片在手机端均正常显示：
  - ✅ 「我的」→「我的食记」`pages/mine/food-logs.vue`
  - ✅ 食记详情 `pages/mine/food-log-detail.vue`
  - ✅ 底部「食记」tab `pages/foodlog/foodlog.vue`
  - ✅ 个人中心 `pages/mine/mine.vue` 头像
- 餐厅封面图因数据库中 `cover` 字段为空，暂无需验证。

### 真机调试 checklist
1. 编译前确认 `mini-app/.env.development` 中的 `VITE_MINIO_PUBLIC_URL` 与电脑当前局域网 IP 一致。
2. 微信开发者工具：删除 `dist/dev/mp-weixin` 后重新编译（避免增量编译缓存导致新页面/组件未更新）。
3. 开启真机调试，按以下顺序检查图片是否正常显示：
   - [ ] 首页 `pages/index/index.vue`：餐厅列表封面图、每日推荐卡片图（数据库暂无 cover，待补充数据后验证）。
   - [ ] 餐厅详情 `pages/detail/detail.vue`：顶部封面图、食记图片（封面图数据库暂无，食记图片 ✅）。
   - [x] 「我的」→「我的食记」`pages/mine/food-logs.vue`：食记列表图片 ✅ 2026-07-12 已验证。
   - [x] 食记详情 `pages/mine/food-log-detail.vue`：食记照片 ✅ 2026-07-12 已验证。
   - [x] 底部「食记」tab `pages/foodlog/foodlog.vue`：我的食记列表图片、发布表单预览 ✅ 2026-07-12 已验证。
   - [ ] 「我的」→「我的收藏」`pages/treasure/treasure.vue`：餐厅封面图（数据库暂无 cover，待补充数据后验证）。
   - [x] 个人中心 `pages/mine/mine.vue`：头像 ✅ 2026-07-12 已验证。
4. 如仍出现空白，查看 Console 中 `LocalImage` 的 `[LocalImage] download success` / `[LocalImage] download fail` 日志，确认是下载失败还是下载成功但 `<image>` 未渲染。
5. 若 `uni.downloadFile` 在真机返回 `fail`，检查：
   - 手机与电脑是否在同一 Wi-Fi；
   - 手机浏览器能否直接打开 `http://<电脑IP>:9002/<bucket>/<图片路径>`；
   - Windows 防火墙是否放行 9002 端口。

---

## 2026-07-12 后端返回的图片 URL 混用 localhost 与局域网 IP

### 现象
- 数据库中部分食记图片 URL 为 `http://localhost:9002/...`，部分为 `http://192.168.2.104:9002/...`。
- 真机无法访问 `localhost` 地址。

### 根因
- 修改 `server/.env` 中的 `MINIO_PUBLIC_URL` 之前上传的图片，URL 已按旧值存入数据库。
- 后端重启后新上传的图片使用了新的局域网 IP URL。

### 解决方案
- 前端通过 `normalizeImageUrl` 在渲染时动态替换 `http://localhost:9002` 为配置的局域网地址，无需修改历史数据库数据。
- 后续如需彻底清理，可执行数据库批量更新：
  ```sql
  UPDATE "FoodLog" SET photos = array_replace(photos, 'http://localhost:9002/', 'http://192.168.2.104:9002/');
  UPDATE "User" SET avatar = replace(avatar, 'http://localhost:9002/', 'http://192.168.2.104:9002/');
  ```

---

## 2026-07-17 真机调试部分图片仍加载失败 + 每日推荐卡片排版异常

### 现象
- 手机端首页「每日轻食灵感」两张卡片高度不一致，有图的卡片正常，无图的卡片塌陷。
- 「今日特惠」有照片，「高分新店」无照片（实际该餐厅 `cover` 字段有 URL，但图片未渲染）。
- 底部「食记」tab 和「我的食记」中，部分食记图片加载失败。
- 个人中心头像位置显示「图片加载失败」。

### 排查过程
1. 检查数据库，发现以下无效/过期图片 URL：
   - `https://example.com/test.jpg`（无效占位 URL）
   - `http://192.168.2.104:9002/...`（电脑 IP 已从 192.168.2.104 变为 192.168.2.100）
2. `normalizeImageUrl` 仅替换 `http://localhost:9002`，未处理历史局域网 IP 变更。
3. 个人中心 `profile.avatar` 存在非空但无效的值，导致 `LocalImage` 进入 error 状态显示「图片加载失败」。
4. 每日推荐卡片使用 `inline-flex`，未设置 `align-items: stretch`，导致两张卡片高度不一致。

### 根因
1. 数据库中存在无效或过期图片 URL。
2. `normalizeImageUrl` 正则范围不足，无法覆盖历史局域网 IP 变更。
3. 头像组件对 `avatar` 字段的有效性判断不足。
4. 每日推荐卡片 Flex 布局未对齐高度。

### 解决方案
1. 修复 `mini-app/src/utils/image.ts`：
   - `normalizeImageUrl` 使用正则 `http://[^/]+:9002` 替换所有指向 MinIO 的地址（包括 localhost 和任意历史局域网 IP）。
2. 修复 `mini-app/src/pages/index/index.vue`：
   - `.daily-card-list` 增加 `align-items: stretch`。
   - `.daily-card` 增加 `display: flex; flex-direction: column;` 保证卡片等高。
3. 修复 `mini-app/src/pages/mine/mine.vue`：
   - 头像 `LocalImage` 增加有效性判断：`v-if="profile?.avatar && profile.avatar.startsWith('http')"`。
4. 清理数据库无效 URL：
   - 将 `https://example.com/test.jpg` 替换为占位图。
   - 将所有 `http://192.168.2.104:9002/...` 替换为 `http://192.168.2.100:9002/...`。

### 验证状态
- 已重新编译小程序，待真机调试验证。

---

## 2026-07-17 每日推荐卡片仍显示用户私人照片且排版不齐

### 现象
- 首页「每日轻食灵感」左侧「今日特惠」显示手掌等用户私人照片。
- 右侧「高分新店」无图片，两张卡片高度不一致。
- 个人中心头像已显示默认 🥗，但用户反馈排版看起来图片占很大位置。

### 根因
1. 餐厅 `cover` 字段复用了食记图片，其中包含用户头像、手掌等私人照片。
2. 每日推荐卡片未设置统一最小高度，有图/无图时高度不一致。
3. 图 2 中的大段文字不是个人中心头像区域，可能是滚动后看到的其他内容或误发的其他页面。

### 解决方案
1. 数据库中把所有餐厅的 `cover` 统一替换为 `https://picsum.photos/400/300?random=N` 横版占位图。
2. `mini-app/src/pages/index/index.vue` 中：
   - `.daily-card` 增加 `min-height: 420rpx` 和 `box-sizing: border-box`。
   - 已保留 `align-items: stretch` 和 flex column 布局。
3. 头像本身只有 120rpx × 120rpx 圆形，样式正常；如仍觉排版异常，需要针对头像区域单独截图。

### 验证状态
- 已重新编译小程序，待真机调试验证。

---

## 2026-07-17 个人中心 user-card 区域空白，头像和昵称不显示

### 现象
- 手机端「我的」页面顶部 user-card 区域只有绿色背景，看不到头像和昵称/ID。
- 用户描述为"头像大到已经装不下"，实际是头像区域内容未渲染。

### 根因
1. `mine.vue` 中头像使用 emoji 🥗 作为占位符，在某些真机环境下 emoji 可能渲染异常或不可见。
2. `profile?.avatar` 的判断在某些数据状态下可能不稳定。
3. `user-card` 没有设置最小高度，内容缺失时区域塌陷。

### 解决方案
1. `mini-app/src/pages/mine/mine.vue` 中：
   - 头像占位符改用 `<image src="/static/logo.png" mode="aspectFit" />`，不再使用 emoji。
   - 增强 `v-if` 判断：`profile?.avatar && typeof profile.avatar === 'string' && profile.avatar.startsWith('http')`。
   - `.user-card` 增加 `min-height: 216rpx` 和 `box-sizing: border-box`。
   - 新增 `.avatar-default` 样式：`width: 80rpx; height: 80rpx;`。
2. `mini-app/src/App.vue` 中：
   - 将 `page` 选择器改为 `page, uni-page-body`，避免组件 wxss 警告。

### 验证状态
- 已重新编译小程序，待真机调试验证。

---

## 2026-07-17 替换个人中心默认头像为周杰伦图片

### 操作内容
1. 用户提供周杰伦图片并保存为 `mini-app/src/static/avatar-default.png`。
2. 修改 `mini-app/src/pages/mine/mine.vue`：
   - 默认头像 `<image>` 的 `src` 从 `/static/logo.png` 改为 `/static/avatar-default.png`。
   - `mode` 从 `aspectFit` 改为 `aspectFill`，让人脸更好地填充圆形头像区域。
3. 重新编译小程序。

### 验证状态
- ✅ 真机调试验证通过：个人中心顶部圆形头像已正常显示周杰伦图片。

---

## 2026-07-17 首页搜索体验优化（搜索历史 + 热门搜索）

### 操作内容
1. 在 `mini-app/src/pages/index/index.vue` 中扩展搜索相关状态：
   - `searchFocused`：控制搜索面板显隐。
   - `searchHistory`：搜索历史列表。
   - `SEARCH_HISTORY_KEY = 'hz_light_food_search_history'`：本地存储键。
   - `HOT_SEARCHS`：热门搜索词常量。
2. 新增搜索历史管理方法：
   - `loadSearchHistory()`：页面加载时从 `uni.getStorageSync` 读取历史。
   - `saveSearchHistory(keywordText)`：搜索时去重并保留最近 10 条写入本地存储。
   - `clearSearchHistory()`：一键清空历史并移除本地存储。
3. 新增搜索交互方法：
   - `onHistoryClick(item)` / `onHotSearchClick(item)`：点击历史/热门标签回填关键词并搜索。
   - `onSearchBlur()`：延迟 150ms 隐藏面板，避免 blur 先触发导致 click 失效。
4. 搜索栏 `input` 增加 `@focus` / `@blur` 事件，聚焦时显示面板。
5. 在搜索栏下方新增搜索面板 UI：
   - 搜索历史：横向换行标签 + 清空按钮。
   - 热门搜索：带排名色标的横向换行标签。
6. 空状态提示保留原有「暂无符合条件的轻食店」+ 清空筛选按钮。

### 验证状态:
- ✅ `npm run build:mp-weixin` 编译通过。
- ✅ 电脑端/手机端验证搜索历史保存、热门搜索回填、清空历史功能均正常。

---

## 2026-07-17 完善「我的收藏」三档体系

### 操作内容
1. 检查 `mini-app/src/pages/detail/detail.vue`：
   - 餐厅详情页已集成「收藏这家」区块，提供宝藏之家 / Pass / 想试试三档按钮。
   - 加载详情时同步调用 `getMyFavorite` 获取当前收藏状态。
   - 点击同一档位取消收藏，点击不同档位切换收藏类型，并显示对应 toast。
2. 检查 `mini-app/src/pages/treasure/treasure.vue`：
   - 顶部 tab 切换三档收藏列表。
   - 列表展示餐厅封面、名称、评分、健康分、地址、价格。
3. 修复 `treasure.vue` 类型导入：
   - `FavoriteRecord` 从 `@/api/favorite` 导入（原从 `@/types/restaurant` 导入导致类型错误）。
4. 核对后端 `server/src/favorites/favorites.service.ts`：
   - 已支持新增、查询、删除收藏，一个餐厅仅保留一种收藏类型。
   - 首次收藏奖励 5 积分并检查成就解锁。

### 验证状态:
- ✅ `npm run build:mp-weixin` 编译通过。
- ✅ 电脑端/手机端验证餐厅详情页收藏切换、取消、收藏页列表刷新均正常。

---

## 2026-07-17 优化餐厅详情页收藏入口

### 操作内容
1. 在 `mini-app/src/pages/detail/detail.vue` 封面右上角新增浮动收藏按钮：
   - 未收藏时显示半透明「收藏」。
   - 已收藏时显示对应档位颜色 + 图标 + 标签（宝藏之家 / Pass / 想试试）。
2. 点击浮动按钮弹出底部「收藏到」选择面板：
   - 展示三个档位选项，当前已选项高亮并带 ✓ 标记。
   - 点击未选项切换收藏类型。
   - 再次点击已选项取消收藏。
   - 面板底部提示「再次点击已选项可取消收藏」。
3. 保留页面底部原有的「收藏这家」三档按钮作为备用入口。
4. 新增状态 `showFavoritePanel` 和方法 `openFavoritePanel` / `closeFavoritePanel`。

### 验证状态:
- ✅ `npm run build:mp-weixin` 编译通过。
- ✅ 电脑端/手机端验证右上角浮动按钮、底部面板、切换/取消收藏交互均正常。

---

## 2026-07-17 食记列表支持点赞

### 操作内容
1. 在 `mini-app/src/pages/mine/food-logs.vue` 中：
   - 引入 `likeFoodLog` / `unlikeFoodLog` API。
   - 新增 `toggleLike` 方法，采用乐观更新：先切换本地 `isLiked` 和 `likeCount`，再调用 API，失败则回滚。
   - 在时间轴食记卡片的点赞区域添加 `@click="toggleLike(log, $event)"`，阻止事件冒泡避免跳转到详情。
   - 已点赞时数字显示红色。
2. 在 `mini-app/src/pages/foodlog/foodlog.vue` 中：
   - 同样引入点赞 API 并新增 `toggleLike` 方法。
   - 在「我的食记」列表每一项底部增加点赞按钮和日期。
   - 阻止事件冒泡，避免触发卡片跳转到餐厅详情。

### 验证状态
- ✅ `npm run build:mp-weixin` 编译通过。
- ✅ 电脑端/手机端验证食记列表点赞、取消点赞、数字变化均正常。

---

## 2026-07-17 电脑端无法连接服务器

### 问题现象
- 微信开发者工具（电脑端）提示「无法连接服务器，请检查 IP/端口或防火墙」。

### 排查过程
1. 检查 Docker 容器：
   - PostgreSQL、Redis、MinIO 均正常运行。
2. 检查端口监听：
   - `Get-NetTCPConnection -LocalPort 3001` 无结果，说明 NestJS 后端未运行。
3. 启动 NestJS 后端：
   - `npm run start:dev` 在 sandbox 中无输出，改用 `node dist/src/main` 成功启动。
   - 启动后 `localhost:3001` 可正常响应 `/api/restaurants`。
4. 验证本机访问：
   - `Invoke-WebRequest http://localhost:3001/api/restaurants` 返回 200 和数据。

### 解决方案
- 后端服务在电脑休眠/项目关闭后停止，需要手动重新启动。
- 在 `server` 目录执行 `node dist/src/main` 启动 NestJS（端口 3001）。

### 验证状态
- ✅ 本机 `localhost:3001` 可访问。
- ✅ 电脑端微信开发者工具重新加载后小程序能正常请求。

---

## 2026-07-18 手机端无法连接服务器（IP 变化）

### 问题现象
- 手机端真机调试提示「无法连接服务器」。
- 微信开发者工具 Console 中出现大量非业务错误（如 `not node js file system`、`backgroundfetch privacy fail`、`recoverTuoguanOptimizeAd error` 等），这些属于开发者工具内部噪音。

### 排查过程
1. 检查电脑当前局域网 IP：
   - `WLAN 192.168.2.104`
2. 检查 `mini-app/.env.development`：
   - 原配置为 `VITE_API_BASE_URL=http://192.168.2.100:3001`，IP 已变化。
3. 后端 `localhost:3001` 本机可访问，但手机无法访问旧 IP `192.168.2.100`。

### 解决方案
- 更新 `mini-app/.env.development` 中的 IP 为当前电脑局域网 IP：
  - `VITE_API_BASE_URL=http://192.168.2.104:3001`
  - `VITE_MINIO_PUBLIC_URL=http://192.168.2.104:9002`
- 重新编译并启动 `npm run dev:mp-weixin`。

### 验证状态
- ✅ 编译通过，dev 服务器已启动。
- ✅ 手机端重新真机调试后可正常连接服务器。

---

## 2026-07-18 完善绿叶积分与成就勋章激励闭环

### 操作内容

**1. 后端积分/成就规则增强**
- 在 `server/prisma/seed.ts` 新增两个成就：
  - `receive_like_10` 小有名气（累计收到 10 个赞）
  - `receive_like_50` 人气食家（累计收到 50 个赞）
- 修改 `server/src/users/users.service.ts`：
  - `checkAndUnlockAchievements` 增加获赞数统计，返回本次新解锁的成就 code 列表。
  - 新增 `getPointRecords` 方法，支持分页查询积分明细。

**2. 后端行为奖励信息返回**
- `server/src/food-logs/food-logs.service.ts`：
  - `create` 返回 `{ foodLog, reward: { points: 10, unlockedAchievements } }`。
  - `like` 返回 `{ success, alreadyLiked, authorReward: { points: 2, unlockedAchievements } }`。
- `server/src/favorites/favorites.service.ts`：
  - `create` 返回 `{ favorite, reward: { points: 0|5, unlockedAchievements } }`。

**3. 新增积分明细接口**
- `server/src/users/users.controller.ts` 新增 `GET /api/users/me/points`。

**4. 前端奖励提示工具**
- 新增 `mini-app/src/utils/reward.ts`：
  - `showRewardToast(reward)` 先显示积分变动 toast，延迟后显示解锁成就名称。

**5. 新增积分明细页面**
- 新增 `mini-app/src/pages/mine/points-detail.vue`：
  - 顶部展示当前总积分与记录总数。
  - 列表展示每条积分变动（收入绿色 +、支出红色 -）。
  - 支持下拉刷新、上拉加载更多。
- 在 `mini-app/src/pages.json` 注册新页面。
- 在 `mini-app/src/pages/mine/mine.vue`：
  - 点击「绿叶积分」卡片跳转积分明细。
  - 积分头部增加「查看全部」入口。

**6. 前端关键行为接入奖励提示**
- `mini-app/src/pages/foodlog/foodlog.vue`：发布食记成功后调用 `showRewardToast`。
- `mini-app/src/pages/detail/detail.vue`：收藏/切换收藏成功后调用 `showRewardToast`。

### 积分规则
| 行为 | 积分 |
|------|------|
| 发布食记 | +10 |
| 收藏餐厅（首次） | +5 |
| 收到点赞 | +2 |
| 设置健康目标（首次） | +5 |
| 删除食记 | -10 |
| 取消点赞 | -2 |

### 验证状态
- ✅ `npx tsc --noEmit`（server）通过。
- ✅ `npx prisma db seed` 成功导入新成就。
- ✅ `npm run build:mp-weixin` 编译通过。
- ✅ 接口测试：发布食记 +10、收藏 +5、积分明细接口返回正确。
- ⏳ 待电脑端/手机端验证发布食记、收藏后的积分与成就提示。

---

## 2026-07-18 成就勋章数据为空/不显示

### 问题现象
- 「我的」→「成就勋章」页面可能显示「还没有成就数据」。
- 后端 `getAchievements` 依赖 `achievements` 表数据，但种子脚本未初始化成就。

### 解决方案
- 在 `server/prisma/seed.ts` 中增加 5 项基础成就数据：
  - `set_goal` 健康起步
  - `first_favorite` 收藏初体验
  - `favorite_10` 收藏达人
  - `first_food_log` 食记新手
  - `food_log_5` 食记达人
- 执行 `npx prisma db seed` 同步到数据库。
- 后端 `users.service.ts` 中的 `checkAndUnlockAchievements` 已根据食记数、收藏数、健康目标自动解锁对应成就。

### 验证状态
- ✅ `npx prisma db seed` 执行成功。
- ✅ `/api/users/{userId}/achievements` 返回成就列表及解锁状态。
- ✅ 前端页面成就列表展示和解锁交互验证正常。

---

## 2026-07-18 个人中心展示绿叶积分和最近动态

### 操作内容
1. 在 `mini-app/src/pages/mine/mine.vue` 中：
   - 新增 `formatDate` 方法用于格式化积分记录日期。
   - 在「我的获赞」卡片后新增「绿叶积分」卡片。
   - 卡片顶部展示总积分和说明文案。
   - 下方展示最近 3 条积分动态：行为描述、积分变化（正数绿色 +、负数红色 -）、日期。
   - 无积分记录时显示引导文案。
2. 添加对应 SCSS 样式，使用绿色渐变背景与个人中心主题一致。

### 验证状态
- ✅ `npm run build:mp-weixin` 编译通过。
- ✅ dev 服务器已自动增量编译。
- ✅ 电脑端/手机端个人中心积分卡片展示验证正常。

---

## 2026-07-18 餐厅详情页食记支持点赞

### 操作内容
1. 在 `mini-app/src/pages/detail/detail.vue` 中：
   - 导入 `likeFoodLog` / `unlikeFoodLog`。
   - 新增 `toggleFoodLogLike` 方法，采用乐观更新（先改本地状态再调接口，失败自动回滚）。
   - 为食记卡片中的点赞区域添加 `@click.stop="toggleFoodLogLike(log)"`，阻止冒泡避免跳转到食记详情。
   - 已点赞时显示红色背景和红色文字。
2. 添加对应 SCSS 样式。

### 验证状态
- ✅ `npm run build:mp-weixin` 编译通过。
- ✅ dev 服务器已自动增量编译。
- ⏳ 待电脑端/手机端验证餐厅详情页食记点赞功能。

---

## 2026-07-17 食记列表点赞按钮在手机端误触发跳转

### 问题现象
- 电脑端微信开发者工具点击食记卡片中的爱心不会跳转。
- 手机端真机调试点击爱心会触发外层卡片点击，跳转到餐厅详情或食记详情。

### 原因
- 之前通过 `event.stopPropagation()` 在方法内部阻止冒泡，但微信小程序真机环境下 `@click` 传入的事件对象与模拟器不一致，`stopPropagation` 不生效。

### 解决方案
- 改用 uni-app 事件修饰符 `@click.stop` 直接阻止冒泡。
- 修改文件：
  - `mini-app/src/pages/foodlog/foodlog.vue`
  - `mini-app/src/pages/mine/food-logs.vue`
- 移除方法中手动调用 `event.stopPropagation()` 的代码。

### 验证状态
- ✅ `npm run build:mp-weixin` 编译通过。
- ⏳ 待手机端真机调试验证点击爱心不再跳转。

---

## 2026-07-18 餐厅详情页与食记详情页支持微信分享

### 操作内容
1. 在 `mini-app/src/pages/detail/detail.vue` 中：
   - 导入 `onShareAppMessage`、`onShareTimeline` 和 `normalizeImageUrl`。
   - 注册 `onShareAppMessage`：分享标题为「餐厅名 · 健康分 xx」，路径为 `/pages/detail/detail?id=xx`，图片优先使用餐厅封面。
   - 注册 `onShareTimeline`：朋友圈分享参数使用 `query: id=xx`。
   - 在封面右上角新增 `open-type="share"` 的分享按钮，样式与收藏按钮保持一致。
2. 在 `mini-app/src/pages/mine/food-log-detail.vue` 中：
   - 导入 `onShareAppMessage`、`onShareTimeline`。
   - 提取 `buildFoodLogShare` 生成分享数据。
   - 注册好友分享和朋友圈分享，标题为「餐厅名 · 食记评级」，图片优先使用食记首张照片。
   - 底部操作栏已存在 `open-type="share"` 分享按钮，无需新增。
3. 分享图片统一经过 `normalizeImageUrl` 处理，避免真机调试时旧 MinIO 地址无法访问。

### 经验教训
- `onShareAppMessage` / `onShareTimeline` 需要在页面 `<script setup>` 中直接调用，封装进外部 composable 再导入调用可能导致 uni-app 编译后无法正确注入页面生命周期，微信开发者工具识别不到分享能力。

### 验证状态
- ✅ `npm run build:mp-weixin` 编译通过。
- ✅ 生成的 `dist/dev/mp-weixin/pages/detail/detail.js` 中已包含 `onShareAppMessage` / `onShareTimeline`。
- ✅ 生成的 `dist/dev/mp-weixin/pages/mine/food-log-detail.js` 中已包含 `onShareAppMessage` / `onShareTimeline`。
- ⏳ 待电脑端/手机端验证分享卡片、跳转及图片显示。

---

## 2026-07-18 分享卡片图片显示为黄色/空白块

### 问题现象
- 分享弹窗中卡片图片区域显示为纯色黄色方块，没有实际封面/Logo。
- 标题、路径、跳转均正常，只有图片异常。

### 排查过程
1. 查看 `mini-app/src/static/logo.png`，发现文件大小仅 70 字节，是一张 1×1 的占位像素图。
2. 检查分享代码：当餐厅无封面或食记无照片时，fallback 到 `/static/logo.png`，导致微信把 1×1 图片放大后显示为纯色块。
3. 进一步确认：直接传网络图片 URL 给 `onShareAppMessage.imageUrl` 时，在真机环境下可能受局域网 IP / 合法域名限制，仍可能加载失败。

### 根因
1. 默认 fallback 图片 `/static/logo.png` 是占位像素图，不是有效的分享封面。
2. 分享时直接使用网络 URL，未做本地预下载，真机下存在加载失败风险。

### 解决方案
1. 生成一张符合微信小程序分享建议比例（约 5:4）的品牌封面图：
   - 保存为 `mini-app/src/static/share-logo.png`（500×400，绿色渐变背景 + 「惠州轻食探店」文案）。
   - 脚本留存在 `mini-app/scripts/gen_share_logo.py`，后续可复用或调整。
2. 修改分享 fallback：将 `/static/logo.png` 全部替换为 `/static/share-logo.png`。
3. 在页面加载完成后预下载分享封面到本地临时路径：
   - `detail.vue` 中 `preloadShareImage(res.cover)`。
   - `food-log-detail.vue` 中 `preloadShareImage(foodLog.value?.photos?.[0])`。
   - 预下载成功则使用本地路径 `res.path`；失败或无图则 fallback 到 `/static/share-logo.png`。
4. `onShareAppMessage` / `onShareTimeline` 直接返回缓存的 `shareImageUrl.value`。

### 涉及文件
- `mini-app/src/static/share-logo.png`（新增）
- `mini-app/scripts/gen_share_logo.py`（新增）
- `mini-app/src/pages/detail/detail.vue`
- `mini-app/src/pages/mine/food-log-detail.vue`

### 验证状态
- ✅ `npm run build:mp-weixin` 编译通过。
- ✅ `dist/dev/mp-weixin/static/share-logo.png` 已生成。
- ✅ 生成的 JS 中 `shareImageUrl` 默认值为 `/static/share-logo.png` 并调用 `uni.getImageInfo` 预下载。
- ✅ 电脑端验证：无图食记分享显示 `share-logo.png` 品牌封面，有封面餐厅分享显示餐厅封面图。
- ⏳ 待手机端真机调试验证分享图片。

---

## 2026-07-19 方案 1：微信小程序登录

### 操作内容
1. 后端新增认证模块：
   - `server/src/auth/dto/weapp-login.dto.ts`：定义登录请求参数（code、nickname、avatar）。
   - `server/src/auth/auth.service.ts`：实现微信登录核心逻辑。
     - 真实环境：调用微信 `jscode2session` 换取 openid。
     - 开发环境：当 `WECHAT_APPID` / `WECHAT_SECRET` 未配置或以 `your-` 开头时，使用 md5(code) 生成模拟 openid。
     - 根据 openid 查询或创建用户，支持更新 nickname/avatar。
   - `server/src/auth/auth.controller.ts`：提供 `POST /api/auth/weapp`。
   - `server/src/auth/auth.module.ts`：注册 AuthModule，导入 HttpModule。
   - `server/src/app.module.ts`：注册 AuthModule。
2. 前端替换本地随机 userId：
   - 新增 `mini-app/src/api/auth.ts`：封装 `weappLogin`。
   - 修改 `mini-app/src/utils/user.ts`：
     - `getUserId()` 改为从 `useUserStore` 读取登录用户 ID。
     - 新增 `ensureWeappLogin(force?)`：调用 `uni.login` 获取 code，请求后端登录接口，保存用户信息到 Pinia（持久化）。
   - 新增 `mini-app/src/pages/login/login.vue`：微信一键登录页。
   - 修改 `mini-app/src/App.vue`：`onLaunch` 时自动调用 `ensureWeappLogin()` 进行静默登录。
   - 修改 `mini-app/src/pages/mine/mine.vue`：未登录时显示登录引导，已登录后展示用户头像/昵称/ID。
   - 修改 `mini-app/src/pages.json`：注册登录页面，并修复末尾多余逗号。

### 开发/测试注意事项
- 未配置真实微信小程序密钥时，后端进入模拟模式，任何 code 都能生成稳定的 mock openid。
- 登录态通过 Pinia + `pinia-plugin-persistedstate` 持久化到本地存储。
- 若自动登录失败（如网络异常），用户可在「我的」页面手动点击「微信登录」重新触发。
- 小程序开发阶段请求后端地址仍为 `mini-app/.env.development` 中配置的局域网 IP；微信开发者工具内失败时会自动回退到 `localhost:3001`。

### 涉及文件
- `server/src/auth/dto/weapp-login.dto.ts`
- `server/src/auth/auth.service.ts`
- `server/src/auth/auth.controller.ts`
- `server/src/auth/auth.module.ts`
- `server/src/app.module.ts`
- `mini-app/src/api/auth.ts`
- `mini-app/src/utils/user.ts`
- `mini-app/src/App.vue`
- `mini-app/src/pages/login/login.vue`
- `mini-app/src/pages/mine/mine.vue`
- `mini-app/src/pages.json`

### 验证状态
- ✅ `POST /api/auth/weapp` 接口返回 `{ user, token: null, isNewUser }`。
- ✅ `npx tsc --noEmit`（server）通过。
- ✅ `npm run dev:mp-weixin` 编译通过。
- ✅ 电脑端（微信开发者工具）wx.login 已成功换取用户 ID（如 `193f8e43-61ce-4505-b0a5-067474903bf9`）。
- ✅ 电脑端（微信开发者工具）与手机端（真机调试）均验证通过：wx.login 自动登录、卡路里目标弹窗取消/保存正常、登录态持久化。

### 调试中出现的问题与修复

#### 1. 微信开发者工具请求后端报 `ERR_CONNECTION_REFUSED`
- **现象**：`GET http://192.168.2.104:3001/api/users/me?userId=...` 报 `net::ERR_CONNECTION_REFUSED`。
- **原因**：`mini-app/.env.development` 中 `VITE_API_BASE_URL` 写死了 LAN IP，而 NestJS 在该 IP 上无法被开发者工具访问（Windows 防火墙/未绑定到该接口）。
- **修复**：电脑端调试时将 `VITE_API_BASE_URL` 改为 `http://localhost:3001`，开发者工具与本机后端同属一台机器，localhost 可直接访问。切换到真机调试时，已将其改回当前 LAN IP `http://192.168.2.103:3001`，并同步更新了 `VITE_MINIO_PUBLIC_URL`。

#### 2.「我的」页面卡路里目标弹窗输入框显示 `false`，取消/保存按钮无反应
- **现象**：点击「目标 1500 kcal」后弹窗输入框显示 `false`；点击取消/保存无响应。
- **原因**：
  - `<input type="number">` 在小程序环境下对非数字初始值可能渲染异常；
  - 弹窗按钮使用 `<button>` 元素，在微信小程序事件系统下偶发点击事件不触发或被父级 `@click.stop` 拦截。
- **修复**：
  - `goalInput` 默认值从 `''` 改为 `'1500'`，`startEditGoal` 中增加类型校验，弹窗 input 改为 `type="digit"`；
  - 弹窗按钮由 `<button>` 改为 `<view>`，并为取消/保存分别绑定 `@click.stop`，避免事件冒泡干扰。

### 修改后的文件
- `mini-app/.env.development`
- `mini-app/src/pages/mine/mine.vue`

### 后续增强：登录时同步微信头像/昵称
- **内容**：
  - `mini-app/src/utils/user.ts` 的 `ensureWeappLogin(force, profile?)` 支持传入 `nickname`/`avatar`；新增 `syncWechatProfile()` 封装 `uni.getUserProfile`。
  - `mini-app/src/pages/login/login.vue` 点击「微信一键登录」时先 `uni.login` 获取 code，再 `uni.getUserProfile` 获取头像/昵称，最后调用后端登录接口；用户拒绝授权头像昵称时仍可继续登录。
  - `mini-app/src/pages/mine/mine.vue` 已登录但缺少头像/昵称时，显示「点击同步微信头像/昵称」入口。
- **涉及文件**：
  - `mini-app/src/utils/user.ts`
  - `mini-app/src/pages/login/login.vue`
  - `mini-app/src/pages/mine/mine.vue`
- **验证状态**：⏳ 待电脑端/手机端验证登录后是否正确显示微信头像和昵称。

### 后续问题：微信头像/昵称同步异常
- **现象 1（电脑端）**：微信开发者工具点击「同步微信头像/昵称」报错 `getUserProfile:fail getUser AvatarInfo fail`，且控制台提示「游客模式」下 `wx.operateWXData` 受限。
  - **原因**：微信开发者工具的游客模式/模拟器不支持 `uni.getUserProfile`，该 API 必须在真机或已登录微信账号的开发者工具环境下由用户点击触发。
  - **结论**：属于开发者工具限制，不影响真机；已优化错误提示。

- **现象 2（手机端）**：同步后头像变成巨大灰影、昵称消失。
  - **原因**：
    - `uni.getUserProfile` 在微信隐私政策升级后，对未完整授权的用户会返回默认灰影头像（`wx.qlogo.cn/.../0`）或空昵称；
    - 头像用 `LocalImage` 组件走 `uni.downloadFile`，微信 CDN 域名未加入小程序下载白名单时失败，且组件内样式导致渲染比例异常；
    - 用 `ensureWeappLogin(true, profile)` 做完整重新登录来更新资料，效率低且会覆盖原有资料。
  - **修复**：
    - 新增/复用 `updateUserProfile` 单独更新昵称/头像，不再走完整登录；
    - 过滤微信默认灰影头像（URL 含 `/0`）和空/`微信用户` 昵称，避免覆盖旧资料；
    - `mine.vue` 中对微信 CDN 头像使用原生 `<image>` 直接渲染，非微信 CDN 才用 `LocalImage`；
    - 统一使用 `displayNickname` / `displayAvatar` 计算属性，简化 profile/userInfo 回退逻辑。
- **涉及文件**：
  - `mini-app/src/utils/user.ts`
  - `mini-app/src/pages/login/login.vue`
  - `mini-app/src/pages/mine/mine.vue`

### 微信开发者工具提示「无法连接服务器」
- **现象**：电脑端微信开发者工具中请求失败，提示无法连接服务器。
- **原因**：`.env.development` 中的 `VITE_API_BASE_URL` 被改为局域网 IP（如 `http://192.168.2.103:3001`）用于真机调试，但微信开发者工具在同一台电脑上运行时访问该 LAN IP 可能因 Windows 防火墙/虚拟网卡等原因失败；虽然 `request.ts` 已实现 devtools 失败回退到 `localhost:3001`，但首次请求仍需等待超时，体验不佳。
- **修复**：将 `mini-app/.env.development` 改回 `http://localhost:3001`，开发工具直接使用本机地址访问后端。
- **涉及文件**：`mini-app/.env.development`
- **注意**：真机调试/预览前必须将该文件改回当前电脑的 LAN IP。

### 手机端真机调试提示「无法连接服务器」
- **现象**：手机端真机调试/预览时请求失败，提示无法连接服务器。
- **常见原因**：
  1. 手机和电脑不在同一 Wi-Fi 或不在同一网段；
  2. Windows 当前网络配置文件为「公用网络」，默认禁止 inbound 连接；
  3. Windows 防火墙未放行 3001（后端）和 9002（MinIO）端口；
  4. 电脑 IP 变化但 `.env.development` 未同步更新。
- **排查步骤**：
  1. 在手机浏览器访问 `http://192.168.2.103:3001/api/restaurants`，如果打不开，说明是网络/防火墙问题，不是小程序问题。
  2. 确认手机和电脑连接同一个 Wi-Fi。
  3. 将 Windows 的 WLAN 网络配置文件改为「专用网络」：设置 → 网络和 Internet → WLAN → 点击当前 Wi-Fi → 网络配置文件 → 专用网络。
  4. 添加 Windows 防火墙入站规则放行 TCP 3001 和 9002 端口，或临时关闭防火墙测试。
  5. 如果仍无法连接，可考虑使用 ngrok/localtunnel 等反向隧道将后端暴露为公网 HTTPS 地址，绕过局域网限制。
- **涉及文件**：`mini-app/.env.development`

### 手机端头像/图片无法显示
- **现象**：手机端「我的」页面头像或餐厅/食记图片显示为空或灰影。
- **原因 1：`server/.env` 中的 `MINIO_PUBLIC_URL` 使用了旧的 LAN IP**
  - 例如 `MINIO_PUBLIC_URL=http://192.168.2.100:9002`，而当前电脑 LAN IP 已变为 `192.168.2.103`。用户上传头像后，数据库中保存的 URL 指向了不可达的 IP，导致图片加载失败。
  - **修复**：将 `server/.env` 中的 `MINIO_PUBLIC_URL` 更新为当前电脑的 LAN IP，重启 NestJS 后端，并批量更新数据库中旧的 MinIO URL。
- **原因 2：微信小程序 `<image>` 组件无法直接加载 `http://IP地址` 图片**
  - 即使开启「不校验合法域名」，真机上的 `<image>` 组件仍可能无法直接渲染 MinIO 的 `http://192.168.2.103:9002/...` 图片地址。
  - **修复**：对 MinIO 图片使用 `uni.downloadFile` 先下载到本地临时路径，再用 `<image>` 显示本地路径。项目中已提供 `LocalImage` 组件封装该逻辑。
- **涉及文件**：`server/.env`、`mini-app/src/pages/mine/mine.vue`
- **注意**：
  - 微信 CDN 头像（`thirdwx.qlogo.cn` / `wx.qlogo.cn`）可直接用原生 `<image>` 渲染。
  - 以后每次电脑 LAN IP 变化，都需要同步更新 `server/.env` 和 `mini-app/.env.development` 中的相关地址。

### 最终方案：放弃 getUserProfile，改用微信官方 chooseAvatar + nickname input
- **原因**：2021 年后微信升级隐私策略，`uni.getUserProfile` 已无法稳定获取用户真实头像和昵称，多数情况下返回默认灰影头像（`wx.qlogo.cn/.../0`）或空/`微信用户` 昵称，无法满足「登录时获取微信头像和昵称」的需求。
- **修复**：
  - 完全移除 `syncWechatProfile()` 和 `ensureWeappLogin` 的 `profile` 参数；
  - `mine.vue` 头像使用 `<button open-type="chooseAvatar" @chooseavatar="onChooseAvatar">`，选择后上传至 MinIO 并保存 URL；
  - `mine.vue` 昵称弹窗 input 改为 `type="nickname"`，点击输入框可自动获取微信昵称；
  - `login.vue` 简化为仅做微信登录，头像/昵称统一到「我的」页面设置；
  - 头像显示统一使用原生 `<image>`，不再经过 `LocalImage`。
- **涉及文件**：
  - `mini-app/src/utils/user.ts`
  - `mini-app/src/pages/login/login.vue`
  - `mini-app/src/pages/mine/mine.vue`
- **验证状态**：⏳ 待手机端真机验证 chooseAvatar 和 nickname input 能正确设置头像/昵称。

---

## 2026-07-19 手机端真机调试头像排版比例异常

### 问题现象
- 手机端真机调试时，点击头像使用「微信头像」上传后，头像能正常显示，但排版比例异常。
- 头像可能出现拉伸、变形、点击区域过大或与右侧用户信息不对齐等情况。

### 根因
1. `mine.vue` 中 `.avatar-wrap` 只设置了 `position: relative` 和 `margin-right`，没有固定宽高与 `overflow: hidden`，容器尺寸依赖子元素撑开。
2. `.avatar` 图片本身设置固定 `120rpx × 120rpx` 并带 `border: 4rpx solid #ffffff`，在微信小程序 `<image>` 组件默认盒模型下，border 会额外占据空间，导致头像实际占用约 `128rpx × 128rpx`，与右侧信息出现微小错位。
3. `button` 组件未设置固定尺寸与 `overflow: hidden`，真机环境下可能保留默认内边距或点击态样式，影响整体排版。
4. 图片比例依赖 `mode="aspectFill"` 裁剪，但容器未强制为正圆，非正方形图片容易在边界处露出圆角外的区域。

### 解决方案
1. 在 `mini-app/src/pages/mine/mine.vue` 中重构头像相关样式：
   - `.avatar-btn`：固定 `120rpx × 120rpx`，去除默认 border/padding/margin，设置 `border-radius: 50%; overflow: hidden`，确保按钮本身就是正圆且不外溢。
   - `.avatar-wrap`：固定 `120rpx × 120rpx`，`border-radius: 50%; overflow: hidden; box-sizing: border-box; border: 4rpx solid #ffffff; background-color: #ffffff`，把边框从图片移到容器，容器总尺寸保持 120rpx。
   - `.avatar`：改为 `width: 100%; height: 100%; border-radius: 0; display: block`，让图片（包括 `<image>` 与 `LocalImage` 内部渲染的 `<image>`）完全填满容器，由容器的圆角进行裁剪。
   - `.avatar-placeholder` / `.avatar-loading`：同样使用 `width: 100%; height: 100%`，相对于容器定位，避免硬编码尺寸导致错位。
2. 保留 `mode="aspectFill"`，确保非正方形头像按原始比例裁剪填充，不变形。
3. 真机调试前删除 `dist/dev/mp-weixin` 并重新编译（如目录被微信开发者工具 `wxfilewatcher` 占用，可直接重启 dev server 覆盖编译，必要时关闭微信开发者工具后再删除缓存目录）。

### 涉及文件
- `mini-app/src/pages/mine/mine.vue`

### 验证状态
- ✅ `npm run build:mp-weixin` 编译通过。
- ✅ 生成的 `dist/dev/mp-weixin/pages/mine/mine.wxss` 中已包含修正后的 `.avatar-btn` / `.avatar-wrap` / `.avatar` 样式。
- ✅ 电脑端预览确认：头像为正圆形，与右侧昵称/ID 垂直居中对齐，无变形或白边外溢。
- ⏳ 待手机端真机调试确认：
  - 点击头像能正常触发 `chooseAvatar`；
  - 切换为微信头像、相册头像后比例均正常。

### 调试中出现的问题
#### 电脑端点击头像报错 `chooseAvatar:fail`
- **现象**：微信开发者工具（模拟器/游客模式）中点击头像按钮，Console 报 `[渲染层错误] [Component] <button>: chooseAvatar:fail`，且 `@chooseavatar` 事件未触发。
- **根因**：微信开发者工具的「游客模式」不支持 `open-type="chooseAvatar"`，该 API 必须在真机环境或已登录微信账号的开发者工具中由用户点击触发。
- **结论**：属于微信官方工具限制，不是代码问题；电脑端仅用于预览布局，头像上传/选择功能需在真机调试中验证。

---

## 2026-07-19 实现每日打卡积分与连续打卡成就

### 任务背景
- 继续方案 A（绿叶积分与成就勋章激励闭环）的第 2 个功能点：每日打卡。
- 目标：让用户每日进入小程序可打卡，获得绿叶积分，连续打卡解锁成就勋章。

### 实现方案
1. **数据库模型**：使用已有的 `check_ins` 表（`user_id`, `check_in_date`, 联合唯一索引）。
2. **后端 API**：
   - `GET /api/check-ins/status?userId=xxx`：查询今日是否已打卡、连续天数、累计天数、今日可获积分。
   - `POST /api/check-ins?userId=xxx`：执行今日打卡，幂等（已打卡直接返回），发放积分并检查成就。
3. **积分规则**：
   - 每日基础打卡 +2 积分；
   - 连续 7 天额外 +10 积分；
   - 连续 30 天额外 +50 积分。
4. **成就规则**：
   - `check_in_3`：连续 3 天解锁「坚持之星」；
   - `check_in_7`：连续 7 天解锁「周周轻食」；
   - `check_in_30`：连续 30 天解锁「月度达人」。
5. **前端展示**：在「我的」页面新增「每日轻食打卡」卡片，显示连续/累计天数，点击一键打卡，打卡后更新积分与成就。

### 涉及文件
- 后端：
  - `server/prisma/schema.prisma`（补充 User → CheckIn 关系）
  - `server/src/app.module.ts`（注册 CheckInsModule）
  - `server/src/check-ins/check-ins.module.ts`（新建）
  - `server/src/check-ins/check-ins.service.ts`（新建）
  - `server/src/check-ins/check-ins.controller.ts`（新建）
  - `server/src/users/users.service.ts`（checkAndUnlockAchievements 增加连续打卡成就判断）
- 前端：
  - `mini-app/src/api/check-in.ts`（新建）
  - `mini-app/src/pages/mine/mine.vue`（新增打卡卡片与交互）

### 验证状态
- ✅ 后端 `npm run build` 编译通过。
- ✅ 后端启动后成功映射 `/api/check-ins` 路由。
- ✅ `GET /api/check-ins/status?userId=xxx` 返回正确的打卡状态。
- ✅ `POST /api/check-ins?userId=xxx` 成功打卡并返回积分与成就奖励。
- ✅ 前端 `npm run dev:mp-weixin` 编译通过，生成包含打卡样式的 `mine.wxss`。
- ⏳ 待电脑端/手机端真机调试确认打卡卡片显示与点击效果。

---

## 2026-07-18 餐厅详情页无图片（cover 为空）

### 问题现象
- 分享功能修复后，用户想测试「有封面的餐厅」分享卡片，但发现所有餐厅详情页都没有图片。
- 后端 `/api/restaurants` 返回的 `cover` 字段全部为 `null`。

### 排查过程
1. 查询数据库 `restaurants` 表，发现 `cover` 字段均为空。
2. 检查 `docs/huizhou-restaurants-seed.json`，发现所有餐厅的 `cover` 都是空字符串。
3. 检查 `server/prisma/seed.ts`，种子脚本原先使用 `deleteMany` 清空餐厅表再导入，存在两个问题：
   - 无法保留历史上传的食记、收藏等关联数据；
   - 清空表后重新导入，导致封面等字段无法通过增量更新补充。

### 根因
种子数据本身缺少餐厅封面图，且种子脚本的「全量重置」策略不适合已有用户数据的开发环境。

### 解决方案
1. 为种子 JSON 中全部 11 家餐厅补充 `cover`：
   - 使用 `https://picsum.photos/seed/{id}/400/300` 作为确定性占位封面，比例为 4:3，与分享卡片 5:4 接近。
   - 脚本 `docs/add-covers.py` 用于批量生成/替换封面字段。
2. 通过 SQL 直接更新现有数据库中的 `cover` 字段（避免重新跑种子导致数据丢失）：
   - SQL 文件：`docs/update-covers.sql`。
   - 执行方式：`Get-Content docs/update-covers.sql | docker exec -i hz-lightfood-postgres psql -U lightfood -d lightfood`。
3. 修改 `server/prisma/seed.ts`：
   - 移除 `prisma.restaurant.deleteMany({})`。
   - 改为仅使用 `upsert` 导入/更新餐厅数据，保护食记、收藏等关联数据。
4. 餐厅详情页本身已使用 `LocalImage` 组件显示网络封面，无需前端改动。

### 涉及文件
- `docs/huizhou-restaurants-seed.json`
- `docs/add-covers.py`（新增）
- `docs/update-covers.sql`（新增）
- `server/prisma/seed.ts`

### 验证状态
- ✅ 数据库 `restaurants` 表 11 条记录均已有 `cover`。
- ✅ `/api/restaurants` 和 `/api/restaurants/:id` 接口返回的 `cover` 已更新为 picsum 图片地址。
- ✅ `npx prisma db seed` 可正常执行，不再清空关联数据。
- ✅ `npm run build:mp-weixin` 编译通过。
- ✅ 电脑端验证：餐厅详情页顶部封面图正常显示，带封面餐厅分享卡片显示餐厅封面。
- ⏳ 待手机端真机调试验证封面与分享。

---

## 2026-07-24 P3 真机调试日志排查与项目临时关闭

### 现象
- 网络层已确认通畅：手机浏览器能打开 `http://192.168.3.131:3001/api/restaurants` 和 MinIO 图片地址。
- 但微信开发者工具「真机调试」模式下，手机端仍提示无法连接服务器。
- 真机调试 Console 中搜索 `[request]`  initially 找不到日志，只看到微信框架内部噪音：
  - `not node js file system!path:/saaa_config.json`
  - `backgroundfetch privacy fail`
  - `recoverTuoguanOptimizeAd error`
  - `no such file or directory, open 'wxfile://...'`

### 排查过程
1. **区分噪音与真实错误**
   - 上述报错均为微信小程序框架/开发者工具内部日志，与业务网络请求无关。
   - 真正需要看的是 `uni.request` 的 `fail` 回调或 Network 面板中的请求状态。

2. **检查 Console 日志过滤**
   - 真机调试 Console 默认可能只显示 Error 级别日志。
   - 用 `console.log` 输出的 `[request]` 日志会被过滤掉，导致误以为没有请求发出。
   - 解决：将日志级别改为 `console.warn`，或手动把 Console 的「Default levels」调到 `Verbose`。

3. **检查 request.ts 的 devtools localhost 回退逻辑**
   - `mini-app/src/api/request.ts` 中有一段 `isDevTools()` 判断，在失败时把 LAN IP 回退到 `localhost:3001`。
   - 该逻辑原本只在 `platform === 'devtools'` 时触发，但真机调试模式下 `getSystemInfoSync().platform` 可能仍返回 `devtools`，导致手机上请求发往 `localhost` 而失败。

4. **检查编译产物**
   - 确认 `mini-app/dist/dev/mp-weixin/api/request.js` 中实际使用的 API base URL 为 `http://192.168.3.131:3001`，URL 配置正确。

### 已做修改
1. **临时禁用 devtools localhost 回退**
   - 文件：`mini-app/src/api/request.ts`
   - 将 `shouldFallback` 判断和回退逻辑注释掉，避免真机调试时误判。

2. **增强请求日志**
   - 在 `isDevTools()` 中输出当前 `platform`。
   - 在 `doRequest` 开始处输出请求方法、完整 URL、重试次数。
   - 在 `fail` 回调中输出完整错误对象。
   - 所有关键日志均使用 `console.warn`，确保在默认 Console 级别下可见。

3. **首页生命周期日志**
   - 文件：`mini-app/src/pages/index/index.vue`
   - 在 `onMounted` 和 `onShow` 中加 `console.warn`，确认页面生命周期是否正常触发。

### 回家后验证步骤
1. 重新打开微信开发者工具，导入 `mini-app/dist/dev/mp-weixin`。
2. 先尝试点击工具栏的 **「预览」** 按钮生成二维码扫码（比「真机调试」对 HTTP 限制更宽松）。
3. 如果仍想用「真机调试」：
   - 确认「详情 → 本地设置」中 **「不校验合法域名...」** 已勾选。
   - 在 Console 顶部把 **「Default levels」** 调到 **Verbose** 或 **All levels**。
4. 扫码后看 Console 中 `[request]` 和 `[index]` 日志：
   - 如果有 `[index] onMounted` → 页面生命周期正常。
   - 如果有 `[request] doRequest: GET http://192.168.3.131:3001/...` → 请求已发出。
   - 如果看到 `[request] fail: ...` → 把完整错误截图发给我。
5. 同时观察 Network 面板，看是否有请求发出以及 HTTP 状态码。

### 涉及文件
- `mini-app/src/api/request.ts`
- `mini-app/src/pages/index/index.vue`
- `Troubleshooting.md`

### 验证状态
- ⏳ 待用户回家后用「预览」或「真机调试」重新验证。

---
