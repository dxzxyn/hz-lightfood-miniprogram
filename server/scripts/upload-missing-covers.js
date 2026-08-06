const fs = require('fs');
const path = require('path');
const axios = require('axios');
const { Client } = require('minio');

const MINIO_CONFIG = {
  endPoint: 'localhost',
  port: 9002,
  useSSL: false,
  accessKey: 'minioadmin',
  secretKey: 'minioadmin123',
};

const BUCKET_NAME = 'lightfood';
const PUBLIC_URL = 'http://192.168.3.131:9002';

// 补充之前下载失败的封面图（hz-008）
const MISSING_COVERS = {
  'hz-008': 'https://images.unsplash.com/photo-1504754524776-8f4f37790ca0?w=800&q=80',
};

const minioClient = new Client(MINIO_CONFIG);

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

  fs.writeFileSync(seedPath, JSON.stringify(data, null, 4), 'utf-8');
  console.log(`\nseed.json 封面字段已更新：${seedPath}`);
}

async function main() {
  const projectRoot = path.join(__dirname, '..', '..');
  const coversDir = path.join(projectRoot, 'docs', 'restaurant-covers');

  if (!fs.existsSync(coversDir)) {
    fs.mkdirSync(coversDir, { recursive: true });
  }

  const coverMap = {};

  for (const [id, url] of Object.entries(MISSING_COVERS)) {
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
  console.log('\n缺失封面图补充完成 ✅');
}

main().catch((error) => {
  console.error('脚本执行失败 ❌', error);
  process.exit(1);
});
