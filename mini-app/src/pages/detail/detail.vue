<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad, onShareAppMessage, onShareTimeline } from '@dcloudio/uni-app'
import { getRestaurantDetail } from '@/api/restaurant'
import { addFavorite, getMyFavorite, removeFavorite } from '@/api/favorite'
import { getFoodLogs, likeFoodLog, unlikeFoodLog } from '@/api/food-log'
import { getUserId } from '@/utils/user'
import { normalizeImageUrl } from '@/utils/image'
import { showRewardToast } from '@/utils/reward'
import LocalImage from '@/components/LocalImage.vue'
import AchievementUnlockPopup from '@/components/AchievementUnlockPopup.vue'
import type { Restaurant, FavoriteType, FoodLog } from '@/types/restaurant'
import { FAVORITE_CONFIG, RATING_CONFIG } from '@/config'
import type { UnlockedAchievementInfo } from '@/api/favorite'

// ===== 状态 =====
const restaurantId = ref('')
const restaurant = ref<Restaurant | null>(null)
const loading = ref(true)
const errorMsg = ref('')
const foodLogs = ref<FoodLog[]>([])
const foodLogLoading = ref(false)
const shareImageUrl = ref('/static/share-logo.png')

// 本地收藏状态
const favoriteType = ref<FavoriteType | null>(null)
const showFavoritePanel = ref(false)

// 待展示的成就解锁
const pendingAchievements = ref<UnlockedAchievementInfo[]>([])

// 收藏选项列表（避免小程序中 v-for 直接遍历对象）
const favoriteList = computed(() => [
  { key: 'treasure' as FavoriteType, ...FAVORITE_CONFIG.treasure },
  { key: 'pass' as FavoriteType, ...FAVORITE_CONFIG.pass },
  { key: 'want' as FavoriteType, ...FAVORITE_CONFIG.want },
])

const currentFavoriteInfo = computed(() => {
  if (!favoriteType.value) return null
  return FAVORITE_CONFIG[favoriteType.value]
})

// ===== 方法 =====
onLoad((options: any) => {
  if (options?.id) {
    restaurantId.value = options.id
    fetchDetail()
  } else {
    errorMsg.value = '缺少餐厅 ID'
    loading.value = false
  }
})

async function fetchDetail() {
  if (!restaurantId.value) return

  loading.value = true
  errorMsg.value = ''

  try {
    const userId = getUserId()
    const [res, favorite] = await Promise.all([
      getRestaurantDetail(restaurantId.value, userId),
      getMyFavorite(userId, restaurantId.value),
    ])
    restaurant.value = res
    favoriteType.value = favorite?.type || null
    uni.setNavigationBarTitle({ title: res.name })

    // 预下载分享封面图到本地，避免网络地址在真机分享时无法加载
    preloadShareImage(res.cover)

    // 加载该餐厅食记
    loadFoodLogs()
  } catch (error: any) {
    errorMsg.value = error.message || '加载餐厅详情失败'
  } finally {
    loading.value = false
  }
}

async function setFavorite(type: FavoriteType) {
  const userId = getUserId()

  if (favoriteType.value === type) {
    // 取消收藏
    try {
      await removeFavorite(userId, restaurantId.value)
      favoriteType.value = null
      uni.showToast({ title: '已取消收藏', icon: 'none' })
    } catch {
      uni.showToast({ title: '取消收藏失败', icon: 'none' })
    }
    showFavoritePanel.value = false
    return
  }

  // 添加/切换收藏
  try {
    const res = await addFavorite(userId, restaurantId.value, type)
    favoriteType.value = type
    uni.showToast({ title: `已加入${FAVORITE_CONFIG[type].label}`, icon: 'none', duration: 1200 })
    showRewardToast(res.reward)
    if (res.reward?.unlockedAchievements?.length) {
      pendingAchievements.value = [...res.reward.unlockedAchievements]
    }
  } catch {
    uni.showToast({ title: '收藏失败', icon: 'none' })
  }
  showFavoritePanel.value = false
}

