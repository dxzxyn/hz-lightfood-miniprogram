import { post } from './request'

export interface WeappLoginData {
  code: string
  nickname?: string
  avatar?: string
}

export interface WeappLoginResult {
  user: {
    id: string
    openid: string
    nickname: string | null
    avatar: string | null
    dailyCalorieGoal: number
    dietaryPreferences: string[]
    createdAt: string
    updatedAt: string
  }
  token: string | null
  isNewUser: boolean
}

/** 微信小程序登录 */
export function weappLogin(data: WeappLoginData): Promise<WeappLoginResult> {
  return post<WeappLoginResult>('/api/auth/weapp', data)
}
