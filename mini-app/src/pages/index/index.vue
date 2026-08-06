<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app'
import { getUserId } from '@/utils/user'
import LocalImage from '@/components/LocalImage.vue'
import { getRestaurantList, getDailyInspiration } from '@/api/restaurant'
import type { Restaurant, RestaurantQueryParams, DailyInspirationResponse } from '@/types/restaurant'
import {
  DISTRICT_OPTIONS,
  TYPE_OPTIONS,
  HEALTH_TAG_OPTIONS,
  SORT_OPTIONS,
  DEFAULT_PAGE_SIZE,
  DEFAULT_LOCATION,
} from '@/config'

// ===== 状态 =====
const keyword = ref('')
const selectedDistrict = ref('')
const selectedType = ref('')
const selectedSort = ref('createdAt:desc')
const selectedTags = ref<string[]>([])

const restaurantList = ref<Restaurant[]>([])
const page = ref(1)
const pageSize = ref(DEFAULT_PAGE_SIZE)
const total = ref(0)
const loading = ref(false)
const refreshing = ref(false)
const finished = ref(false)
const errorMsg = ref('')

// 用户当前位置
const userLocation = ref<{ lat: number; lng: number } | null>(null)
const locationLoading = ref(false)
const locationError = ref(false)

// 每日轻食灵感推荐
const dailyInspiration = ref<DailyInspirationResponse | null>(null)
const dailyLoading = ref(false)

// 搜索相关
const searchFocused = ref(false)
const searchHistory = ref<string[]>([])
const SEARCH_HISTORY_KEY = 'hz_light_food_search_history'
const HOT_SEARCHS = ['沙拉', '低热量', '鸡胸肉', '轻食', '减脂餐', '全麦三明治']

// ===== 计算属性 =====
const sortBy = computed(() => selectedSort.value.split(':')[0] as RestaurantQueryParams['sortBy'])
const sortOrder = computed(() => selectedSort.value.split(':')[1] as RestaurantQueryParams['sortOrder'])

const selectedTagValues = computed(() => {
  return selectedTags.value.length > 0 ? selectedTags.value.join(',') : undefined
})

const showEmpty = computed(() => !loading.value && restaurantList.value.length === 0 && !errorMsg.value)

// picker 选项标签
const districtLabels = DISTRICT_OPTIONS.map((item) => item.label)
const typeLabels = TYPE_OPTIONS.map((item) => item.label)
const sortLabels = SORT_OPTIONS.map((item) => item.label)

const districtIndex = computed(() =>
  DISTRICT_OPTIONS.findIndex((item) => item.value === selectedDistrict.value)
)
const typeIndex = computed(() =>
  TYPE_OPTIONS.findIndex((item) => item.value === selectedType.value)
)
const sortIndex = computed(() =>
  SORT_OPTIONS.findIndex((item) => item.value === selectedSort.value)
)

const selectedDistrictLabel = computed(() => DISTRICT_OPTIONS[districtIndex.value]?.label || '区域')
const selectedTypeLabel = computed(() => TYPE_OPTIONS[typeIndex.value]?.label || '类型')
const selectedSortLabel = computed(() => {
  const item = SORT_OPTIONS[sortIndex.value]
  if (!item) return '排序'
  return sortIndex.value === 0 ? `排序：${item.label}` : item.label
})

// ===== 方法 =====
function buildQueryParams(): RestaurantQueryParams {
  const params: RestaurantQueryParams = {
    page: page.value,
    pageSize: pageSize.value,
    keyword: keyword.value || undefined,
    district: selectedDistrict.value || undefined,
    type: selectedType.value || undefined,
    tags: selectedTagValues.value,
    sortBy: sortBy.value,
    sortOrder: sortOrder.value,
  }

  // 传入用户位置用于距离计算
  const loc = userLocation.value || DEFAULT_LOCATION
  params.lat = loc.lat
  params.lng = loc.lng

  // 传入用户ID用于计算匹配度
  params.userId = getUserId()

  return params
}

async function fetchList(reset = false) {
  if (loading.value) return
  if (reset) {
    page.value = 1
    finished.value = false
    restaurantList.value = []
  }
  if (finished.value && !reset) return

  loading.value = true
  errorMsg.value = ''

  try {
    const res = await getRestaurantList(buildQueryParams())
    if (reset) {
      restaurantList.value = res.list
    } else {
      restaurantList.value.push(...res.list)
    }
    total.value = res.pagination.total
    finished.value = restaurantList.value.length >= total.value
    page.value += 1
  } catch (error: any) {
    errorMsg.value = error.message || '加载失败，请重试'
    if (reset) {
      restaurantList.value = []
    }
  } finally {
    loading.value = false
    refreshing.value = false
    uni.stopPullDownRefresh()
  }
}

