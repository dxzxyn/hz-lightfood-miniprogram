import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { UpdateUserDto } from './dto/update-user.dto'

export interface LeaderboardUser {
  rank: number
  id: string
  nickname: string
  avatar: string
  achievementCount: number
  totalPoints: number
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * 获取用户完整档案（含统计、积分、成就、今日卡路里）
   */
  async getProfile(userId: string) {
    // 确保用户存在
    let user = await this.prisma.user.findUnique({
      where: { id: userId },
    })

    if (!user) {
      user = await this.prisma.user.create({
        data: { id: userId },
      })
    }

    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const tomorrow = new Date(today)
    tomorrow.setDate(today.getDate() + 1)

    const [
      favoriteCount,
      foodLogCount,
      todayCalories,
      totalPoints,
      receivedLikes,
      achievements,
      pointRecords,
    ] = await Promise.all([
      this.prisma.favorite.count({ where: { userId } }),
      this.prisma.foodLog.count({ where: { userId } }),
      this.prisma.foodLog.aggregate({
        where: {
          userId,
          logDate: {
            gte: today,
            lt: tomorrow,
          },
          calories: { not: null },
        },
        _sum: { calories: true },
      }),
      this.prisma.pointRecord.aggregate({
        where: { userId },
        _sum: { points: true },
      }),
      this.prisma.foodLog.aggregate({
        where: { userId },
        _sum: { likeCount: true },
      }),
      this.prisma.userAchievement.findMany({
        where: { userId },
        include: {
          achievement: {
            select: {
              code: true,
              name: true,
              description: true,
              icon: true,
            },
          },
        },
        orderBy: { unlockedAt: 'desc' },
      }),
      this.prisma.pointRecord.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
    ])

    return {
      id: user.id,
      nickname: user.nickname,
      avatar: user.avatar,
      dailyCalorieGoal: user.dailyCalorieGoal,
      dietaryPreferences: user.dietaryPreferences || [],
      stats: {
        favoriteCount,
        foodLogCount,
        todayCalories: todayCalories._sum.calories || 0,
        totalPoints: totalPoints._sum.points || 0,
        receivedLikes: receivedLikes._sum.likeCount || 0,
      },
      achievements: achievements.map((item) => ({
        code: item.achievement.code,
        name: item.achievement.name,
        description: item.achievement.description,
        icon: item.achievement.icon,
        unlockedAt: item.unlockedAt,
      })),
      recentPoints: pointRecords,
    }
  }

  /**
   * 更新用户档案
   */
  async updateProfile(userId: string, dto: UpdateUserDto) {
    const data: any = {}
    if (dto.nickname !== undefined) data.nickname = dto.nickname
    if (dto.avatar !== undefined) data.avatar = dto.avatar
    if (dto.dailyCalorieGoal !== undefined)
      data.dailyCalorieGoal = dto.dailyCalorieGoal
    if (dto.dietaryPreferences !== undefined)
      data.dietaryPreferences = dto.dietaryPreferences

    const user = await this.prisma.user.upsert({
      where: { id: userId },
      update: data,
      create: { id: userId, ...data },
    })

    // 首次设置健康目标奖励积分与成就
    if (dto.dailyCalorieGoal !== undefined) {
      const hasGoalPoints = await this.hasPointAction(userId, 'set_goal')
      if (!hasGoalPoints) {
        await this.addPoints(userId, 5, 'set_goal', '设置健康目标')
      }
      await this.unlockAchievement(userId, 'set_goal')
    }

    return user
  }

  /**
   * 增加用户积分
   */
  async addPoints(
    userId: string,
    points: number,
    action: string,
    description?: string,
  ) {
    await this.prisma.user.upsert({
      where: { id: userId },
      update: {},
      create: { id: userId },
    })

    return this.prisma.pointRecord.create({
      data: {
        userId,
        points,
        action,
        description: description || action,
      },
    })
  }

  /**
   * 扣减用户积分
   */
  async subtractPoints(
    userId: string,
    points: number,
    action: string,
    description?: string,
  ) {
    return this.addPoints(userId, -points, action, description)
  }

  /**
   * 检查用户是否已有某类积分记录
   */
  async hasPointAction(userId: string, action: string) {
    const count = await this.prisma.pointRecord.count({
      where: { userId, action },
    })
    return count > 0
  }

