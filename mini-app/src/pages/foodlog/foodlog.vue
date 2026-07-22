<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { onLoad, onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { getRestaurantList } from '@/api/restaurant'
import { createFoodLog, getFoodLogs, uploadImage, likeFoodLog, unlikeFoodLog } from '@/api/food-log'
import { getUserId } from '@/utils/user'
import { normalizeImageUrl, normalizeImageUrls } from '@/utils/image'
import { showRewardToast } from '@/utils/reward'
import LocalImage from '@/components/LocalImage.vue'
import AchievementUnlockPopup from '@/components/AchievementUnlockPopup.vue'
import { RATING_CONFIG } from '@/config'
import type { Restaurant, FoodLog, FoodLogRating } from '@/types/restaurant'
import type { UnlockedAchievementInfo } from '@/api/food-log'

// ===== 状态 =====
const restaurantList = ref<Restaurant[]>([])
const selectedRestaurantId = ref('')
const rating = ref<FoodLogRating>('worth_trying')
const diary = ref('')
const calories = ref<number | null>(null)
const photos = ref<string[]>([])
const uploading = ref(false)
const submitting = ref(false)
const loadingRestaurants = ref(false)

const foodLogs = ref<FoodLog[]>([])
const loadingLogs = ref(false)

// 待展示的成就解锁
const pendingAchievements = ref<UnlockedAchievementInfo[]>([])

const ratingList = computed(() => [
  { key: 'amazing' as FoodLogRating, ...RATING_CONFIG.amazing },
  { key: 'worth_trying' as FoodLogRating, ...RATING_CONFIG.worth_trying },
  { key: 'average' as FoodLogRating, ...RATING_CONFIG.average },
  { key: 'avoid' as FoodLogRating, ...RATING_CONFIG.avoid },
])

const selectedRestaurant = computed(() =>
  restaurantList.value.find((item) => item.id === selectedRestaurantId.value)
)

const restaurantNames = computed(() => restaurantList.value.map((item) => item.name))
const selectedRestaurantIndex = computed(() =>
  restaurantList.value.findIndex((item) => item.id === selectedRestaurantId.value)
)

const canSubmit = computed(() => {
  return !!selectedRestaurantId.value && diary.value.trim().length > 0
})

// ===== 生命周期 =====
onLoad((options: any) => {
  if (options?.restaurantId) {
    selectedRestaurantId.value = options.restaurantId
  }
})

onMounted(() => {
  loadRestaurants()
  loadMyFoodLogs()
})

onShow(() => {
  // 从详情页通过 switchTab 跳转时，URL 参数无法直接传递，需通过 storage 中转
  const pendingId = uni.getStorageSync('__pending_foodlog_restaurant_id__')
  if (pendingId) {
    selectedRestaurantId.value = pendingId
    uni.removeStorageSync('__pending_foodlog_restaurant_id__')
  }

  if (foodLogs.value.length === 0) {
    loadMyFoodLogs()
  }
})

onPullDownRefresh(() => {
  loadMyFoodLogs().finally(() => {
    uni.stopPullDownRefresh()
  })
})

// ===== 数据加载 =====
async function loadRestaurants() {
  loadingRestaurants.value = true
  try {
    const res = await getRestaurantList({ page: 1, pageSize: 200 })
    restaurantList.value = res.list || []
  } catch {
    uni.showToast({ title: '加载餐厅列表失败', icon: 'none' })
    restaurantList.value = []
  } finally {
    loadingRestaurants.value = false
  }
}

async function loadMyFoodLogs() {
  loadingLogs.value = true
  try {
    const res = await getFoodLogs({ userId: getUserId(), page: 1, pageSize: 20 })
    foodLogs.value = res.list || []
  } catch {
    uni.showToast({ title: '加载食记失败', icon: 'none' })
    foodLogs.value = []
  } finally {
    loadingLogs.value = false
  }
}

// ===== 餐厅选择 =====
function onRestaurantChange(e: any) {
  const index = Number(e.detail.value)
  if (index >= 0 && index < restaurantList.value.length) {
    selectedRestaurantId.value = restaurantList.value[index].id
  }
}

function clearRestaurant() {
  selectedRestaurantId.value = ''
}

// ===== 图片上传 =====
function chooseImage() {
  const remain = 9 - photos.value.length
  if (remain <= 0) {
    uni.showToast({ title: '最多上传 9 张图片', icon: 'none' })
    return
  }

  uni.chooseImage({
    count: remain,
    sizeType: ['compressed'],
    sourceType: ['album', 'camera'],
    success: async (res) => {
      const paths = res.tempFilePaths as string[]
      uploading.value = true
      try {
        for (const path of paths) {
          const { url } = await uploadImage(path)
          photos.value.push(url)
        }
      } catch {
        // uploadImage 内部已提示
      } finally {
        uploading.value = false
      }
    },
  })
}

function removePhoto(index: number) {
  photos.value.splice(index, 1)
}

function previewPhoto(index: number) {
  uni.previewImage({
    current: normalizeImageUrl(photos.value[index]),
    urls: normalizeImageUrls(photos.value),
  })
}

// ===== 评分与表单 =====
function selectRating(value: FoodLogRating) {
  rating.value = value
}

function resetForm() {
  selectedRestaurantId.value = ''
  rating.value = 'worth_trying'
  diary.value = ''
  calories.value = null
  photos.value = []
}

async function submitFoodLog() {
  if (!selectedRestaurantId.value) {
    uni.showToast({ title: '请选择餐厅', icon: 'none' })
    return
  }
  if (!diary.value.trim()) {
    uni.showToast({ title: '写点什么吧', icon: 'none' })
    return
  }

  submitting.value = true
  try {
    const res = await createFoodLog({
      userId: getUserId(),
      restaurantId: selectedRestaurantId.value,
      photos: photos.value,
      rating: rating.value,
      diary: diary.value.trim(),
      calories: calories.value || undefined,
    })
    uni.showToast({ title: '发布成功', icon: 'success', duration: 1200 })
    showRewardToast(res.reward)
    if (res.reward?.unlockedAchievements?.length) {
      pendingAchievements.value = [...res.reward.unlockedAchievements]
    }
    resetForm()
    loadMyFoodLogs()
  } catch {
    uni.showToast({ title: '发布失败，请重试', icon: 'none' })
  } finally {
    submitting.value = false
  }
}

function goToDetail(id: string) {
  uni.navigateTo({ url: `/pages/detail/detail?id=${id}` })
}

function formatRatingLabel(value: FoodLogRating) {
  return RATING_CONFIG[value]?.label || value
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

function formatDate(dateStr: string) {
  const date = new Date(dateStr)
  return `${date.getMonth() + 1}月${date.getDate()}日`
}

</script>

<template>
  <view class="food-log-page">
    <!-- 发布表单 -->
    <view class="form-card">
      <view class="section-title">记录一次轻食体验</view>

      <!-- 餐厅选择 -->
      <view class="form-item">
        <text class="form-label">选择餐厅</text>
        <view v-if="selectedRestaurant" class="selected-restaurant" @click="clearRestaurant">
          <LocalImage
            v-if="selectedRestaurant.cover"
            class-name="selected-cover"
            :src="selectedRestaurant.cover"
            mode="aspectFill"
          />
          <view class="selected-info">
            <text class="selected-name">{{ selectedRestaurant.name }}</text>
            <text class="selected-district">{{ selectedRestaurant.district }}</text>
          </view>
          <text class="change-text">更换</text>
        </view>
        <picker
          v-else
          mode="selector"
          :range="restaurantNames"
          :value="selectedRestaurantIndex"
          @change="onRestaurantChange"
        >
          <view class="picker-placeholder">
            <text>{{ loadingRestaurants ? '加载中...' : '点击选择餐厅' }}</text>
            <up-icon name="arrow-right" size="14" color="#999" />
          </view>
        </picker>
      </view>

      <!-- 评分 -->
      <view class="form-item">
        <text class="form-label">总体评价</text>
        <view class="rating-list">
          <view
            v-for="item in ratingList"
            :key="item.key"
            class="rating-item"
            :class="{ active: rating === item.key }"
            :style="{
              color: rating === item.key ? '#ffffff' : item.color,
              backgroundColor: rating === item.key ? item.color : '#f5f5f5',
              borderColor: rating === item.key ? item.color : '#e0e0e0',
            }"
            @click="selectRating(item.key)"
          >
            <up-icon
              :name="item.icon"
              size="16"
              :color="rating === item.key ? '#ffffff' : item.color"
            />
            <text class="rating-label">{{ item.label }}</text>
            <text class="rating-desc">{{ item.desc }}</text>
          </view>
        </view>
      </view>

      <!-- 卡路里 -->
      <view class="form-item">
        <text class="form-label">估算卡路里（可选）</text>
        <input
          v-model.number="calories"
          class="calorie-input"
          type="number"
          placeholder="这顿大概多少 kcal？"
          placeholder-class="input-placeholder"
        />
      </view>

      <!-- 日记 -->
      <view class="form-item">
        <text class="form-label">食记日记</text>
        <textarea
          v-model="diary"
          class="diary-textarea"
          placeholder="写下你的真实体验：味道、分量、环境、服务..."
          placeholder-class="input-placeholder"
          maxlength="500"
          auto-height
        />
        <text class="word-count">{{ diary.length }}/500</text>
      </view>

      <!-- 图片上传 -->
      <view class="form-item">
        <text class="form-label">上传图片（{{ photos.length }}/9）</text>
        <view class="photo-list">
          <view
            v-for="(url, index) in photos"
            :key="url"
            class="photo-item"
            @click="previewPhoto(index)"
          >
            <LocalImage class-name="photo-image" :src="url" mode="aspectFill" />
            <view class="photo-remove" @click.stop="removePhoto(index)">
              <up-icon name="close" size="12" color="#fff" />
            </view>
          </view>
          <view v-if="photos.length < 9" class="photo-add" @click="chooseImage">
            <up-icon v-if="!uploading" name="plus" size="36" color="#999" />
            <up-loading-icon v-else mode="circle" />
            <text class="add-text">{{ uploading ? '上传中' : '添加图片' }}</text>
          </view>
        </view>
      </view>

      <!-- 提交按钮 -->
      <button
        class="submit-btn"
        :class="{ disabled: !canSubmit || submitting }"
        :disabled="!canSubmit || submitting"
        @click="submitFoodLog"
      >
        {{ submitting ? '发布中...' : '发布食记' }}
      </button>
    </view>

    <!-- 我的食记列表 -->
    <view class="log-list-card">
      <view class="section-title">我的食记</view>

      <view v-if="loadingLogs" class="status-wrap">
        <up-loading-icon mode="circle" />
        <text class="status-text">加载中...</text>
      </view>

      <view v-else-if="foodLogs.length === 0" class="empty-wrap">
        <view class="empty-icon">🍃</view>
        <text class="empty-text">还没有食记</text>
        <text class="empty-tip">记录下你的第一次轻食体验吧</text>
      </view>

      <view v-else class="log-list">
        <view
          v-for="log in foodLogs"
          :key="log.id"
          class="log-item"
          @click="log.restaurant ? goToDetail(log.restaurant.id) : undefined"
        >
          <view class="log-header">
            <text v-if="log.restaurant" class="log-restaurant">{{ log.restaurant.name }}</text>
            <text class="log-date">{{ formatDate(log.createdAt) }}</text>
          </view>
          <view class="log-rating" :style="{ color: RATING_CONFIG[log.rating]?.color }">
            {{ formatRatingLabel(log.rating) }}
          </view>
          <text class="log-diary">{{ log.diary }}</text>
          <view v-if="log.photos.length > 0" class="log-photos">
            <LocalImage
              v-for="(url, idx) in log.photos.slice(0, 3)"
              :key="idx"
              class-name="log-photo"
              :src="url"
              mode="aspectFill"
            />
          </view>

          <view class="log-meta">
            <text class="log-date">{{ formatDate(log.createdAt) }}</text>
            <view class="log-likes" @click.stop="toggleLike(log)">
              <text class="like-icon">{{ log.isLiked ? '❤️' : '🤍' }}</text>
              <text class="like-text" :class="{ liked: log.isLiked }">{{ log.likeCount || 0 }}</text>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 成就解锁弹窗 -->
    <AchievementUnlockPopup
      :achievements="pendingAchievements"
      @close="pendingAchievements = []"
    />
  </view>
</template>

<style lang="scss" scoped>
.food-log-page {
  min-height: 100vh;
  background-color: #f5f5f5;
  padding-bottom: 40rpx;
}

.form-card,
.log-list-card {
  background-color: #ffffff;
  border-radius: 16rpx;
  margin: 20rpx 24rpx;
  padding: 28rpx;
}

.section-title {
  font-size: 32rpx;
  font-weight: 600;
  color: #333;
  margin-bottom: 24rpx;
}

.form-item {
  margin-bottom: 28rpx;
}

.form-label {
  display: block;
  font-size: 26rpx;
  color: #333;
  font-weight: 500;
  margin-bottom: 16rpx;
}

.picker-placeholder,
.selected-restaurant {
  display: flex;
  align-items: center;
  padding: 20rpx 24rpx;
  border-radius: 12rpx;
  background-color: #f9f9f9;
}

.picker-placeholder {
  justify-content: space-between;
  color: #999;
  font-size: 28rpx;
}

.selected-restaurant {
  gap: 20rpx;
}

.selected-cover {
  width: 80rpx;
  height: 80rpx;
  border-radius: 8rpx;
  flex-shrink: 0;
}

.selected-info {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.selected-name {
  font-size: 28rpx;
  color: #333;
  font-weight: 500;
}

.selected-district {
  font-size: 22rpx;
  color: #999;
  margin-top: 4rpx;
}

.change-text {
  font-size: 24rpx;
  color: #4caf50;
}

.rating-list {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16rpx;
}

.rating-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 20rpx 0;
  border-radius: 12rpx;
  border: 2rpx solid #e0e0e0;
  transition: all 0.2s;
}

.rating-item.active {
  border-width: 0;
}

.rating-label {
  font-size: 28rpx;
  font-weight: 600;
  margin-top: 8rpx;
}

.rating-desc {
  font-size: 20rpx;
  margin-top: 4rpx;
  opacity: 0.9;
}

.calorie-input,
.diary-textarea {
  width: 100%;
  padding: 20rpx 24rpx;
  background-color: #f9f9f9;
  border-radius: 12rpx;
  font-size: 28rpx;
  color: #333;
  box-sizing: border-box;
}

.diary-textarea {
  min-height: 200rpx;
  line-height: 1.6;
}

.word-count {
  display: block;
  text-align: right;
  font-size: 22rpx;
  color: #999;
  margin-top: 8rpx;
}

.photo-list {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}

.photo-item,
.photo-add {
  width: 180rpx;
  height: 180rpx;
  border-radius: 12rpx;
  overflow: hidden;
  position: relative;
}

.photo-image {
  width: 100%;
  height: 100%;
}

.photo-remove {
  position: absolute;
  top: 8rpx;
  right: 8rpx;
  width: 32rpx;
  height: 32rpx;
  border-radius: 50%;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
}

.photo-add {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background-color: #f5f5f5;
  border: 2rpx dashed #ddd;
}

.add-text {
  font-size: 22rpx;
  color: #999;
  margin-top: 8rpx;
}

.submit-btn {
  width: 100%;
  height: 88rpx;
  line-height: 88rpx;
  background-color: #4caf50;
  color: #ffffff;
  font-size: 30rpx;
  font-weight: 600;
  border-radius: 44rpx;
  border: none;
  margin-top: 12rpx;
}

.submit-btn::after {
  border: none;
}

.submit-btn.disabled {
  background-color: #c8e6c9;
}

.status-wrap,
.empty-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 80rpx 40rpx;
}

