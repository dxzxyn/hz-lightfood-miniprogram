import { Controller, Get, Post, Query, ForbiddenException } from '@nestjs/common'
import { CheckInsService } from './check-ins.service'

@Controller('api/check-ins')
export class CheckInsController {
  constructor(private readonly checkInsService: CheckInsService) {}

  @Get('status')
  async getStatus(@Query('userId') userId: string) {
    if (!userId) {
      return { checkedInToday: false, consecutiveDays: 0, totalDays: 0, todayPoints: 2 }
    }
    return this.checkInsService.getStatus(userId)
  }

  @Post()
  async checkIn(@Query('userId') userId: string) {
    if (!userId) {
      return { success: false, message: '请先登录' }
    }
    const result = await this.checkInsService.checkIn(userId)
    return { success: true, ...result }
  }

  @Post('reset')
  async resetToday(@Query('userId') userId: string) {
    // 生产环境禁止重置，其他环境（开发、未设置 NODE_ENV）允许
    if (process.env.NODE_ENV === 'production') {
      throw new ForbiddenException('仅在开发环境可用')
    }
    if (!userId) {
      return { success: false, message: '请先登录' }
    }
    const result = await this.checkInsService.resetTodayCheckIn(userId)
    return { success: true, ...result }
  }
}
