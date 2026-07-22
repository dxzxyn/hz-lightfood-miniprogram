import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { UsersService } from '../users/users.service'

export interface RedemptionItemVo {
  id: string
  name: string
  description: string | null
  icon: string
  pointsCost: number
  stock: number
  limitPerUser: number
  enabled: boolean
  redeemedCount: number
  remainingStock: number
}

export interface UserRedemptionVo {
  id: string
  itemId: string
  name: string
  icon: string
  quantity: number
  totalPoints: number
  createdAt: Date
}

@Injectable()
export class RedemptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
  ) {}

  /**
   * 应用启动时初始化默认兑换商品
   */
  async seedDefaultItems() {
    const defaults = [
      {
        name: '5元轻食抵扣券',
        description: '兑换后到店出示记录，可抵扣 5 元',
        icon: '🎟️',
        pointsCost: 50,
        stock: -1,
        limitPerUser: 1,
        sortOrder: 1,
      },
      {
        name: '10元轻食抵扣券',
        description: '兑换后到店出示记录，可抵扣 10 元',
        icon: '🎫',
        pointsCost: 90,
        stock: -1,
        limitPerUser: 1,
        sortOrder: 2,
      },
      {
        name: '定制环保餐具套装',
        description: '包含餐盒、筷勺组合，限量兑换',
        icon: '🍴',
        pointsCost: 200,
        stock: 100,
        limitPerUser: 1,
        sortOrder: 3,
      },
      {
        name: '轻食探店帆布包',
        description: '惠州轻食探店限定周边',
        icon: '🛍️',
        pointsCost: 300,
        stock: 50,
        limitPerUser: 1,
        sortOrder: 4,
      },
      {
        name: '双倍积分卡（7天）',
        description: '兑换后 7 天内打卡、发布食记获得双倍积分',
        icon: '⚡',
        pointsCost: 150,
        stock: -1,
        limitPerUser: -1,
        sortOrder: 5,
      },
    ]

    for (const item of defaults) {
      const existing = await this.prisma.redemptionItem.findFirst({
        where: { name: item.name },
      })
      if (!existing) {
        await this.prisma.redemptionItem.create({ data: item })
      }
    }
  }

  /**
   * 获取当前登录用户可用积分
   */
  private async getAvailablePoints(userId: string): Promise<number> {
    const result = await this.prisma.pointRecord.aggregate({
      where: { userId },
      _sum: { points: true },
    })
    return result._sum.points || 0
  }

  /**
   * 查询可兑换商品列表（附带当前用户已兑换数量）
   */
  async getItems(userId: string): Promise<RedemptionItemVo[]> {
    await this.prisma.user.upsert({
      where: { id: userId },
      update: {},
      create: { id: userId },
    })

    const items = await this.prisma.redemptionItem.findMany({
      where: { enabled: true },
      orderBy: { sortOrder: 'asc' },
    })

    const redemptionCounts = await this.prisma.userRedemption.groupBy({
      by: ['itemId'],
      where: { userId },
      _sum: { quantity: true },
    })

    const countMap = new Map<string, number>()
    for (const c of redemptionCounts) {
      countMap.set(c.itemId, c._sum.quantity || 0)
    }

    return items.map((item) => {
      const redeemedCount = countMap.get(item.id) || 0
      const remainingStock = item.stock === -1 ? -1 : Math.max(0, item.stock)
      return {
        id: item.id,
        name: item.name,
        description: item.description,
        icon: item.icon,
        pointsCost: item.pointsCost,
        stock: item.stock,
        limitPerUser: item.limitPerUser,
        enabled: item.enabled,
        redeemedCount,
        remainingStock,
      }
    })
  }

  /**
   * 用户兑换商品
   */
  async redeemItem(
    userId: string,
    itemId: string,
    quantity = 1,
  ): Promise<{ success: boolean; redemption: UserRedemptionVo; remainingPoints: number }> {
    await this.prisma.user.upsert({
      where: { id: userId },
      update: {},
      create: { id: userId },
    })

    const item = await this.prisma.redemptionItem.findUnique({
      where: { id: itemId },
    })

    if (!item) {
      throw new NotFoundException('兑换商品不存在')
    }

    if (!item.enabled) {
      throw new BadRequestException('该商品已下架')
    }

    if (quantity < 1) {
      throw new BadRequestException('兑换数量至少为 1')
    }

    // 库存检查
    if (item.stock !== -1 && item.stock < quantity) {
      throw new BadRequestException('商品库存不足')
    }

    // 单人限兑检查
    if (item.limitPerUser !== -1) {
      const redeemed = await this.prisma.userRedemption.aggregate({
        where: { userId, itemId },
        _sum: { quantity: true },
      })
      const alreadyRedeemed = redeemed._sum.quantity || 0
      if (alreadyRedeemed + quantity > item.limitPerUser) {
        throw new BadRequestException(
          `该商品每人限兑 ${item.limitPerUser} 件，你已兑换 ${alreadyRedeemed} 件`,
        )
      }
    }

    const totalPoints = item.pointsCost * quantity
    const availablePoints = await this.getAvailablePoints(userId)

    if (availablePoints < totalPoints) {
      throw new BadRequestException(
        `积分不足，当前可用 ${availablePoints} 积分，需要 ${totalPoints} 积分`,
      )
    }

    // 事务：扣减库存、扣积分、写入兑换记录
    const redemption = await this.prisma.$transaction(async (tx) => {
      // 再次确认库存（事务内）
      const currentItem = await tx.redemptionItem.findUnique({
        where: { id: itemId },
      })
      if (!currentItem || (currentItem.stock !== -1 && currentItem.stock < quantity)) {
        throw new BadRequestException('商品库存不足')
      }

      if (currentItem.stock !== -1) {
        await tx.redemptionItem.update({
          where: { id: itemId },
          data: { stock: { decrement: quantity } },
        })
      }

      const record = await tx.userRedemption.create({
        data: {
          userId,
          itemId,
          quantity,
          totalPoints,
        },
      })

      // 在事务内直接写入积分扣减记录，避免事务外操作导致不一致
      await tx.pointRecord.create({
        data: {
          userId,
          points: -totalPoints,
          action: 'redemption',
          description: `兑换「${item.name}」×${quantity}`,
        },
      })

      return record
    })

    const remainingPoints = await this.getAvailablePoints(userId)

    return {
      success: true,
      redemption: {
        id: redemption.id,
        itemId: redemption.itemId,
        name: item.name,
        icon: item.icon,
        quantity: redemption.quantity,
        totalPoints: redemption.totalPoints,
        createdAt: redemption.createdAt,
      },
      remainingPoints,
    }
  }

  /**
   * 查询用户兑换记录
   */
  async getMyRedemptions(userId: string): Promise<UserRedemptionVo[]> {
    await this.prisma.user.upsert({
      where: { id: userId },
      update: {},
      create: { id: userId },
    })

    const records = await this.prisma.userRedemption.findMany({
      where: { userId },
      include: { item: true },
      orderBy: { createdAt: 'desc' },
    })

    return records.map((record) => ({
      id: record.id,
      itemId: record.itemId,
      name: record.item.name,
      icon: record.item.icon,
      quantity: record.quantity,
      totalPoints: record.totalPoints,
      createdAt: record.createdAt,
    }))
  }
}
