const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

function replaceHost(url) {
  // 将历史内网 IP 全部替换为当前开发环境配置的 localhost:9002
  return url.replace(/^http:\/\/\d{1,3}(\.\d{1,3}){3}:9002/, 'http://localhost:9002')
}

async function main() {
  // 修复食记图片
  const foodLogs = await prisma.foodLog.findMany()
  for (const log of foodLogs) {
    const newPhotos = log.photos.map(replaceHost)
    if (newPhotos.some((p, i) => p !== log.photos[i])) {
      await prisma.foodLog.update({ where: { id: log.id }, data: { photos: newPhotos } })
      console.log(`Updated foodLog ${log.id}`)
    }
  }

  // 修复餐厅封面图
  const restaurants = await prisma.restaurant.findMany()
  for (const r of restaurants) {
    if (r.cover && r.cover !== replaceHost(r.cover)) {
      await prisma.restaurant.update({ where: { id: r.id }, data: { cover: replaceHost(r.cover) } })
      console.log(`Updated restaurant cover ${r.id}`)
    }
  }

  console.log('Done')
}

main()
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