function onSearch() {
  if (keyword.value.trim()) {
    saveSearchHistory(keyword.value.trim())
  }
  fetchList(true)
}

function onFilterChange() {
  fetchList(true)
}

function toggleTag(tagValue: string) {
  const index = selectedTags.value.indexOf(tagValue)
  if (index > -1) {
    selectedTags.value.splice(index, 1)
  } else {
    selectedTags.value.push(tagValue)
  }
  fetchList(true)
}

function onDistrictChange(e: any) {
  selectedDistrict.value = DISTRICT_OPTIONS[e.detail.value].value
  onFilterChange()
}

function onTypeChange(e: any) {
  selectedType.value = TYPE_OPTIONS[e.detail.value].value
  onFilterChange()
}

function onSortChange(e: any) {
  selectedSort.value = SORT_OPTIONS[e.detail.value].value
  onFilterChange()
}

function clearFilters() {
  keyword.value = ''
  selectedDistrict.value = ''
  selectedType.value = ''
  selectedSort.value = 'createdAt:desc'
  selectedTags.value = []
  fetchList(true)
}

// ===== 搜索历史 =====
function loadSearchHistory() {
  try {
    const history = uni.getStorageSync(SEARCH_HISTORY_KEY)
    if (history && Array.isArray(history)) {
      searchHistory.value = history
    }
  } catch {
    searchHistory.value = []
  }
}

function saveSearchHistory(keywordText: string) {
  if (!keywordText) return
  const newHistory = [keywordText, ...searchHistory.value.filter((k) => k !== keywordText)].slice(0, 10)
  searchHistory.value = newHistory
  try {
    uni.setStorageSync(SEARCH_HISTORY_KEY, newHistory)
  } catch {
    // 存储失败静默处理
  }
}

function clearSearchHistory() {
  searchHistory.value = []
  try {
    uni.removeStorageSync(SEARCH_HISTORY_KEY)
  } catch {
    // 移除失败静默处理
  }
}

function onHistoryClick(item: string) {
  keyword.value = item
  onSearch()
}

function onHotSearchClick(item: string) {
  keyword.value = item
  onSearch()
}

let searchBlurTimer: ReturnType<typeof setTimeout> | null = null

function onSearchBlur() {
  // 延迟隐藏面板，避免点击历史/热门标签时先触发 blur 导致 click 失效
  searchBlurTimer = setTimeout(() => {
    searchFocused.value = false
  }, 150)
}

function goToDetail(id: string) {
  uni.navigateTo({
    url: `/pages/detail/detail?id=${id}`,
  })
}

async function loadDailyInspiration() {
  if (dailyLoading.value) return
  dailyLoading.value = true
  try {
    const params: { lat?: number; lng?: number } = {}
    const loc = userLocation.value
    if (loc) {
      params.lat = loc.lat
      params.lng = loc.lng
    }
    dailyInspiration.value = await getDailyInspiration(params)
  } catch {
    // 推荐失败不阻断页面，静默忽略
    dailyInspiration.value = null
  } finally {
    dailyLoading.value = false
  }
}

function formatPrice(min: number, max: number) {
  return `¥${min}${max > min ? `~¥${max}` : ''}`
}

function formatDistance(restaurant: Restaurant) {
  if (restaurant.distance == null) {
    return '距离待更新'
  }
  if (restaurant.distance < 1) {
    return `${(restaurant.distance * 1000).toFixed(0)}m`
  }
  return `${restaurant.distance.toFixed(1)}km`
}

let locationRequested = false

