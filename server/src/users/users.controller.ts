import {
  Controller,
  Get,
  Put,
  Query,
  Body,
  Param,
  DefaultValuePipe,
  ParseIntPipe,
} from '@nestjs/common'
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger'
import { UsersService } from './users.service'
import { UpdateUserDto } from './dto/update-user.dto'

@ApiTags('用户中心')
@Controller('api/users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: '获取当前用户档案', description: '返回用户资料、收藏/食记统计、今日卡路里、积分、成就等信息' })
  @ApiQuery({ name: 'userId', required: true, description: '用户ID' })
  getProfile(@Query('userId') userId: string) {
    return this.usersService.getProfile(userId)
  }

  @Put('me')
  @ApiOperation({ summary: '更新用户档案', description: '支持更新昵称、头像、每日卡路里目标' })
  updateProfile(
    @Query('userId') userId: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.usersService.updateProfile(userId, dto)
  }

  @Get('me/points')
  @ApiOperation({ summary: '获取用户积分明细' })
  @ApiQuery({ name: 'userId', required: true })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'pageSize', required: false })
  getPointRecords(
    @Query('userId') userId: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('pageSize', new DefaultValuePipe(20), ParseIntPipe) pageSize: number,
  ) {
    return this.usersService.getPointRecords(userId, page, pageSize)
  }

  @Get(':userId/achievements')
  @ApiOperation({ summary: '获取用户成就列表' })
  getAchievements(@Param('userId') userId: string) {
    return this.usersService.getAchievements(userId)
  }

  @Get(':userId/achievements/:code/share')
  @ApiOperation({ summary: '获取成就分享数据' })
  getAchievementShare(
    @Param('userId') userId: string,
    @Param('code') code: string,
  ) {
    return this.usersService.getAchievementShare(userId, code)
  }

  @Get('leaderboard')
  @ApiOperation({ summary: '获取排行榜' })
  @ApiQuery({ name: 'type', required: false, description: 'achievements | points' })
  @ApiQuery({ name: 'limit', required: false, description: '返回条数，默认 20' })
  @ApiQuery({ name: 'userId', required: false, description: '当前用户ID' })
  getLeaderboard(
    @Query('type') type: 'achievements' | 'points' = 'achievements',
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @Query('userId') userId?: string,
  ) {
    return this.usersService.getLeaderboard(type, limit, userId)
  }

  @Get('tasks')
  @ApiOperation({ summary: '获取用户任务中心' })
  @ApiQuery({ name: 'userId', required: true })
  getTasks(@Query('userId') userId: string) {
    return this.usersService.getTasks(userId)
  }
}
