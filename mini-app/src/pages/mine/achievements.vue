<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { getUserId } from '@/utils/user'
import { getUserAchievements } from '@/api/user'
import type { AchievementItem } from '@/api/user'

const achievements = ref<AchievementItem[]>([])
const loading = ref(false)

const unlockedCount = computed(
  () => achievements.value.filter((item) => item.unlocked).length,
)
const totalCount = computed(() => achievements.value.length)
const unlockedList = computed(() =>
  achievements.value.filter((item) => item.unlocked),
)
const lockedList = computed(() =>
  achievements.value.filter((item) => !item.unlocked),
)

async function loadAchievements() {
  const userId = getUserId()
  if (!userId) {
    console.warn('[achievements] userId is empty, skip loading')
    return
  }

  loading.value = true
  try {
    const list = await getUserAchievements(userId)
    achievements.value = list || []
  } catch (error: any) {
    console.error('[achievements] loadAchievements error', error)
    uni.showToast({ title: error.message || '加载成就失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

function formatDate(dateStr: string | null) {
  if (!dateStr) return ''
  const date = new Date(dateStr)
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}.${m}.${d}`
}

function goToLeaderboard() {
  uni.navigateTo({ url: '/pages/mine/leaderboard' })
}

function goToShare(code: string) {
  uni.navigateTo({ url: `/pages/mine/achievement-share?code=${encodeURIComponent(code)}` })
}

onMounted(() => {
  loadAchievements()
})

onShow(() => {
  loadAchievements()
})

onPullDownRefresh(() => {
  loadAchievements().finally(() => {
    uni.stopPullDownRefresh()
  })
})
</script>

<template>
  <view class="achievements-page">
    <!-- 顶部统计 -->
    <view class="header-card">
      <view class="header-icon">🏅</view>
      <view class="header-info">
        <text class="header-title">成就勋章</text>
        <text class="header-subtitle">解锁轻食探索的每一个里程碑</text>
      </view>
      <view class="progress-ring">
        <text class="progress-num">{{ unlockedCount }}</text>
        <text class="progress-total">/ {{ totalCount }}</text>
      </view>
    </view>

    <!-- 排行榜入口 -->
    <view class="leaderboard-entry" @click="goToLeaderboard">
      <view class="entry-main">
        <text class="entry-icon">🏆</text>
        <view class="entry-info">
          <text class="entry-title">轻食探索榜</text>
          <text class="entry-desc">看看你在惠州轻食达人中的排名</text>
        </view>
      </view>
      <up-icon name="arrow-right" size="14" color="#f9a825" />
    </view>

    <!-- 已解锁成就 -->
    <view v-if="unlockedList.length > 0" class="section">
      <view class="section-title">
        <text class="section-dot" style="background-color: #4caf50;" />
        <text>已解锁</text>
      </view>
      <view class="achievement-list">
        <view
          v-for="item in unlockedList"
          :key="item.id"
          class="achievement-card unlocked"
        >
          <view class="achievement-icon">{{ item.icon || '🏅' }}</view>
          <view class="achievement-content">
            <view class="achievement-header">
              <text class="achievement-name">{{ item.name }}</text>
              <view class="unlocked-badge">
                <text>已解锁</text>
              </view>
            </view>
            <text class="achievement-desc">{{ item.description }}</text>
            <text class="achievement-condition">
              {{ item.condition }} · {{ formatDate(item.unlockedAt) }}
            </text>
            <view class="share-btn-small" @click.stop="goToShare(item.code)">
              <up-icon name="share" size="12" color="#f57f17" />
              <text>分享成就</text>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 未解锁成就 -->
    <view v-if="lockedList.length > 0" class="section">
      <view class="section-title">
        <text class="section-dot" style="background-color: #ccc;" />
        <text>未解锁</text>
      </view>
      <view class="achievement-list">
        <view
          v-for="item in lockedList"
          :key="item.id"
          class="achievement-card locked"
        >
          <view class="achievement-icon">{{ item.icon || '🔒' }}</view>
          <view class="achievement-content">
            <view class="achievement-header">
              <text class="achievement-name">{{ item.name }}</text>
              <view class="locked-badge">
                <text>未解锁</text>
              </view>
            </view>
            <text class="achievement-desc">{{ item.description }}</text>
            <text class="achievement-condition">{{ item.condition }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 空状态 -->
    <view v-if="achievements.length === 0 && !loading" class="empty-wrap">
      <view class="empty-icon">🔒</view>
      <text class="empty-text">还没有成就数据</text>
      <text class="empty-tip">快去发布食记、收藏店铺解锁成就吧</text>
    </view>

    <!-- 加载中 -->
    <view v-if="loading && achievements.length === 0" class="loading-wrap">
      <up-loading-icon mode="circle" />
      <text class="loading-text">加载中...</text>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.achievements-page {
  min-height: 100vh;
  background-color: #f5f5f5;
  padding-bottom: 40rpx;
}

.header-card {
  display: flex;
  align-items: center;
  margin: 24rpx;
  padding: 40rpx 32rpx;
  background: linear-gradient(135deg, #e8f5e9 0%, #c8e6c9 100%);
  border-radius: 24rpx;
}

.header-icon {
  width: 96rpx;
  height: 96rpx;
  border-radius: 48rpx;
  background-color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 48rpx;
  margin-right: 24rpx;
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.06);
}

.header-info {
  flex: 1;
  min-width: 0;
}

.header-title {
  display: block;
  font-size: 36rpx;
  font-weight: 700;
  color: #2e7d32;
}

.header-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: #689f38;
}

.progress-ring {
  width: 120rpx;
  height: 120rpx;
  border-radius: 60rpx;
  background-color: #ffffff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.06);
}

.progress-num {
  font-size: 40rpx;
  font-weight: 700;
  color: #4caf50;
  line-height: 1;
}

.progress-total {
  font-size: 22rpx;
  color: #999;
}

.leaderboard-entry {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0 24rpx 24rpx;
  padding: 28rpx 32rpx;
  background: linear-gradient(135deg, #fff8e1 0%, #ffecb3 100%);
  border-radius: 20rpx;
}

.entry-main {
  display: flex;
  align-items: center;
}

.entry-icon {
  font-size: 48rpx;
  margin-right: 20rpx;
}

.entry-info {
  flex: 1;
  min-width: 0;
}

.entry-title {
  display: block;
  font-size: 30rpx;
  font-weight: 600;
  color: #f57f17;
}

.entry-desc {
  display: block;
  margin-top: 6rpx;
  font-size: 22rpx;
  color: #f9a825;
}

.section {
  margin: 0 24rpx 24rpx;
}

.section-title {
  display: flex;
  align-items: center;
  margin-bottom: 20rpx;
  font-size: 28rpx;
  font-weight: 600;
  color: #333;
}

.section-dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  margin-right: 12rpx;
}

.achievement-list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.achievement-card {
  display: flex;
  align-items: flex-start;
  padding: 28rpx;
  border-radius: 20rpx;
  background-color: #ffffff;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.achievement-card.unlocked {
  border-left: 8rpx solid #4caf50;
}

.achievement-card.locked {
  border-left: 8rpx solid #e0e0e0;
  opacity: 0.8;
}

.achievement-icon {
  width: 80rpx;
  height: 80rpx;
  border-radius: 40rpx;
  background-color: #f5f5f5;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 40rpx;
  margin-right: 24rpx;
  flex-shrink: 0;
}

.achievement-card.unlocked .achievement-icon {
  background-color: #e8f5e9;
}

.achievement-content {
  flex: 1;
  min-width: 0;
}

.achievement-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8rpx;
}

.achievement-name {
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
}

.achievement-card.locked .achievement-name {
  color: #666;
}

.unlocked-badge {
  padding: 4rpx 12rpx;
  border-radius: 12rpx;
  background-color: #e8f5e9;
}

.unlocked-badge text {
  font-size: 20rpx;
  color: #4caf50;
}

.locked-badge {
  padding: 4rpx 12rpx;
  border-radius: 12rpx;
  background-color: #f5f5f5;
}

.locked-badge text {
  font-size: 20rpx;
  color: #999;
}

.achievement-desc {
  display: block;
  font-size: 26rpx;
  color: #666;
  line-height: 1.5;
  margin-bottom: 8rpx;
}

.achievement-condition {
  display: block;
  font-size: 22rpx;
  color: #999;
}

.share-btn-small {
  display: inline-flex;
  align-items: center;
  margin-top: 16rpx;
  padding: 6rpx 16rpx;
  border-radius: 12rpx;
  background-color: #fff8e1;
}

.share-btn-small text {
  margin-left: 6rpx;
  font-size: 22rpx;
  color: #f57f17;
}

.empty-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 160rpx 40rpx;
}

.empty-icon {
  font-size: 80rpx;
  line-height: 1;
  margin-bottom: 16rpx;
}

.empty-text {
  font-size: 30rpx;
  color: #666;
}

.empty-tip {
  margin-top: 12rpx;
  font-size: 24rpx;
  color: #999;
}

.loading-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 160rpx 40rpx;
}

.loading-text {
  margin-top: 16rpx;
  font-size: 24rpx;
  color: #999;
}
</style>
