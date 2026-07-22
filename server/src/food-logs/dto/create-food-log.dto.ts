import { IsNotEmpty, IsOptional, IsString, IsArray, IsInt, IsEnum } from 'class-validator'

export enum FoodLogRating {
  AMAZING = 'amazing',
  WORTH_TRYING = 'worth_trying',
  AVERAGE = 'average',
  AVOID = 'avoid',
}

export class CreateFoodLogDto {
  @IsNotEmpty({ message: '用户ID不能为空' })
  @IsString()
  userId: string

  @IsOptional()
  @IsString({ message: '餐厅ID格式不正确' })
  restaurantId?: string

  @IsOptional()
  @IsString({ message: '菜品ID格式不正确' })
  dishId?: string

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  photos?: string[]

  @IsOptional()
  @IsEnum(FoodLogRating, { message: '评分值不正确' })
  rating?: FoodLogRating

  @IsOptional()
  @IsString()
  diary?: string

  @IsOptional()
  @IsInt({ message: '卡路里必须是整数' })
  calories?: number
}
