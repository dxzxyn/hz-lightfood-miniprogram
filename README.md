# 惠州轻食探店小程序

> 面向惠州本地用户的轻食餐厅探索微信小程序，覆盖餐厅浏览、健康标签、食记社区、收藏体系、每日打卡、绿叶积分与成就勋章等完整功能闭环。

---

## 项目简介

本项目是一个以 **广东省惠州市** 为地域落点的轻食探店小程序。核心目标是为关注健康饮食的用户提供真实、可筛选的轻食店铺信息，并通过食记、打卡、积分、成就等机制形成轻量化的社区激励闭环。

---

## 技术栈

| 层级 | 技术 |
|------|------|
| 小程序端 | uni-app + Vue3 + TypeScript + Pinia + uView Plus |
| 后端 API | NestJS + TypeScript |
| 数据库 | PostgreSQL + Prisma ORM |
| 缓存 / 队列 | Redis + BullMQ |
| 对象存储 | MinIO |
| AI 能力 | Alibaba Cloud DashScope（qwen3.7-plus，预留） |
| 容器化 | Docker + Docker Compose |

---

## 核心功能

- **微信登录与用户信息同步**：支持静默登录，头像/昵称通过官方组件获取。
- **餐厅探索**：列表、搜索、筛选、健康标签体系（低热量 / 中等 / 高热量）。
- **餐厅详情**：封面、评分、健康分、地址导航、收藏、食记展示。
- **食记社区**：发布食记、评分（惊艳之作 / 值得一试 / 中规中矩 / 避雷勿入）、点赞。
- **三档收藏体系**：宝藏之家 / Pass / 想试试。
- **每日打卡**：打卡积分、连续打卡统计与成就解锁。
- **绿叶积分系统**：积分获取、积分明细、积分商城兑换。
- **成就勋章系统**：多维度成就解锁 + 全场景解锁弹窗动画。
- **成就排行榜**：成就榜 / 积分榜 Top N 与当前用户排名。
- **成就分享卡片**：离屏 Canvas 生成海报 + 微信好友/朋友圈分享。
- **每日轻食灵感**：每日推荐 1 家特惠店 + 1 家高分新店。

---

## 项目结构

```
.
├── mini-app/              # 微信小程序源码
│   ├── src/
│   │   ├── api/           # 接口封装
│   │   ├── components/    # 公共组件
│   │   ├── pages/         # 页面
│   │   ├── static/        # 静态资源
│   │   ├── store/         # Pinia 状态管理
│   │   ├── utils/         # 工具函数
│   │   ├── App.vue
│   │   ├── main.ts
│   │   ├── manifest.json
│   │   ├── pages.json
│   │   └── uni.scss
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── server/                # NestJS 后端服务
│   ├── prisma/            # 数据模型、迁移、种子脚本
│   ├── src/               # 业务模块
│   ├── docker-compose.yml # 本地基础设施（PostgreSQL/Redis/MinIO）
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   └── nest-cli.json
├── docs/                  # 项目文档与种子数据
│   ├── light-food-explorer-requirements.md
│   ├── huizhou-restaurants-seed.json
│   └── ...
└── Troubleshooting.md     # 问题排查与解决方案记录
```

---

## 快速启动

### 1. 启动本地基础设施

```powershell
cd server
docker compose up -d
```

将启动 PostgreSQL（端口 5433）、Redis（端口 6380）、MinIO（端口 9002/9003）。

### 2. 配置后端环境变量

```powershell
cd server
copy .env.example .env
# 根据实际情况修改 .env 中的数据库、Redis、MinIO 连接信息
```

### 3. 初始化数据库

```powershell
cd server
npx prisma generate
npx prisma migrate dev
npx prisma db seed
```

### 4. 启动后端服务

```powershell
cd server
npm install
npm run start:dev
```

后端默认运行在 http://localhost:3001。

### 5. 启动小程序开发服务

```powershell
cd mini-app
npm install
npm run dev:mp-weixin
```