function openFavoritePanel() {
  showFavoritePanel.value = true
}

function closeFavoritePanel() {
  showFavoritePanel.value = false
}

function goBack() {
  uni.navigateBack()
}

async function loadFoodLogs() {
  if (!restaurantId.value) return
  foodLogLoading.value = true
  try {
    const res = await getFoodLogs({
      restaurantId: restaurantId.value,
      currentUserId: getUserId(),
      pageSize: 5,
    })
    foodLogs.value = res.list || []
  } catch {
    // 食记加载失败不阻塞主流程
    foodLogs.value = []
  } finally {
    foodLogLoading.value = false
  }
}

function goToFoodLog() {
  if (!restaurantId.value) return
  // 食记页是 tabBar 页面，不能用 navigateTo，需要通过 storage 传递参数
  uni.setStorageSync('__pending_foodlog_restaurant_id__', restaurantId.value)
  uni.switchTab({
    url: '/pages/foodlog/foodlog',
  })
}

function goToFoodLogDetail(logId: string) {
  uni.navigateTo({ url: `/pages/mine/food-log-detail?id=${logId}` })
}

async function toggleFoodLogLike(log: FoodLog) {
  const userId = getUserId()
  const originalIsLiked = log.isLiked
  const originalLikeCount = log.likeCount || 0

  // 乐观更新
  log.isLiked = !originalIsLiked
  log.likeCount = originalIsLiked ? Math.max(0, originalLikeCount - 1) : originalLikeCount + 1

  try {
    if (originalIsLiked) {
      await unlikeFoodLog(log.id, userId)
    } else {
      await likeFoodLog(log.id, userId)
    }
  } catch {
    // 失败回滚
    log.isLiked = originalIsLiked
    log.likeCount = originalLikeCount
    uni.showToast({ title: '操作失败，请重试', icon: 'none' })
  }
}

function formatFoodLogDate(dateStr: string) {
  const date = new Date(dateStr)
  return `${date.getMonth() + 1}月${date.getDate()}日`
}

function openMap() {
  if (!restaurant.value?.lat || !restaurant.value?.lng) {
    uni.showToast({ title: '暂无位置信息', icon: 'none' })
    return
  }
  uni.openLocation({
    latitude: restaurant.value.lat,
    longitude: restaurant.value.lng,
    name: restaurant.value.name,
    address: restaurant.value.address,
  })
}

function formatPrice(min: number, max: number) {
  return `¥${min}${max > min ? `~¥${max}` : ''}/人`
}

function formatTags(tags: string[]) {
  return tags.join(' · ')
}

function preloadShareImage(url?: string) {
  const image = normalizeImageUrl(url)
  if (!image) {
    shareImageUrl.value = '/static/share-logo.png'
    return
  }
  uni.getImageInfo({
    src: image,
    success: (res: any) => {
      shareImageUrl.value = res.path || '/static/share-logo.png'
    },
    fail: () => {
      shareImageUrl.value = '/static/share-logo.png'
    },
  })
}

// 注册页面分享（好友 + 朋友圈）
onShareAppMessage(() => {
  if (!restaurant.value) return {}
  return {
    title: `${restaurant.value.name} · 健康分 ${restaurant.value.healthScore}`,
    path: `/pages/detail/detail?id=${restaurant.value.id}`,
    imageUrl: shareImageUrl.value,
  }
})

onShareTimeline(() => {
  if (!restaurant.value) return {}
  return {
    title: `${restaurant.value.name} · 健康分 ${restaurant.value.healthScore}`,
    query: `id=${restaurant.value.id}`,
    imageUrl: shareImageUrl.value,
  }
})
</script>

