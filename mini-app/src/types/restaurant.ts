// 餐厅相关类型定义

/** 餐厅数据模型 */
export interface Restaurant {
  id: string
  name: string
  district: string
  address: string
  type: string
  tags: string[]
  signatureDishes: string[]
  priceMin: number
  priceMax: number
  rating: number
  healthScore: number
  isVerified: boolean
  status: string
  cover?: string
  lat?: number
  lng?: number
  distance?: number | null
  matchScore?: number
  description?: string
  createdAt: string
  updatedAt: string
}

/** 分页信息 */
export interface Pagination {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

/** 餐厅列表响应 */
export interface RestaurantListResponse {
  list: Restaurant[]
  pagination: Pagination
}

/** 餐厅列表查询参数 */
export interface RestaurantQueryParams {
  page?: number
  pageSize?: number
  keyword?: string
  district?: string
  type?: string
  tags?: string
  minHealthScore?: number
  maxPrice?: number
  lat?: number
  lng?: number
  userId?: string
  sortBy?: 'rating' | 'healthScore' | 'priceMin' | 'createdAt' | 'distance'
  sortOrder?: 'asc' | 'desc'
}

/** 收藏类型 */
export type FavoriteType = 'treasure' | 'pass' | 'want'

/** 食记评分类型 */
export type FoodLogRating = 'amazing' | 'worth_trying' | 'average' | 'avoid'

/** 食记数据模型 */
export interface FoodLog {
  id: string
  userId: string
  restaurantId?: string
  dishId?: string
  photos: string[]
  rating: FoodLogRating
  diary?: string
  calories?: number
  likeCount: number
  isLiked?: boolean
  logDate: string
  createdAt: string
  updatedAt: string
  restaurant?: {
    id: string
    name: string
    cover?: string
    district: string
  }
  dish?: {
    id: string
    name: string
    cover?: string
  }
}

/** 食记列表响应 */
export interface FoodLogListResponse {
  list: FoodLog[]
  pagination: Pagination
}

/** 每日灵感推荐项 */
export interface InspirationItem {
  type: 'discount' | 'new_shop'
  restaurant: Restaurant
  distance: number | null
  reason: string
}

/** 每日灵感推荐响应 */
export interface DailyInspirationResponse {
  date: string
  discount: InspirationItem | null
  newShop: InspirationItem | null
}

/** 健康标签配置 */
export interface HealthTagConfig {
  label: string
  value: string
  color: string
  bgColor: string
}

/** 区域选项 */
export interface DistrictOption {
  label: string
  value: string
}

/** 类型选项 */
export interface TypeOption {
  label: string
  value: string
}
