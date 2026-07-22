import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RestaurantQueryDto, DailyInspirationQueryDto } from './dto/restaurant-query.dto';

@Injectable()
export class RestaurantsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Haversine 公式计算两点球面距离（单位：km）
   */
  private haversineDistance(
    lat1: number,
    lng1: number,
    lat2: number,
    lng2: number,
  ): number {
    const R = 6371; // 地球半径 km
    const dLat = this.toRadians(lat2 - lat1);
    const dLng = this.toRadians(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRadians(lat1)) *
        Math.cos(this.toRadians(lat2)) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private toRadians(degrees: number): number {
    return degrees * (Math.PI / 180);
  }

  /**
   * 计算餐厅与用户的匹配度分数（0-100）
   */
  private calculateMatchScore(
    preferences: string[],
    restaurantTags: string[],
    healthScore: number,
  ): number {
    if (!preferences || preferences.length === 0) {
      // 用户未设置偏好时，基于健康分给出一个基础匹配度
      return Math.min(100, Math.round(60 + healthScore * 0.4));
    }

    const matched = preferences.filter((p) => restaurantTags.includes(p)).length;
    return Math.min(100, Math.round(60 + matched * 20));
  }

  async findAll(query: RestaurantQueryDto) {
    const {
      page = 1,
      pageSize = 10,
      keyword,
      userId,
      district,
      type,
      tags,
      minHealthScore,
      maxPrice,
      lat,
      lng,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    let userPreferences: string[] = [];
    if (userId) {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { dietaryPreferences: true },
      });
      userPreferences = user?.dietaryPreferences || [];
    }

    const where: Prisma.RestaurantWhereInput = {};

    if (keyword) {
      where.OR = [
        { name: { contains: keyword, mode: 'insensitive' } },
        { description: { contains: keyword, mode: 'insensitive' } },
        { address: { contains: keyword, mode: 'insensitive' } },
      ];
    }

    if (district) {
      where.district = district;
    }

    if (type) {
      where.type = type;
    }

    if (tags && tags.length > 0) {
      where.tags = {
        hasSome: tags,
      };
    }

    if (minHealthScore !== undefined) {
      where.healthScore = {
        ...(where.healthScore as Prisma.IntFilter),
        gte: minHealthScore,
      };
    }

    if (maxPrice !== undefined) {
      where.priceMin = {
        ...(where.priceMin as Prisma.IntFilter),
        lte: maxPrice,
      };
    }

    const hasLocation = lat != null && lng != null;
    const sortByDistance = sortBy === 'distance';

    let list: Array<Record<string, any>> = [];
    let total = 0;

    if (sortByDistance && hasLocation) {
      // 按距离排序：先查询全部符合条件的数据，计算距离后排序，再内存分页
      const allItems = await this.prisma.restaurant.findMany({ where });
      list = allItems
        .map((item) => ({
          ...item,
          distance:
            item.lat != null && item.lng != null
              ? Number(
                  this.haversineDistance(lat, lng, item.lat, item.lng).toFixed(2),
                )
              : null,
          matchScore: this.calculateMatchScore(
            userPreferences,
            item.tags || [],
            item.healthScore,
          ),
        }))
        .sort((a, b) => {
          // 没有坐标的排在最后
          if (a.distance == null) return 1;
          if (b.distance == null) return -1;
          return sortOrder === 'asc'
            ? a.distance - b.distance
            : b.distance - a.distance;
        });

      total = list.length;
      const skip = (page - 1) * pageSize;
      list = list.slice(skip, skip + pageSize);
    } else {
      // 非距离排序：使用 Prisma 分页
      const skip = (page - 1) * pageSize;

      const orderBy: Prisma.RestaurantOrderByWithRelationInput = {};
      if (sortBy === 'priceMin') {
        orderBy.priceMin = sortOrder as Prisma.SortOrder;
      } else {
        orderBy[sortBy as keyof Prisma.RestaurantOrderByWithRelationInput] =
          sortOrder as Prisma.SortOrder;
      }

      const [items, count] = await Promise.all([
        this.prisma.restaurant.findMany({
          where,
          skip,
          take: pageSize,
          orderBy,
        }),
        this.prisma.restaurant.count({ where }),
      ]);

      total = count;
      list = items.map((item) => ({
        ...item,
        distance:
          hasLocation && item.lat != null && item.lng != null
            ? Number(
                this.haversineDistance(lat, lng, item.lat, item.lng).toFixed(2),
              )
            : null,
        matchScore: this.calculateMatchScore(
          userPreferences,
          item.tags || [],
          item.healthScore,
        ),
      }));
    }

    return {
      list,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  async findOne(id: string, userId?: string) {
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id },
    });

    if (!restaurant) {
      throw new NotFoundException(`Restaurant with id ${id} not found`);
    }

    let userPreferences: string[] = [];
    if (userId) {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { dietaryPreferences: true },
      });
      userPreferences = user?.dietaryPreferences || [];
    }

    return {
      ...restaurant,
      matchScore: this.calculateMatchScore(
        userPreferences,
        restaurant.tags || [],
        restaurant.healthScore,
      ),
    };
  }

  /**
   * 每日轻食灵感推荐
   * - discount：1 家附近今日特惠店铺
   * - newShop：1 家附近高分新店
   */
  async getDailyInspiration(query: DailyInspirationQueryDto) {
    const { lat, lng } = query;
    const hasLocation = lat != null && lng != null;

    // 使用中国时区（Asia/Shanghai）计算"今日"，避免服务器时区差异导致日期错误
    const shanghaiParts = new Intl.DateTimeFormat('zh-CN', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const year = shanghaiParts.find((p) => p.type === 'year')!.value;
    const month = shanghaiParts.find((p) => p.type === 'month')!.value;
    const day = shanghaiParts.find((p) => p.type === 'day')!.value;
    const dateStr = `${year}-${month}-${day}`;
    const today = new Date(`${dateStr}T00:00:00+08:00`);

    const thirtyDaysAgo = new Date(today);
    thirtyDaysAgo.setDate(today.getDate() - 30);

    // 1. 今日特惠候选：有特惠文案、未过期、已开业、已验证、有坐标
    const discountCandidates = await this.prisma.restaurant.findMany({
      where: {
        status: '已开业',
        isVerified: true,
        specialOffer: { not: null },
        OR: [
          { specialOfferEnd: null },
          { specialOfferEnd: { gte: today } },
        ],
        lat: { not: null },
        lng: { not: null },
      },
    });

    // 2. 高分新店候选：30 天内创建、评分 >= 4.0、已开业、已验证、有坐标
    const newShopCandidates = await this.prisma.restaurant.findMany({
      where: {
        status: '已开业',
        isVerified: true,
        createdAt: { gte: thirtyDaysAgo },
        rating: { gte: 4.0 },
        lat: { not: null },
        lng: { not: null },
      },
    });

    const buildItem = (
      restaurant: typeof discountCandidates[number],
      type: 'discount' | 'new_shop',
    ) => {
      const distance =
        hasLocation && restaurant.lat != null && restaurant.lng != null
          ? Number(this.haversineDistance(lat, lng, restaurant.lat, restaurant.lng).toFixed(2))
          : null;

      const distanceText = distance != null ? `距离 ${distance}km` : '距离未知';
      const reason =
        type === 'discount'
          ? `${distanceText} · ${restaurant.specialOffer}`
          : `${distanceText} · 评分 ${restaurant.rating.toFixed(1)} · 健康分 ${restaurant.healthScore}`;

      return {
        type,
        restaurant,
        distance,
        reason,
      };
    };

    const sortByDistance = (
      a: typeof discountCandidates[number],
      b: typeof discountCandidates[number],
    ) => {
      if (!hasLocation) return 0;
      const distA =
        a.lat != null && a.lng != null
          ? this.haversineDistance(lat, lng, a.lat, a.lng)
          : Infinity;
      const distB =
        b.lat != null && b.lng != null
          ? this.haversineDistance(lat, lng, b.lat, b.lng)
          : Infinity;
      if (distA !== distB) return distA - distB;
      if (b.rating !== a.rating) return b.rating - a.rating;
      return b.healthScore - a.healthScore;
    };

    const discountList = discountCandidates.sort(sortByDistance);
    const newShopList = newShopCandidates.sort(sortByDistance);

    const discount = discountList.length > 0 ? buildItem(discountList[0], 'discount') : null;

    // 如果同一家店同时是最近的特惠店和最近的新店，新店推荐取下一个候选，
    // 保证两张卡片展示不同门店，提升首页内容丰富度
    let newShop: ReturnType<typeof buildItem> | null = null;
    if (newShopList.length > 0) {
      const firstNewShop = newShopList[0];
      if (discount && firstNewShop.id === discount.restaurant.id && newShopList.length > 1) {
        newShop = buildItem(newShopList[1], 'new_shop');
      } else {
        newShop = buildItem(firstNewShop, 'new_shop');
      }
    }

    return {
      date: dateStr,
      discount,
      newShop,
    };
  }
}
