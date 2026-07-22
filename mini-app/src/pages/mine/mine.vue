<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { getUserId, isLoggedIn, ensureWeappLogin, getUserInfo } from '@/utils/user'
import { useUserStore } from '@/store'
import LocalImage from '@/components/LocalImage.vue'
import { getUserProfile, updateUserProfile } from '@/api/user'
import { uploadImage } from '@/api/upload'
import { getCheckInStatus, checkInToday, resetTodayCheckIn, type CheckInStatus, type UnlockedAchievementInfo } from '@/api/check-in'
import type { UserProfile } from '@/api/user'
import AchievementUnlockPopup from '@/components/AchievementUnlockPopup.vue'

const userStore = useUserStore()
const userId = computed(() => getUserId())
const loggedIn = computed(() => isLoggedIn())
const userInfo = computed(() => getUserInfo())
const profile = ref<UserProfile | null>(null)
const loginLoading = ref(false)
const loading = ref(false)
const uploadingAvatar = ref(false)
const editingNickname = ref(false)
const nicknameInput = ref('')
const editingGoal = ref(false)
const goalInput = ref('1500')
const checkInStatus = ref<CheckInStatus | null>(null)
const checkInLoading = ref(false)
const pendingAchievements = ref<UnlockedAchievementInfo[]>([])

// 是否为开发环境
const isDev = computed(() => process.env.NODE_ENV === 'development')

// 卡路里进度
const calorieProgress = computed(() => {
  if (!profile.value) return 0
  const goal = profile.value.dailyCalorieGoal || 1500
  const current = profile.value.stats.todayCalories || 0
  return Math.min(100, Math.round((current / goal) * 100))
})

const calorieStatus = computed(() => {
  if (!profile.value) return ''
  const goal = profile.value.dailyCalorieGoal || 1500
  const current = profile.value.stats.todayCalories || 0
  if (current === 0) return '今天还没记录热量哦'
  if (current <= goal) return `距目标还有 ${goal - current} kcal`
  return `已超出目标 ${current - goal} kcal`
})

const displayNickname = computed(() => {
  return profile.value?.nickname || userInfo.value?.nickname || '轻食探索家'
})

const displayAvatar = computed(() => {
  return profile.value?.avatar || userInfo.value?.avatar || ''
})

const missingProfile = computed(() => {
  return !displayNickname.value || displayNickname.value === '轻食探索家' || !displayAvatar.value
})

function isWechatAvatarUrl(url?: string): boolean {
  if (!url) return false
  return url.includes('thirdwx.qlogo.cn') || url.includes('wx.qlogo.cn')
}

