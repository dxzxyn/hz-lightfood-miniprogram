import { IsEnum, IsNotEmpty, IsString } from 'class-validator'

export enum FavoriteType {
  TREASURE = 'treasure',
  PASS = 'pass',
  WANT = 'want',
}

export class CreateFavoriteDto {
  @IsString()
  @IsNotEmpty()
  userId: string

  @IsString()
  @IsNotEmpty()
  restaurantId: string

  @IsEnum(FavoriteType)
  @IsNotEmpty()
  type: FavoriteType
}