然后使用 **微信开发者工具** 导入 `mini-app/dist/dev/mp-weixin` 目录。

---

## 环境变量说明

### 后端 `server/.env`

| 变量 | 说明 |
|------|------|
| `DATABASE_URL` | PostgreSQL 连接字符串 |
| `REDIS_HOST` / `REDIS_PORT` | Redis 连接信息 |
| `MINIO_*` | MinIO 对象存储配置 |
| `WECHAT_APPID` / `WECHAT_SECRET` | 微信小程序登录凭证（开发测试可留空） |
| `DASHSCOPE_API_KEY` | 阿里云 DashScope API Key（预留） |

### 前端 `mini-app/.env.development`

| 变量 | 说明 |
|------|------|
| `VITE_API_BASE_URL` | 后端 API 地址 |
| `VITE_MINIO_PUBLIC_URL` | MinIO 公网访问地址 |

> 真机调试时必须将 `localhost` 替换为当前电脑的局域网 IP。

---

## 后端 API 概览

| 模块 | 前缀 | 说明 |
|------|------|------|
| 认证 | `/api/auth` | 微信小程序登录 |
| 餐厅 | `/api/restaurants` | 餐厅列表、详情、搜索、筛选 |
| 食记 | `/api/food-logs` | 食记发布、列表、点赞 |
| 收藏 | `/api/favorites` | 三档收藏体系 |
| 打卡 | `/api/check-ins` | 每日打卡、连续天数 |
| 用户 | `/api/users` | 用户档案、积分、成就、排行榜 |
| 积分商城 | `/api/redemptions` | 商品列表、兑换、历史 |
| 上传 | `/api/upload` | 图片上传至 MinIO |

详细接口定义请参考 `server/src/` 各模块的 Controller 文件。

---

## 页面截图

> 以下为小程序关键页面截图，便于快速了解产品形态。截图由真机调试截取，存放在 `docs/screenshots/` 目录下。

| 页面 | 截图 | 说明 |
|------|------|------|
| 首页 | ![首页](./docs/screenshots/home.png) | 餐厅列表、搜索筛选、每日轻食灵感推荐 |
| 餐厅详情 | ![餐厅详情](./docs/screenshots/restaurant-detail.png) | 封面图、健康标签、收藏、食记列表 |
| 我的收藏 | ![我的收藏](./docs/screenshots/favorites.png) | 宝藏之家 / Pass / 想试试 三档收藏 |
| 食记发布 | ![食记发布](./docs/screenshots/fodd-log-create.png) | 评分、照片上传、日记风格笔记 |
| 个人中心 | ![个人中心](./docs/screenshots/mine.png) | 打卡、积分、成就、排行榜入口 |

---

## 后续规划（可选高级功能）

| 功能 | 可行性 | 复杂度 | 备注 |
|------|--------|--------|------|
| **AI 识菜** | 可行 | 中 | 后端已预留 DashScope（qwen3.7-plus）配置，可接入多模态图片识别，上传菜品照片后返回热量/营养估算。需新增 `/api/ai/recognize-food` 接口与前端拍照/相册选择入口。 |
| **微信订阅消息** | 可行 | 中 | 需在微信小程序后台申请订阅消息模板（如「每日打卡提醒」「附近新店推荐」），后端调用微信 `subscribeMessage.send`，前端在触发场景调用 `wx.requestSubscribeMessage`。 |
| **小程序正式发布** | 可行但流程较长 | 高 | 需要：企业/个体户主体小程序账号、已备案域名、HTTPS 后端、MinIO 或 OSS 公网存储、微信审核材料。建议作为项目成熟后的独立里程碑推进。 |

---

## 说明

- 本项目为个人学习与实战作品，默认不包含真实的环境变量与密钥。
- 惠州本地餐厅数据基于公开信息整理，后续可通过用户/商家共建机制持续补充。
- 更多问题排查记录请查看 [Troubleshooting.md](./Troubleshooting.md)。