function getUserLocation() {
  // 避免页面切换时重复发起定位
  if (locationRequested) return
  locationRequested = true

  locationLoading.value = true
  locationError.value = false

  // 先使用默认位置加载首屏，避免定位阻塞页面渲染
  if (!userLocation.value) {
    userLocation.value = { lat: 23.0833, lng: 114.4167 }
    fetchList(true)
    loadDailyInspiration()
  }

  // 微信开发者工具模拟器定位经常超时报错，且不影响功能；仅在真机（ios/android）获取真实定位
  let platform = ''
  try {
    platform = uni.getSystemInfoSync().platform || ''
  } catch {
    platform = ''
  }
  if (platform === 'devtools') {
    locationLoading.value = false
    locationError.value = false
    return
  }

  uni.getLocation({
    type: 'gcj02',
    timeout: 5000,
    isHighAccuracy: false,
    success: (res) => {
      userLocation.value = {
        lat: res.latitude,
        lng: res.longitude,
      }
      locationLoading.value = false
      locationError.value = false
      // 获取到真实定位后重新加载列表和每日推荐
      fetchList(true)
      loadDailyInspiration()
    },
    fail: () => {
      locationError.value = true
      locationLoading.value = false
      // 保持默认位置，不重复加载，不在控制台抛出异常
    },
  })
}

// ===== 生命周期 =====
onMounted(() => {
  console.warn('[index] onMounted')
  loadSearchHistory()
  getUserLocation()
})

onShow(() => {
  console.warn('[index] onShow, listLength:', restaurantList.value.length)
  // 页面显示时刷新数据
  if (restaurantList.value.length === 0) {
    fetchList(true)
  }
})

onPullDownRefresh(() => {
  refreshing.value = true
  fetchList(true)
  loadDailyInspiration()
})

onReachBottom(() => {
  fetchList(false)
})
</script>

