import { get, put } from './request'

export interface UserProfile {
  id: string
  nickname: string | null
  avatar: string | null
  dailyCalorieGoal: number | null
  dietaryPreferences: string[]
  stats: {
    favoriteCount: number
    foodLogCount: number
    todayCalories: number
    totalPoints: number
    receivedLikes: number
  }
  achievements: {
    code: string
    name: string
    description: string
    icon: string | null
    unlockedAt: string
  }[]
  recentPoints: {
    id: string
    points: number
    action: string
    description: string | null
    createdAt: string
  }[]
}

export interface UpdateUserData {
  nickname?: string
  avatar?: string
  dailyCalorieGoal?: number
  dietaryPreferences?: string[]
}

export interface AchievementItem {
  id: string
  code: string
  name: string
  description: string
  icon: string
  condition: string
  unlocked: boolean
  unlockedAt: string | null
}

export interface PointRecord {
  id: string
  points: number
  action: string
  description: string | null
  createdAt: string
}

export interface PointRecordsResponse {
  list: PointRecord[]
  total: number
  totalPoints: number
  pagination: {
    page: number
    pageSize: number
    totalPages: number
  }
}

/** 获取用户档案 */
export function getUserProfile(userId: string): Promise<UserProfile> {
  return get<UserProfile>('/api/users/me', { userId })
}

/** 更新用户档案 */
export function updateUserProfile(userId: string, data: UpdateUserData): Promise<UserProfile> {
  return put<UserProfile>('/api/users/me', data, { params: { userId } })
}

/** 获取用户成就列表（包含所有成就及解锁状态） */
export function getUserAchievements(userId: string): Promise<AchievementItem[]> {
  return get<AchievementItem[]>(`/api/users/${userId}/achievements`)
}

/** 获取用户积分明细 */
export function getUserPointRecords(
  userId: string,
  page = 1,
  pageSize = 20,
): Promise<PointRecordsResponse> {
  return get<PointRecordsResponse>('/api/users/me/points', { userId, page, pageSize })
}
