<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { onShow, onShareAppMessage, onShareTimeline } from '@dcloudio/uni-app'
import { getUserId } from '@/utils/user'
import { normalizeImageUrl, normalizeImageUrls } from '@/utils/image'
import LocalImage from '@/components/LocalImage.vue'
import { getFoodLogDetail, updateFoodLog, deleteFoodLog, likeFoodLog, unlikeFoodLog } from '@/api/food-log'
import { RATING_CONFIG } from '@/config'
import type { FoodLog, FoodLogRating } from '@/types/restaurant'

const props = defineProps<{
  id?: string
}>()

const userId = getUserId()
const foodLog = ref<FoodLog | null>(null)
const loading = ref(false)
const editing = ref(false)
const saving = ref(false)
const deleting = ref(false)
const liking = ref(false)
const shareImageUrl = ref('/static/share-logo.png')

const isAuthor = computed(() => {
  return !!foodLog.value && foodLog.value.userId === userId
})

// 编辑表单
const editRating = ref<FoodLogRating>('worth_trying')
const editDiary = ref('')
const editCalories = ref('')

const ratingOptions = computed(() => {
  return (Object.keys(RATING_CONFIG) as FoodLogRating[]).map((key) => ({
    key,
    ...RATING_CONFIG[key],
  }))
})

const ratingInfo = computed(() => {
  if (!foodLog.value) return null
  return RATING_CONFIG[foodLog.value.rating]
})