<template>
  <view class="home-page">
    <!-- 搜索栏 -->
    <view class="search-bar">
      <view class="search-box">
        <up-icon name="search" size="32" color="#999" />
        <input
          v-model="keyword"
          class="search-input"
          placeholder="搜索店名、菜品、地址"
          confirm-type="search"
          @focus="searchFocused = true"
          @blur="onSearchBlur"
          @confirm="onSearch"
        />
        <text class="search-btn" @click="onSearch">搜索</text>
      </view>
    </view>

    <!-- 搜索历史和热门搜索 -->
    <view v-if="searchFocused && !keyword" class="search-panel">
      <!-- 搜索历史 -->
      <view v-if="searchHistory.length > 0" class="search-section">
        <view class="search-section-header">
          <text class="search-section-title">搜索历史</text>
          <view class="clear-history" @click="clearSearchHistory">
            <up-icon name="trash" size="24" color="#999" />
            <text>清空</text>
          </view>
        </view>
        <view class="history-list">
          <text
            v-for="item in searchHistory"
            :key="item"
            class="history-tag"
            @click="onHistoryClick(item)"
          >
            {{ item }}
          </text>
        </view>
      </view>

      <!-- 热门搜索 -->
      <view class="search-section">
        <view class="search-section-header">
          <text class="search-section-title">热门搜索</text>
        </view>
        <view class="hot-list">
          <text
            v-for="(item, index) in HOT_SEARCHS"
            :key="item"
            class="hot-tag"
            @click="onHotSearchClick(item)"
          >
            <text class="hot-index">{{ index + 1 }}</text>
            {{ item }}
          </text>
        </view>
      </view>
    </view>

    <!-- 筛选栏 -->
    <view class="filter-bar">
      <picker mode="selector" :range="districtLabels" :value="districtIndex" @change="onDistrictChange">
        <view class="filter-item">{{ selectedDistrictLabel }}</view>
      </picker>
      <picker mode="selector" :range="typeLabels" :value="typeIndex" @change="onTypeChange">
        <view class="filter-item">{{ selectedTypeLabel }}</view>
      </picker>
      <picker mode="selector" :range="sortLabels" :value="sortIndex" @change="onSortChange">
        <view class="filter-item">{{ selectedSortLabel }}</view>
      </picker>
    </view>

    <!-- 健康标签 -->
    <scroll-view class="tag-scroll" scroll-x>
      <view class="tag-list">
        <view
          v-for="tag in HEALTH_TAG_OPTIONS"
          :key="tag.value"
          class="tag-item"
          :class="{ active: selectedTags.includes(tag.value) }"
          :style="{
            color: selectedTags.includes(tag.value) ? '#ffffff' : tag.color,
            backgroundColor: selectedTags.includes(tag.value) ? tag.color : tag.bgColor,
          }"
          @click="toggleTag(tag.value)"
        >
          {{ tag.label }}
        </view>
      </view>
    </scroll-view>

    <!-- 每日轻食灵感 -->
    <view v-if="dailyInspiration && (dailyInspiration.discount || dailyInspiration.newShop)" class="daily-inspiration">
      <view class="daily-header">
        <text class="daily-title">每日轻食灵感</text>
        <text class="daily-date">{{ dailyInspiration.date }}</text>
      </view>
      <scroll-view class="daily-scroll" :scroll-x="true" :enable-flex="true">
        <view class="daily-card-list">
          <view
            v-if="dailyInspiration.discount"
            class="daily-card discount-card"
            @click="goToDetail(dailyInspiration.discount.restaurant.id)"
          >
            <view class="daily-badge discount-badge">今日特惠</view>
            <LocalImage
              v-if="dailyInspiration.discount.restaurant.cover"
              class-name="daily-cover"
              :src="dailyInspiration.discount.restaurant.cover"
              mode="aspectFill"
            />
            <view v-else class="daily-cover-placeholder">
              <up-icon name="photo" size="40" color="#bbb" />
            </view>
            <text class="daily-name">{{ dailyInspiration.discount.restaurant.name }}</text>
            <text class="daily-reason">{{ dailyInspiration.discount.reason }}</text>
          </view>

          <view
            v-if="dailyInspiration.newShop"
            class="daily-card newshop-card"
            @click="goToDetail(dailyInspiration.newShop.restaurant.id)"
          >
            <view class="daily-badge newshop-badge">高分新店</view>
            <LocalImage
              v-if="dailyInspiration.newShop.restaurant.cover"
              class-name="daily-cover"
              :src="dailyInspiration.newShop.restaurant.cover"
              mode="aspectFill"
            />
            <view v-else class="daily-cover-placeholder">
              <up-icon name="photo" size="40" color="#bbb" />
            </view>
            <text class="daily-name">{{ dailyInspiration.newShop.restaurant.name }}</text>
            <text class="daily-reason">{{ dailyInspiration.newShop.reason }}</text>
          </view>
        </view>
      </scroll-view>
    </view>

    <!-- 结果统计 -->
    <view class="result-header">
      <text class="result-count">共 {{ total }} 家轻食店</text>
      <text v-if="selectedTags.length > 0 || keyword || selectedDistrict || selectedType" class="clear-btn" @click="clearFilters">
        清空筛选
      </text>
    </view>

    <!-- 餐厅列表 -->
    <view class="restaurant-list">
      <view
        v-for="item in restaurantList"
        :key="item.id"
        class="restaurant-card"
        @click="goToDetail(item.id)"
      >
        <view class="card-main">
          <view class="cover-wrap">
            <LocalImage
              v-if="item.cover"
              class-name="cover"
              :src="item.cover"
              mode="aspectFill"
            />
            <view v-else class="cover-placeholder">
              <up-icon name="photo" size="48" color="#bbb" />
              <text class="placeholder-text">暂无图片</text>
            </view>
            <view v-if="item.isVerified" class="verified-badge">已验证</view>
          </view>
          <view class="info-wrap">
            <view class="name-row">
              <text class="name">{{ item.name }}</text>
              <text class="distance">{{ formatDistance(item) }}</text>
            </view>
            <view class="meta-row">
              <up-rate :value="item.rating" size="14" readonly allow-half />
              <text class="rating-text">{{ item.rating.toFixed(1) }}</text>
              <text class="divider">|</text>
              <text class="type">{{ item.type }}</text>
              <text class="divider">|</text>
              <text class="price">{{ formatPrice(item.priceMin, item.priceMax) }}</text>
            </view>
            <view class="location-row">
              <up-icon name="map" size="12" color="#999" />
              <text class="address">{{ item.district }} · {{ item.address }}</text>
            </view>
            <view class="tag-row">
              <text
                v-for="tag in item.tags.slice(0, 3)"
                :key="tag"
                class="info-tag"
              >
                {{ tag }}
              </text>
              <text class="health-score">健康分 {{ item.healthScore }}</text>
              <text v-if="item.matchScore != null" class="match-score">匹配度 {{ item.matchScore }}%</text>
            </view>
          </view>
        </view>
        <view v-if="item.signatureDishes.length > 0" class="dishes-row">
          <text class="dishes-label">招牌：</text>
          <text class="dishes-text">{{ item.signatureDishes.slice(0, 3).join(' / ') }}</text>
        </view>
      </view>
    </view>

    <!-- 加载状态 -->
    <view v-if="loading && restaurantList.length === 0" class="status-wrap">
      <up-loading-icon mode="circle" />
      <text class="status-text">正在加载轻食店...</text>
    </view>

    <!-- 空状态 -->
    <view v-if="showEmpty" class="status-wrap">
      <up-icon name="empty-page" size="80" color="#ccc" />
      <text class="status-text">暂无符合条件的轻食店</text>
      <up-button type="primary" size="small" text="清空筛选" @click="clearFilters" />
    </view>

    <!-- 错误状态 -->
    <view v-if="errorMsg" class="status-wrap">
      <up-icon name="warning" size="80" color="#ff6b6b" />
      <text class="status-text">{{ errorMsg }}</text>
      <up-button type="primary" size="small" text="重新加载" @click="fetchList(true)" />
    </view>

    <!-- 加载更多 -->
    <view v-if="restaurantList.length > 0" class="load-more">
      <text v-if="loading">加载中...</text>
      <text v-else-if="finished">—— 已经到底啦 ——</text>
      <text v-else>上拉加载更多</text>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.home-page {
  min-height: 100vh;
  background-color: #f5f5f5;
  padding-bottom: 40rpx;
}