<template>
  <view class="detail-page">
    <!-- 加载状态 -->
    <view v-if="loading" class="status-wrap">
      <up-loading-icon mode="circle" />
      <text class="status-text">正在加载餐厅信息...</text>
    </view>

    <!-- 错误状态 -->
    <view v-else-if="errorMsg" class="status-wrap">
      <up-icon name="warning" size="80" color="#ff6b6b" />
      <text class="status-text">{{ errorMsg }}</text>
      <up-button type="primary" size="small" text="重新加载" @click="fetchDetail" />
    </view>

    <!-- 详情内容 -->
    <view v-else-if="restaurant" class="detail-content">
      <!-- 顶部封面区 -->
      <view class="cover-section">
        <LocalImage
          v-if="restaurant.cover"
          class-name="cover"
          :src="restaurant.cover"
          mode="aspectFill"
        />
        <view v-else class="cover-placeholder">
          <up-icon name="photo" size="80" color="#bbb" />
          <text class="placeholder-text">暂无图片</text>
        </view>
        <view class="cover-mask" />

        <!-- 右上角收藏按钮 -->
        <view
          class="favorite-float-btn"
          :class="{ active: !!favoriteType }"
          :style="favoriteType ? { backgroundColor: currentFavoriteInfo?.color } : {}"
          @click="openFavoritePanel"
        >
          <up-icon :name="currentFavoriteInfo?.icon || 'star'" size="20" color="#ffffff" />
          <text class="favorite-float-text">
            {{ favoriteType ? currentFavoriteInfo?.label : '收藏' }}
          </text>
        </view>

        <!-- 右上角分享按钮 -->
        <button class="share-float-btn" open-type="share">
          <up-icon name="share" size="20" color="#ffffff" />
          <text class="share-float-text">分享</text>
        </button>

        <view class="cover-info">
          <text class="cover-name">{{ restaurant.name }}</text>
          <view class="cover-meta">
            <up-rate :value="restaurant.rating" size="14" readonly allow-half />
            <text class="rating-text">{{ restaurant.rating.toFixed(1) }}</text>
            <text class="divider">|</text>
            <text class="health-score">健康分 {{ restaurant.healthScore }}</text>
            <text v-if="restaurant.matchScore != null" class="divider">|</text>
            <text v-if="restaurant.matchScore != null" class="match-score">匹配度 {{ restaurant.matchScore }}%</text>
          </view>
        </view>
      </view>

      <!-- 基础信息 -->
      <view class="info-card">
        <view class="info-row">
          <up-icon name="map" size="16" color="#666" />
          <view class="info-text">
            <text class="info-label">地址</text>
            <text class="info-value">{{ restaurant.district }} {{ restaurant.address }}</text>
          </view>
          <up-button
            v-if="restaurant.lat && restaurant.lng"
            type="success"
            size="mini"
            text="导航"
            @click="openMap"
          />
        </view>

        <view class="info-row">
          <up-icon name="tags" size="16" color="#666" />
          <view class="info-text">
            <text class="info-label">类型</text>
            <text class="info-value">{{ restaurant.type }}</text>
          </view>
        </view>

        <view class="info-row">
          <up-icon name="rmb-circle" size="16" color="#666" />
          <view class="info-text">
            <text class="info-label">人均</text>
            <text class="info-value">{{ formatPrice(restaurant.priceMin, restaurant.priceMax) }}</text>
          </view>
        </view>

        <view class="info-row">
          <up-icon name="info-circle" size="16" color="#666" />
          <view class="info-text">
            <text class="info-label">状态</text>
            <text class="info-value" :class="{ verified: restaurant.isVerified }">
              {{ restaurant.isVerified ? '已验证' : restaurant.status }}
            </text>
          </view>
        </view>
      </view>

      <!-- 标签 -->
      <view class="section-card">
        <view class="section-title">健康标签</view>
        <view class="tag-list">
          <text v-for="tag in restaurant.tags" :key="tag" class="tag-item">{{ tag }}</text>
        </view>
      </view>

      <!-- 餐厅介绍 -->
      <view v-if="restaurant.description" class="section-card">
        <view class="section-title">店铺介绍</view>
        <text class="description">{{ restaurant.description }}</text>
      </view>

      <!-- 招牌菜品 -->
      <view v-if="restaurant.signatureDishes.length > 0" class="section-card">
        <view class="section-title">招牌菜品</view>
        <view class="dish-list">
          <view
            v-for="(dish, index) in restaurant.signatureDishes"
            :key="index"
            class="dish-item"
          >
            <view class="dish-index">{{ index + 1 }}</view>
            <text class="dish-name">{{ dish }}</text>
          </view>
        </view>
      </view>

      <!-- 食记 -->
      <view class="section-card">
        <view class="section-title">食记</view>

        <!-- 食记列表 -->
        <view v-if="foodLogLoading" class="food-log-loading">
          <up-loading-icon mode="circle" size="16" />
          <text class="food-log-loading-text">加载食记中...</text>
        </view>

        <view v-else-if="foodLogs.length > 0" class="food-log-list">
          <view
            v-for="log in foodLogs"
            :key="log.id"
            class="food-log-item"
            @click="goToFoodLogDetail(log.id)"
          >
            <view class="food-log-header">
              <view
                class="food-log-rating"
                :style="{
                  color: RATING_CONFIG[log.rating]?.color,
                  backgroundColor: RATING_CONFIG[log.rating]?.color + '15',
                }"
              >
                {{ RATING_CONFIG[log.rating]?.label }}
              </view>
              <text class="food-log-date">{{ formatFoodLogDate(log.createdAt) }}</text>
            </view>
            <text v-if="log.diary" class="food-log-diary">{{ log.diary }}</text>
            <view v-if="log.photos?.length" class="food-log-photos">
              <LocalImage
                v-for="(url, idx) in log.photos.slice(0, 3)"
                :key="idx"
                class-name="food-log-photo"
                :src="url"
                mode="aspectFill"
              />
            </view>
