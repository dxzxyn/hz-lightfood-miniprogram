import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Query,
  Param,
  ValidationPipe,
} from '@nestjs/common'
import { FoodLogsService } from './food-logs.service'
import { CreateFoodLogDto } from './dto/create-food-log.dto'
import { UpdateFoodLogDto } from './dto/update-food-log.dto'
import { QueryFoodLogDto } from './dto/query-food-log.dto'

@Controller('api/food-logs')
export class FoodLogsController {
  constructor(private readonly foodLogsService: FoodLogsService) {}

  @Post()
  async create(@Body(ValidationPipe) dto: CreateFoodLogDto) {
    const data = await this.foodLogsService.create(dto)
    return data
  }

  @Get()
  async findAll(@Query(new ValidationPipe({ transform: true })) query: QueryFoodLogDto) {
    const data = await this.foodLogsService.findAll(query)
    return data
  }

  @Get(':id')
  async findOne(
    @Param('id') id: string,
    @Query('currentUserId') currentUserId?: string,
  ) {
    const data = await this.foodLogsService.findOne(id, currentUserId)
    return data
  }

  @Put(':id')
  async update(
    @Param('id') id: string,
    @Body(ValidationPipe) dto: UpdateFoodLogDto,
    @Query('userId') userId: string,
  ) {
    const data = await this.foodLogsService.update(id, userId, dto)
    return data
  }

  @Delete(':id')
  async remove(
    @Param('id') id: string,
    @Query('userId') userId: string,
  ) {
    const data = await this.foodLogsService.remove(id, userId)
    return data
  }

  @Post(':id/like')
  async like(
    @Param('id') id: string,
    @Body('userId') userId: string,
  ) {
    const data = await this.foodLogsService.like(id, userId)
    return data
  }

  @Delete(':id/like')
  async unlike(
    @Param('id') id: string,
    @Query('userId') userId: string,
  ) {
    const data = await this.foodLogsService.unlike(id, userId)
    return data
  }
}
