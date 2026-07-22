import { IsOptional, IsString, IsArray, IsInt, IsEnum } from 'class-validator'
import { FoodLogRating } from './create-food-log.dto'

export class UpdateFoodLogDto {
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
