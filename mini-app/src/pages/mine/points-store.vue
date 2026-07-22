<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { getUserId } from '@/utils/user'
import { getUserProfile } from '@/api/user'
import {
  getRedemptionItems,
  getMyRedemptions,
  redeemItem,
  type RedemptionItem,
  type UserRedemption,
} from '@/api/redemption'

const userId = getUserId()
const totalPoints = ref(0)
const items = ref<RedemptionItem[]>([])
const myRedemptions = ref<UserRedemption[]>([])
const activeTab = ref<'items' | 'records'>('items')
const loading = ref(false)
const redeemingId = ref('')

const sortedItems = computed(() => {
  return [...items.value].sort((a, b) => a.pointsCost - b.pointsCost)
})

async function loadTotalPoints() {
  try {
    const profile = await getUserProfile(userId)
    totalPoints.value = profile?.stats?.totalPoints || 0
  } catch (error: any) {
    console.error('加载积分失败', error)
  }
}

async function loadItems() {
  try {
    const res = await getRedemptionItems(userId)
    items.value = res.items || []
  } catch (error: any) {
    uni.showToast({ title: error.message || '加载商品失败', icon: 'none' })
  }
}

async function loadMyRedemptions() {
  try {
    const res = await getMyRedemptions(userId)
    myRedemptions.value = res.list || []
  } catch (error: any) {
    uni.showToast({ title: error.message || '加载兑换记录失败', icon: 'none' })
  }
}

async function loadAll() {
  if (loading.value) return
  loading.value = true
  await Promise.all([loadTotalPoints(), loadItems(), loadMyRedemptions()])
  loading.value = false
}

function canRedeem(item: RedemptionItem): boolean {
  if (item.stock !== -1 && item.remainingStock <= 0) return false
  if (item.limitPerUser !== -1 && item.redeemedCount >= item.limitPerUser) return false
  return totalPoints.value >= item.pointsCost
}

function redeemStatusText(item: RedemptionItem): string {
  if (item.stock !== -1 && item.remainingStock <= 0) return '已兑完'
  if (item.limitPerUser !== -1 && item.redeemedCount >= item.limitPerUser) return '已兑换'
  if (totalPoints.value < item.pointsCost) return '积分不足'
  return '立即兑换'
}

async function handleRedeem(item: RedemptionItem) {
  if (!canRedeem(item)) return
  if (redeemingId.value) return

  redeemingId.value = item.id
  uni.showModal({
    title: '确认兑换',
    content: `消耗 ${item.pointsCost} 绿叶积分兑换「${item.name}」？`,
    confirmColor: '#4CAF50',
    success: async (res) => {
      if (!res.confirm) {
        redeemingId.value = ''
        return
      }
      try {
        const result = await redeemItem(userId, item.id, 1)
        totalPoints.value = result.remainingPoints
        await Promise.all([loadItems(), loadMyRedemptions()])
        uni.showToast({
          title: `兑换成功！剩余 ${result.remainingPoints} 积分`,
          icon: 'success',
        })
      } catch (error: any) {
        uni.showToast({ title: error.message || '兑换失败', icon: 'none' })
      } finally {
        redeemingId.value = ''
      }
    },
    fail: () => {
      redeemingId.value = ''
    },
  })
}

