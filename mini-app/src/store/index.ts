import { defineStore } from 'pinia'
import { ref } from 'vue'

// 用户状态
export const useUserStore = defineStore(
  'user',
  () => {
    const token = ref<string>('')
    const userInfo = ref<any>(null)

    const setToken = (val: string) => {
      token.value = val
    }

    const setUserInfo = (val: any) => {
      userInfo.value = val
    }

    const logout = () => {
      token.value = ''
      userInfo.value = null
    }

    return {
      token,
      userInfo,
      setToken,
      setUserInfo,
      logout,
    }
  },
  {
    persist: true,
  }
)

// 餐厅筛选状态
export const useFilterStore = defineStore(
  'filter',
  () => {
    const selectedTags = ref<string[]>([])
    const healthGoal = ref<string[]>([])

    const setTags = (tags: string[]) => {
      selectedTags.value = tags
    }

    const setHealthGoal = (goals: string[]) => {
      healthGoal.value = goals
    }

    return {
      selectedTags,
      healthGoal,
      setTags,
      setHealthGoal,
    }
  },
  {
    persist: true,
  }
)
