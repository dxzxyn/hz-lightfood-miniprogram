<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { getUserId } from '@/utils/user'
import { getUserProfile, updateUserProfile } from '@/api/user'
import { HEALTH_TAG_OPTIONS } from '@/config'
import type { UserProfile } from '@/api/user'

const userId = getUserId()
const profile = ref<UserProfile | null>(null)
const loading = ref(false)
const saving = ref(false)

const goalInput = ref('1500')
const selectedTags = ref<string[]>([])

const hasChanged = computed(() => {
  if (!profile.value) return false
  const goalChanged =
    Number(goalInput.value) !== (profile.value.dailyCalorieGoal || 1500)
  const tagsChanged =
    selectedTags.value.length !== profile.value.dietaryPreferences.length ||
    selectedTags.value.some((t) => !profile.value!.dietaryPreferences.includes(t)) ||
    profile.value.dietaryPreferences.some((t) => !selectedTags.value.includes(t))
  return goalChanged || tagsChanged
})

async function loadProfile() {
  loading.value = true
  try {
    profile.value = await getUserProfile(userId)
    goalInput.value = String(profile.value.dailyCalorieGoal || 1500)
    selectedTags.value = [...(profile.value.dietaryPreferences || [])]
  } catch (error: any) {
    uni.showToast({ title: error.message || '加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

function toggleTag(value: string) {
  const idx = selectedTags.value.indexOf(value)
  if (idx > -1) {
    selectedTags.value.splice(idx, 1)
  } else {
    selectedTags.value.push(value)
  }
}

function quickSetGoal(value: number) {
  goalInput.value = String(value)
}

async function saveGoals() {
  const goal = Number(goalInput.value)
  if (Number.isNaN(goal) || goal < 800 || goal > 5000) {
    uni.showToast({ title: '请输入 800~5000 之间的整数', icon: 'none' })
    return
  }

  saving.value = true
  try {
    await updateUserProfile(userId, {
      dailyCalorieGoal: goal,
      dietaryPreferences: [...selectedTags.value],
    })
    await loadProfile()
    uni.showToast({ title: '保存成功', icon: 'success' })

    // 首次设置健康目标奖励积分与成就已在后端处理
    // 延迟返回，让用户看到成功提示
    setTimeout(() => {
      uni.navigateBack()
    }, 800)
  } catch (error: any) {
    uni.showToast({ title: error.message || '保存失败', icon: 'none' })
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  loadProfile()
})

onShow(() => {
  loadProfile()
})
</script>

<template>
  <view class="health-goals-page">
    <!-- 每日卡路里目标 -->
    <view class="goal-card">
      <view class="card-header">
        <text class="card-icon">🔥</text>
        <text class="card-title">每日卡路里目标</text>
      </view>
      <text class="card-desc">设置每日摄入目标，帮助你更科学地管理饮食</text>

      <view class="input-wrap">
        <input
          v-model="goalInput"
          class="goal-input"
          type="number"
          placeholder="例如 1500"
        />
        <text class="input-unit">kcal</text>
      </view>

      <view class="quick-tags">
        <view
          v-for="value in [1200, 1500, 1800, 2000]"
          :key="value"
          class="quick-tag"
          @click="quickSetGoal(value)"
        >
          <text>{{ value }}</text>
        </view>
      </view>
    </view>

    <!-- 饮食偏好 -->
    <view class="preference-card">
      <view class="card-header">
        <text class="card-icon">🥗</text>
        <text class="card-title">饮食偏好</text>
      </view>
      <text class="card-desc">选择你的饮食偏好，我们将为你计算餐厅匹配度</text>

      <view class="tag-grid">
        <view
          v-for="tag in HEALTH_TAG_OPTIONS"
          :key="tag.value"
          class="tag-item"
          :class="{ active: selectedTags.includes(tag.value) }"
          :style="{
            backgroundColor: selectedTags.includes(tag.value) ? tag.bgColor : '#f5f5f5',
            color: selectedTags.includes(tag.value) ? tag.color : '#666',
            borderColor: selectedTags.includes(tag.value) ? tag.color : 'transparent',
          }"
          @click="toggleTag(tag.value)"
        >
          <text class="tag-label">{{ tag.label }}</text>
          <text v-if="selectedTags.includes(tag.value)" class="tag-check">✓</text>
        </view>
      </view>
    </view>

    <!-- 匹配度说明 -->
    <view class="tips-card">
      <view class="card-header">
        <text class="card-icon">💡</text>
        <text class="card-title">匹配度怎么算</text>
      </view>
      <text class="tips-text">
        我们会根据你的饮食偏好与餐厅标签的匹配程度计算分数。每匹配一个标签，匹配度提升 20 分；未设置偏好时，将基于餐厅健康分给出一个基础匹配度。
      </text>
    </view>

    <!-- 保存按钮 -->
    <view class="footer">
      <button
        class="save-btn"
        :class="{ disabled: !hasChanged || saving }"
        :disabled="!hasChanged || saving"
        @click="saveGoals"
      >
        <text v-if="saving">保存中...</text>
        <text v-else>保存设置</text>
      </button>
    </view>

    <!-- 加载中 -->
    <view v-if="loading && !profile" class="loading-wrap">
      <up-loading-icon mode="circle" />
      <text class="loading-text">加载中...</text>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.health-goals-page {
  min-height: 100vh;
  background-color: #f5f5f5;
  padding: 24rpx;
  padding-bottom: 160rpx;
  box-sizing: border-box;
}

.goal-card,
.preference-card,
.tips-card {
  background-color: #ffffff;
  border-radius: 20rpx;
  padding: 32rpx;
  margin-bottom: 24rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.card-header {
  display: flex;
  align-items: center;
  margin-bottom: 16rpx;
}

.card-icon {
  font-size: 36rpx;
  margin-right: 16rpx;
}

.card-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #333;
}

.card-desc {
  display: block;
  font-size: 24rpx;
  color: #999;
  margin-bottom: 24rpx;
  line-height: 1.5;
}

.input-wrap {
  display: flex;
  align-items: center;
  background-color: #f5f5f5;
  border-radius: 16rpx;
  padding: 0 24rpx;
  height: 96rpx;
}

.goal-input {
  flex: 1;
  height: 96rpx;
  font-size: 36rpx;
  font-weight: 600;
  color: #333;
}

.input-unit {
  font-size: 28rpx;
  color: #999;
  margin-left: 16rpx;
}

.quick-tags {
  display: flex;
  gap: 16rpx;
  margin-top: 24rpx;
}

.quick-tag {
  flex: 1;
  height: 64rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #e8f5e9;
  border-radius: 12rpx;
  font-size: 26rpx;
  color: #4caf50;
}

.tag-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}

.tag-item {
  display: flex;
  align-items: center;
  padding: 16rpx 24rpx;
  border-radius: 32rpx;
  border: 2rpx solid transparent;
  background-color: #f5f5f5;
}

.tag-item.active {
  font-weight: 600;
}

.tag-label {
  font-size: 26rpx;
}

.tag-check {
  font-size: 22rpx;
  margin-left: 8rpx;
}

.tips-text {
  display: block;
  font-size: 26rpx;
  color: #666;
  line-height: 1.6;
}

.footer {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 24rpx 32rpx calc(24rpx + env(safe-area-inset-bottom));
  background-color: #ffffff;
  box-shadow: 0 -4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.save-btn {
  width: 100%;
  height: 88rpx;
  line-height: 88rpx;
  background-color: #4caf50;
  color: #ffffff;
  font-size: 30rpx;
  font-weight: 600;
  border-radius: 16rpx;
  border: none;
}

.save-btn.disabled {
  background-color: #e0e0e0;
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