.search-bar {
  padding: 20rpx 24rpx;
  background-color: #ffffff;
}

.search-box {
  display: flex;
  align-items: center;
  height: 72rpx;
  padding: 0 20rpx;
  background-color: #f5f5f5;
  border-radius: 36rpx;
}

.search-input {
  flex: 1;
  margin-left: 16rpx;
  font-size: 28rpx;
  color: #333;
}

.search-btn {
  margin-left: 16rpx;
  font-size: 28rpx;
  color: #4caf50;
}

.search-panel {
  background-color: #ffffff;
  padding: 8rpx 24rpx 24rpx;
}

.search-section {
  margin-top: 24rpx;
}

.search-section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16rpx;
}

.search-section-title {
  font-size: 28rpx;
  font-weight: 600;
  color: #333;
}

.clear-history {
  display: flex;
  align-items: center;
  font-size: 24rpx;
  color: #999;
}

.clear-history text {
  margin-left: 6rpx;
}

.history-list,
.hot-list {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 16rpx;
}

.history-tag,
.hot-tag {
  padding: 12rpx 24rpx;
  border-radius: 32rpx;
  font-size: 26rpx;
  background-color: #f5f5f5;
  color: #666;
}

.hot-tag {
  display: flex;
  align-items: center;
}

.hot-index {
  width: 32rpx;
  height: 32rpx;
  line-height: 32rpx;
  text-align: center;
  border-radius: 8rpx;
  font-size: 22rpx;
  color: #ffffff;
  background-color: #bdbdbd;
  margin-right: 10rpx;
}

.hot-tag:nth-child(1) .hot-index {
  background-color: #ff6b6b;
}

.hot-tag:nth-child(2) .hot-index {
  background-color: #ff9800;
}

.hot-tag:nth-child(3) .hot-index {
  background-color: #ffc107;
}

.filter-bar {
  display: flex;
  flex-direction: row;
  justify-content: space-around;
  align-items: center;
  height: 80rpx;
  background-color: #ffffff;
  border-bottom: 1rpx solid #f0f0f0;
}

.filter-item {
  font-size: 28rpx;
  color: #333;
  padding: 10rpx 20rpx;
}

.tag-scroll {
  background-color: #ffffff;
  white-space: nowrap;
  padding: 16rpx 24rpx;
}

.tag-list {
  display: flex;
  flex-direction: row;
  gap: 16rpx;
}

.tag-item {
  padding: 10rpx 24rpx;
  border-radius: 32rpx;
  font-size: 24rpx;
  transition: all 0.2s;
}

.result-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20rpx 24rpx;
  background-color: #f5f5f5;
}

.result-count {
  font-size: 24rpx;
  color: #666;
}

.clear-btn {
  font-size: 24rpx;
  color: #4caf50;
}

.restaurant-list {
  padding: 0 24rpx;
}

.restaurant-card {
  background-color: #ffffff;
  border-radius: 16rpx;
  padding: 24rpx;
  margin-bottom: 20rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.04);
}

.card-main {
  display: flex;
  flex-direction: row;
}