<view class="food-log-meta">
              <text v-if="log.calories" class="food-log-calories">🔥 {{ log.calories }} kcal</text>
              <text class="food-log-likes" :class="{ liked: log.isLiked }" @click.stop="toggleFoodLogLike(log)">
                {{ log.isLiked ? '❤️' : '🤍' }} {{ log.likeCount || 0 }}
              </text>
            </view>
          </view>
        </view>

        <view v-else class="food-log-empty">
          <text class="empty-text">还没有食记</text>
          <text class="empty-tip">成为第一个记录这家餐厅的人吧</text>
        </view>

        <!-- 写食记入口 -->
        <view class="food-log-entry" @click="goToFoodLog">
          <text class="food-log-icon">📝</text>
          <text class="food-log-text">写食记</text>
          <text class="food-log-arrow">›</text>
        </view>
      </view>

      <!-- 收藏操作 -->
      <view class="section-card">
        <view class="section-title">收藏这家</view>
        <view class="favorite-list">
          <view
            v-for="item in favoriteList"
            :key="item.key"
            class="favorite-item"
            :class="{ active: favoriteType === item.key }"
            :style="{
              color: favoriteType === item.key ? '#ffffff' : item.color,
              backgroundColor: favoriteType === item.key ? item.color : '#f5f5f5',
            }"
            @click="setFavorite(item.key)"
          >
            <up-icon :name="item.icon" size="18" :color="favoriteType === item.key ? '#ffffff' : item.color" />
            <text class="favorite-text">{{ item.label }}</text>
          </view>
        </view>
      </view>

      <!-- 收藏选择弹窗 -->
      <view v-if="showFavoritePanel" class="favorite-panel-mask" @click="closeFavoritePanel">
        <view class="favorite-panel" @click.stop>
          <view class="panel-header">
            <text class="panel-title">收藏到</text>
            <view class="panel-close" @click="closeFavoritePanel">
              <up-icon name="close" size="20" color="#999" />
            </view>
          </view>
          <view class="panel-options">
            <view
              v-for="item in favoriteList"
              :key="item.key"
              class="panel-option"
              :class="{ active: favoriteType === item.key }"
              :style="{
                color: favoriteType === item.key ? '#ffffff' : item.color,
                backgroundColor: favoriteType === item.key ? item.color : '#f5f5f5',
              }"
              @click="setFavorite(item.key)"
            >
              <up-icon :name="item.icon" size="24" :color="favoriteType === item.key ? '#ffffff' : item.color" />
              <view class="panel-option-info">
                <text class="panel-option-label">{{ item.label }}</text>
              </view>
              <text v-if="favoriteType === item.key" class="panel-option-check">✓</text>
            </view>
          </view>
          <view class="panel-tip">
            <text>再次点击已选项可取消收藏</text>
          </view>
        </view>
      </view>

      <!-- 底部占位 -->
      <view class="bottom-space" />
    </view>

    <!-- 成就解锁弹窗 -->
    <AchievementUnlockPopup
      :achievements="pendingAchievements"
      @close="pendingAchievements = []"
    />
  </view>
