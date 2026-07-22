import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { UsersService } from '../users/users.service'
import { CreateFoodLogDto } from './dto/create-food-log.dto'
import { UpdateFoodLogDto } from './dto/update-food-log.dto'
import { QueryFoodLogDto } from './dto/query-food-log.dto'

export interface UnlockedAchievementInfo {
  code: string
  name: string
  description: string
  icon: string
}

@Injectable()
export class FoodLogsService {
  constructor(
    private prisma: PrismaService,
    private usersService: UsersService,
  ) {}

  async create(dto: CreateFoodLogDto) {
    // 确保用户存在（与收藏逻辑保持一致，使用本地临时 userId）
    await this.prisma.user.upsert({
      where: { id: dto.userId },
      update: {},
      create: { id: dto.userId },
    })

    // 如果传了餐厅ID，校验餐厅存在
    if (dto.restaurantId) {
      const restaurant = await this.prisma.restaurant.findUnique({
        where: { id: dto.restaurantId },
      })
      if (!restaurant) {
        throw new NotFoundException('餐厅不存在')
      }
    }

    // 如果传了菜品ID，校验菜品存在且属于对应餐厅
    if (dto.dishId) {
      const dish = await this.prisma.dish.findUnique({
        where: { id: dto.dishId },
      })
      if (!dish) {
        throw new NotFoundException('菜品不存在')
      }
      if (dto.restaurantId && dish.restaurantId !== dto.restaurantId) {
        throw new BadRequestException('菜品不属于该餐厅')
      }
    }

    const foodLog = await this.prisma.foodLog.create({
      data: {
        userId: dto.userId,
        restaurantId: dto.restaurantId || null,
        dishId: dto.dishId || null,
        photos: dto.photos || [],
        rating: dto.rating || 'worth_trying',
        diary: dto.diary || null,
        calories: dto.calories || null,
      },
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
            cover: true,
            district: true,
          },
        },
        dish: {
          select: {
            id: true,
            name: true,
            cover: true,
          },
        },
      },
    })

    // 发布食记奖励积分
    await this.usersService.addPoints(
      dto.userId,
      10,
      'publish_food_log',
      '发布食记',
    )

    // 解锁食记相关成就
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
      foodLog,
      reward: {
        points: 10,
        unlockedAchievements,
      },
    }
  }

  async findAll(query: QueryFoodLogDto) {
    const page = query.page || 1
    const pageSize = query.pageSize || 10
    const skip = (page - 1) * pageSize

    const where: any = {}
    if (query.userId) {
      where.userId = query.userId
    }
    if (query.restaurantId) {
      where.restaurantId = query.restaurantId
    }

    const [list, total] = await Promise.all([
      this.prisma.foodLog.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: {
          restaurant: {
            select: {
              id: true,
              name: true,
              cover: true,
              district: true,
            },
          },
          dish: {
            select: {
              id: true,
              name: true,
              cover: true,
            },
          },
        },
      }),
      this.prisma.foodLog.count({ where }),
    ])

    // 批量查询当前用户的点赞状态
    let likedIds = new Set<string>()
    if (query.currentUserId && list.length > 0) {
      const likes = await this.prisma.like.findMany({
        where: {
          userId: query.currentUserId,
          foodLogId: { in: list.map((item) => item.id) },
        },
      })
      likedIds = new Set(likes.map((like) => like.foodLogId))
    }

    const enrichedList = list.map((item) => ({
      ...item,
      isLiked: likedIds.has(item.id),
    }))

    return {
      list: enrichedList,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    }
  }

  async findOne(id: string, currentUserId?: string) {
    const foodLog = await this.prisma.foodLog.findUnique({
      where: { id },
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
            cover: true,
            district: true,
          },
        },
        dish: {
          select: {
            id: true,
            name: true,
            cover: true,
          },
        },
      },
    })

    if (!foodLog) {
      throw new NotFoundException('食记不存在')
    }

    let isLiked = false
    if (currentUserId) {
      const like = await this.prisma.like.findUnique({
        where: {
          userId_foodLogId: {
            userId: currentUserId,
            foodLogId: id,
          },
        },
      })
      isLiked = !!like
    }

    return {
      ...foodLog,
      isLiked,
    }
  }

  async update(id: string, userId: string, dto: UpdateFoodLogDto) {
    const existing = await this.prisma.foodLog.findUnique({
      where: { id },
    })

    if (!existing) {
      throw new NotFoundException('食记不存在')
    }

    if (existing.userId !== userId) {
      throw new ForbiddenException('无权修改该食记')
    }

    // 如果更新了餐厅ID，校验餐厅存在
    if (dto.restaurantId) {
      const restaurant = await this.prisma.restaurant.findUnique({
        where: { id: dto.restaurantId },
      })
      if (!restaurant) {
        throw new NotFoundException('餐厅不存在')
      }
    }

    // 如果更新了菜品ID，校验菜品存在且属于对应餐厅
    if (dto.dishId) {
      const dish = await this.prisma.dish.findUnique({
        where: { id: dto.dishId },
      })
      if (!dish) {
        throw new NotFoundException('菜品不存在')
      }
      const restaurantId = dto.restaurantId || existing.restaurantId
      if (restaurantId && dish.restaurantId !== restaurantId) {
        throw new BadRequestException('菜品不属于该餐厅')
      }
    }

    const data: any = {}
    if (dto.restaurantId !== undefined) data.restaurantId = dto.restaurantId || null
    if (dto.dishId !== undefined) data.dishId = dto.dishId || null
    if (dto.photos !== undefined) data.photos = dto.photos
    if (dto.rating !== undefined) data.rating = dto.rating
    if (dto.diary !== undefined) data.diary = dto.diary
    if (dto.calories !== undefined) data.calories = dto.calories

    return this.prisma.foodLog.update({
      where: { id },
      data,
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
            cover: true,
            district: true,
          },
        },
        dish: {
          select: {
            id: true,
            name: true,
            cover: true,
          },
        },
      },
    })
  }

  async remove(id: string, userId: string) {
    const existing = await this.prisma.foodLog.findUnique({
      where: { id },
    })

    if (!existing) {
      throw new NotFoundException('食记不存在')
    }

    if (existing.userId !== userId) {
      throw new ForbiddenException('无权删除该食记')
    }

    await this.prisma.foodLog.delete({
      where: { id },
    })

    // 删除食记时扣回发布奖励的积分
    await this.usersService.subtractPoints(
      userId,
      10,
      'delete_food_log',
      '删除食记',
    )

    return { success: true }
  }

  async like(foodLogId: string, userId: string) {
    await this.prisma.user.upsert({
      where: { id: userId },
      update: {},
      create: { id: userId },
    })

    const foodLog = await this.prisma.foodLog.findUnique({
      where: { id: foodLogId },
    })
    if (!foodLog) {
      throw new NotFoundException('食记不存在')
    }

    try {
      await this.prisma.like.create({
        data: {
          userId,
          foodLogId,
        },
      })

      // 点赞数 +1
      await this.prisma.foodLog.update({
        where: { id: foodLogId },
        data: { likeCount: { increment: 1 } },
      })

      // 给食记作者奖励积分
      await this.usersService.addPoints(
        foodLog.userId,
        2,
        'receive_like',
        '收到点赞',
      )

      // 检查作者是否有新成就（获赞里程碑）
      const newAchievementCodes = await this.usersService.checkAndUnlockAchievements(foodLog.userId)

      // 查询作者本次新解锁成就的完整信息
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
        success: true,
        alreadyLiked: false,
        authorReward: {
          points: 2,
          unlockedAchievements,
        },
      }
    } catch (error: any) {
      if (error.code === 'P2002') {
        // 已经点赞过，幂等处理
        return { success: true, alreadyLiked: true }
      }
      throw error
    }
  }

  async unlike(foodLogId: string, userId: string) {
    const foodLog = await this.prisma.foodLog.findUnique({
      where: { id: foodLogId },
    })
    if (!foodLog) {
      throw new NotFoundException('食记不存在')
    }

    try {
      await this.prisma.like.delete({
        where: {
          userId_foodLogId: {
            userId,
            foodLogId,
          },
        },
      })

      // 点赞数 -1，但不小于 0
      await this.prisma.foodLog.update({
        where: { id: foodLogId },
        data: { likeCount: { decrement: 1 } },
      })

      // 扣回之前奖励作者的积分
      await this.usersService.subtractPoints(
        foodLog.userId,
        2,
        'cancel_like',
        '取消点赞',
      )
    } catch (error: any) {
      if (error.code === 'P2025') {
        // 没有点赞记录，幂等处理
        return { success: true, notLiked: true }
      }
      throw error
    }

    return { success: true, notLiked: false }
  }

  async getReceivedLikeCount(userId: string) {
    const result = await this.prisma.foodLog.aggregate({
      where: { userId },
      _sum: { likeCount: true },
    })
    return result._sum.likeCount || 0
  }
}
