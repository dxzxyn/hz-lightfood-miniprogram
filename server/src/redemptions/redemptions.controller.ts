import { Body, Controller, Get, Post, Query } from '@nestjs/common'
import { RedemptionsService } from './redemptions.service'
import { RedeemDto } from './dto/redeem.dto'

@Controller('api/redemptions')
export class RedemptionsController {
  constructor(private readonly redemptionsService: RedemptionsService) {}

  @Get('items')
  async getItems(@Query('userId') userId: string) {
    if (!userId) {
      return { items: [] }
    }
    const items = await this.redemptionsService.getItems(userId)
    return { items }
  }

  @Post('redeem')
  async redeem(
    @Query('userId') userId: string,
    @Body() dto: RedeemDto,
  ) {
    if (!userId) {
      return { success: false, message: '请先登录' }
    }
    const result = await this.redemptionsService.redeemItem(
      userId,
      dto.itemId,
      dto.quantity || 1,
    )
    return result
  }

  @Get('my')
  async getMyRedemptions(@Query('userId') userId: string) {
    if (!userId) {
      return { list: [] }
    }
    const list = await this.redemptionsService.getMyRedemptions(userId)
    return { list }
  }
}
