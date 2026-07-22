import { Injectable } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { UsersService } from '../users/users.service'

export interface CheckInStatus {
  checkedInToday: boolean
  consecutiveDays: number
  totalDays: number
  todayPoints: number
}

export interface UnlockedAchievementInfo {
  code: string
  name: string
  description: string
  icon: string
}

export interface CheckInResult {
  checkedInToday: boolean
  consecutiveDays: number
  totalDays: number
  reward: {
    points: number
    unlockedAchievements: UnlockedAchievementInfo[]
  }
}

@Injectable()
export class CheckInsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
  ) {}

  /**
   * 开发环境专用：重置今日打卡状态（删除今日打卡记录及对应积分）
   */
  async resetTodayCheckIn(userId: string): Promise<{ deleted: boolean }> {
    const today = this.getToday()

    const deletedCheckIn = await this.prisma.checkIn.deleteMany({
      where: {
        userId,
        checkInDate: today,
      },
    })

    await this.prisma.pointRecord.deleteMany({
      where: {
        userId,
        action: 'daily_check_in',
        createdAt: {
          gte: today,
        },
      },
    })

    return { deleted: deletedCheckIn.count > 0 }
  }

  /**
   * 获取用户今日打卡状态与连续打卡天数
   */
  async getStatus(userId: string): Promise<CheckInStatus> {
    await this.prisma.user.upsert({
      where: { id: userId },
      update: {},
      create: { id: userId },
    })

    const today = this.getToday()
    const todayRecord = await this.prisma.checkIn.findUnique({
      where: {
        userId_checkInDate: {
          userId,
          checkInDate: today,
        },
      },
    })

    const consecutiveDays = await this.calcConsecutiveDays(userId)
    const totalDays = await this.prisma.checkIn.count({ where: { userId } })

    return {
      checkedInToday: !!todayRecord,
      consecutiveDays,
      totalDays,
      todayPoints: this.calcTodayPoints(consecutiveDays),
    }
  }

  /**
   * 用户今日打卡
   */
  async checkIn(userId: string): Promise<CheckInResult> {
    await this.prisma.user.upsert({
      where: { id: userId },
      update: {},
      create: { id: userId },
    })

    const today = this.getToday()

    // 幂等：今天已打卡则直接返回状态
    const existing = await this.prisma.checkIn.findUnique({
      where: {
        userId_checkInDate: {
          userId,
          checkInDate: today,
        },
      },
    })

    if (existing) {
      const status = await this.getStatus(userId)
      return {
        checkedInToday: true,
        consecutiveDays: status.consecutiveDays,
        totalDays: status.totalDays,
        reward: { points: 0, unlockedAchievements: [] as UnlockedAchievementInfo[] },
      }
    }

    // 创建今日打卡记录
    await this.prisma.checkIn.create({
      data: {
        userId,
        checkInDate: today,
      },
    })

    // 重新计算连续天数（包含今天）
    const consecutiveDays = await this.calcConsecutiveDays(userId)
    const totalDays = await this.prisma.checkIn.count({ where: { userId } })

    // 计算今日奖励积分
    const points = this.calcTodayPoints(consecutiveDays)

    // 发放积分
    if (points > 0) {
      await this.usersService.addPoints(
        userId,
        points,
        'daily_check_in',
        `每日打卡（连续 ${consecutiveDays} 天）`,
      )
    }

    // 解锁打卡相关成就（传入已计算好的连续天数，避免重复查询）
    const newAchievementCodes = await this.usersService.checkAndUnlockAchievements(
      userId,
      consecutiveDays,
    )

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
      checkedInToday: true,
      consecutiveDays,
      totalDays,
      reward: {
        points,
        unlockedAchievements,
      },
    }
  }

  /**
   * 计算连续打卡天数（包含今天，如果今天已打卡）
   */
  private async calcConsecutiveDays(userId: string): Promise<number> {
    const records = await this.prisma.checkIn.findMany({
      where: { userId },
      orderBy: { checkInDate: 'desc' },
      select: { checkInDate: true },
    })

    if (records.length === 0) return 0

    const today = this.getToday()
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)

    // 如果今天没打卡，且昨天也没打卡，则连续天数为 0
    const latest = records[0].checkInDate
    const latestStr = this.formatDate(latest)
    const todayStr = this.formatDate(today)
    const yesterdayStr = this.formatDate(yesterday)

    if (latestStr !== todayStr && latestStr !== yesterdayStr) {
      return 0
    }

    let consecutive = 1
    for (let i = 1; i < records.length; i++) {
      const prev = this.formatDate(records[i - 1].checkInDate)
      const curr = this.formatDate(records[i].checkInDate)

      const expectedPrev = new Date(records[i].checkInDate)
      expectedPrev.setDate(expectedPrev.getDate() + 1)

      if (prev === this.formatDate(expectedPrev)) {
        consecutive++
      } else {
        break
      }
    }

    return consecutive
  }

  /**
   * 计算今日打卡可获得的积分
   */
  private calcTodayPoints(consecutiveDays: number): number {
    // 基础每日打卡 2 分
    let points = 2

    // 连续 7 天额外 10 分
    if (consecutiveDays >= 7) {
      points += 10
    }

    // 连续 30 天额外 50 分
    if (consecutiveDays >= 30) {
      points += 50
    }

    return points
  }

  private getToday(): Date {
    const now = new Date()
    now.setHours(0, 0, 0, 0)
    return now
  }

  private formatDate(date: Date): string {
    const d = new Date(date)
    d.setHours(0, 0, 0, 0)
    return d.toISOString().split('T')[0]
  }
}
