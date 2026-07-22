import { get } from './request'

export interface AchievementShareUser {
  id: string
  nickname: string
  avatar: string
}

export interface AchievementShareAchievement {
  id: string
  code: string
  name: string
  description: string
  icon: string
  condition: string
  unlocked: boolean
  unlockedAt: string | null
}

export interface AchievementShareResult {
  user: AchievementShareUser
  achievement: AchievementShareAchievement
  shareText: string
}

/** 获取成就分享数据 */
export function getAchievementShare(userId: string, code: string): Promise<AchievementShareResult> {
  return get<AchievementShareResult>(`/api/users/${userId}/achievements/${code}/share`)
}
