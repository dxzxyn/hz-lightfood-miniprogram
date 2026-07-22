import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { UsersService } from '../users/users.service'
import { CreateFavoriteDto, FavoriteType } from './dto/create-favorite.dto'
import { FavoriteQueryDto } from './dto/favorite-query.dto'

export interface UnlockedAchievementInfo {
  code: string
  name: string
  description: string
  icon: string
}

@Injectable()
export class FavoritesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
  ) {}

  async create(dto: CreateFavoriteDto) {
    // 确保用户记录存在（小程序临时 userId 可能没有对应用户）
    await this.prisma.user.upsert({
      where: { id: dto.userId },
      update: {},
      create: { id: dto.userId },
    })

    // 查询是否已有该餐厅的收藏（用于判断是新增还是切换类型）
    const existing = await this.prisma.favorite.findFirst({
      where: {
        userId: dto.userId,
        restaurantId: dto.restaurantId,
      },
    })

    // 如果已存在其他类型的收藏，先删除（一个餐厅只能有一种收藏状态）
    await this.prisma.favorite.deleteMany({
      where: {
        userId: dto.userId,
        restaurantId: dto.restaurantId,
      },
    })

    const favorite = await this.prisma.favorite.create({
      data: {
        userId: dto.userId,
        restaurantId: dto.restaurantId,
        type: dto.type,
      },
      include: {
        restaurant: true,
      },
    })

    // 首次收藏该餐厅奖励积分
    if (!existing) {
      await this.usersService.addPoints(
        dto.userId,
        5,
        'add_favorite',
        '收藏餐厅',
      )
    }

    // 解锁收藏相关成就
    const newAchievementCodes = await this.usersService.checkAndUnlockAchievements(dto.userId)

    // 查询本次新解锁成就的完整信息
    const unlockedAchievements: UnlockedAchievementInfo[] =
      newAchievementCodes.length > 0
        ? await this.prisma.achievement
            .findMany({
              where: { code: { in: newAchievementCodes } },
              select: { code: true, name: true, description: true, icon: true },
            })
            .then((list) =>
              list.map((item) => ({
                code: item.code,
                name: item.name,
                description: item.description,
                icon: item.icon || '🏅',
              })),
            )
        : []

    return {
      favorite,
      reward: {
        points: existing ? 0 : 5,
        unlockedAchievements,
      },
    }
  }

  async findAll(query: FavoriteQueryDto) {
    const where: any = {
      userId: query.userId,
    }

    if (query.type) {
      where.type = query.type
    }

    const favorites = await this.prisma.favorite.findMany({
      where,
      include: {
        restaurant: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    return favorites
  }

  async findOne(userId: string, restaurantId: string) {
    return this.prisma.favorite.findFirst({
      where: {
        userId,
        restaurantId,
      },
      include: {
        restaurant: true,
      },
    })
  }

  async remove(userId: string, restaurantId: string, type?: FavoriteType) {
    const where: any = {
      userId,
      restaurantId,
    }

    if (type) {
      where.type = type
    }

    const favorite = await this.prisma.favorite.findFirst({
      where,
    })

    if (!favorite) {
      throw new NotFoundException('收藏记录不存在')
    }

    await this.prisma.favorite.deleteMany({
      where,
    })

    return { success: true }
  }
}
