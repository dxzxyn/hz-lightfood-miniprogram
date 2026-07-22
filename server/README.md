# 惠州轻食探店 - 后端服务

## 技术栈

- NestJS + TypeScript
- Prisma + PostgreSQL
- BullMQ + Redis
- MinIO（对象存储）
- 阿里云 DashScope qwen3.7-plus

## 环境要求

- Node.js 18+
- Docker Desktop（用于本地运行 PostgreSQL、Redis、MinIO）

## 本地启动步骤

### 1. 启动基础设施

确保 Docker Desktop 已运行，然后执行：

```bash
docker-compose up -d
```

这会启动：
- PostgreSQL: `localhost:5432`
- Redis: `localhost:6379`
- MinIO API: `localhost:9000`
- MinIO Console: `localhost:9001`

### 2. 配置环境变量

复制 `.env` 文件并根据实际情况修改：

```bash
# 已提供 .env 文件，按需修改以下关键配置：
# - DASHSCOPE_API_KEY
# - WECHAT_APPID / WECHAT_SECRET
# - JWT_SECRET
```

### 3. 生成 Prisma Client

```bash
npx prisma generate
```

### 4. 运行数据库迁移

```bash
npx prisma migrate dev --name init
```

### 5. 启动开发服务器

```bash
npm run start:dev
```

服务启动后：
- API 地址：http://localhost:3001
- Swagger 文档：http://localhost:3001/api/docs

## 常用命令

```bash
# 数据库迁移
npx prisma migrate dev --name xxx

# 查看数据库
npx prisma studio

# 编译
npm run build

# 运行测试
npm run test
```
