/**
 * 更新惠州轻食店种子数据的经纬度坐标
 *
 * 坐标来源：
 * - 主要商场/地标：通过公开网络搜索获取（POI86、likuso、bigemap 等）
 * - 独立门店/地址不详店铺：使用所在区域中心点 + 随机偏移估算
 *
 * 注意：
 * - 部分坐标为近似值，真实开店位置需后续人工核实
 * - 同一商圈内多个店铺做了小幅偏移，避免地图上完全重叠
 */

const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const seedPath = path.join(__dirname, '..', '..', 'docs', 'huizhou-restaurants-seed.json');

// 已搜索到的主要地标/商场坐标（GCJ-02/近似 WGS-84）
const landmarkCoords = {
  江北丽日购物广场: { lng: 114.411579, lat: 23.107788 },
  佳兆业广场: { lng: 114.418906, lat: 23.116099 },
  港惠新天地: { lng: 114.416079, lat: 23.067476 },
  汇乐城商场: { lng: 114.440, lat: 23.100 },
  天益城: { lng: 114.324623, lat: 23.003590 },
  大亚湾万达广场: { lng: 114.479485, lat: 22.754928 },
  华都广场: { lng: 114.478, lat: 22.798 },
  博罗天虹: { lng: 114.30, lat: 23.18 },
  惠东天虹: { lng: 114.714729, lat: 22.975105 },
};

// 区域中心点坐标（用于无法精确搜索的店铺）
const districtCenters = {
  惠城区: { lng: 114.415, lat: 23.080 },
  惠阳区: { lng: 114.464, lat: 22.792 },
  大亚湾区: { lng: 114.480, lat: 22.760 },
  仲恺区: { lng: 114.330, lat: 23.010 },
  博罗县: { lng: 114.290, lat: 23.170 },
  惠东县: { lng: 114.720, lat: 22.970 },
  惠州市: { lng: 114.400, lat: 23.090 },
};

// 为每个商圈生成不重复的小偏移，避免店铺完全重叠
const offsetMap = {};
function getOffset(key) {
  if (!offsetMap[key]) offsetMap[key] = 0;
  offsetMap[key] += 1;
  const index = offsetMap[key];
  // 螺旋式偏移，约 100-500 米
  const angle = index * 0.7;
  const radius = 0.002 + (index % 3) * 0.0015;
  return {
    lng: Math.cos(angle) * radius,
    lat: Math.sin(angle) * radius,
  };
}

// 每个店铺的坐标映射
const coordinateMap = {
  'hz-001': landmarkCoords['江北丽日购物广场'],
  'hz-002': { ...districtCenters['惠城区'], ...getOffset('惠城区-下埔') },
  'hz-003': { ...districtCenters['惠城区'], ...getOffset('惠城区-麦地河南岸') },
  'hz-004': { ...districtCenters['惠城区'], ...getOffset('惠城区-河南岸') },
  'hz-005': { ...districtCenters['仲恺区'], ...getOffset('仲恺区') },
  'hz-006': { ...districtCenters['惠城区'], ...getOffset('惠城区-江北') },
  'hz-007': { ...districtCenters['惠城区'], ...getOffset('惠城区-数码街') },
  'hz-008': landmarkCoords['佳兆业广场'],
  'hz-009': landmarkCoords['港惠新天地'],
  'hz-010': landmarkCoords['汇乐城商场'],
  'hz-011': { ...districtCenters['惠阳区'], ...getOffset('惠阳区淡水') },
  'hz-012': { ...districtCenters['惠阳区'], ...getOffset('惠阳区淡水') },
  'hz-013': { ...districtCenters['惠阳区'], ...getOffset('惠阳区淡水') },
  'hz-014': landmarkCoords['华都广场'],
  'hz-015': landmarkCoords['大亚湾万达广场'],
  'hz-016': { ...districtCenters['大亚湾区'], ...getOffset('大亚湾区') },
  'hz-017': landmarkCoords['天益城'],
  'hz-018': landmarkCoords['博罗天虹'],
  'hz-019': { ...districtCenters['博罗县'], ...getOffset('博罗石湾') },
  'hz-020': { ...districtCenters['博罗县'], ...getOffset('博罗县城') },
  'hz-021': landmarkCoords['惠东天虹'],
  'hz-022': { ...districtCenters['惠东县'], ...getOffset('惠东平山') },
  'hz-023': districtCenters['惠州市'],
  'hz-024': { lng: 114.470, lat: 23.100 },
  'hz-025': { lng: 113.940, lat: 23.270 },
  'hz-026': { lng: 114.300, lat: 23.360 },
  'hz-027': { ...districtCenters['惠城区'], ...getOffset('惠城区-江北') },
  'hz-028': { ...districtCenters['仲恺区'], ...getOffset('仲恺区') },
  'hz-029': { lng: 114.520, lat: 22.800 },
  'hz-030': { lng: 114.490, lat: 22.810 },
};

async function main() {
  console.log('开始更新种子数据经纬度...');

  const raw = fs.readFileSync(seedPath, 'utf-8');
  const data = JSON.parse(raw);
  const restaurants = data.restaurants || [];

  let updatedCount = 0;
  const missingCoords = [];

  for (const item of restaurants) {
    const coords = coordinateMap[item.id];
    if (coords) {
      item.lat = coords.lat;
      item.lng = coords.lng;
      updatedCount += 1;
    } else {
      missingCoords.push(item.id);
    }
  }

  // 写回 seed.json
  fs.writeFileSync(seedPath, JSON.stringify(data, null, 2), 'utf-8');
  console.log(`已更新 seed.json 中 ${updatedCount} 家餐厅坐标`);

  if (missingCoords.length > 0) {
    console.warn('以下店铺未找到坐标映射：', missingCoords);
  }

  // 同步更新数据库
  console.log('开始同步更新数据库...');
  for (const item of restaurants) {
    if (item.lat != null && item.lng != null) {
      await prisma.restaurant.updateMany({
        where: { id: item.id },
        data: {
          lat: item.lat,
          lng: item.lng,
        },
      });
    }
  }

  console.log('数据库坐标更新完成 ✅');
}

main()
  .catch((err) => {
    console.error('更新失败：', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
