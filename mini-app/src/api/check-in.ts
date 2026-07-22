import { get, post } from './request'

export interface CheckInStatus {
  checkedInToday: boolean
  consecutiveDays: number
  totalDays: number
  todayPoints: number
}

export interface UnlockedAchievementInfo {
  code: string
  name: string
  description: string
  icon: string
}

export interface CheckInResult {
  success: boolean
  checkedInToday: boolean
  consecutiveDays: number
  totalDays: number
  reward: {
    points: number
    unlockedAchievements: UnlockedAchievementInfo[]
  }
}

/** 获取今日打卡状态 */
export function getCheckInStatus(userId: string): Promise<CheckInStatus> {
  return get<CheckInStatus>('/api/check-ins/status', { userId })
}

/** 执行今日打卡 */
export function checkInToday(userId: string): Promise<CheckInResult> {
  return post<CheckInResult>('/api/check-ins', {}, { params: { userId } })
}

/** 开发环境专用：重置今日打卡状态 */
export function resetTodayCheckIn(userId: string): Promise<{ success: boolean; deleted: boolean }> {
  return post<{ success: boolean; deleted: boolean }>('/api/check-ins/reset', {}, { params: { userId } })
}