function formatDate(dateStr: string) {
  const date = new Date(dateStr)
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}.${m}.${d}`
}

function switchTab(tab: 'items' | 'records') {
  activeTab.value = tab
}

onMounted(() => {
  loadAll()
})

onShow(() => {
  loadAll()
})

onPullDownRefresh(() => {
  loadAll().finally(() => {
    uni.stopPullDownRefresh()
  })
})
</script>

<template>
  <view class="points-store-page">
    <!-- 积分 header -->
    <view class="points-header">
      <view class="points-icon">🌿</view>
      <view class="points-info">
        <text class="points-label">我的绿叶积分</text>
        <text class="points-num">{{ totalPoints }}</text>
      </view>
      <view class="points-tip">
        <text>打卡、发布食记、提交新店可获得积分</text>
      </view>
    </view>

    <!-- 标签切换 -->
    <view class="tab-bar">
      <view
        class="tab-item"
        :class="{ active: activeTab === 'items' }"
        @click="switchTab('items')"
      >
        <text>积分兑换</text>
      </view>
      <view
        class="tab-item"
        :class="{ active: activeTab === 'records' }"
        @click="switchTab('records')"
      >
        <text>我的兑换</text>
      </view>
    </view>

    <!-- 商品列表 -->
    <view v-if="activeTab === 'items'" class="content">
      <view v-if="sortedItems.length > 0" class="item-list">
        <view
          v-for="item in sortedItems"
          :key="item.id"
          class="item-card"
        >
          <view class="item-icon">{{ item.icon || '🎁' }}</view>
          <view class="item-content">
            <view class="item-header">
              <text class="item-name">{{ item.name }}</text>
              <view
                v-if="item.limitPerUser !== -1 && item.redeemedCount >= item.limitPerUser"
                class="status-badge redeemed"
              >
                <text>已兑换</text>
              </view>
              <view
                v-else-if="item.stock !== -1 && item.remainingStock <= 0"
                class="status-badge soldout"
              >
                <text>已兑完</text>
              </view>
            </view>
            <text class="item-desc">{{ item.description || '' }}</text>
            <view class="item-footer">
              <view class="item-cost">
                <text class="cost-num">{{ item.pointsCost }}</text>
                <text class="cost-label">积分</text>
              </view>
              <button
                class="redeem-btn"
                :class="{ disabled: !canRedeem(item), loading: redeemingId === item.id }"
                :disabled="!canRedeem(item) || redeemingId === item.id"
                @click="handleRedeem(item)"
              >
                <text v-if="redeemingId === item.id">兑换中...</text>
                <text v-else>{{ redeemStatusText(item) }}</text>
              </button>
            </view>
          </view>
        </view>
      </view>

      <view v-else-if="!loading" class="empty-wrap">
        <view class="empty-icon">🍃</view>
        <text class="empty-text">商城暂无商品</text>
        <text class="empty-tip">稍后再来看看吧</text>
      </view>
    </view>

    <!-- 我的兑换 -->
    <view v-else class="content">
      <view v-if="myRedemptions.length > 0" class="record-list">
        <view
          v-for="record in myRedemptions"
          :key="record.id"
          class="record-card"
        >
          <view class="record-icon">{{ record.icon || '🎁' }}</view>
          <view class="record-content">
            <text class="record-name">{{ record.name }}</text>
            <text class="record-meta">
              数量 {{ record.quantity }} · 消耗 {{ record.totalPoints }} 积分
            </text>
            <text class="record-date">{{ formatDate(record.createdAt) }}</text>
          </view>
        </view>
      </view>

      <view v-else-if="!loading" class="empty-wrap">
        <view class="empty-icon">🛍️</view>
        <text class="empty-text">还没有兑换记录</text>
        <text class="empty-tip">使用绿叶积分兑换心仪好物吧</text>
      </view>
    </view>

    <!-- 加载中 -->
    <view v-if="loading && items.length === 0 && myRedemptions.length === 0" class="loading-wrap">
      <up-loading-icon mode="circle" />
      <text class="loading-text">加载中...</text>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.points-store-page {
  min-height: 100vh;
  background-color: #f5f5f5;
  padding-bottom: 40rpx;
}

.points-header {
  display: flex;
  align-items: center;
  margin: 24rpx;
  padding: 40rpx 32rpx;
  background: linear-gradient(135deg, #e8f5e9 0%, #c8e6c9 100%);
  border-radius: 24rpx;
  position: relative;
  overflow: hidden;
}

.points-icon {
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

.points-info {
  flex: 1;
  min-width: 0;
}

.points-label {
  display: block;
  font-size: 26rpx;
  color: #689f38;
}

.points-num {
  display: block;
  margin-top: 8rpx;
  font-size: 52rpx;
  font-weight: 700;
  color: #2e7d32;
  line-height: 1;
}

.points-tip {
  position: absolute;
  right: 24rpx;
  bottom: 24rpx;
  max-width: 220rpx;
  text-align: right;
}

.points-tip text {
  font-size: 20rpx;
  color: #81c784;
  line-height: 1.4;
}

.tab-bar {
  display: flex;
  margin: 0 24rpx 24rpx;
  padding: 6rpx;
  background-color: #ffffff;
  border-radius: 16rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.tab-item {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 72rpx;
  border-radius: 12rpx;
}

.tab-item text {
  font-size: 28rpx;
  color: #666;
}

.tab-item.active {
  background-color: #e8f5e9;
}

.tab-item.active text {
  color: #2e7d32;
  font-weight: 600;
}

.content {
  margin: 0 24rpx;
}

.item-list,
.record-list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.item-card,
.record-card {
  display: flex;
  align-items: flex-start;
  padding: 28rpx;
  border-radius: 20rpx;
  background-color: #ffffff;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.item-icon,
.record-icon {
  width: 96rpx;
  height: 96rpx;
  border-radius: 48rpx;
  background-color: #e8f5e9;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 48rpx;
  margin-right: 24rpx;
  flex-shrink: 0;
}

.item-content,
.record-content {
  flex: 1;
  min-width: 0;
}

.item-header {
  display: flex;
  align-items: center;
  margin-bottom: 8rpx;
}

.item-name,
.record-name {
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
  margin-right: 12rpx;
}

.status-badge {
  padding: 4rpx 12rpx;
  border-radius: 12rpx;
}

.status-badge.redeemed {
  background-color: #e8f5e9;
}

.status-badge.redeemed text {
  font-size: 20rpx;
  color: #4caf50;
}

.status-badge.soldout {
  background-color: #f5f5f5;
}

.status-badge.soldout text {
  font-size: 20rpx;
  color: #999;
}

.item-desc {
  display: block;
  font-size: 24rpx;
  color: #999;
  line-height: 1.5;
  margin-bottom: 20rpx;
}

.item-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.item-cost {
  display: flex;
  align-items: baseline;
}

.cost-num {
  font-size: 36rpx;
  font-weight: 700;
  color: #ff9800;
  margin-right: 6rpx;
}

.cost-label {
  font-size: 22rpx;
  color: #ff9800;
}

.redeem-btn {
  margin: 0;
  padding: 0 28rpx;
  height: 60rpx;
  line-height: 60rpx;
  border-radius: 30rpx;
  background-color: #4caf50;
  color: #ffffff;
  font-size: 26rpx;
  font-weight: 600;
  border: none;
  box-sizing: border-box;
}

.redeem-btn::after {
  border: none;
}

.redeem-btn.disabled {
  background-color: #e0e0e0;
  color: #999;
}

.redeem-btn.loading {
  opacity: 0.8;
}

.record-content {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.record-meta {
  font-size: 24rpx;
  color: #666;
}

.record-date {
  font-size: 22rpx;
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
