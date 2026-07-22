import { IsString, IsOptional, IsArray, IsInt, IsNumber, Min } from 'class-validator'

export class CreateSubmissionDto {
  @IsString()
  name: string

  @IsString()
  district: string

  @IsString()
  address: string

  @IsString()
  type: string

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[]

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  signatureDishes?: string[]

  @IsInt()
  @Min(0)
  priceMin: number

  @IsInt()
  @Min(0)
  priceMax: number

  @IsOptional()
  @IsString()
  cover?: string

  @IsOptional()
  @IsNumber()
  lat?: number

  @IsOptional()
  @IsNumber()
  lng?: number

  @IsOptional()
  @IsString()
  description?: string
}