const formatDate = computed(() => {
  if (!foodLog.value) return ''
  const date = new Date(foodLog.value.createdAt)
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`
})

function startEdit() {
  if (!foodLog.value) return
  editRating.value = foodLog.value.rating
  editDiary.value = foodLog.value.diary || ''
  editCalories.value = foodLog.value.calories ? String(foodLog.value.calories) : ''
  editing.value = true
}

function cancelEdit() {
  editing.value = false
}

async function loadDetail() {
  const logId = props.id
  if (!logId) {
    uni.showToast({ title: '食记ID不存在', icon: 'none' })
    return
  }

  loading.value = true
  try {
    foodLog.value = await getFoodLogDetail(logId, userId)
    // 预下载分享封面图到本地，避免网络地址在真机分享时无法加载
    preloadShareImage(foodLog.value?.photos?.[0])
  } catch (error: any) {
    uni.showToast({ title: error.message || '加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

async function saveEdit() {
  if (!foodLog.value) return

  const calories = editCalories.value ? Number(editCalories.value) : undefined
  if (editCalories.value && (Number.isNaN(calories) || calories! < 0)) {
    uni.showToast({ title: '请输入有效的卡路里数值', icon: 'none' })
    return
  }

  saving.value = true
  try {
    const updated = await updateFoodLog(foodLog.value.id, userId, {
      rating: editRating.value,
      diary: editDiary.value,
      calories,
    })
    // 乐观更新：立即用返回数据替换，避免页面闪烁
    foodLog.value = updated
    editing.value = false
    uni.showToast({ title: '保存成功', icon: 'success' })
    // 后台再静默刷新一次，确保关联数据最新
    loadDetail()
  } catch (error: any) {
    uni.showToast({ title: error.message || '保存失败', icon: 'none' })
  } finally {
    saving.value = false
  }
}

function previewImage(url: string) {
  if (!foodLog.value?.photos.length) return
  uni.previewImage({
    current: normalizeImageUrl(url),
    urls: normalizeImageUrls(foodLog.value.photos),
  })
}

async function toggleLike() {
  if (!foodLog.value) return
  if (liking.value) return

  liking.value = true
  try {
    const isLiked = foodLog.value.isLiked
    if (isLiked) {
      await unlikeFoodLog(foodLog.value.id, userId)
      foodLog.value.likeCount = Math.max(0, (foodLog.value.likeCount || 0) - 1)
      foodLog.value.isLiked = false
      uni.showToast({ title: '已取消点赞', icon: 'none' })
    } else {
      await likeFoodLog(foodLog.value.id, userId)
      foodLog.value.likeCount = (foodLog.value.likeCount || 0) + 1
      foodLog.value.isLiked = true
      uni.showToast({ title: '点赞成功', icon: 'success' })
    }
  } catch (error: any) {
    uni.showToast({ title: error.message || '操作失败', icon: 'none' })
  } finally {
    liking.value = false
  }
}

function confirmDelete() {
  uni.showModal({
    title: '确认删除',
    content: '删除后食记将无法恢复，是否继续？',
    confirmColor: '#f56c6c',
    success: (res) => {
      if (res.confirm) {
        handleDelete()
      }
    },
  })
}

async function handleDelete() {
  if (!foodLog.value) return
  deleting.value = true
  try {
    await deleteFoodLog(foodLog.value.id, userId)
    uni.showToast({ title: '删除成功', icon: 'success' })
    setTimeout(() => {
      uni.navigateBack()
    }, 800)
  } catch (error: any) {
    uni.showToast({ title: error.message || '删除失败', icon: 'none' })
  } finally {
    deleting.value = false
  }
}

onMounted(() => {
  loadDetail()
})

onShow(() => {
  loadDetail()
})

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
function buildFoodLogShare() {
  if (!foodLog.value) return null
  return {
    title: `${foodLog.value.restaurant?.name || '一家轻食店'} · ${ratingInfo.value?.label || '食记'}`,
    query: `id=${foodLog.value.id}`,
    path: `/pages/mine/food-log-detail?id=${foodLog.value.id}`,
  }
}

onShareAppMessage(() => {
  const share = buildFoodLogShare()
  if (!share) return {}
  return {
    title: share.title,
    path: share.path,
    imageUrl: shareImageUrl.value,
  }
})

onShareTimeline(() => {
  const share = buildFoodLogShare()
  if (!share) return {}
  return {
    title: share.title,
    query: share.query,
    imageUrl: shareImageUrl.value,
  }
})
</script>

<template>
  <view class="food-log-detail-page">
    <!-- 加载中 -->
    <view v-if="loading && !foodLog" class="loading-wrap">
      <up-loading-icon mode="circle" />
      <text class="loading-text">加载中...</text>
    </view>

    <!-- 内容区 -->
    <block v-else-if="foodLog">
      <!-- 餐厅信息 -->
      <view class="restaurant-card">
        <view class="restaurant-main">
          <text class="restaurant-name">{{ foodLog.restaurant?.name || '未知餐厅' }}</text>
          <text class="restaurant-district">{{ foodLog.restaurant?.district || '' }}</text>
        </view>
        <view
          v-if="ratingInfo"
          class="rating-tag"
          :style="{ color: ratingInfo.color, backgroundColor: ratingInfo.color + '15' }"
        >
          <text>{{ ratingInfo.label }}</text>
        </view>
      </view>

      <!-- 元信息 -->
      <view class="meta-card">
        <view class="meta-item">
          <text class="meta-label">记录时间</text>
          <text class="meta-value">{{ formatDate }}</text>
        </view>
        <view v-if="foodLog.calories" class="meta-item">
          <text class="meta-label">热量</text>
          <text class="meta-value">{{ foodLog.calories }} kcal</text>
        </view>
      </view>

      <!-- 图片 -->
      <view v-if="foodLog.photos?.length" class="photos-card">
        <text class="section-title">📸 食记照片</text>
        <view class="photo-grid">
          <LocalImage
            v-for="(url, index) in foodLog.photos"
            :key="index"
            class-name="photo-item"
            :src="url"
            mode="aspectFill"
            @click="previewImage(url)"
          />
        </view>
      </view>

      <!-- 编辑模式 -->
      <view v-if="editing" class="edit-card">
        <text class="section-title">✏️ 编辑食记</text>

        <view class="edit-section">
          <text class="edit-label">评分</text>
          <view class="rating-options">
            <view
              v-for="option in ratingOptions"
              :key="option.key"
              class="rating-option"
              :class="{ active: editRating === option.key }"
              :style="{
                color: editRating === option.key ? option.color : '#666',
                backgroundColor: editRating === option.key ? option.color + '15' : '#f5f5f5',
                borderColor: editRating === option.key ? option.color : 'transparent',
              }"
              @click="editRating = option.key"
            >
              <text>{{ option.label }}</text>
            </view>
          </view>
        </view>

        <view class="edit-section">
          <text class="edit-label">日记</text>
          <textarea
            v-model="editDiary"
            class="edit-textarea"
            placeholder="记录你的轻食体验..."
            maxlength="500"
          />
          <text class="word-count">{{ editDiary.length }}/500</text>
        </view>

        <view class="edit-section">
          <text class="edit-label">热量（kcal）</text>
          <input
            v-model="editCalories"
            class="edit-input"
            type="number"
            placeholder="可选"
          />
        </view>

        <view class="edit-actions">
          <button class="edit-btn cancel" @click="cancelEdit">取消</button>
          <button
            class="edit-btn confirm"
            :disabled="saving"
            @click="saveEdit"
          >
            <text v-if="saving">保存中...</text>
            <text v-else>保存</text>
          </button>
        </view>
      </view>

      <!-- 日记内容 -->
      <view v-else class="diary-card">
        <text class="section-title">📝 食记日记</text>
        <text class="diary-text">{{ foodLog.diary || '没有写下文字日记' }}</text>
      </view>

      <!-- 底部提示 -->
      <view class="footer-tip">
        <text>轻食路上，每一次记录都是对自己的温柔 🌿</text>
      </view>
    </block>

    <!-- 底部操作栏 -->
    <view v-if="foodLog && !editing" class="action-bar">
      <button class="action-btn share" open-type="share">
        <text class="action-icon">↗️</text>
        <text class="action-text">分享</text>
      </button>
      <view
        class="action-btn like"
        :class="{ liked: foodLog.isLiked }"
        @click="toggleLike"
      >
        <text class="action-icon">{{ foodLog.isLiked ? '❤️' : '🤍' }}</text>
        <text class="action-text">
          {{ foodLog.isLiked ? '已赞' : '点赞' }}
          <text v-if="foodLog.likeCount" class="like-count">{{ foodLog.likeCount }}</text>
        </text>
      </view>
      <view v-if="isAuthor" class="action-btn edit" @click="startEdit">
        <text class="action-icon">✏️</text>
        <text class="action-text">编辑</text>
      </view>
      <view v-if="isAuthor" class="action-btn delete" @click="confirmDelete">
        <text class="action-icon">🗑️</text>
        <text class="action-text">删除</text>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.food-log-detail-page {
  min-height: 100vh;
  background-color: #f5f5f5;
  padding: 24rpx;
  padding-bottom: 160rpx;
  box-sizing: border-box;
}

.restaurant-card,
.meta-card,
.photos-card,
.diary-card,
.edit-card {
  background-color: #ffffff;
  border-radius: 20rpx;
  padding: 32rpx;
  margin-bottom: 24rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.restaurant-card {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.restaurant-main {
  flex: 1;
  min-width: 0;
}

.restaurant-name {
  display: block;
  font-size: 36rpx;
  font-weight: 700;
  color: #333;
  margin-bottom: 12rpx;
}

.restaurant-district {
  font-size: 24rpx;
  color: #999;
}

.rating-tag {
  padding: 8rpx 20rpx;
  border-radius: 24rpx;
  font-size: 24rpx;
  font-weight: 600;
}

.meta-card {
  display: flex;
  gap: 48rpx;
}

.meta-item {
  display: flex;
  flex-direction: column;
}

.meta-label {
  font-size: 22rpx;
  color: #999;
  margin-bottom: 8rpx;
}

.meta-value {
  font-size: 28rpx;
  color: #333;
  font-weight: 600;
}

.section-title {
  display: block;
  font-size: 30rpx;
  font-weight: 700;
  color: #333;
  margin-bottom: 20rpx;
}

.photo-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16rpx;
}

.photo-item {
  width: 100%;
  aspect-ratio: 1;
  border-radius: 16rpx;
  background-color: #f5f5f5;
}

.diary-text {
  display: block;
  font-size: 28rpx;
  color: #555;
  line-height: 1.8;
  white-space: pre-wrap;
}

.edit-section {
  margin-bottom: 28rpx;
}

.edit-label {
  display: block;
  font-size: 26rpx;
  color: #666;
  margin-bottom: 16rpx;
}

.rating-options {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}

.rating-option {
  padding: 14rpx 24rpx;
  border-radius: 28rpx;
  border: 2rpx solid transparent;
  font-size: 26rpx;
}

.edit-textarea {
  width: 100%;
  min-height: 200rpx;
  background-color: #f5f5f5;
  border-radius: 16rpx;
  padding: 20rpx;
  font-size: 28rpx;
  line-height: 1.6;
  box-sizing: border-box;
}

.word-count {
  display: block;
  text-align: right;
  font-size: 22rpx;
  color: #999;
  margin-top: 8rpx;
}

.edit-input {
  width: 100%;
  height: 80rpx;
  background-color: #f5f5f5;
  border-radius: 12rpx;
  padding: 0 24rpx;
  font-size: 28rpx;
  box-sizing: border-box;
}

.edit-actions {
  display: flex;
  gap: 24rpx;
  margin-top: 32rpx;
}

.edit-btn {
  flex: 1;
  height: 76rpx;
  line-height: 76rpx;
  font-size: 28rpx;
  border-radius: 12rpx;
  border: none;
}

.edit-btn.cancel {
  background-color: #f5f5f5;
  color: #666;
}

.edit-btn.confirm {
  background-color: #4caf50;
  color: #ffffff;
}

.footer-tip {
  text-align: center;
  padding: 40rpx 0;
}

.footer-tip text {
  font-size: 24rpx;
  color: #999;
}

.action-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  padding: 24rpx 32rpx calc(24rpx + env(safe-area-inset-bottom));
  background-color: #ffffff;
  box-shadow: 0 -4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.action-btn {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 88rpx;
  background: none;
  border: none;
  padding: 0;
  margin: 0;
  line-height: normal;
  border-radius: 0;
}

.action-btn::after {
  display: none;
}

.action-icon {
  font-size: 32rpx;
  margin-bottom: 4rpx;
}

.action-text {
  font-size: 24rpx;
  color: #666;
}

.action-btn.like .action-text {
  color: #999;
}

.action-btn.like.liked .action-text {
  color: #f56c6c;
}

.like-count {
  margin-left: 4rpx;
  font-size: 22rpx;
}

.loading-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 200rpx 40rpx;
}

.loading-text {
  margin-top: 16rpx;
  font-size: 24rpx;
  color: #999;
}
</style>
