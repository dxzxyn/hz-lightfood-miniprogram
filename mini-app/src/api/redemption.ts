import { get, post } from './request'

export interface RedemptionItem {
  id: string
  name: string
  description: string | null
  icon: string
  pointsCost: number
  stock: number
  limitPerUser: number
  enabled: boolean
  redeemedCount: number
  remainingStock: number
}

export interface UserRedemption {
  id: string
  itemId: string
  name: string
  icon: string
  quantity: number
  totalPoints: number
  createdAt: string
}

export interface RedeemResult {
  success: boolean
  redemption: UserRedemption
  remainingPoints: number
}

/** 获取积分商城商品列表 */
export function getRedemptionItems(userId: string): Promise<{ items: RedemptionItem[] }> {
  return get<{ items: RedemptionItem[] }>('/api/redemptions/items', { userId })
}

/** 兑换商品 */
export function redeemItem(userId: string, itemId: string, quantity = 1): Promise<RedeemResult> {
  return post<RedeemResult>('/api/redemptions/redeem', { itemId, quantity }, { params: { userId } })
}

/** 获取我的兑换记录 */
export function getMyRedemptions(userId: string): Promise<{ list: UserRedemption[] }> {
  return get<{ list: UserRedemption[] }>('/api/redemptions/my', { userId })
}
