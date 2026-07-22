import { get } from './request'

export interface UserTask {
  id: string
  name: string
  description: string
  icon: string
  points: number
  completed: boolean
  total: number
  progress: number
  actionText: string
  actionUrl: string
}

export interface TaskCenterResult {
  tasks: UserTask[]
  completedCount: number
  totalCount: number
  totalEarnable: number
}

/** 获取用户任务中心 */
export function getTaskCenter(userId: string): Promise<TaskCenterResult> {
  return get<TaskCenterResult>('/api/users/tasks', { userId })
}
