import { IsString, IsOptional } from 'class-validator'
import { ApiPropertyOptional } from '@nestjs/swagger'

export class WeappLoginDto {
  @IsString()
  code: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ description: '用户昵称' })
  nickname?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ description: '用户头像 URL' })
  avatar?: string
}
