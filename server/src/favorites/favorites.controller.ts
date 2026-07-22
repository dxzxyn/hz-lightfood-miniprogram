import { Body, Controller, Delete, Get, Post, Query } from '@nestjs/common'
import { FavoritesService } from './favorites.service'
import { CreateFavoriteDto, FavoriteType } from './dto/create-favorite.dto'
import { FavoriteQueryDto } from './dto/favorite-query.dto'

@Controller('api/favorites')
export class FavoritesController {
  constructor(private readonly favoritesService: FavoritesService) {}

  @Post()
  create(@Body() dto: CreateFavoriteDto) {
    return this.favoritesService.create(dto)
  }

  @Get()
  findAll(@Query() query: FavoriteQueryDto) {
    return this.favoritesService.findAll(query)
  }

  @Delete()
  remove(
    @Query('userId') userId: string,
    @Query('restaurantId') restaurantId: string,
    @Query('type') type?: FavoriteType,
  ) {
    return this.favoritesService.remove(userId, restaurantId, type)
  }
}