.cover-wrap {
  position: relative;
  width: 180rpx;
  height: 180rpx;
  flex-shrink: 0;
  border-radius: 12rpx;
  overflow: hidden;
  background-color: #f0f0f0;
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
  background: linear-gradient(135deg, #f5f5f5 0%, #e8e8e8 100%);
}

.placeholder-text {
  font-size: 22rpx;
  color: #bbb;
  margin-top: 12rpx;
}

.verified-badge {
  position: absolute;
  top: 0;
  left: 0;
  background-color: #4caf50;
  color: #ffffff;
  font-size: 20rpx;
  padding: 4rpx 10rpx;
  border-bottom-right-radius: 12rpx;
}

.info-wrap {
  flex: 1;
  margin-left: 20rpx;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.name-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.name {
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
  flex: 1;
  line-height: 1.4;
}

.distance {
  font-size: 22rpx;
  color: #999;
  margin-left: 16rpx;
}

.meta-row {
  display: flex;
  align-items: center;
  margin-top: 12rpx;
  flex-wrap: wrap;
  gap: 8rpx;
}

.rating-text {
  font-size: 24rpx;
  color: #ff9800;
  margin-left: 6rpx;
}

.divider {
  font-size: 22rpx;
  color: #ddd;
  margin: 0 8rpx;
}

.type,
.price {
  font-size: 24rpx;
  color: #666;
}

.location-row {
  display: flex;
  align-items: center;
  margin-top: 12rpx;
}

.address {
  font-size: 22rpx;
  color: #999;
  margin-left: 6rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tag-row {
  display: flex;
  align-items: center;
  margin-top: 12rpx;
  flex-wrap: wrap;
  gap: 8rpx;
}

.info-tag {
  font-size: 20rpx;
  color: #4caf50;
  background-color: #e8f5e9;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
}

.health-score {
  font-size: 20rpx;
  color: #2196f3;
  background-color: #e3f2fd;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
}

.match-score {
  font-size: 20rpx;
  color: #4caf50;
  background-color: #e8f5e9;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
  margin-left: 8rpx;
}

.dishes-row {
  margin-top: 16rpx;
  padding-top: 16rpx;
  border-top: 1rpx solid #f5f5f5;
  display: flex;
}

.dishes-label {
  font-size: 22rpx;
  color: #999;
  flex-shrink: 0;
}

.dishes-text {
  font-size: 22rpx;
  color: #666;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.status-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 80rpx 40rpx;
}

.status-text {
  font-size: 26rpx;
  color: #999;
  margin-top: 20rpx;
  margin-bottom: 24rpx;
}

.load-more {
  text-align: center;
  padding: 30rpx 0;
  font-size: 24rpx;
  color: #999;
}

.daily-inspiration {
  margin: 20rpx 24rpx;
  padding: 24rpx;
  background-color: #ffffff;
  border-radius: 16rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.04);
}

.daily-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20rpx;
}

.daily-title {
  font-size: 32rpx;
  font-weight: 600;
  color: #333;
}

.daily-date {
  font-size: 24rpx;
  color: #999;
}

.daily-scroll {
  width: 100%;
  white-space: nowrap;
}

.daily-card-list {
  display: inline-flex;
  flex-direction: row;
  align-items: stretch;
  gap: 20rpx;
  padding-right: 20rpx;
}

.daily-card {
  position: relative;
  width: 360rpx;
  min-height: 420rpx;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  border-radius: 16rpx;
  overflow: hidden;
  background: linear-gradient(135deg, #e8f5e9 0%, #c8e6c9 100%);
  padding: 20rpx;
  box-sizing: border-box;
}

.discount-card {
  background: linear-gradient(135deg, #fff3e0 0%, #ffe0b2 100%);
}

.newshop-card {
  background: linear-gradient(135deg, #e3f2fd 0%, #bbdefb 100%);
}

.daily-badge {
  position: absolute;
  top: 16rpx;
  left: 16rpx;
  font-size: 20rpx;
  font-weight: 600;
  padding: 6rpx 14rpx;
  border-radius: 8rpx;
  z-index: 1;
}

.discount-badge {
  color: #e65100;
  background-color: #ffffff;
}

.newshop-badge {
  color: #1565c0;
  background-color: #ffffff;
}

.daily-cover {
  width: 100%;
  height: 160rpx;
  border-radius: 12rpx;
  background-color: #f0f0f0;
}

.daily-cover-placeholder {
  width: 100%;
  height: 160rpx;
  border-radius: 12rpx;
  background-color: rgba(255, 255, 255, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
}

.daily-name {
  display: block;
  margin-top: 16rpx;
  font-size: 28rpx;
  font-weight: 600;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.daily-reason {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  color: #666;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
