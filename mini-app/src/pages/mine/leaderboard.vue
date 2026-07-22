<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { getUserId } from '@/utils/user'
import { getLeaderboard, type LeaderboardUser, type LeaderboardType } from '@/api/leaderboard'
import LocalImage from '@/components/LocalImage.vue'

const userId = getUserId()
const activeType = ref<LeaderboardType>('achievements')
const loading = ref(false)
const list = ref<LeaderboardUser[]>([])
const currentUser = ref<LeaderboardUser | null>(null)

const currentUserRank = computed(() => {
  return currentUser.value
})

const sortedList = computed(() => {
  return list.value
})

async function loadLeaderboard() {
  if (loading.value) return
  loading.value = true
  try {
    const result = await getLeaderboard(userId, activeType.value, 20)
    list.value = result.list || []
    currentUser.value = result.currentUser || null
  } catch (error: any) {
    uni.showToast({ title: error.message || '加载排行榜失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

function switchType(type: LeaderboardType) {
  if (activeType.value === type) return
  activeType.value = type
  loadLeaderboard()
}

function isCurrentUser(id: string): boolean {
  return id === userId
}

function getRankStyle(rank: number) {
  if (rank === 1) return { backgroundColor: '#FFD700', color: '#fff' }
  if (rank === 2) return { backgroundColor: '#C0C0C0', color: '#fff' }
  if (rank === 3) return { backgroundColor: '#CD7F32', color: '#fff' }
  return { backgroundColor: '#f0f0f0', color: '#666' }
}

onMounted(() => {
  loadLeaderboard()
})

onShow(() => {
  loadLeaderboard()
})

onPullDownRefresh(() => {
  loadLeaderboard().finally(() => {
    uni.stopPullDownRefresh()
  })
})
</script>

<template>
  <view class="leaderboard-page">
    <!-- 顶部标题 -->
    <view class="header-card">
      <view class="header-icon">🏆</view>
      <view class="header-info">
        <text class="header-title">轻食探索榜</text>
        <text class="header-subtitle">看看谁是惠州最勤快的轻食达人</text>
      </view>
    </view>

    <!-- 类型切换 -->
    <view class="type-bar">
      <view
        class="type-item"
        :class="{ active: activeType === 'achievements' }"
        @click="switchType('achievements')"
      >
        <text>成就勋章榜</text>
      </view>
      <view
        class="type-item"
        :class="{ active: activeType === 'points' }"
        @click="switchType('points')"
      >
        <text>绿叶积分榜</text>
      </view>
    </view>

    <!-- 当前用户排名 -->
    <view v-if="currentUserRank" class="current-user-card">
      <view class="current-rank" :style="getRankStyle(currentUserRank.rank)">
        <text>{{ currentUserRank.rank }}</text>
      </view>
      <view class="current-avatar">
        <LocalImage
          v-if="currentUserRank.avatar && currentUserRank.avatar.startsWith('http')"
          class-name="avatar-img"
          :src="currentUserRank.avatar"
          mode="aspectFill"
        />
        <text v-else class="avatar-default">🥗</text>
      </view>
      <view class="current-info">
        <text class="current-name">我</text>
        <text class="current-meta">
          {{ activeType === 'achievements' ? `已解锁 ${currentUserRank.achievementCount} 个成就` : `共 ${currentUserRank.totalPoints} 积分` }}
        </text>
      </view>
    </view>

    <!-- 排行榜列表 -->
    <view class="leaderboard-list">
      <view
        v-for="item in sortedList"
        :key="item.id"
        class="leaderboard-item"
        :class="{ current: isCurrentUser(item.id) }"
      >
        <view class="rank-box" :style="getRankStyle(item.rank)">
          <text class="rank-num">{{ item.rank }}</text>
        </view>
        <view class="user-avatar">
          <LocalImage
            v-if="item.avatar && item.avatar.startsWith('http')"
            class-name="avatar-img"
            :src="item.avatar"
            mode="aspectFill"
          />
          <text v-else class="avatar-default">🥗</text>
        </view>
        <view class="user-info">
          <text class="user-name">{{ item.nickname }}</text>
          <text class="user-meta">
            {{ activeType === 'achievements' ? `${item.achievementCount} 个成就` : `${item.totalPoints} 积分` }}
          </text>
        </view>
        <view v-if="isCurrentUser(item.id)" class="current-tag">
          <text>我</text>
        </view>
      </view>
    </view>

    <!-- 空状态 -->
    <view v-if="!loading && list.length === 0" class="empty-wrap">
      <view class="empty-icon">📊</view>
      <text class="empty-text">暂无排行榜数据</text>
      <text class="empty-tip">快去解锁成就赚取积分吧</text>
    </view>

    <!-- 加载中 -->
    <view v-if="loading && list.length === 0" class="loading-wrap">
      <up-loading-icon mode="circle" />
      <text class="loading-text">加载中...</text>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.leaderboard-page {
  min-height: 100vh;
  background-color: #f5f5f5;
  padding-bottom: 40rpx;
}

.header-card {
  display: flex;
  align-items: center;
  margin: 24rpx;
  padding: 40rpx 32rpx;
  background: linear-gradient(135deg, #fff8e1 0%, #ffecb3 100%);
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
  flex-shrink: 0;
}

.header-info {
  flex: 1;
  min-width: 0;
}

.header-title {
  display: block;
  font-size: 36rpx;
  font-weight: 700;
  color: #f57f17;
}

.header-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: #f9a825;
}

.type-bar {
  display: flex;
  margin: 0 24rpx 24rpx;
  padding: 6rpx;
  background-color: #ffffff;
  border-radius: 16rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.type-item {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 72rpx;
  border-radius: 12rpx;
}

.type-item text {
  font-size: 28rpx;
  color: #666;
}

.type-item.active {
  background-color: #fff8e1;
}

.type-item.active text {
  color: #f57f17;
  font-weight: 600;
}

.current-user-card {
  display: flex;
  align-items: center;
  margin: 0 24rpx 24rpx;
  padding: 28rpx;
  border-radius: 20rpx;
  background-color: #ffffff;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
  border: 2rpx solid #ffd54f;
}

.current-rank {
  width: 56rpx;
  height: 56rpx;
  border-radius: 28rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 20rpx;
  flex-shrink: 0;
}

.current-rank text {
  font-size: 28rpx;
  font-weight: 700;
}

.current-avatar,
.user-avatar {
  width: 80rpx;
  height: 80rpx;
  border-radius: 40rpx;
  overflow: hidden;
  background-color: #f5f5f5;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 20rpx;
  flex-shrink: 0;
}

.avatar-img {
  width: 80rpx;
  height: 80rpx;
  object-fit: cover;
}

.avatar-default {
  font-size: 40rpx;
}

.current-info,
.user-info {
  flex: 1;
  min-width: 0;
}

.current-name,
.user-name {
  display: block;
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
}

.current-meta,
.user-meta {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  color: #999;
}

.leaderboard-list {
  margin: 0 24rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.leaderboard-item {
  display: flex;
  align-items: center;
  padding: 24rpx 28rpx;
  border-radius: 20rpx;
  background-color: #ffffff;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.leaderboard-item.current {
  background-color: #fffde7;
  border: 2rpx solid #fff176;
}

.rank-box {
  width: 56rpx;
  height: 56rpx;
  border-radius: 28rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 20rpx;
  flex-shrink: 0;
}

.rank-num {
  font-size: 28rpx;
  font-weight: 700;
}

.current-tag {
  padding: 4rpx 16rpx;
  border-radius: 12rpx;
  background-color: #fff176;
  margin-left: 12rpx;
}

.current-tag text {
  font-size: 22rpx;
  color: #f57f17;
  font-weight: 600;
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
