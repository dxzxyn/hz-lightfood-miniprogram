import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { CreateSubmissionDto } from './dto/create-submission.dto'
import { UsersService } from '../users/users.service'

export interface SubmissionResult {
  id: string
  name: string
  district: string
  address: string
  type: string
  tags: string[]
  signatureDishes: string[]
  priceMin: number
  priceMax: number
  cover: string | null
  lat: number | null
  lng: number | null
  description: string | null
  status: string
  reviewNote: string | null
  createdAt: Date
  updatedAt: Date
}

export interface AuditResult {
  submission: SubmissionResult
  reward: {
    points: number
    unlockedAchievements: { code: string; name: string; description: string; icon: string }[]
  }
}

@Injectable()
export class SubmissionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
  ) {}

  private toResult(item: any): SubmissionResult {
    return {
      id: item.id,
      name: item.name,
      district: item.district,
      address: item.address,
      type: item.type,
      tags: item.tags || [],
      signatureDishes: item.signatureDishes || [],
      priceMin: item.priceMin,
      priceMax: item.priceMax,
      cover: item.cover,
      lat: item.lat,
      lng: item.lng,
      description: item.description,
      status: item.status,
      reviewNote: item.reviewNote,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    }
  }

  async create(userId: string, dto: CreateSubmissionDto): Promise<SubmissionResult> {
    await this.prisma.user.upsert({
      where: { id: userId },
      update: {},
      create: { id: userId },
    })

    const item = await this.prisma.submission.create({
      data: {
        userId,
        name: dto.name,
        district: dto.district,
        address: dto.address,
        type: dto.type,
        tags: dto.tags || [],
        signatureDishes: dto.signatureDishes || [],
        priceMin: dto.priceMin,
        priceMax: dto.priceMax,
        cover: dto.cover,
        lat: dto.lat,
        lng: dto.lng,
        description: dto.description,
        status: 'pending',
      },
    })

    return this.toResult(item)
  }

  async findByUser(userId: string): Promise<SubmissionResult[]> {
    const list = await this.prisma.submission.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    })
    return list.map((item) => this.toResult(item))
  }

  async findAll(): Promise<SubmissionResult[]> {
    const list = await this.prisma.submission.findMany({
      orderBy: { createdAt: 'desc' },
    })
    return list.map((item) => this.toResult(item))
  }

  async audit(submissionId: string, status: 'approved' | 'rejected', reviewNote?: string): Promise<AuditResult> {
    const submission = await this.prisma.submission.findUnique({
      where: { id: submissionId },
    })

    if (!submission) {
      throw new NotFoundException('提交记录不存在')
    }

    if (submission.status !== 'pending') {
      throw new Error('只能审核待审核的提交')
    }

    const updated = await this.prisma.submission.update({
      where: { id: submissionId },
      data: {
        status,
        reviewNote: reviewNote || null,
      },
    })

    let points = 0
    const unlockedAchievements: { code: string; name: string; description: string; icon: string }[] = []

    if (status === 'approved') {
      const userId = submission.userId

      // 审核通过奖励积分
      points = 20
      await this.usersService.addPoints(userId, points, 'submit_shop_approved', '提交新店审核通过')

      // 解锁城市探索者成就（不存在则自动创建）
      const achievementCode = 'city_explorer'
      let achievement = await this.prisma.achievement.findUnique({
        where: { code: achievementCode },
      })

      if (!achievement) {
        achievement = await this.prisma.achievement.create({
          data: {
            code: achievementCode,
            name: '城市探索者',
            description: '成功提交一家新店并通过审核',
            icon: '🏙️',
            condition: '提交新店并通过审核',
          },
        })
      }

      const unlocked = await this.usersService.unlockAchievement(userId, achievementCode)
      if (unlocked) {
        const created = await this.prisma.userAchievement.findUnique({
          where: {
            userId_achievementId: {
              userId,
              achievementId: achievement.id,
            },
          },
        })
        // 只有当解锁记录是刚刚创建的（不存在于之前）才视为新解锁
        if (created && created.unlockedAt >= new Date(Date.now() - 5000)) {
          unlockedAchievements.push({
            code: achievement.code,
            name: achievement.name,
            description: achievement.description,
            icon: achievement.icon || '🏙️',
          })
        }
      }
    }

    return {
      submission: this.toResult(updated),
      reward: { points, unlockedAchievements },
    }
  }
}
