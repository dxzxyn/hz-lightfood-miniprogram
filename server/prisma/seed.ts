import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

async function main() {
  const seedPath = path.join(__dirname, '..', '..', 'docs', 'huizhou-restaurants-seed.json');
  const raw = fs.readFileSync(seedPath, 'utf-8');
  const data = JSON.parse(raw);

  const restaurants = data.restaurants || [];

  // 使用 upsert 导入/更新餐厅数据，避免清空表导致关联的食记、收藏等数据丢失
  console.log(`开始导入/更新 ${restaurants.length} 家惠州种子餐厅数据...`);

  for (const item of restaurants) {
    await prisma.restaurant.upsert({
      where: { id: item.id },
      update: {
        name: item.name,
        district: item.district,
        address: item.address,
        type: item.type,
        tags: item.tags || [],
        signatureDishes: item.signatureDishes || [],
        priceMin: item.priceRange?.min ?? 0,
        priceMax: item.priceRange?.max ?? 0,
        rating: item.rating ?? 0,
        healthScore: item.healthScore ?? 0,
        isVerified: item.isVerified ?? false,
        status: item.status ?? '待验证',
        cover: item.cover || null,
        lat: item.lat ?? null,
        lng: item.lng ?? null,
        description: item.description || null,
        specialOffer: item.specialOffer || null,
        specialOfferEnd: item.specialOfferEnd ? new Date(item.specialOfferEnd) : null,
        createdAt: item.createdAt ? new Date(item.createdAt) : undefined,
      },
      create: {
        id: item.id,
        name: item.name,
        district: item.district,
        address: item.address,
        type: item.type,
        tags: item.tags || [],
        signatureDishes: item.signatureDishes || [],
        priceMin: item.priceRange?.min ?? 0,
        priceMax: item.priceRange?.max ?? 0,
        rating: item.rating ?? 0,
        healthScore: item.healthScore ?? 0,
        isVerified: item.isVerified ?? false,
        status: item.status ?? '待验证',
        cover: item.cover || null,
        lat: item.lat ?? null,
        lng: item.lng ?? null,
        description: item.description || null,
        specialOffer: item.specialOffer || null,
        specialOfferEnd: item.specialOfferEnd ? new Date(item.specialOfferEnd) : null,
        createdAt: item.createdAt ? new Date(item.createdAt) : undefined,
      },
    });
  }

  console.log('种子数据导入完成 ✅');

  // 初始化成就数据
  const achievements = [
    {
      code: 'set_goal',
      name: '健康起步',
      description: '完成首次健康目标设置',
      icon: '🎯',
      condition: '设置每日卡路里目标',
    },
    {
      code: 'first_favorite',
      name: '收藏初体验',
      description: '收藏第一家轻食店',
      icon: '⭐',
      condition: '收藏 1 家餐厅',
    },
    {
      code: 'favorite_10',
      name: '收藏达人',
      description: '累计收藏 10 家轻食店',
      icon: '🏆',
      condition: '收藏 10 家餐厅',
    },
    {
      code: 'first_food_log',
      name: '食记新手',
      description: '发布第一条食记',
      icon: '📝',
      condition: '发布 1 条食记',
    },
    {
      code: 'food_log_5',
      name: '食记达人',
      description: '累计发布 5 条食记',
      icon: '📸',
      condition: '发布 5 条食记',
    },
    {
      code: 'receive_like_10',
      name: '小有名气',
      description: '累计收到 10 个赞',
      icon: '🔥',
      condition: '收到 10 个赞',
    },
    {
      code: 'receive_like_50',
      name: '人气食家',
      description: '累计收到 50 个赞',
      icon: '💎',
      condition: '收到 50 个赞',
    },
  ];

  for (const item of achievements) {
    await prisma.achievement.upsert({
      where: { code: item.code },
      update: item,
      create: item,
    });
  }

  console.log('成就数据初始化完成 ✅');
}

main()
  .catch((e) => {
    console.error('种子数据导入失败 ❌', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
