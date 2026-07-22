import { get } from './request'
import type {
  Restaurant,
  RestaurantListResponse,
  RestaurantQueryParams,
  DailyInspirationResponse,
} from '@/types/restaurant'

/** 获取餐厅列表 */
export function getRestaurantList(params: RestaurantQueryParams): Promise<RestaurantListResponse> {
  return get<RestaurantListResponse>('/api/restaurants', params)
}

/** 获取餐厅详情 */
export function getRestaurantDetail(id: string, userId?: string): Promise<Restaurant> {
  return get<Restaurant>(`/api/restaurants/${id}`, userId ? { userId } : undefined)
}

/** 获取每日轻食灵感推荐 */
export function getDailyInspiration(params: {
  lat?: number
  lng?: number
}): Promise<DailyInspirationResponse> {
  return get<DailyInspirationResponse>('/api/restaurants/daily-inspiration', params)
}
