import { get, post, patch } from './request'

export interface SubmissionForm {
  name: string
  district: string
  address: string
  type: string
  tags?: string[]
  signatureDishes?: string[]
  priceMin: number
  priceMax: number
  cover?: string
  lat?: number
  lng?: number
  description?: string
}

export interface UnlockedAchievementInfo {
  code: string
  name: string
  description: string
  icon: string
}

export interface SubmissionItem {
  id: string
  name: string
  district: string
  address: string
  type: string
  tags: string[]
  signatureDishes: string[]
  priceMin: number
  priceMax: number
  cover?: string
  lat?: number
  lng?: number
  description?: string
  status: 'pending' | 'approved' | 'rejected'
  reviewNote?: string
  createdAt: string
  updatedAt: string
}

export interface SubmissionReward {
  points: number
  unlockedAchievements: UnlockedAchievementInfo[]
}

export function submitShop(userId: string, data: SubmissionForm): Promise<{ success: boolean; submission: SubmissionItem }> {
  return post<{ success: boolean; submission: SubmissionItem }>('/api/submissions', data, { params: { userId } })
}

export function getMySubmissions(userId: string): Promise<{ success: boolean; list: SubmissionItem[] }> {
  return get<{ success: boolean; list: SubmissionItem[] }>('/api/submissions/my', { params: { userId } })
}

export function auditSubmission(
  id: string,
  data: { status: 'approved' | 'rejected'; reviewNote?: string },
): Promise<{ success: boolean; submission: SubmissionItem; reward?: SubmissionReward }> {
  return patch<{ success: boolean; submission: SubmissionItem; reward?: SubmissionReward }>(
    `/api/submissions/${id}/audit`,
    data,
  )
}
