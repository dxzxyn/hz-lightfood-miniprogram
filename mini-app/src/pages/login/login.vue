<script setup lang="ts">
import { ref } from 'vue'
import { ensureWeappLogin } from '@/utils/user'

const loading = ref(false)
const errorMsg = ref('')

async function handleLogin() {
  if (loading.value) return
  loading.value = true
  errorMsg.value = ''

  try {
    await ensureWeappLogin(true)
    uni.showToast({ title: '登录成功', icon: 'success' })

    // 返回上一页或跳转到首页
    setTimeout(() => {
      const pages = getCurrentPages()
      if (pages.length > 1) {
        uni.navigateBack({ delta: 1 })
      } else {
        uni.switchTab({ url: '/pages/index/index' })
      }
    }, 800)
  } catch (error: any) {
    errorMsg.value = error.message || '登录失败，请重试'
    uni.showToast({ title: errorMsg.value, icon: 'none' })
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <view class="login-page">
    <view class="login-card">
      <view class="brand">
        <text class="brand-icon">🌿</text>
        <text class="brand-title">惠州轻食探店</text>
      </view>
      <text class="subtitle">记录健康每一餐，发现身边好味道</text>

      <view class="features">
        <view class="feature-item">
          <text class="feature-icon">📝</text>
          <text class="feature-text">发布食记，积累绿叶积分</text>
        </view>
        <view class="feature-item">
          <text class="feature-icon">⭐</text>
          <text class="feature-text">收藏宝藏店铺，建立个人清单</text>
        </view>
        <view class="feature-item">
          <text class="feature-icon">🏅</text>
          <text class="feature-text">解锁成就勋章，见证探索足迹</text>
        </view>
      </view>

      <button
        class="login-btn"
        :loading="loading"
        :disabled="loading"
        @click="handleLogin"
      >
        <text v-if="loading">登录中...</text>
        <text v-else>微信一键登录</text>
      </button>

      <text v-if="errorMsg" class="error-text">{{ errorMsg }}</text>
      <text class="tip-text">登录即表示同意相关服务条款与隐私政策</text>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.login-page {
  min-height: 100vh;
  background: linear-gradient(180deg, #e8f5e9 0%, #f5f5f5 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40rpx;
  box-sizing: border-box;
}

.login-card {
  width: 100%;
  background-color: #ffffff;
  border-radius: 32rpx;
  padding: 64rpx 40rpx;
  box-shadow: 0 8rpx 32rpx rgba(0, 0, 0, 0.06);
}

.brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20rpx;
}

.brand-icon {
  font-size: 80rpx;
}

.brand-title {
  font-size: 40rpx;
  font-weight: 700;
  color: #2e7d32;
}

.subtitle {
  display: block;
  text-align: center;
  margin-top: 16rpx;
  font-size: 26rpx;
  color: #81c784;
}

.features {
  margin: 56rpx 0;
  display: flex;
  flex-direction: column;
  gap: 28rpx;
}

.feature-item {
  display: flex;
  align-items: center;
  gap: 20rpx;
}

.feature-icon {
  font-size: 40rpx;
}

.feature-text {
  font-size: 28rpx;
  color: #555;
}

.login-btn {
  width: 100%;
  height: 92rpx;
  line-height: 92rpx;
  background-color: #4caf50;
  color: #ffffff;
  font-size: 32rpx;
  font-weight: 600;
  border-radius: 46rpx;
  border: none;
  margin: 0;
  padding: 0;
}

.login-btn::after {
  border: none;
}

.login-btn[disabled] {
  background-color: #a5d6a7;
  color: #ffffff;
}

.error-text {
  display: block;
  text-align: center;
  margin-top: 24rpx;
  font-size: 26rpx;
  color: #f56c6c;
}

.tip-text {
  display: block;
  text-align: center;
  margin-top: 24rpx;
  font-size: 22rpx;
  color: #bbb;
}
</style>
