import { get } from './request'

export interface LeaderboardUser {
  rank: number
  id: string
  nickname: string
  avatar: string
  achievementCount: number
  totalPoints: number
}

export type LeaderboardType = 'achievements' | 'points'

export interface LeaderboardResult {
  list: LeaderboardUser[]
  currentUser: LeaderboardUser | null
}

/** 获取排行榜 */
export function getLeaderboard(
  userId: string,
  type: LeaderboardType = 'achievements',
  limit = 20,
): Promise<LeaderboardResult> {
  return get<LeaderboardResult>('/api/users/leaderboard', { userId, type, limit })
}
