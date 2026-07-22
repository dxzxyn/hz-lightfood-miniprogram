<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { getFavorites } from '@/api/favorite'
import { getUserId } from '@/utils/user'
import LocalImage from '@/components/LocalImage.vue'
import { FAVORITE_CONFIG } from '@/config'
import type { FavoriteRecord } from '@/api/favorite'
import type { FavoriteType } from '@/types/restaurant'

const loading = ref(true)
const activeTab = ref<FavoriteType>('treasure')
const favorites = ref<FavoriteRecord[]>([])

const tabs = [
  { key: 'treasure' as FavoriteType, label: FAVORITE_CONFIG.treasure.label, color: FAVORITE_CONFIG.treasure.color },
  { key: 'pass' as FavoriteType, label: FAVORITE_CONFIG.pass.label, color: FAVORITE_CONFIG.pass.color },
  { key: 'want' as FavoriteType, label: FAVORITE_CONFIG.want.label, color: FAVORITE_CONFIG.want.color },
]

onShow(() => {
  loadFavorites()
})

async function loadFavorites() {
  loading.value = true
  try {
    const list = await getFavorites(getUserId())
    favorites.value = list
  } catch {
    uni.showToast({ title: '加载收藏失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

function switchTab(type: FavoriteType) {
  activeTab.value = type
}

function goToDetail(id: string) {
  uni.navigateTo({
    url: `/pages/detail/detail?id=${id}`,
  })
}

function formatPrice(min: number, max: number) {
  return `¥${min}${max > min ? `~¥${max}` : ''}/人`
}

const filteredFavorites = computed(() => {
  return favorites.value.filter((item) => item.type === activeTab.value)
})
</script>

<template>
  <view class="treasure-page">
    <!-- 顶部标签 -->
    <view class="tab-bar">
      <view
        v-for="tab in tabs"
        :key="tab.key"
        class="tab-item"
        :class="{ active: activeTab === tab.key }"
        :style="activeTab === tab.key ? { color: tab.color, borderColor: tab.color } : {}"
        @click="switchTab(tab.key)"
      >
        <text>{{ tab.label }}</text>
      </view>
    </view>

    <!-- 收藏列表 -->
    <view class="content">
      <view v-if="loading" class="status-wrap">
        <up-loading-icon mode="circle" />
        <text class="status-text">加载中...</text>
      </view>

      <view v-else-if="filteredFavorites.length === 0" class="empty-wrap">
        <view class="empty-icon">🍃</view>
        <text class="empty-text">暂无{{ FAVORITE_CONFIG[activeTab].label }}的店铺</text>
        <text class="empty-tip">去首页发现喜欢的轻食店吧</text>
      </view>

      <view v-else class="card-list">
        <view
          v-for="item in filteredFavorites"
          :key="item.id"
          class="restaurant-card"
          @click="goToDetail(item.restaurantId)"
        >
          <LocalImage
            v-if="item.restaurant.cover"
            class-name="card-cover"
            :src="item.restaurant.cover"
            mode="aspectFill"
          />
          <view v-else class="card-cover placeholder">
            <up-icon name="photo" size="48" color="#bbb" />
          </view>

          <view class="card-info">
            <text class="card-name">{{ item.restaurant.name }}</text>
            <view class="card-meta">
              <up-rate :value="item.restaurant.rating" size="12" readonly allow-half />
              <text class="rating-text">{{ item.restaurant.rating.toFixed(1) }}</text>
              <text class="divider">|</text>
              <text class="health-score">健康分 {{ item.restaurant.healthScore }}</text>
            </view>
            <text class="card-address">{{ item.restaurant.district }} {{ item.restaurant.address }}</text>
            <text class="card-price">{{ formatPrice(item.restaurant.priceMin, item.restaurant.priceMax) }}</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.treasure-page {
  min-height: 100vh;
  background-color: #f5f5f5;
}

.tab-bar {
  display: flex;
  background-color: #ffffff;
  border-bottom: 1rpx solid #f0f0f0;
}

.tab-item {
  flex: 1;
  text-align: center;
  padding: 28rpx 0;
  font-size: 28rpx;
  color: #666;
  border-bottom: 4rpx solid transparent;
}

.tab-item.active {
  font-weight: 600;
}

.content {
  padding: 20rpx 24rpx;
}

.status-wrap,
.empty-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 120rpx 40rpx;
}

.status-text {
  font-size: 26rpx;
  color: #999;
  margin-top: 20rpx;
}

.empty-icon {
  font-size: 80rpx;
  line-height: 1;
  margin-bottom: 8rpx;
}

.empty-text {
  font-size: 30rpx;
  color: #666;
  margin-top: 24rpx;
}

.empty-tip {
  font-size: 24rpx;
  color: #999;
  margin-top: 12rpx;
}

.card-list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.restaurant-card {
  display: flex;
  background-color: #ffffff;
  border-radius: 16rpx;
  padding: 20rpx;
  gap: 20rpx;
}

.card-cover {
  width: 180rpx;
  height: 180rpx;
  border-radius: 12rpx;
  overflow: hidden;
  flex-shrink: 0;
}

.card-cover.placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #f0f0f0;
}

.card-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.card-name {
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
}

.card-meta {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.rating-text {
  font-size: 24rpx;
  color: #ff9800;
}

.divider {
  color: #ccc;
  font-size: 22rpx;
}

.health-score {
  font-size: 24rpx;
  color: #4caf50;
}

.card-address {
  font-size: 24rpx;
  color: #999;
  line-height: 1.4;
}

.card-price {
  font-size: 24rpx;
  color: #ff6b6b;
}
</style>