  /**
   * 解锁指定成就（幂等）
   */
  async unlockAchievement(userId: string, code: string) {
    const achievement = await this.prisma.achievement.findUnique({
      where: { code },
    })

    if (!achievement) {
      console.warn(`Achievement code not found: ${code}`)
      return null
    }

    await this.prisma.user.upsert({
      where: { id: userId },
      update: {},
      create: { id: userId },
    })

    return this.prisma.userAchievement.upsert({
      where: {
        userId_achievementId: {
          userId,
          achievementId: achievement.id,
        },
      },
      update: {},
      create: {
        userId,
        achievementId: achievement.id,
      },
    })
  }

  /**
   * 根据用户当前数据批量检查并解锁成就
   * @returns 本次新解锁的成就 code 列表
   */
  async checkAndUnlockAchievements(
    userId: string,
    consecutiveCheckInDays?: number,
  ): Promise<string[]> {
    const [foodLogCount, favoriteCount, user, receivedLikes] = await Promise.all([
      this.prisma.foodLog.count({ where: { userId } }),
      this.prisma.favorite.count({ where: { userId } }),
      this.prisma.user.findUnique({ where: { id: userId } }),
      this.prisma.foodLog.aggregate({
        where: { userId },
        _sum: { likeCount: true },
      }),
    ])

    const likeCount = receivedLikes._sum.likeCount || 0

    const unlockCodes: string[] = []

    if (foodLogCount >= 1) unlockCodes.push('first_food_log')
    if (foodLogCount >= 5) unlockCodes.push('food_log_5')
    if (favoriteCount >= 1) unlockCodes.push('first_favorite')
    if (favoriteCount >= 10) unlockCodes.push('favorite_10')
    if (user?.dailyCalorieGoal != null) unlockCodes.push('set_goal')
    if (likeCount >= 10) unlockCodes.push('receive_like_10')
    if (likeCount >= 50) unlockCodes.push('receive_like_50')

    // 连续打卡成就
    const checkInDays = consecutiveCheckInDays ?? (await this.getConsecutiveCheckInDays(userId))
    if (checkInDays >= 3) unlockCodes.push('check_in_3')
    if (checkInDays >= 7) unlockCodes.push('check_in_7')
    if (checkInDays >= 30) unlockCodes.push('check_in_30')

    // 查询已解锁的成就，用于筛选出本次新解锁的
    const alreadyUnlocked = await this.prisma.userAchievement
      .findMany({
        where: { userId },
        include: {
          achievement: { select: { code: true } },
        },
      })
      .then((list) => new Set(list.map((item) => item.achievement.code)))

    const newCodes = unlockCodes.filter((code) => !alreadyUnlocked.has(code))

    await Promise.all(
      unlockCodes.map((code) => this.unlockAchievement(userId, code)),
    )

    return newCodes
  }

  /**
   * 获取用户连续打卡天数（今天或昨天有打卡才算有效连续）
   */
  private async getConsecutiveCheckInDays(userId: string): Promise<number> {
    const records = await this.prisma.checkIn.findMany({
      where: { userId },
      orderBy: { checkInDate: 'desc' },
      select: { checkInDate: true },
    })

    if (records.length === 0) return 0

    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)

    const fmt = (d: Date) => d.toISOString().split('T')[0]
    const latestStr = fmt(new Date(records[0].checkInDate))
    const todayStr = fmt(today)
    const yesterdayStr = fmt(yesterday)

    if (latestStr !== todayStr && latestStr !== yesterdayStr) {
      return 0
    }

    let consecutive = 1
    for (let i = 1; i < records.length; i++) {
      const prev = new Date(records[i - 1].checkInDate)
      const curr = new Date(records[i].checkInDate)
      const expected = new Date(curr)
      expected.setDate(expected.getDate() + 1)

      if (fmt(prev) === fmt(expected)) {
        consecutive++
      } else {
        break
      }
    }

