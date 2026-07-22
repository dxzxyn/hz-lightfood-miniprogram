import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { RestaurantsService } from './restaurants.service';
import { RestaurantQueryDto, DailyInspirationQueryDto } from './dto/restaurant-query.dto';

@ApiTags('餐厅')
@Controller('api/restaurants')
export class RestaurantsController {
  constructor(private readonly restaurantsService: RestaurantsService) {}

  @Get()
  @ApiOperation({ summary: '获取餐厅列表', description: '支持分页、搜索、区域筛选、标签筛选、价格筛选、健康分筛选和排序' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: '页码，默认 1' })
  @ApiQuery({ name: 'pageSize', required: false, type: Number, description: '每页数量，默认 10' })
  @ApiQuery({ name: 'keyword', required: false, type: String, description: '关键词搜索（名称/描述/地址）' })
  @ApiQuery({ name: 'district', required: false, type: String, description: '区域筛选，如：惠城区' })
  @ApiQuery({ name: 'type', required: false, type: String, description: '类型筛选，如：轻食沙拉' })
  @ApiQuery({ name: 'tags', required: false, type: String, description: '标签筛选，多个用逗号分隔，如：低热量,高蛋白' })
  @ApiQuery({ name: 'minHealthScore', required: false, type: Number, description: '最低健康分' })
  @ApiQuery({ name: 'maxPrice', required: false, type: Number, description: '最高价格' })
  @ApiQuery({ name: 'lat', required: false, type: Number, description: '用户当前纬度，用于计算距离' })
  @ApiQuery({ name: 'lng', required: false, type: Number, description: '用户当前经度，用于计算距离' })
  @ApiQuery({ name: 'sortBy', required: false, type: String, description: '排序字段：rating | healthScore | priceMin | createdAt | distance' })
  @ApiQuery({ name: 'sortOrder', required: false, type: String, description: '排序方向：asc | desc' })
  findAll(@Query() query: RestaurantQueryDto) {
    return this.restaurantsService.findAll(query);
  }

  @Get('daily-inspiration')
  @ApiOperation({ summary: '每日轻食灵感推荐', description: '返回 1 家附近今日特惠店铺和 1 家附近高分新店' })
  @ApiQuery({ name: 'lat', required: false, type: Number, description: '用户当前纬度' })
  @ApiQuery({ name: 'lng', required: false, type: Number, description: '用户当前经度' })
  getDailyInspiration(@Query() query: DailyInspirationQueryDto) {
    return this.restaurantsService.getDailyInspiration(query);
  }

  @Get(':id')
  @ApiOperation({ summary: '获取餐厅详情' })
  @ApiQuery({ name: 'userId', required: false, type: String, description: '用户ID，用于计算匹配度' })
  findOne(@Param('id') id: string, @Query('userId') userId?: string) {
    return this.restaurantsService.findOne(id, userId);
  }
}
