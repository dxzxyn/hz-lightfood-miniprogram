import { request } from './request'
import type { FavoriteType } from '@/types/restaurant'

export interface FavoriteRecord {
  id: string
  userId: string
  restaurantId: string
  type: FavoriteType
  createdAt: string
  restaurant: {
    id: string
    name: string
    district: string
    address: string
    type: string
    rating: number
    healthScore: number
    priceMin: number
    priceMax: number
    cover: string | null
    lat: number
    lng: number
  }
}

export interface UnlockedAchievementInfo {
  code: string
  name: string
  description: string
  icon: string
}

export interface FavoriteReward {
  points: number
  unlockedAchievements: UnlockedAchievementInfo[]
}

export interface AddFavoriteResult {
  favorite: FavoriteRecord
  reward: FavoriteReward
}

export function addFavorite(userId: string, restaurantId: string, type: FavoriteType) {
  return request<AddFavoriteResult>({
    url: '/api/favorites',
    method: 'POST',
    data: { userId, restaurantId, type },
  })
}

export function removeFavorite(userId: string, restaurantId: string, type?: FavoriteType) {
  const params: Record<string, string> = { userId, restaurantId }
  if (type) {
    params.type = type
  }
  return request<{ success: boolean }>({
    url: '/api/favorites',
    method: 'DELETE',
    params,
  })
}

export function getFavorites(userId: string, type?: FavoriteType) {
  const params: Record<string, string> = { userId }
  if (type) {
    params.type = type
  }
  return request<FavoriteRecord[]>({
    url: '/api/favorites',
    method: 'GET',
    params,
  })
}

export function getMyFavorite(userId: string, restaurantId: string) {
  return getFavorites(userId).then((list) => {
    return list.find((item) => item.restaurantId === restaurantId) || null
  })
}
