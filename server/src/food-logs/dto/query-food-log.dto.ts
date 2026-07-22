import { IsOptional, IsString, IsInt, Min } from 'class-validator'
import { Type } from 'class-transformer'

export class QueryFoodLogDto {
  @IsOptional()
  @IsString()
  userId?: string

  @IsOptional()
  @IsString({ message: '餐厅ID格式不正确' })
  restaurantId?: string

  @IsOptional()
  @IsString()
  currentUserId?: string // 当前登录用户，用于判断点赞状态

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize?: number = 10
}
