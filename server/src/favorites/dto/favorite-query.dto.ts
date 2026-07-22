import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator'
import { FavoriteType } from './create-favorite.dto'

export class FavoriteQueryDto {
  @IsString()
  @IsNotEmpty()
  userId: string

  @IsOptional()
  @IsEnum(FavoriteType)
  type?: FavoriteType
}
