import { IsInt, IsOptional, IsString, Min } from 'class-validator'

export class RedeemDto {
  @IsString()
  itemId: string

  @IsInt()
  @Min(1)
  @IsOptional()
  quantity?: number = 1
}
