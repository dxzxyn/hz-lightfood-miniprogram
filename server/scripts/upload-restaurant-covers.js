const fs = require('fs');
const path = require('path');
const axios = require('axios');
const { Client } = require('minio');

// MinIO 配置（与 server/.env 保持一致）
const MINIO_CONFIG = {
  endPoint: 'localhost',
  port: 9002,
  useSSL: false,
  accessKey: 'minioadmin',
  secretKey: 'minioadmin123',
};

const BUCKET_NAME = 'lightfood';
const PUBLIC_URL = 'http://192.168.3.131:9002';

// 11 张 Unsplash 免费食物/轻食图片（真实照片，非占位图）
const COVER_IMAGES = {
  'hz-001': 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=800&q=80',
  'hz-002': 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800&q=80',
  'hz-003': 'https://images.unsplash.com/photo-1490645935967-10de6ba17061?w=800&q=80',
  'hz-004': 'https://images.unsplash.com/photo-1543339308-43e59d6b73a6?w=800&q=80',
  'hz-005': 'https://images.unsplash.com/photo-1505253716362-afaea1d3d1af?w=800&q=80',
  'hz-006': 'https://images.unsplash.com/photo-1511690656952-34342d5c2899?w=800&q=80',
  'hz-007': 'https://images.unsplash.com/photo-1498837167922-ddd27525d352?w=800&q=80',
  'hz-008': 'https://images.unsplash.com/photo-1525351484163-7529414395d8?w=800&q=80',
  'hz-009': 'https://images.unsplash.com/photo-1511690743698-d9d85f2fbf38?w=800&q=80',
  'hz-010': 'https://images.unsplash.com/photo-1505576399279-565b52d4ac71?w=800&q=80',
  'hz-011': 'https://images.unsplash.com/photo-1493770348161-369560ae357d?w=800&q=80',
};

const minioClient = new Client(MINIO_CONFIG);

async function ensureBucket() {
  const exists = await minioClient.bucketExists(BUCKET_NAME);
  if (!exists) {
    await minioClient.makeBucket(BUCKET_NAME, 'us-east-1');
    console.log(`Bucket ${BUCKET_NAME} 创建成功`);
  } else {
    console.log(`Bucket ${BUCKET_NAME} 已存在`);
  }

  // 设置 bucket 公开可读（便于小程序直接访问图片 URL）
  const policy = {
    Version: '2012-10-17',
    Statement: [
      {
        Effect: 'Allow',
        Principal: { AWS: ['*'] },
        Action: ['s3:GetObject'],
        Resource: [`arn:aws:s3:::${BUCKET_NAME}/*`],
      },
    ],
  };
  await minioClient.setBucketPolicy(BUCKET_NAME, JSON.stringify(policy));
  console.log(`Bucket ${BUCKET_NAME} 已设置公开读取策略`);
}

async function downloadImage(url, destPath) {
  const response = await axios({
    method: 'GET',
    url,
    responseType: 'stream',
    timeout: 30000,
  });

  return new Promise((resolve, reject) => {
    const writer = fs.createWriteStream(destPath);
    response.data.pipe(writer);
    writer.on('finish', resolve);
    writer.on('error', reject);
  });
}

async function uploadToMinio(filePath, objectName) {
  await minioClient.fPutObject(BUCKET_NAME, objectName, filePath, {
    'Content-Type': 'image/jpeg',
  });
}

async function updateSeedJson(coverMap) {
  const projectRoot = path.join(__dirname, '..', '..');
  const seedPath = path.join(projectRoot, 'docs', 'huizhou-restaurants-seed.json');
  const data = JSON.parse(fs.readFileSync(seedPath, 'utf-8'));

  for (const restaurant of data.restaurants) {
    if (coverMap[restaurant.id]) {
      const oldCover = restaurant.cover;
      restaurant.cover = coverMap[restaurant.id];
      console.log(`[${restaurant.id}] ${restaurant.name}: ${oldCover} -> ${restaurant.cover}`);
    }
  }

  data.meta.updateDate = '2026-07-24';
  data.meta.coverSource = 'Unsplash 真实轻食/食物照片，经 MinIO 本地化存储';
  data.meta.coverNote = '封面图已替换为真实食物照片并上传至 MinIO，避免外部图床失效导致小程序图片加载异常。';

  fs.writeFileSync(seedPath, JSON.stringify(data, null, 4), 'utf-8');
  console.log(`\nseed.json 封面字段已更新：${seedPath}`);
}

async function main() {
  const projectRoot = path.join(__dirname, '..', '..');
  const coversDir = path.join(projectRoot, 'docs', 'restaurant-covers');

  if (!fs.existsSync(coversDir)) {
    fs.mkdirSync(coversDir, { recursive: true });
  }

  await ensureBucket();

  const coverMap = {};

  for (const [id, url] of Object.entries(COVER_IMAGES)) {
    const fileName = `${id}.jpg`;
    const filePath = path.join(coversDir, fileName);
    const objectName = `restaurant-covers/${fileName}`;

    try {
      console.log(`正在下载 ${id} 封面图...`);
      await downloadImage(url, filePath);
      console.log(`已下载到 ${filePath}`);

      console.log(`正在上传到 MinIO: ${objectName}`);
      await uploadToMinio(filePath, objectName);

      coverMap[id] = `${PUBLIC_URL}/${BUCKET_NAME}/${objectName}`;
      console.log(`上传完成：${coverMap[id]}\n`);
    } catch (error) {
      console.error(`[${id}] 处理失败：`, error.message);
    }
  }

  await updateSeedJson(coverMap);
  console.log('\n所有封面图处理完成 ✅');
  console.log('下一步：运行 npx prisma db seed 同步到数据库');
}

main().catch((error) => {
  console.error('脚本执行失败 ❌', error);
  process.exit(1);
});
