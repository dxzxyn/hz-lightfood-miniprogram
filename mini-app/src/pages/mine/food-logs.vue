<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { onShow, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app'
import { getFoodLogs, likeFoodLog, unlikeFoodLog } from '@/api/food-log'
import { getUserId } from '@/utils/user'
import { normalizeImageUrl, normalizeImageUrls } from '@/utils/image'
import LocalImage from '@/components/LocalImage.vue'
import { RATING_CONFIG } from '@/config'
import type { FoodLog, FoodLogRating } from '@/types/restaurant'

const foodLogs = ref<FoodLog[]>([])
const loading = ref(false)
const page = ref(1)
const pageSize = ref(10)
const total = ref(0)
const finished = ref(false)

const groupedLogs = computed(() => {
  const groups: Record<string, FoodLog[]> = {}
  foodLogs.value.forEach((log) => {
    const date = formatGroupDate(log.createdAt)
    if (!groups[date]) groups[date] = []
    groups[date].push(log)
  })
  return Object.entries(groups).map(([date, list]) => ({ date, list }))
})

async function loadFoodLogs(reset = false) {
  if (loading.value) return
  if (reset) {
    page.value = 1
    finished.value = false
    foodLogs.value = []
  }
  if (finished.value && !reset) return

  loading.value = true
  try {
    const res = await getFoodLogs({
      userId: getUserId(),
      currentUserId: getUserId(),
      page: page.value,
      pageSize: pageSize.value,
    })
    const list = res.list || []
    if (reset) {
      foodLogs.value = list
    } else {
      foodLogs.value.push(...list)
    }
    total.value = res.pagination?.total || 0
    finished.value = foodLogs.value.length >= total.value
    page.value += 1
  } catch {
    uni.showToast({ title: '加载食记失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

function formatGroupDate(dateStr: string) {
  const date = new Date(dateStr)
  const now = new Date()
  const y = date.getFullYear()
  const m = date.getMonth() + 1
  const d = date.getDate()

  if (y === now.getFullYear() && m === now.getMonth() + 1 && d === now.getDate()) {
    return '今天'
  }

  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (
    y === yesterday.getFullYear() &&
    m === yesterday.getMonth() + 1 &&
    d === yesterday.getDate()
  ) {
    return '昨天'
  }

  return `${y}年${m}月${d}日`
}

function formatTime(dateStr: string) {
  const date = new Date(dateStr)
  const h = String(date.getHours()).padStart(2, '0')
  const m = String(date.getMinutes()).padStart(2, '0')
  return `${h}:${m}`
}

function formatRatingLabel(value: FoodLogRating) {
  return RATING_CONFIG[value]?.label || value
}

function goToFoodLogDetail(logId: string) {
  uni.navigateTo({ url: `/pages/mine/food-log-detail?id=${logId}` })
}

function previewPhotos(urls: string[], current: string) {
  uni.previewImage({
    current,
    urls,
  })
}

async function toggleLike(log: FoodLog) {
  const userId = getUserId()
  const logId = log.id
  const originalLiked = log.isLiked
  const originalCount = log.likeCount || 0

  // 乐观更新
  log.isLiked = !originalLiked
  log.likeCount = originalLiked ? Math.max(0, originalCount - 1) : originalCount + 1

  try {
    if (originalLiked) {
      await unlikeFoodLog(logId, userId)
    } else {
      await likeFoodLog(logId, userId)
    }
  } catch {
    // 失败回滚
    log.isLiked = originalLiked
    log.likeCount = originalCount
    uni.showToast({ title: '操作失败，请重试', icon: 'none' })
  }
}

onMounted(() => {
  loadFoodLogs(true)
})

onShow(() => {
  loadFoodLogs(true)
})

onPullDownRefresh(() => {
  loadFoodLogs(true).finally(() => {
    uni.stopPullDownRefresh()
  })
})

onReachBottom(() => {
  loadFoodLogs(false)
})
</script>

<template>
  <view class="my-food-logs-page">
    <!-- 总数统计 -->
    <view class="summary-card">
      <view class="summary-item">
        <text class="summary-num">{{ foodLogs.length }}</text>
        <text class="summary-label">已记录食记</text>
      </view>
      <view class="summary-item">
        <text class="summary-num">{{ groupedLogs.length }}</text>
        <text class="summary-label">记录天数</text>
      </view>
    </view>

    <!-- 时间轴列表 -->
    <view v-if="foodLogs.length === 0 && !loading" class="empty-wrap">
      <view class="empty-icon">🍃</view>
      <text class="empty-text">还没有食记</text>
      <text class="empty-tip">去食记 tab 发布你的第一条轻食体验吧</text>
    </view>

    <view v-else class="timeline">
      <view v-for="group in groupedLogs" :key="group.date" class="timeline-group">
        <view class="timeline-date">
          <text class="date-dot" />
          <text class="date-text">{{ group.date }}</text>
        </view>

        <view class="timeline-items">
          <view
            v-for="log in group.list"
            :key="log.id"
            class="timeline-item"
            @click="goToFoodLogDetail(log.id)"
          >
            <view class="item-time">{{ formatTime(log.createdAt) }}</view>
            <view class="item-card">
              <view class="item-header">
                <text v-if="log.restaurant" class="restaurant-name">{{ log.restaurant.name }}</text>
                <text v-else class="restaurant-name unknown">未知餐厅</text>
                <view
                  class="rating-tag"
                  :style="{
                    color: RATING_CONFIG[log.rating]?.color,
                    backgroundColor: RATING_CONFIG[log.rating]?.bgColor,
                  }"
                >
                  {{ formatRatingLabel(log.rating) }}
                </view>
              </view>

              <text v-if="log.diary" class="item-diary">{{ log.diary }}</text>

              <view v-if="log.photos.length > 0" class="item-photos">
                <LocalImage
                  v-for="(url, idx) in log.photos.slice(0, 6)"
                  :key="idx"
                  class-name="item-photo"
                  :src="url"
                  mode="aspectFill"
                  @click="previewPhotos(normalizeImageUrls(log.photos), normalizeImageUrl(url))"
                />
              </view>

              <view class="item-meta">
                <view v-if="log.calories" class="item-calories">
                  <text class="calorie-icon">🔥</text>
                  <text class="calorie-text">{{ log.calories }} kcal</text>
                </view>
                <view class="item-likes" @click.stop="toggleLike(log)">
                  <text class="like-icon">{{ log.isLiked ? '❤️' : '🤍' }}</text>
                  <text class="like-text" :class="{ liked: log.isLiked }">{{ log.likeCount || 0 }}</text>
                </view>
              </view>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 加载更多 -->
    <view v-if="loading" class="loading-wrap">
      <up-loading-icon mode="circle" />
      <text class="loading-text">加载中...</text>
    </view>
    <view v-else-if="finished && foodLogs.length > 0" class="finished-tip">
      <text>已经到底啦</text>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.my-food-logs-page {
  min-height: 100vh;
  background-color: #f5f5f5;
  padding-bottom: 40rpx;
}

.summary-card {
  display: flex;
  margin: 24rpx;
  padding: 32rpx 0;
  background-color: #ffffff;
  border-radius: 20rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.summary-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  border-right: 1rpx solid #f0f0f0;
}

.summary-item:last-child {
  border-right: none;
}

.summary-num {
  font-size: 44rpx;
  font-weight: 700;
  color: #4caf50;
}

.summary-label {
  margin-top: 8rpx;
  font-size: 24rpx;
  color: #999;
}

.empty-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 120rpx 40rpx;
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

.timeline {
  margin: 0 24rpx;
  padding: 24rpx;
  background-color: #ffffff;
  border-radius: 20rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.timeline-group {
  margin-bottom: 32rpx;
}

.timeline-group:last-child {
  margin-bottom: 0;
}

.timeline-date {
  display: flex;
  align-items: center;
  margin-bottom: 24rpx;
}

.date-dot {
  width: 16rpx;
  height: 16rpx;
  border-radius: 50%;
  background-color: #4caf50;
  margin-right: 16rpx;
}

.date-text {
  font-size: 28rpx;
  font-weight: 600;
  color: #333;
}

.timeline-items {
  padding-left: 8rpx;
  border-left: 4rpx solid #e8f5e9;
  margin-left: 6rpx;
}

.timeline-item {
  display: flex;
  margin-bottom: 24rpx;
  padding-left: 24rpx;
}

.timeline-item:last-child {
  margin-bottom: 0;
}

.item-time {
  width: 80rpx;
  flex-shrink: 0;
  font-size: 22rpx;
  color: #999;
  padding-top: 8rpx;
}

.item-card {
  flex: 1;
  background-color: #f9f9f9;
  border-radius: 16rpx;
  padding: 24rpx;
}

.item-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12rpx;
}

.restaurant-name {
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
}

.restaurant-name.unknown {
  color: #999;
}

.rating-tag {
  padding: 6rpx 16rpx;
  border-radius: 20rpx;
  font-size: 22rpx;
  font-weight: 500;
}

.item-diary {
  display: block;
  font-size: 26rpx;
  color: #666;
  line-height: 1.6;
  margin-bottom: 16rpx;
}

.item-photos {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-bottom: 16rpx;
}

.item-photo {
  width: 140rpx;
  height: 140rpx;
  border-radius: 8rpx;
}

.item-meta {
  display: flex;
  align-items: center;
  gap: 24rpx;
}

.item-calories {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.calorie-icon {
  font-size: 24rpx;
}

.calorie-text {
  font-size: 22rpx;
  color: #999;
}

.item-likes {
  display: flex;
  align-items: center;
  gap: 6rpx;
  padding: 8rpx 12rpx;
  border-radius: 20rpx;
}

.item-likes:active {
  background-color: #f0f0f0;
}

.like-icon {
  font-size: 24rpx;
}

.like-text {
  font-size: 22rpx;
  color: #999;
}

.like-text.liked {
  color: #ff6b6b;
}

.loading-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32rpx;
}

.loading-text {
  margin-top: 12rpx;
  font-size: 24rpx;
  color: #999;
}

.finished-tip {
  text-align: center;
  padding: 32rpx;
  font-size: 24rpx;
  color: #bbb;
}
</style>
