import { useUserStore } from '@/store'
import { weappLogin } from '@/api/auth'

// get current logged-in user id from store; empty string if not logged in
export function getUserId(): string {
  const userStore = useUserStore()
  return userStore.userInfo?.id || ''
}

// check whether user is logged in
export function isLoggedIn(): boolean {
  return !!getUserId()
}

// perform silent WeChat mini-program login
// 1. call wx.login to get code
// 2. call backend /api/auth/weapp
// 3. save user info to Pinia store (persisted)
export function ensureWeappLogin(force = false): Promise<{ id: string; isNewUser: boolean }> {
  const userStore = useUserStore()

  if (!force && userStore.userInfo?.id) {
    return Promise.resolve({ id: userStore.userInfo.id, isNewUser: false })
  }

  return new Promise((resolve, reject) => {
    uni.login({
      provider: 'weixin',
      success: async (res) => {
        if (!res.code) {
          reject(new Error('weapp login failed: no code'))
          return
        }

        try {
          const { user, isNewUser } = await weappLogin({ code: res.code })
          userStore.setUserInfo(user)
          resolve({ id: user.id, isNewUser })
        } catch (error: any) {
          reject(new Error(error.message || 'login request failed'))
        }
      },
      fail: (err) => {
        reject(new Error(err.errMsg || 'weapp login call failed'))
      },
    })
  })
}

// get user info object; null if not logged in
export function getUserInfo() {
  const userStore = useUserStore()
  return userStore.userInfo
}
