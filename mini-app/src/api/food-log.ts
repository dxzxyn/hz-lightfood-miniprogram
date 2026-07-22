import { get, post, put, del, request } from './request'
import { uploadImage } from './upload'
import type { FoodLog, FoodLogListResponse, FoodLogRating } from '@/types/restaurant'

export { uploadImage }

export interface CreateFoodLogData {
  userId: string
  restaurantId?: string
  dishId?: string
  photos?: string[]
  rating?: FoodLogRating
  diary?: string
  calories?: number
}

export interface UpdateFoodLogData {
  restaurantId?: string
  dishId?: string
  photos?: string[]
  rating?: FoodLogRating
  diary?: string
  calories?: number
}

export interface UnlockedAchievementInfo {
  code: string
  name: string
  description: string
  icon: string
}

export interface FoodLogReward {
  points: number
  unlockedAchievements: UnlockedAchievementInfo[]
}

export interface CreateFoodLogResult {
  foodLog: FoodLog
  reward: FoodLogReward
}

/** 创建食记 */
export function createFoodLog(data: CreateFoodLogData): Promise<CreateFoodLogResult> {
  return post<CreateFoodLogResult>('/api/food-logs', data)
}

/** 查询食记列表 */
export function getFoodLogs(params: {
  userId?: string
  restaurantId?: string
  currentUserId?: string
  page?: number
  pageSize?: number
}): Promise<FoodLogListResponse> {
  return get<FoodLogListResponse>('/api/food-logs', params)
}

/** 查询食记详情 */
export function getFoodLogDetail(id: string, currentUserId: string): Promise<FoodLog> {
  return get<FoodLog>(`/api/food-logs/${id}`, { currentUserId })
}

/** 更新食记 */
export function updateFoodLog(
  id: string,
  userId: string,
  data: UpdateFoodLogData,
): Promise<FoodLog> {
  return put<FoodLog>(`/api/food-logs/${id}`, data, { params: { userId } })
}

/** 删除食记 */
export function deleteFoodLog(id: string, userId: string) {
  return del(`/api/food-logs/${id}`, undefined, { params: { userId } })
}

export interface LikeFoodLogResult {
  success: boolean
  alreadyLiked?: boolean
  authorReward?: FoodLogReward
}

/** 点赞食记 */
export function likeFoodLog(id: string, userId: string): Promise<LikeFoodLogResult> {
  return post<LikeFoodLogResult>(`/api/food-logs/${id}/like`, { userId })
}

/** 取消点赞 */
export function unlikeFoodLog(id: string, userId: string): Promise<{ success: boolean; notLiked?: boolean }> {
  return del<{ success: boolean; notLiked?: boolean }>(`/api/food-logs/${id}/like`, undefined, { params: { userId } })
}