</template>

<style lang="scss" scoped>
.detail-page {
  min-height: 100vh;
  background-color: #f5f5f5;
}

.status-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 120rpx 40rpx;
}

.status-text {
  font-size: 26rpx;
  color: #999;
  margin-top: 20rpx;
  margin-bottom: 24rpx;
}

.cover-section {
  position: relative;
  width: 100%;
  height: 400rpx;
  overflow: hidden;
}

.cover {
  width: 100%;
  height: 100%;
}

.cover-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #e8e8e8 0%, #d0d0d0 100%);
}

.placeholder-text {
  font-size: 28rpx;
  color: #999;
  margin-top: 16rpx;
}

.cover-mask {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 160rpx;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.6), transparent);
}

.cover-info {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 30rpx;
  color: #ffffff;
}

.cover-name {
  font-size: 40rpx;
  font-weight: 700;
  display: block;
  margin-bottom: 12rpx;
}

.cover-meta {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.rating-text {
  font-size: 26rpx;
  color: #ffcc00;
}

.divider {
  color: rgba(255, 255, 255, 0.6);
}

.health-score {
  font-size: 24rpx;
  color: #a5d6a7;
}

.match-score {
  font-size: 24rpx;
  color: #ffffff;
  background-color: rgba(76, 175, 80, 0.8);
  padding: 2rpx 10rpx;
  border-radius: 8rpx;
}

.info-card,
.section-card {
  background-color: #ffffff;
  border-radius: 16rpx;
  margin: 20rpx 24rpx;
  padding: 24rpx;
}

.info-row {
  display: flex;
  align-items: flex-start;
  padding: 16rpx 0;
  border-bottom: 1rpx solid #f5f5f5;
}

.info-row:last-child {
  border-bottom: none;
}

.info-text {
  flex: 1;
  margin-left: 16rpx;
  display: flex;
  flex-direction: column;
}

.info-label {
  font-size: 22rpx;
  color: #999;
  margin-bottom: 4rpx;
}

.info-value {
  font-size: 28rpx;
  color: #333;
  line-height: 1.4;
}

.info-value.verified {
  color: #4caf50;
  font-weight: 600;
}

.section-title {
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
  margin-bottom: 20rpx;
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}

.tag-item {
  font-size: 24rpx;
  color: #4caf50;
  background-color: #e8f5e9;
  padding: 10rpx 20rpx;
  border-radius: 8rpx;
}

.description {
  font-size: 26rpx;
  color: #666;
  line-height: 1.8;
}

.dish-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.dish-item {
  display: flex;
  align-items: center;
  background-color: #f9f9f9;
  padding: 16rpx 20rpx;
  border-radius: 12rpx;
}

.dish-index {
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  background-color: #4caf50;
  color: #ffffff;
  font-size: 22rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 16rpx;
}

.dish-name {
  font-size: 28rpx;
  color: #333;
}

.favorite-list {
  display: flex;
  gap: 20rpx;
}

.favorite-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 24rpx 0;
  border-radius: 16rpx;
  transition: all 0.2s;
}

.favorite-text {
  font-size: 24rpx;
  margin-top: 8rpx;
}

.favorite-float-btn {
  position: absolute;
  top: 20rpx;
  right: 24rpx;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 12rpx 20rpx;
  border-radius: 32rpx;
  background-color: rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(4rpx);
}

