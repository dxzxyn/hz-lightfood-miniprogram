<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { getUserId } from '@/utils/user'
import { getMySubmissions, type SubmissionItem } from '@/api/submission'

const list = ref<SubmissionItem[]>([])
const loading = ref(false)

function formatDate(dateStr: string) {
  const date = new Date(dateStr)
  return `${date.getMonth() + 1}月${date.getDate()}日`
}

function getStatusLabel(status: string) {
  switch (status) {
    case 'pending':
      return { text: '审核中', color: '#FF9800', bgColor: '#FFF3E0' }
    case 'approved':
      return { text: '已通过', color: '#4CAF50', bgColor: '#E8F5E9' }
    case 'rejected':
      return { text: '已驳回', color: '#f56c6c', bgColor: '#FFEBEE' }
    default:
      return { text: status, color: '#999', bgColor: '#f5f5f5' }
  }
}

async function loadList() {
  const userId = getUserId()
  if (!userId) {
    list.value = []
    return
  }
  loading.value = true
  try {
    const result = await getMySubmissions(userId)
    list.value = result.list || []
  } catch (error: any) {
    uni.showToast({ title: error.message || '加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadList()
})

onShow(() => {
  loadList()
})
</script>

<template>
  <view class="submissions-page">
    <view v-if="loading" class="loading">
      <up-loading-icon mode="circle" size="24" />
    </view>

    <view v-else-if="list.length === 0" class="empty">
      <text class="empty-icon">🏙️</text>
      <text class="empty-title">还没有提交过新店</text>
      <text class="empty-desc">去提交一家真实的轻食店，赚取绿叶积分吧</text>
      <button class="submit-entry-btn" @click="uni.navigateTo({ url: '/pages/submit/submit' })">
        提交新店
      </button>
    </view>

    <view v-else class="list">
      <view
        v-for="item in list"
        :key="item.id"
        class="submission-card"
      >
        <view class="card-header">
          <text class="shop-name">{{ item.name }}</text>
          <view
            class="status-tag"
            :style="{ color: getStatusLabel(item.status).color, backgroundColor: getStatusLabel(item.status).bgColor }"
          >
            {{ getStatusLabel(item.status).text }}
          </view>
        </view>

        <view class="card-info">
          <text class="info-item">{{ item.district }} · {{ item.type }}</text>
          <text class="info-item">{{ item.address }}</text>
          <text class="info-item">人均 ¥{{ item.priceMin }}{{ item.priceMax > item.priceMin ? `~¥${item.priceMax}` : '' }}</text>
        </view>

        <view v-if="item.tags?.length" class="tag-row">
          <text v-for="tag in item.tags" :key="tag" class="tag">{{ tag }}</text>
        </view>

        <view v-if="item.reviewNote" class="review-note">
          <text>审核备注：{{ item.reviewNote }}</text>
        </view>

        <view class="card-footer">
          <text class="submit-time">提交于 {{ formatDate(item.createdAt) }}</text>
        </view>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.submissions-page {
  min-height: 100vh;
  background-color: #f5f7fa;
  padding: 24rpx;
}

.loading {
  display: flex;
  justify-content: center;
  padding: 80rpx 0;
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 120rpx 40rpx;
}

.empty-icon {
  font-size: 80rpx;
  margin-bottom: 24rpx;
}

.empty-title {
  font-size: 32rpx;
  font-weight: 600;
  color: #333;
  margin-bottom: 12rpx;
}

.empty-desc {
  font-size: 26rpx;
  color: #999;
  margin-bottom: 40rpx;
  text-align: center;
}

.submit-entry-btn {
  width: 320rpx;
  height: 80rpx;
  line-height: 80rpx;
  background: linear-gradient(135deg, #66bb6a 0%, #43a047 100%);
  color: #ffffff;
  font-size: 30rpx;
  border-radius: 40rpx;
  border: none;
}

.list {
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}

.submission-card {
  background-color: #ffffff;
  border-radius: 24rpx;
  padding: 28rpx;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16rpx;
}

.shop-name {
  font-size: 32rpx;
  font-weight: 700;
  color: #333;
}

.status-tag {
  padding: 6rpx 16rpx;
  border-radius: 16rpx;
  font-size: 22rpx;
}

.card-info {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  margin-bottom: 16rpx;
}

.info-item {
  font-size: 26rpx;
  color: #666;
}

.tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-bottom: 16rpx;
}

.tag {
  padding: 4rpx 14rpx;
  background-color: #e8f5e9;
  color: #4caf50;
  font-size: 22rpx;
  border-radius: 12rpx;
}

.review-note {
  padding: 16rpx;
  background-color: #fff8e1;
  border-radius: 12rpx;
  margin-bottom: 16rpx;
}

.review-note text {
  font-size: 24rpx;
  color: #f57c00;
}

.card-footer {
  display: flex;
  justify-content: flex-end;
}

.submit-time {
  font-size: 22rpx;
  color: #999;
}
</style>
