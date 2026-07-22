<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { getUserId } from '@/utils/user'
import { getTaskCenter, type UserTask, type TaskCenterResult } from '@/api/task'

const userId = getUserId()
const loading = ref(false)
const result = ref<TaskCenterResult | null>(null)

const tasks = computed(() => result.value?.tasks || [])
const completedCount = computed(() => result.value?.completedCount || 0)
const totalCount = computed(() => result.value?.totalCount || 0)
const totalEarnable = computed(() => result.value?.totalEarnable || 0)

const completedPoints = computed(() => {
  return tasks.value.filter((t) => t.completed).reduce((sum, t) => sum + t.points, 0)
})

async function loadTasks() {
  if (loading.value) return
  loading.value = true
  try {
    result.value = await getTaskCenter(userId)
  } catch (error: any) {
    uni.showToast({ title: error.message || '加载任务失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

function handleAction(task: UserTask) {
  if (task.completed) return
  if (!task.actionUrl) return

  if (task.actionUrl.startsWith('/pages/index/index') || task.actionUrl.startsWith('/pages/treasure/treasure') || task.actionUrl.startsWith('/pages/foodlog/foodlog')) {
    uni.switchTab({ url: task.actionUrl })
  } else {
    uni.navigateTo({ url: task.actionUrl })
  }
}

function progressPercent(task: UserTask): number {
  if (task.total <= 0) return 0
  return Math.min(100, Math.round((task.progress / task.total) * 100))
}

onMounted(() => {
  loadTasks()
})

onShow(() => {
  loadTasks()
})

onPullDownRefresh(() => {
  loadTasks().finally(() => {
    uni.stopPullDownRefresh()
  })
})
</script>

<template>
  <view class="tasks-page">
    <!-- 顶部统计卡片 -->
    <view class="header-card">
      <view class="header-icon">🌿</view>
      <view class="header-info">
        <text class="header-title">绿叶任务墙</text>
        <text class="header-subtitle">完成任务赚取积分，兑换心仪好礼</text>
      </view>
      <view class="header-stats">
        <text class="stats-num">{{ completedCount }}/{{ totalCount }}</text>
        <text class="stats-label">已完成</text>
      </view>
    </view>

    <!-- 积分进度 -->
    <view class="points-summary">
      <view class="summary-item">
        <text class="summary-num">{{ completedPoints }}</text>
        <text class="summary-label">已获积分</text>
      </view>
      <view class="summary-divider" />
      <view class="summary-item">
        <text class="summary-num">{{ totalEarnable - completedPoints }}</text>
        <text class="summary-label">待赚积分</text>
      </view>
      <view class="summary-divider" />
      <view class="summary-item">
        <text class="summary-num">{{ totalEarnable }}</text>
        <text class="summary-label">全部积分</text>
      </view>
    </view>

    <!-- 任务列表 -->
    <view class="task-list">
      <view
        v-for="task in tasks"
        :key="task.id"
        class="task-card"
        :class="{ completed: task.completed }"
      >
        <view class="task-main">
          <view class="task-icon">{{ task.icon }}</view>
          <view class="task-info">
            <view class="task-title-row">
              <text class="task-name">{{ task.name }}</text>
              <view class="task-points">
                <text class="points-icon">🌿</text>
                <text class="points-num">+{{ task.points }}</text>
              </view>
            </view>
            <text class="task-desc">{{ task.description }}</text>
            <view class="progress-wrap">
              <view class="progress-bar">
                <view
                  class="progress-fill"
                  :style="{ width: `${progressPercent(task)}%` }"
                />
              </view>
              <text class="progress-text">{{ task.progress }}/{{ task.total }}</text>
            </view>
          </view>
        </view>
        <view
          class="task-action"
          :class="{ done: task.completed }"
          @click="handleAction(task)"
        >
          <text>{{ task.completed ? '已完成' : task.actionText }}</text>
        </view>
      </view>
    </view>

    <!-- 空状态 -->
    <view v-if="!loading && tasks.length === 0" class="empty-wrap">
      <view class="empty-icon">📋</view>
      <text class="empty-text">暂无任务</text>
    </view>

    <!-- 加载中 -->
    <view v-if="loading && tasks.length === 0" class="loading-wrap">
      <up-loading-icon mode="circle" />
      <text class="loading-text">加载中...</text>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.tasks-page {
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
  color: #2e7d32;
}

.header-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: #66bb6a;
}

.header-stats {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-left: 24rpx;
  border-left: 2rpx solid rgba(46, 125, 50, 0.1);
}

.stats-num {
  font-size: 40rpx;
  font-weight: 700;
  color: #2e7d32;
}

.stats-label {
  font-size: 22rpx;
  color: #81c784;
  margin-top: 4rpx;
}

.points-summary {
  display: flex;
  align-items: center;
  justify-content: space-around;
  margin: 0 24rpx 24rpx;
  padding: 32rpx 24rpx;
  background-color: #ffffff;
  border-radius: 20rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.summary-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.summary-num {
  font-size: 38rpx;
  font-weight: 700;
  color: #f57f17;
}

.summary-label {
  font-size: 24rpx;
  color: #999;
  margin-top: 8rpx;
}

.summary-divider {
  width: 2rpx;
  height: 60rpx;
  background-color: #eee;
}

.task-list {
  margin: 0 24rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.task-card {
  padding: 28rpx;
  border-radius: 20rpx;
  background-color: #ffffff;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.task-card.completed {
  background-color: #f9f9f9;
}

.task-card.completed .task-name,
.task-card.completed .task-desc,
.task-card.completed .progress-text {
  color: #aaa;
}

.task-main {
  display: flex;
  align-items: flex-start;
}

.task-icon {
  width: 72rpx;
  height: 72rpx;
  border-radius: 36rpx;
  background-color: #e8f5e9;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 36rpx;
  margin-right: 20rpx;
  flex-shrink: 0;
}

.task-info {
  flex: 1;
  min-width: 0;
}

.task-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.task-name {
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
}

.task-points {
  display: flex;
  align-items: center;
  background-color: #fff8e1;
  padding: 4rpx 14rpx;
  border-radius: 12rpx;
}

.points-icon {
  font-size: 22rpx;
  margin-right: 4rpx;
}

.points-num {
  font-size: 24rpx;
  font-weight: 600;
  color: #f57f17;
}

.task-desc {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: #999;
}

.progress-wrap {
  display: flex;
  align-items: center;
  margin-top: 16rpx;
}

.progress-bar {
  flex: 1;
  height: 12rpx;
  background-color: #f0f0f0;
  border-radius: 6rpx;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background-color: #66bb6a;
  border-radius: 6rpx;
  transition: width 0.3s ease;
}

.task-card.completed .progress-fill {
  background-color: #bdbdbd;
}

.progress-text {
  width: 80rpx;
  text-align: right;
  font-size: 22rpx;
  color: #999;
  margin-left: 16rpx;
}

.task-action {
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 24rpx;
  height: 72rpx;
  border-radius: 12rpx;
  background-color: #4caf50;
}

.task-action text {
  font-size: 28rpx;
  font-weight: 600;
  color: #ffffff;
}

.task-action.done {
  background-color: #e0e0e0;
}

.task-action.done text {
  color: #999;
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