.favorite-float-btn.active {
  background-color: #4caf50;
}

.favorite-float-text {
  font-size: 24rpx;
  color: #ffffff;
  font-weight: 500;
}

.share-float-btn {
  position: absolute;
  top: 96rpx;
  right: 24rpx;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 12rpx 20rpx;
  border-radius: 32rpx;
  background-color: rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(4rpx);
  border: none;
  margin: 0;
  line-height: normal;
}

.share-float-btn::after {
  display: none;
}

.share-float-text {
  font-size: 24rpx;
  color: #ffffff;
  font-weight: 500;
}

.favorite-panel-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 100;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.favorite-panel {
  background-color: #ffffff;
  border-radius: 24rpx 24rpx 0 0;
  padding: 32rpx;
  padding-bottom: calc(32rpx + env(safe-area-inset-bottom));
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24rpx;
}

.panel-title {
  font-size: 32rpx;
  font-weight: 600;
  color: #333;
}

.panel-close {
  padding: 8rpx;
}

.panel-options {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.panel-option {
  display: flex;
  align-items: center;
  padding: 28rpx 24rpx;
  border-radius: 16rpx;
  background-color: #f5f5f5;
}

.panel-option-info {
  flex: 1;
  margin-left: 20rpx;
}

.panel-option-label {
  font-size: 30rpx;
  font-weight: 600;
}

.panel-option-check {
  width: 40rpx;
  height: 40rpx;
  border-radius: 20rpx;
  background-color: rgba(255, 255, 255, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24rpx;
  color: #ffffff;
}

.panel-tip {
  margin-top: 24rpx;
  text-align: center;
  font-size: 24rpx;
  color: #999;
}

.food-log-entry {
  display: flex;
  align-items: center;
  padding: 24rpx;
  background-color: #4caf50;
  border-radius: 12rpx;
  color: #ffffff;
  margin-top: 24rpx;
}

.food-log-icon {
  font-size: 32rpx;
  margin-right: 16rpx;
}

.food-log-text {
  flex: 1;
  font-size: 30rpx;
  font-weight: 600;
}

.food-log-arrow {
  font-size: 36rpx;
  opacity: 0.8;
}

.food-log-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40rpx 0;
}

.food-log-loading-text {
  font-size: 24rpx;
  color: #999;
  margin-left: 12rpx;
}

.food-log-list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.food-log-item {
  background-color: #f9f9f9;
  border-radius: 16rpx;
  padding: 24rpx;
}

.food-log-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16rpx;
}

.food-log-rating {
  padding: 6rpx 16rpx;
  border-radius: 20rpx;
  font-size: 22rpx;
  font-weight: 500;
}

.food-log-date {
  font-size: 22rpx;
  color: #999;
}

.food-log-diary {
  display: block;
  font-size: 26rpx;
  color: #555;
  line-height: 1.6;
  margin-bottom: 16rpx;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.food-log-photos {
  display: flex;
  gap: 12rpx;
  margin-bottom: 16rpx;
}

.food-log-photo {
  width: 120rpx;
  height: 120rpx;
  border-radius: 8rpx;
  background-color: #eee;
}

.food-log-meta {
  display: flex;
  align-items: center;
  gap: 24rpx;
  margin-top: 16rpx;
}

.food-log-calories {
  font-size: 22rpx;
  color: #999;
}

.food-log-likes {
  font-size: 22rpx;
  color: #999;
  padding: 8rpx 12rpx;
  border-radius: 20rpx;
  background-color: #f0f0f0;
}

.food-log-likes.liked {
  color: #e53935;
  background-color: #ffebee;
}

.food-log-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40rpx 0;
}

.food-log-empty .empty-text {
  font-size: 28rpx;
  color: #666;
}

.food-log-empty .empty-tip {
  font-size: 24rpx;
  color: #999;
  margin-top: 8rpx;
}

.bottom-space {
  height: 40rpx;
}
</style>
