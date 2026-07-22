import { IsOptional, IsString, IsInt, Min, Max, IsArray } from 'class-validator'

export class UpdateUserDto {
  @IsOptional()
  @IsString({ message: '昵称格式不正确' })
  nickname?: string

  @IsOptional()
  @IsString({ message: '头像格式不正确' })
  avatar?: string

  @IsOptional()
  @IsInt({ message: '每日卡路里目标必须是整数' })
  @Min(800, { message: '每日卡路里目标不能低于 800' })
  @Max(5000, { message: '每日卡路里目标不能超过 5000' })
  dailyCalorieGoal?: number

  @IsOptional()
  @IsArray({ message: '饮食偏好必须是数组' })
  @IsString({ each: true, message: '饮食偏好每项必须是字符串' })
  dietaryPreferences?: string[]
}