.status-text {
  font-size: 26rpx;
  color: #999;
  margin-top: 16rpx;
}

.empty-icon {
  font-size: 72rpx;
  line-height: 1;
  margin-bottom: 8rpx;
}

.empty-text {
  font-size: 28rpx;
  color: #666;
  margin-top: 16rpx;
}

.empty-tip {
  font-size: 24rpx;
  color: #999;
  margin-top: 8rpx;
}

.log-list {
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}

.log-item {
  padding: 24rpx;
  background-color: #f9f9f9;
  border-radius: 12rpx;
}

.log-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12rpx;
}

.log-restaurant {
  font-size: 28rpx;
  color: #333;
  font-weight: 600;
}

.log-date {
  font-size: 22rpx;
  color: #999;
}

.log-rating {
  font-size: 24rpx;
  font-weight: 600;
  margin-bottom: 12rpx;
}

.log-diary {
  font-size: 26rpx;
  color: #666;
  line-height: 1.6;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.log-photos {
  display: flex;
  gap: 12rpx;
  margin-top: 16rpx;
}

.log-photo {
  width: 160rpx;
  height: 160rpx;
  border-radius: 8rpx;
}

.log-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 16rpx;
}

.log-likes {
  display: flex;
  align-items: center;
  gap: 6rpx;
  padding: 8rpx 12rpx;
  border-radius: 20rpx;
}

.log-likes:active {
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
</style>
