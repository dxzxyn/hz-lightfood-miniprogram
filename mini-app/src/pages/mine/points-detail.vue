<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow, onReachBottom, onPullDownRefresh } from '@dcloudio/uni-app'
import { getUserPointRecords, type PointRecord } from '@/api/user'
import { getUserId } from '@/utils/user'

const userId = getUserId()
const list = ref<PointRecord[]>([])
const total = ref(0)
const totalPoints = ref(0)
const page = ref(1)
const pageSize = 20
const loading = ref(false)
const finished = ref(false)
const initialLoaded = ref(false)

const empty = computed(() => initialLoaded.value && list.value.length === 0)

async function loadRecords(reset = false) {
  if (loading.value) return
  if (reset) {
    page.value = 1
    finished.value = false
    list.value = []
  }
  if (finished.value && !reset) return

  loading.value = true
  try {
    const res = await getUserPointRecords(userId, page.value, pageSize)
    const records = res.list || []
    total.value = res.total || 0
    totalPoints.value = res.totalPoints || 0

    if (reset) {
      list.value = records
    } else {
      list.value.push(...records)
    }

    if (records.length < pageSize || list.value.length >= total.value) {
      finished.value = true
    } else {
      page.value += 1
    }
  } catch (error: any) {
    uni.showToast({ title: error.message || '加载失败', icon: 'none' })
  } finally {
    loading.value = false
    initialLoaded.value = true
  }
}

function formatDate(dateStr: string) {
  const date = new Date(dateStr)
  const now = new Date()
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  if (isToday) {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  }
  return `${date.getMonth() + 1}月${date.getDate()}日 ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

onShow(() => {
  loadRecords(true)
})

onPullDownRefresh(() => {
  loadRecords(true).finally(() => {
    uni.stopPullDownRefresh()
  })
})

onReachBottom(() => {
  loadRecords(false)
})
</script>

<template>
  <view class="points-detail-page">
    <!-- 顶部汇总 -->
    <view class="header-card">
      <text class="header-label">当前绿叶积分</text>
      <text class="header-total">{{ totalPoints }}</text>
      <text class="header-count">共 {{ total }} 条记录</text>
    </view>

    <!-- 记录列表 -->
    <view class="records-card">
      <view v-if="empty" class="empty-state">
        <text class="empty-icon">🌿</text>
        <text class="empty-text">还没有积分记录</text>
        <text class="empty-tip">发布食记、收藏店铺、收到点赞都能赚积分</text>
      </view>

      <view
        v-for="record in list"
        :key="record.id"
        class="record-item"
      >
        <view class="record-main">
          <text class="record-title">{{ record.description || record.action }}</text>
          <text class="record-time">{{ formatDate(record.createdAt) }}</text>
        </view>
        <text class="record-value" :class="{ minus: record.points < 0 }">
          {{ record.points > 0 ? '+' : '' }}{{ record.points }}
        </text>
      </view>

      <view v-if="loading && !empty" class="loading-tip">
        <text>加载中...</text>
      </view>
      <view v-if="finished && list.length > 0" class="finished-tip">
        <text>没有更多了</text>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.points-detail-page {
  min-height: 100vh;
  background-color: #f5f5f5;
  padding-bottom: 40rpx;
}

.header-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60rpx 32rpx;
  background: linear-gradient(135deg, #e8f5e9 0%, #c8e6c9 100%);
}

.header-label {
  font-size: 26rpx;
  color: #689f38;
  margin-bottom: 12rpx;
}

.header-total {
  font-size: 72rpx;
  font-weight: 700;
  color: #2e7d32;
  line-height: 1;
  margin-bottom: 16rpx;
}

.header-count {
  font-size: 24rpx;
  color: #81c784;
}

.records-card {
  margin: 24rpx;
  padding: 12rpx 32rpx;
  background-color: #ffffff;
  border-radius: 20rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.record-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 28rpx 0;
  border-bottom: 1rpx solid #f5f5f5;
}

.record-item:last-child {
  border-bottom: none;
}

.record-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.record-title {
  font-size: 28rpx;
  color: #333;
}

.record-time {
  font-size: 22rpx;
  color: #999;
}

.record-value {
  font-size: 32rpx;
  font-weight: 600;
  color: #4caf50;
  margin-left: 24rpx;
}

.record-value.minus {
  color: #e53935;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 80rpx 0;
}

.empty-icon {
  font-size: 72rpx;
  margin-bottom: 16rpx;
}

.empty-text {
  font-size: 30rpx;
  color: #666;
  margin-bottom: 12rpx;
}

.empty-tip {
  font-size: 24rpx;
  color: #999;
  text-align: center;
}

.loading-tip,
.finished-tip {
  text-align: center;
  padding: 24rpx 0;
  font-size: 24rpx;
  color: #999;
}
</style>