async function loadProfile() {
  if (!loggedIn.value) {
    profile.value = null
    return
  }
  loading.value = true
  try {
    profile.value = await getUserProfile(userId.value)
    await loadCheckInStatus()
  } catch (error: any) {
    uni.showToast({ title: error.message || '加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

async function loadCheckInStatus() {
  if (!loggedIn.value) {
    checkInStatus.value = null
    return
  }
  try {
    checkInStatus.value = await getCheckInStatus(userId.value)
  } catch (error: any) {
    console.error('加载打卡状态失败', error)
  }
}

async function handleCheckIn() {
  if (!loggedIn.value) {
    uni.showToast({ title: '请先登录', icon: 'none' })
    return
  }
  if (checkInStatus.value?.checkedInToday) {
    uni.showToast({ title: '今日已打卡', icon: 'none' })
    return
  }
  if (checkInLoading.value) return

  checkInLoading.value = true
  try {
    const result = await checkInToday(userId.value)
    checkInStatus.value = {
      checkedInToday: result.checkedInToday,
      consecutiveDays: result.consecutiveDays,
      totalDays: result.totalDays,
      todayPoints: result.reward.points,
    }
    await loadProfile()

    const points = result.reward.points
    const achievements = result.reward.unlockedAchievements || []
    if (achievements.length > 0) {
      pendingAchievements.value = [...achievements]
      uni.showToast({
        title: `打卡成功！+${points} 积分`,
        icon: 'none',
        duration: 1500,
      })
    } else if (points > 0) {
      uni.showToast({
        title: `打卡成功！绿叶积分 +${points}`,
        icon: 'none',
        duration: 1500,
      })
    } else {
      uni.showToast({ title: '打卡成功', icon: 'success' })
    }
  } catch (error: any) {
    uni.showToast({ title: error.message || '打卡失败', icon: 'none' })
  } finally {
    checkInLoading.value = false
  }
}

async function handleLogin() {
  if (loginLoading.value) return
  loginLoading.value = true
  try {
    await ensureWeappLogin(true)
    await loadProfile()
    uni.showToast({ title: '登录成功', icon: 'success' })
  } catch (error: any) {
    uni.showToast({ title: error.message || '登录失败', icon: 'none' })
  } finally {
    loginLoading.value = false
  }
}

function startEditNickname() {
  if (!profile.value) return
  nicknameInput.value = profile.value.nickname || ''
  editingNickname.value = true
}

async function saveNickname() {
  const value = nicknameInput.value.trim()
  if (value.length > 20) {
    uni.showToast({ title: '昵称不能超过20个字', icon: 'none' })
    return
  }
  try {
    await updateUserProfile(userId.value, { nickname: value })
    await loadProfile()
    editingNickname.value = false
    uni.showToast({ title: '保存成功', icon: 'success' })
  } catch (error: any) {
    uni.showToast({ title: error.message || '保存失败', icon: 'none' })
  }
}

function startEditGoal() {
  if (!profile.value) return
  const raw = profile.value.dailyCalorieGoal
  const num = typeof raw === 'number' && !Number.isNaN(raw) ? raw : 1500
  goalInput.value = String(num)
  editingGoal.value = true
}

async function saveGoal() {
  const value = parseInt(goalInput.value, 10)
  if (Number.isNaN(value) || value < 800 || value > 5000) {
    uni.showToast({ title: '请输入 800~5000 之间的整数', icon: 'none' })
    return
  }
  try {
    await updateUserProfile(userId.value, { dailyCalorieGoal: value })
    await loadProfile()
    editingGoal.value = false
    uni.showToast({ title: '保存成功', icon: 'success' })
  } catch (error: any) {
    uni.showToast({ title: error.message || '保存失败', icon: 'none' })
  }
}

function closeGoalPopup() {
  editingGoal.value = false
}

function goToFavorites() {
  uni.switchTab({ url: '/pages/treasure/treasure' })
}

function goToFoodLogs() {
  uni.navigateTo({ url: '/pages/mine/food-logs' })
}

function goToAchievements() {
  uni.navigateTo({ url: '/pages/mine/achievements' })
}

function goToLeaderboard() {
  uni.navigateTo({ url: '/pages/mine/leaderboard' })
}

function goToHealthGoals() {
  uni.navigateTo({ url: '/pages/mine/health-goals' })
}

function goToSubmitShop() {
  uni.navigateTo({ url: '/pages/submit/submit' })
}

function goToMySubmissions() {
  uni.navigateTo({ url: '/pages/mine/my-submissions' })
}

function goToPointsDetail() {
  uni.navigateTo({ url: '/pages/mine/points-detail' })
}

function goToPointsStore() {
  uni.navigateTo({ url: '/pages/mine/points-store' })
}

function goToTasks() {
  uni.navigateTo({ url: '/pages/mine/tasks' })
}

function formatDate(dateStr: string) {
  const date = new Date(dateStr)
  return `${date.getMonth() + 1}月${date.getDate()}日`
}

function onChooseAvatar(e?: any) {
  // 优先处理微信头像选择（button open-type="chooseAvatar"）
  const wechatAvatarUrl = e?.detail?.avatarUrl
  if (wechatAvatarUrl && typeof wechatAvatarUrl === 'string') {
    handleUploadAvatar(wechatAvatarUrl)
    return
  }

  // 兜底：从相册/相机选择
  uni.chooseImage({
    count: 1,
    sourceType: ['album', 'camera'],
    success: (res) => {
      const filePath = (res.tempFilePaths as string[])[0]
      if (filePath) {
        handleUploadAvatar(filePath)
      }
    },
    fail: () => {
      uni.showToast({ title: '选择图片失败', icon: 'none' })
    },
  })
}

async function handleUploadAvatar(filePath: string) {
  uploadingAvatar.value = true
  uni.showLoading({ title: '上传中...', mask: true })
  try {
    const { url } = await uploadImage(filePath, 'avatars')
    await updateUserProfile(userId.value, { avatar: url })
    await loadProfile()
    uni.showToast({ title: '头像更新成功', icon: 'success' })
  } catch (error: any) {
    uni.showToast({ title: error.message || '头像上传失败', icon: 'none' })
  } finally {
    uploadingAvatar.value = false
    uni.hideLoading()
  }
}

async function handleResetCheckIn() {
  if (!isDev.value) return
  if (!loggedIn.value) {
    uni.showToast({ title: '请先登录', icon: 'none' })
    return
  }
  try {
    const result = await resetTodayCheckIn(userId.value)
    if (result.deleted) {
      await loadProfile()
      uni.showToast({ title: '已重置今日打卡', icon: 'success' })
    } else {
      uni.showToast({ title: '今日尚未打卡', icon: 'none' })
    }
  } catch (error: any) {
    uni.showToast({ title: error.message || '重置失败', icon: 'none' })
  }
}

onMounted(() => {
  loadProfile()
})

onShow(() => {
  loadProfile()
})
</script>

<template>
  <view class="mine-page">
    <!-- 未登录提示 -->
    <view v-if="!loggedIn" class="user-card login-card">
      <view class="avatar-placeholder">
        <image class="avatar-default" src="/static/avatar-default.png" mode="aspectFill" />
      </view>
      <view class="user-info">
        <text class="nickname">轻食探索家</text>
        <text class="login-tip">登录后可同步收藏、食记与积分</text>
      </view>
      <button class="login-btn-small" :loading="loginLoading" :disabled="loginLoading" @click="handleLogin">
        {{ loginLoading ? '登录中...' : '微信登录' }}
      </button>
    </view>

    <!-- 用户信息卡片 -->
    <view v-else class="user-card">
      <!-- 微信头像选择：必须使用 button open-type="chooseAvatar" -->
      <button
        class="avatar-btn"
        open-type="chooseAvatar"
        @chooseavatar="onChooseAvatar"
      >
        <view class="avatar-wrap">
          <!-- 微信 CDN 头像直接用原生 image，其他图片（MinIO）用 LocalImage 下载到本地显示 -->
          <image
            v-if="displayAvatar && isWechatAvatarUrl(displayAvatar)"
            class="avatar"
            :src="displayAvatar"
            mode="aspectFill"
          />
          <LocalImage
            v-else-if="displayAvatar"
            class-name="avatar"
            :src="displayAvatar"
            mode="aspectFill"
          />
          <view v-else class="avatar-placeholder">
            <image class="avatar-default" src="/static/avatar-default.png" mode="aspectFill" />
          </view>
          <view v-if="uploadingAvatar" class="avatar-loading">
            <text class="loading-text">上传中</text>
          </view>
        </view>
      </button>
      <view class="user-info">
        <view class="nickname-row" @click="startEditNickname">
          <text class="nickname">{{ displayNickname }}</text>
          <up-icon name="edit-pen" size="14" color="#999" />
        </view>
        <text class="user-id">ID: {{ userId }}</text>
        <text
          v-if="missingProfile"
          class="sync-profile-tip"
        >
          点击头像设置头像，点击昵称设置昵称
        </text>
      </view>
    </view>

    <!-- 编辑昵称弹窗 -->
    <view v-if="editingNickname" class="edit-mask" @click="editingNickname = false">
      <view class="edit-box" @click.stop>
        <text class="edit-title">修改昵称</text>
        <input
          v-model="nicknameInput"
          class="edit-input"
          type="nickname"
          placeholder="请输入昵称（可自动获取微信昵称）"
          maxlength="20"
        />
        <view class="edit-actions">
          <view class="edit-btn cancel" @click.stop="editingNickname = false">
            <text>取消</text>
          </view>
          <view class="edit-btn confirm" @click.stop="saveNickname">
            <text>保存</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 编辑目标弹窗 -->
    <view v-if="editingGoal" class="edit-mask" @click="closeGoalPopup">
      <view class="edit-box" @click.stop>
        <text class="edit-title">设置每日卡路里目标</text>
        <input
          v-model="goalInput"
          class="edit-input"
          type="digit"
          placeholder="例如 1500"
        />
        <view class="edit-actions">
          <view class="edit-btn cancel" @click.stop="closeGoalPopup">
            <text>取消</text>
          </view>
          <view class="edit-btn confirm" @click.stop="saveGoal">
            <text>保存</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 每日打卡 -->
    <view v-if="loggedIn" class="check-in-card" @click="handleCheckIn">
      <view class="check-in-main">
        <view class="check-in-icon">🌿</view>
        <view class="check-in-info">
          <view class="check-in-title-row">
            <text class="check-in-title">
              {{ checkInStatus?.checkedInToday ? '今日已打卡' : '每日轻食打卡' }}
            </text>
            <text
              v-if="isDev && checkInStatus?.checkedInToday"
              class="check-in-reset"
              @click.stop="handleResetCheckIn"
            >
              重置
            </text>
          </view>
          <text class="check-in-subtitle">
            {{ checkInStatus ? `连续 ${checkInStatus.consecutiveDays} 天 · 累计 ${checkInStatus.totalDays} 天` : '加载中...' }}
          </text>
        </view>
      </view>
      <view
        class="check-in-btn"
        :class="{ checked: checkInStatus?.checkedInToday }"
      >
        <text>
          {{ checkInStatus?.checkedInToday ? '已打卡' : (checkInLoading ? '打卡中' : `+${checkInStatus?.todayPoints || 2} 积分`) }}
        </text>
      </view>
    </view>

    <!-- 数据统计 -->
    <view class="stats-card">
      <view class="stat-item" @click="goToFavorites">
        <text class="stat-num">{{ profile?.stats.favoriteCount || 0 }}</text>
        <text class="stat-label">我的收藏</text>
      </view>
      <view class="stat-item" @click="goToFoodLogs">
        <text class="stat-num">{{ profile?.stats.foodLogCount || 0 }}</text>
        <text class="stat-label">食记</text>
      </view>
      <view class="stat-item" @click="goToAchievements">
        <text class="stat-num">{{ profile?.stats.totalPoints || 0 }}</text>
        <text class="stat-label">绿叶积分</text>
      </view>
      <view class="stat-item" @click="goToAchievements">
        <text class="stat-num">{{ profile?.achievements.length || 0 }}</text>
        <text class="stat-label">成就勋章</text>
      </view>
    </view>

    <!-- 我的获赞 -->
    <view class="likes-card">
      <view class="likes-icon">❤️</view>
      <view class="likes-info">
        <text class="likes-num">{{ profile?.stats.receivedLikes || 0 }}</text>
        <text class="likes-label">我的获赞</text>
      </view>
      <text class="likes-desc">每一颗心都是对你健康态度的肯定</text>
    </view>

    <!-- 绿叶积分 -->
    <view class="points-card" @click="goToPointsDetail">
      <view class="points-header">
        <view class="points-main">
          <text class="points-total">{{ profile?.stats.totalPoints || 0 }}</text>
          <text class="points-label">绿叶积分</text>
        </view>
        <view class="points-more">
          <text class="points-desc">查看全部</text>
          <up-icon name="arrow-right" size="12" color="#81c784" />
        </view>
      </view>
      <view v-if="profile?.recentPoints?.length" class="points-list">
        <view
          v-for="record in profile.recentPoints.slice(0, 3)"
          :key="record.id"
          class="points-item"
        >
          <text class="points-action">{{ record.description || record.action }}</text>
          <view class="points-right">
            <text class="points-value" :class="{ minus: record.points < 0 }">
              {{ record.points > 0 ? '+' : '' }}{{ record.points }}
            </text>
            <text class="points-date">{{ formatDate(record.createdAt) }}</text>
          </view>
        </view>
      </view>
      <view v-else class="points-empty">
        <text>还没有积分记录，快去发布食记或收藏店铺吧 🌿</text>
      </view>
    </view>

    <!-- 今日卡路里 -->
    <view class="calorie-card">
      <view class="calorie-header">
        <text class="calorie-title">今日摄入</text>
        <view class="calorie-goal" @click="startEditGoal">
          <text class="goal-text">目标 {{ profile?.dailyCalorieGoal || 1500 }} kcal</text>
          <up-icon name="edit-pen" size="12" color="#999" />
        </view>
      </view>
      <view class="progress-wrap">
        <view class="progress-bg">
          <view
            class="progress-fill"
            :style="{
              width: `${calorieProgress}%`,
              backgroundColor: calorieProgress > 100 ? '#f56c6c' : '#4CAF50',
            }"
          />
        </view>
        <view class="progress-info">
          <text class="current-calorie">{{ profile?.stats.todayCalories || 0 }} kcal</text>
          <text class="calorie-status">{{ calorieStatus }}</text>
        </view>

        <!-- 饮食偏好摘要 -->
        <view class="preference-summary" @click="goToHealthGoals">
          <view v-if="profile?.dietaryPreferences?.length" class="preference-tags">
            <text
              v-for="tag in profile.dietaryPreferences.slice(0, 3)"
              :key="tag"
              class="preference-tag"
            >
              {{ tag }}
            </text>
            <text v-if="profile.dietaryPreferences.length > 3" class="preference-more">
              +{{ profile.dietaryPreferences.length - 3 }}
            </text>
          </view>
          <text v-else class="preference-empty">还没有设置饮食偏好，点击设置 🎯</text>
        </view>
      </view>
    </view>

    <!-- 功能入口 -->
    <view class="menu-card">
      <view class="menu-item" @click="goToFavorites">
        <view class="menu-icon" style="background-color: #FFF3E0;">⭐</view>
        <view class="menu-content">
          <text class="menu-title">我的收藏</text>
          <text class="menu-desc">宝藏之家 / Pass / 想试试</text>
        </view>
        <up-icon name="arrow-right" size="14" color="#ccc" />
      </view>
      <view class="menu-item" @click="goToFoodLogs">
        <view class="menu-icon" style="background-color: #E3F2FD;">📝</view>
        <view class="menu-content">
          <text class="menu-title">我的食记</text>
          <text class="menu-desc">记录每一口健康</text>
        </view>
        <up-icon name="arrow-right" size="14" color="#ccc" />
      </view>
      <view class="menu-item" @click="goToPointsStore">
        <view class="menu-icon" style="background-color: #E8F5E9;">🌿</view>
        <view class="menu-content">
          <text class="menu-title">积分商城</text>
          <text class="menu-desc">用绿叶积分兑换好礼</text>
        </view>
        <up-icon name="arrow-right" size="14" color="#ccc" />
      </view>
      <view class="menu-item" @click="goToAchievements">
        <view class="menu-icon" style="background-color: #F3E5F5;">🏅</view>
        <view class="menu-content">
          <text class="menu-title">成就勋章</text>
          <text class="menu-desc">解锁轻食探索里程碑</text>
        </view>
        <up-icon name="arrow-right" size="14" color="#ccc" />
      </view>
      <view class="menu-item" @click="goToTasks">
        <view class="menu-icon" style="background-color: #F1F8E9;">📋</view>
        <view class="menu-content">
          <text class="menu-title">积分任务</text>
          <text class="menu-desc">完成任务赚取积分</text>
        </view>
        <up-icon name="arrow-right" size="14" color="#ccc" />
      </view>
      <view class="menu-item" @click="goToLeaderboard">
        <view class="menu-icon" style="background-color: #FFF8E1;">🏆</view>
        <view class="menu-content">
          <text class="menu-title">排行榜</text>
          <text class="menu-desc">看看谁是惠州轻食达人</text>
        </view>
        <up-icon name="arrow-right" size="14" color="#ccc" />
      </view>
      <view class="menu-item" @click="goToHealthGoals">
        <view class="menu-icon" style="background-color: #E8F5E9;">🎯</view>
        <view class="menu-content">
          <text class="menu-title">健康目标</text>
          <text class="menu-desc">管理饮食偏好与卡路里</text>
        </view>
        <up-icon name="arrow-right" size="14" color="#ccc" />
      </view>
      <view class="menu-item" @click="goToSubmitShop">
        <view class="menu-icon" style="background-color: #FFF8E1;">🏙️</view>
        <view class="menu-content">
          <text class="menu-title">提交新店</text>
          <text class="menu-desc">审核通过得 20 积分</text>
        </view>
        <up-icon name="arrow-right" size="14" color="#ccc" />
      </view>
      <view class="menu-item" @click="goToMySubmissions">
        <view class="menu-icon" style="background-color: #E0F7FA;">📋</view>
        <view class="menu-content">
          <text class="menu-title">我的提交</text>
          <text class="menu-desc">查看审核进度</text>
        </view>
        <up-icon name="arrow-right" size="14" color="#ccc" />
      </view>
    </view>

    <!-- 最近成就 -->
    <view v-if="profile?.achievements.length" class="achievements-card">
      <view class="section-header">
        <text class="section-title">最近解锁</text>
      </view>
      <view class="achievement-list">
        <view
          v-for="item in profile.achievements.slice(0, 3)"
          :key="item.code"
          class="achievement-item"
        >
          <text class="achievement-icon">{{ item.icon || '🏅' }}</text>
          <view class="achievement-info">
            <text class="achievement-name">{{ item.name }}</text>
            <text class="achievement-desc">{{ item.description }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 底部提示 -->
    <view class="footer-tip">
      <text>探索健康轻食，从每一餐开始 🌿</text>
    </view>

    <!-- 成就解锁弹窗 -->
    <AchievementUnlockPopup
      :achievements="pendingAchievements"
      @close="pendingAchievements = []"
    />
  </view>
</template>

<style lang="scss" scoped>
.mine-page {
  min-height: 100vh;
  background-color: #f5f5f5;
  padding-bottom: 40rpx;
}

.user-card {
  display: flex;
  align-items: center;
  min-height: 216rpx;
  padding: 48rpx 32rpx;
  background: linear-gradient(135deg, #e8f5e9 0%, #c8e6c9 100%);
  box-sizing: border-box;
}

.user-card.login-card {
  justify-content: space-between;
  gap: 24rpx;
}

.login-tip {
  display: block;
  margin-top: 12rpx;
  font-size: 22rpx;
  color: #689f38;
}

.sync-profile-tip {
  display: inline-block;
  margin-top: 12rpx;
  font-size: 22rpx;
  color: #4caf50;
  text-decoration: underline;
}

.login-btn-small {
  flex-shrink: 0;
  height: 64rpx;
  line-height: 64rpx;
  padding: 0 32rpx;
  background-color: #4caf50;
  color: #ffffff;
  font-size: 26rpx;
  border-radius: 32rpx;
  border: none;
}

.login-btn-small::after {
  border: none;
}

.login-btn-small[disabled] {
  background-color: #a5d6a7;
}

.check-in-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0 24rpx 24rpx;
  padding: 28rpx 32rpx;
  background: linear-gradient(135deg, #e8f5e9 0%, #c8e6c9 100%);
  border-radius: 24rpx;
}

.check-in-main {
  display: flex;
  align-items: center;
}

.check-in-icon {
  width: 80rpx;
  height: 80rpx;
  border-radius: 40rpx;
  background-color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 40rpx;
  margin-right: 24rpx;
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.06);
}

.check-in-info {
  display: flex;
  flex-direction: column;
}

.check-in-title-row {
  display: flex;
  align-items: center;
}

.check-in-title {
  font-size: 30rpx;
  font-weight: 600;
  color: #2e7d32;
}

.check-in-reset {
  margin-left: 16rpx;
  padding: 2rpx 12rpx;
  font-size: 20rpx;
  color: #ffffff;
  background-color: #ff9800;
  border-radius: 12rpx;
}

.check-in-subtitle {
  margin-top: 8rpx;
  font-size: 24rpx;
  color: #689f38;
}

.check-in-btn {
  flex-shrink: 0;
  height: 56rpx;
  line-height: 56rpx;
  padding: 0 28rpx;
  background-color: #4caf50;
  color: #ffffff;
  font-size: 24rpx;
  border-radius: 28rpx;
}

.check-in-btn.checked {
  background-color: #a5d6a7;
}

.avatar-btn {
  position: relative;
  width: 120rpx;
  height: 120rpx;
  margin: 0;
  padding: 0;
  background: transparent;
  border: none;
  line-height: 1;
  border-radius: 50%;
  overflow: hidden;
}

.avatar-btn::after {
  border: none;
}

.avatar-wrap {
  position: relative;
  width: 120rpx;
  height: 120rpx;
  border-radius: 50%;
  overflow: hidden;
  margin-right: 28rpx;
  border: 4rpx solid #ffffff;
  box-sizing: border-box;
  background-color: #ffffff;
}

.avatar {
  width: 100%;
  height: 100%;
  border-radius: 0;
  display: block;
}

.avatar-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #ffffff;
}

.avatar-emoji {
  font-size: 60rpx;
}

.avatar-default {
  width: 80rpx;
  height: 80rpx;
}

.avatar-loading {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
}

.loading-text {
  font-size: 22rpx;
  color: #ffffff;
}

.user-info {
  flex: 1;
  min-width: 0;
}

.nickname-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.nickname {
  font-size: 36rpx;
  font-weight: 600;
  color: #2e7d32;
}

.user-id {
  display: block;
  margin-top: 12rpx;
  font-size: 22rpx;
  color: #689f38;
  word-break: break-all;
}

.edit-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.edit-box {
  width: 560rpx;
  background-color: #ffffff;
  border-radius: 20rpx;
  padding: 40rpx;
}

.edit-title {
  display: block;
  font-size: 32rpx;
  font-weight: 600;
  color: #333;
  margin-bottom: 24rpx;
  text-align: center;
}

.edit-input {
  width: 100%;
  height: 80rpx;
  background-color: #f5f5f5;
  border-radius: 12rpx;
  padding: 0 24rpx;
  font-size: 28rpx;
  box-sizing: border-box;
}

.edit-actions {
  display: flex;
  gap: 24rpx;
  margin-top: 32rpx;
}

.edit-btn {
  flex: 1;
  height: 76rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28rpx;
  border-radius: 12rpx;
}

.edit-btn.cancel {
  background-color: #f5f5f5;
  color: #666;
}

.edit-btn.confirm {
  background-color: #4caf50;
  color: #ffffff;
}

.stats-card {
  display: flex;
  margin: 24rpx;
  padding: 32rpx 0;
  background-color: #ffffff;
  border-radius: 20rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.stat-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-right: 1rpx solid #f0f0f0;
}

.stat-item:last-child {
  border-right: none;
}

.stat-num {
  font-size: 40rpx;
  font-weight: 700;
  color: #333;
}

.stat-label {
  margin-top: 8rpx;
  font-size: 24rpx;
  color: #999;
}

.likes-card {
  display: flex;
  align-items: center;
  margin: 0 24rpx 24rpx;
  padding: 28rpx 32rpx;
  background: linear-gradient(135deg, #fff5f5 0%, #ffebee 100%);
  border-radius: 20rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.likes-icon {
  font-size: 48rpx;
  margin-right: 20rpx;
}

.likes-info {
  display: flex;
  flex-direction: column;
  margin-right: 24rpx;
}

.likes-num {
  font-size: 40rpx;
  font-weight: 700;
  color: #e53935;
}

.likes-label {
  font-size: 24rpx;
  color: #ef5350;
}

.likes-desc {
  flex: 1;
  font-size: 24rpx;
  color: #ef9a9a;
  text-align: right;
}

.points-card {
  margin: 0 24rpx 24rpx;
  padding: 32rpx;
  background: linear-gradient(135deg, #e8f5e9 0%, #c8e6c9 100%);
  border-radius: 20rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.points-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24rpx;
}

.points-main {
  display: flex;
  align-items: baseline;
  gap: 12rpx;
}

.points-total {
  font-size: 48rpx;
  font-weight: 700;
  color: #2e7d32;
  line-height: 1;
}

.points-label {
  font-size: 26rpx;
  color: #689f38;
}

.points-desc {
  font-size: 22rpx;
  color: #81c784;
}

.points-more {
  display: flex;
  align-items: center;
  gap: 6rpx;
}

.points-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  padding-top: 24rpx;
  border-top: 1rpx solid rgba(255, 255, 255, 0.4);
}

.points-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.points-action {
  flex: 1;
  font-size: 26rpx;
  color: #33691e;
}

.points-right {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.points-value {
  font-size: 28rpx;
  font-weight: 600;
  color: #4caf50;
}

.points-value.minus {
  color: #e53935;
}

.points-date {
  font-size: 22rpx;
  color: #81c784;
}

.points-empty {
  padding-top: 24rpx;
  border-top: 1rpx solid rgba(255, 255, 255, 0.4);
  font-size: 24rpx;
  color: #689f38;
}

.calorie-card {
  margin: 0 24rpx 24rpx;
  padding: 32rpx;
  background-color: #ffffff;
  border-radius: 20rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.calorie-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24rpx;
}

.calorie-title {
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
}

.calorie-goal {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.goal-text {
  font-size: 24rpx;
  color: #999;
}

.progress-bg {
  height: 20rpx;
  background-color: #e8f5e9;
  border-radius: 10rpx;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: 10rpx;
  transition: width 0.3s ease;
}

.progress-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 16rpx;
}

.current-calorie {
  font-size: 28rpx;
  font-weight: 600;
  color: #4caf50;
}

.calorie-status {
  font-size: 24rpx;
  color: #999;
}

.preference-summary {
  margin-top: 20rpx;
  padding-top: 20rpx;
  border-top: 1rpx solid #f5f5f5;
}

.preference-tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12rpx;
}

.preference-tag {
  padding: 6rpx 16rpx;
  border-radius: 20rpx;
  font-size: 22rpx;
  color: #4caf50;
  background-color: #e8f5e9;
}

.preference-more {
  padding: 6rpx 12rpx;
  border-radius: 20rpx;
  font-size: 22rpx;
  color: #999;
  background-color: #f5f5f5;
}

.preference-empty {
  font-size: 24rpx;
  color: #999;
}

.menu-card {
  margin: 0 24rpx 24rpx;
  background-color: #ffffff;
  border-radius: 20rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
  overflow: hidden;
}

.menu-item {
  display: flex;
  align-items: center;
  padding: 28rpx 32rpx;
  border-bottom: 1rpx solid #f5f5f5;
}

.menu-item:last-child {
  border-bottom: none;
}

.menu-icon {
  width: 72rpx;
  height: 72rpx;
  border-radius: 36rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 36rpx;
  margin-right: 24rpx;
}

.menu-content {
  flex: 1;
  min-width: 0;
}

.menu-title {
  display: block;
  font-size: 30rpx;
  color: #333;
}

.menu-desc {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  color: #999;
}

.achievements-card {
  margin: 0 24rpx 24rpx;
  padding: 32rpx;
  background-color: #ffffff;
  border-radius: 20rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.section-header {
  margin-bottom: 24rpx;
}

.section-title {
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
}

.achievement-list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.achievement-item {
  display: flex;
  align-items: center;
}

.achievement-icon {
  width: 64rpx;
  height: 64rpx;
  border-radius: 32rpx;
  background-color: #fff8e1;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32rpx;
  margin-right: 20rpx;
}

.achievement-info {
  flex: 1;
  min-width: 0;
}

.achievement-name {
  display: block;
  font-size: 28rpx;
  color: #333;
}

.achievement-desc {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: #999;
}

.footer-tip {
  text-align: center;
  padding: 24rpx;
}

.footer-tip text {
  font-size: 24rpx;
  color: #bbb;
}
</style>