    return consecutive
  }

  /**
   * 获取用户积分明细（分页）
   */
  async getPointRecords(userId: string, page = 1, pageSize = 20) {
    const skip = (page - 1) * pageSize

    const [list, total, totalPoints] = await Promise.all([
      this.prisma.pointRecord.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.pointRecord.count({ where: { userId } }),
      this.prisma.pointRecord.aggregate({
        where: { userId },
        _sum: { points: true },
      }),
    ])

    return {
      list,
      total,
      totalPoints: totalPoints._sum.points || 0,
      pagination: {
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    }
  }

  /**
   * 获取排行榜
   * @param type 'achievements' 按解锁成就数排名，'points' 按总积分排名
   * @param userId 当前用户ID，用于计算其在全量榜中的排名
   */
  async getLeaderboard(
    type: 'achievements' | 'points' = 'achievements',
    limit = 20,
    userId?: string,
  ) {
    const users = await this.prisma.user.findMany({
      select: {
        id: true,
        nickname: true,
        avatar: true,
        _count: {
          select: {
            achievements: true,
          },
        },
      },
    })

    // 查询所有用户的总积分
    const pointRecords = await this.prisma.pointRecord.groupBy({
      by: ['userId'],
      _sum: { points: true },
    })

    const pointsMap = new Map<string, number>()
    for (const record of pointRecords) {
      pointsMap.set(record.userId, record._sum.points || 0)
    }

    const ranked = users.map((user) => ({
      id: user.id,
      nickname: user.nickname || '轻食探索家',
      avatar: user.avatar || '',
      achievementCount: user._count.achievements,
      totalPoints: pointsMap.get(user.id) || 0,
    }))

    if (type === 'achievements') {
      ranked.sort((a, b) => b.achievementCount - a.achievementCount)
    } else {
      ranked.sort((a, b) => b.totalPoints - a.totalPoints)
    }

    // 计算当前用户在全量榜中的排名
    let currentUser: LeaderboardUser | null = null
    if (userId) {
      const index = ranked.findIndex((item) => item.id === userId)
      if (index !== -1) {
        currentUser = {
          rank: index + 1,
          ...ranked[index],
        }
      }
    }

    return {
      list: ranked.slice(0, limit).map((item, index) => ({
        rank: index + 1,
        ...item,
      })),
      currentUser,
    }
  }

  /**
   * 获取用户任务中心列表（含完成状态）
   */
  async getTasks(userId: string) {
    // 确保用户存在
    await this.prisma.user.upsert({
      where: { id: userId },
      update: {},
      create: { id: userId },
    })

    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const tomorrow = new Date(today)
    tomorrow.setDate(today.getDate() + 1)

    const [
      checkInToday,
      checkInRecords,
      profile,
      foodLogCount,
      favoriteCount,
      approvedSubmissionCount,
      achievementCount,
    ] = await Promise.all([
      this.prisma.checkIn.findFirst({
        where: { userId, checkInDate: { gte: today, lt: tomorrow } },
      }),
      this.prisma.checkIn.findMany({
        where: { userId },
        orderBy: { checkInDate: 'desc' },
        take: 30,
      }),
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { dailyCalorieGoal: true },
      }),
      this.prisma.foodLog.count({ where: { userId } }),
      this.prisma.favorite.count({ where: { userId } }),
      this.prisma.submission.count({
        where: { userId, status: 'APPROVED' },
      }),
      this.prisma.userAchievement.count({ where: { userId } }),
    ])

    const consecutiveDays = this.calcConsecutiveDays(checkInRecords)

    const tasks = [
      {
        id: 'check_in_today',
        name: '每日轻食打卡',
        description: '今天完成一次打卡',
        icon: '🌿',
        points: 2,
        completed: !!checkInToday,
        total: 1,
        progress: checkInToday ? 1 : 0,
        actionText: '去打卡',
        actionUrl: '/pages/mine/mine',
      },
      {
        id: 'set_goal',
        name: '设定健康目标',
        description: '设置每日卡路里目标',
        icon: '🎯',
        points: 5,
        completed: !!(profile?.dailyCalorieGoal && profile.dailyCalorieGoal > 0),
        total: 1,
        progress: profile?.dailyCalorieGoal && profile.dailyCalorieGoal > 0 ? 1 : 0,
        actionText: '去设置',
        actionUrl: '/pages/mine/mine',
      },
      {
        id: 'first_food_log',
        name: '发布第一篇食记',
        description: '记录你的轻食体验',
        icon: '📝',
        points: 5,
        completed: foodLogCount > 0,
        total: 1,
        progress: foodLogCount > 0 ? 1 : 0,
        actionText: '去发布',
        actionUrl: '/pages/foodlog/foodlog',
      },
      {
        id: 'first_favorite',
        name: '收藏第一家店铺',
        description: '把喜欢的轻食店加入收藏',
        icon: '⭐',
        points: 3,
        completed: favoriteCount > 0,
        total: 1,
        progress: favoriteCount > 0 ? 1 : 0,
        actionText: '去发现',
        actionUrl: '/pages/index/index',
      },
      {
        id: 'submit_shop_approved',
        name: '提交新店并通过审核',
        description: '补充真实轻食店铺信息',
        icon: '🏙️',
        points: 20,
        completed: approvedSubmissionCount > 0,
        total: 1,
        progress: approvedSubmissionCount > 0 ? 1 : 0,
        actionText: '去提交',
        actionUrl: '/pages/submit/submit',
      },
      {
        id: 'first_achievement',
        name: '解锁第一个成就',
        description: '完成任意成就获得勋章',
        icon: '🏅',
        points: 3,
        completed: achievementCount > 0,
        total: 1,
        progress: achievementCount > 0 ? 1 : 0,
        actionText: '去查看',
        actionUrl: '/pages/mine/achievements',
      },
      {
        id: 'check_in_7_days',
        name: '连续打卡 7 天',
        description: '坚持每日轻食打卡',
        icon: '🔥',
        points: 10,
        completed: consecutiveDays >= 7,
        total: 7,
        progress: Math.min(7, consecutiveDays),
        actionText: '去打卡',
        actionUrl: '/pages/mine/mine',
      },
    ]

    const completedCount = tasks.filter((t) => t.completed).length
    const totalEarnable = tasks.reduce((sum, t) => sum + t.points, 0)

    return {
      tasks,
      completedCount,
      totalCount: tasks.length,
      totalEarnable,
    }
  }

  /**
   * 计算连续打卡天数
   */
  private calcConsecutiveDays(records: { checkInDate: Date }[]): number {
    if (!records || records.length === 0) return 0

    const formatDate = (date: Date) => {
      const d = new Date(date)
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    }

    const today = new Date()
    const todayStr = formatDate(today)
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)
    const yesterdayStr = formatDate(yesterday)

    const sorted = [...records].sort((a, b) => b.checkInDate.getTime() - a.checkInDate.getTime())
    const latestStr = formatDate(sorted[0].checkInDate)

    // 如果最近打卡不是今天或昨天，连续已断
    if (latestStr !== todayStr && latestStr !== yesterdayStr) {
      return 0
    }

    let consecutive = 1
    for (let i = 1; i < sorted.length; i++) {
      const prev = formatDate(sorted[i - 1].checkInDate)
      const curr = formatDate(sorted[i].checkInDate)

      const expectedPrev = new Date(sorted[i].checkInDate)
      expectedPrev.setDate(expectedPrev.getDate() + 1)

      if (prev === formatDate(expectedPrev)) {
        consecutive++
      } else {
        break
      }
    }

    return consecutive
  }

  /**
   * 获取用户成就列表（包含所有成就及解锁状态）
   */
  async getAchievements(userId: string) {
    // 先同步一次成就解锁状态
    await this.checkAndUnlockAchievements(userId)

    const [allAchievements, unlockedMap] = await Promise.all([
      this.prisma.achievement.findMany({
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.userAchievement
        .findMany({
          where: { userId },
          select: {
            achievementId: true,
            unlockedAt: true,
          },
        })
        .then((list) =>
          Object.fromEntries(
            list.map((item) => [item.achievementId, item.unlockedAt]),
          ),
        ),
    ])

    return allAchievements.map((achievement) => ({
      id: achievement.id,
      code: achievement.code,
      name: achievement.name,
      description: achievement.description,
      icon: achievement.icon,
      condition: achievement.condition,
      unlocked: !!unlockedMap[achievement.id],
      unlockedAt: unlockedMap[achievement.id] || null,
    }))
  }

  /**
   * 获取成就分享数据
   */
  async getAchievementShare(userId: string, code: string) {
    // 先同步一次成就解锁状态
    await this.checkAndUnlockAchievements(userId)

    const [user, achievement, userAchievement] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, nickname: true, avatar: true },
      }),
      this.prisma.achievement.findUnique({ where: { code } }),
      this.prisma.userAchievement.findFirst({
        where: { userId, achievement: { code } },
        select: { unlockedAt: true },
      }),
    ])

    if (!achievement) {
      throw new NotFoundException('成就不存在')
    }

    return {
      user: {
        id: user?.id || userId,
        nickname: user?.nickname || '轻食探索家',
        avatar: user?.avatar || '',
      },
      achievement: {
        id: achievement.id,
        code: achievement.code,
        name: achievement.name,
        description: achievement.description,
        icon: achievement.icon,
        condition: achievement.condition,
        unlocked: !!userAchievement,
        unlockedAt: userAchievement?.unlockedAt || null,
      },
      shareText: `我在惠州轻食探店小程序解锁了「${achievement.name}」成就，快来一起探索健康轻食吧！`,
    }
  }
}
