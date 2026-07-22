<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { onLoad, onShareAppMessage } from '@dcloudio/uni-app'
import { getUserId } from '@/utils/user'
import { getAchievementShare, type AchievementShareResult } from '@/api/achievement-share'
import LocalImage from '@/components/LocalImage.vue'

const userId = getUserId()
const achievementCode = ref('')
const loading = ref(false)
const shareData = ref<AchievementShareResult | null>(null)
const generating = ref(false)

const unlockedDate = computed(() => {
  if (!shareData.value?.achievement.unlockedAt) return ''
  const date = new Date(shareData.value.achievement.unlockedAt)
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`
})

const supportOffscreenCanvas = computed(() => {
  // #ifdef MP-WEIXIN
  // @ts-ignore
  return typeof wx !== 'undefined' && typeof wx.createOffscreenCanvas === 'function'
  // #endif
  return false
})

async function loadShareData(code: string) {
  if (loading.value) return
  loading.value = true
  try {
    shareData.value = await getAchievementShare(userId, code)
  } catch (error: any) {
    uni.showToast({ title: error.message || '加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

function savePoster() {
  if (generating.value) return
  generating.value = true
  uni.showLoading({ title: '生成海报中...', mask: true })

  // 防止查询挂死，8 秒后强制重置状态
  const timeoutId = setTimeout(() => {
    if (generating.value) {
      uni.hideLoading()
      generating.value = false
      uni.showToast({ title: '生成超时，请重试', icon: 'none' })
    }
  }, 8000)

  try {
    const dpr = uni.getSystemInfoSync().pixelRatio
    const width = 300
    const height = 480

    // 优先使用离屏 canvas，避免原生 canvas 组件覆盖页面导致无法点击
    // @ts-ignore
    if (typeof wx !== 'undefined' && wx.createOffscreenCanvas) {
      // @ts-ignore
      const canvas = wx.createOffscreenCanvas({ type: '2d', width: width * dpr, height: height * dpr })
      const ctx = canvas.getContext('2d')
      ctx.scale(dpr, dpr)

      drawPoster(ctx, width, height)

      // @ts-ignore
      wx.canvasToTempFilePath({
        canvas,
        success: (fileRes: any) => {
          clearTimeout(timeoutId)
          saveToAlbum(fileRes.tempFilePath, timeoutId)
        },
        fail: (err: any) => {
          clearTimeout(timeoutId)
          uni.hideLoading()
          generating.value = false
          console.error('[savePoster] offscreen canvasToTempFilePath fail', err)
          uni.showToast({ title: '生成海报失败', icon: 'none' })
        },
      })
      return
    }

    // 兜底：使用页面内 canvas
    const query = uni.createSelectorQuery()
    query.select('#shareCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        clearTimeout(timeoutId)

        const canvas = res?.[0]?.node
        if (!canvas) {
          console.error('[savePoster] canvas node not found', res)
          uni.hideLoading()
          generating.value = false
          uni.showToast({ title: 'Canvas 初始化失败', icon: 'none' })
          return
        }

        canvas.width = width * dpr
        canvas.height = height * dpr
        const ctx = canvas.getContext('2d')
        ctx.scale(dpr, dpr)

        drawPoster(ctx, width, height)

        uni.canvasToTempFilePath({
          canvas,
          success: (fileRes) => {
            saveToAlbum(fileRes.tempFilePath, timeoutId)
          },
          fail: (err) => {
            uni.hideLoading()
            generating.value = false
            console.error('[savePoster] canvasToTempFilePath fail', err)
            uni.showToast({ title: '生成海报失败', icon: 'none' })
          },
        })
      })
  } catch (error) {
    clearTimeout(timeoutId)
    uni.hideLoading()
    generating.value = false
    console.error('[savePoster] error', error)
    uni.showToast({ title: '生成海报异常', icon: 'none' })
  }
}

function drawPoster(ctx: any, width: number, height: number) {
  // 背景渐变
  const gradient = ctx.createLinearGradient(0, 0, 0, height)
  gradient.addColorStop(0, '#FFF8E1')
  gradient.addColorStop(1, '#FFECB3')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, width, height)

  // 装饰圆
  ctx.beginPath()
  ctx.arc(width / 2, 140, 80, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)'
  ctx.fill()

  // 图标背景
  ctx.beginPath()
  ctx.arc(width / 2, 140, 60, 0, Math.PI * 2)
  ctx.fillStyle = '#ffffff'
  ctx.fill()

  // 图标
  ctx.font = '60px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(shareData.value?.achievement.icon || '🏅', width / 2, 142)

  // 成就名称
  ctx.font = 'bold 24px sans-serif'
  ctx.fillStyle = '#f57f17'
  ctx.fillText(shareData.value?.achievement.name || '', width / 2, 250)

  // 描述
  ctx.font = '14px sans-serif'
  ctx.fillStyle = '#f9a825'
  ctx.fillText(shareData.value?.achievement.description || '', width / 2, 285)

  // 用户昵称
  ctx.font = '16px sans-serif'
  ctx.fillStyle = '#666'
  ctx.fillText(`${shareData.value?.user.nickname || '轻食探索家'} 解锁于`, width / 2, 340)

  // 日期
  ctx.font = '14px sans-serif'
  ctx.fillStyle = '#999'
  ctx.fillText(unlockedDate.value || '', width / 2, 370)

  // 底部文案
  ctx.font = '12px sans-serif'
  ctx.fillStyle = '#999'
  ctx.fillText('惠州轻食探店', width / 2, 430)
  ctx.fillText('扫码一起探索健康轻食', width / 2, 450)
}

function saveToAlbum(filePath: string, timeoutId: number) {
  uni.saveImageToPhotosAlbum({
    filePath,
    success: () => {
      clearTimeout(timeoutId)
      uni.hideLoading()
      generating.value = false
      uni.showToast({ title: '已保存到相册', icon: 'success' })
    },
    fail: (err) => {
      clearTimeout(timeoutId)
      uni.hideLoading()
      generating.value = false
      console.error('[savePoster] saveImageToPhotosAlbum fail', err)
      if (err?.errMsg?.includes('auth deny') || err?.errMsg?.includes('authorize')) {
        uni.showModal({
          title: '需要授权',
          content: '请允许保存图片到相册',
          showCancel: false,
        })
      } else {
        uni.showToast({ title: '保存失败：' + (err?.errMsg || '未知错误'), icon: 'none' })
      }
    },
  })
}

onLoad((options) => {
  const code = options?.code as string
  if (code) {
    achievementCode.value = code
    loadShareData(code)
  }
})

onShareAppMessage(() => {
  return {
    title: shareData.value?.shareText || '我在惠州轻食探店解锁了新成就',
    path: `/pages/mine/achievements`,
    imageUrl: '',
  }
})

onMounted(() => {
  // 页面加载后的初始化
})
</script>

<template>
  <view class="share-page">
    <!-- 视觉卡片 -->
    <view v-if="shareData" class="share-card">
      <view class="card-bg">
        <view class="card-decoration" />
        <view class="achievement-icon">{{ shareData.achievement.icon }}</view>
        <text class="achievement-name">{{ shareData.achievement.name }}</text>
        <text class="achievement-desc">{{ shareData.achievement.description }}</text>
        <view class="user-row">
          <view class="user-avatar">
            <LocalImage
              v-if="shareData.user.avatar && shareData.user.avatar.startsWith('http')"
              class-name="avatar-img"
              :src="shareData.user.avatar"
              mode="aspectFill"
            />
            <text v-else class="avatar-default">🥗</text>
          </view>
          <view class="user-info">
            <text class="user-name">{{ shareData.user.nickname }}</text>
            <text class="unlock-date">解锁于 {{ unlockedDate }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 加载中 -->
    <view v-if="loading" class="loading-wrap">
      <up-loading-icon mode="circle" />
      <text class="loading-text">加载中...</text>
    </view>

    <!-- 兜底 canvas：仅在不支持离屏 canvas 时渲染，尺寸 1x1 避免覆盖页面 -->
    <canvas
      v-if="shareData && !supportOffscreenCanvas"
      id="shareCanvas"
      type="2d"
      class="share-canvas"
    />

    <!-- 操作按钮 -->
    <view v-if="shareData" class="action-bar">
      <view class="action-btn primary" @click="savePoster">
        <text>{{ generating ? '生成中...' : '保存海报' }}</text>
      </view>
      <button class="action-btn secondary share-button" open-type="share">
        <text>转发给朋友</text>
      </button>
    </view>

    <view class="tips">
      <text>保存海报后可发布到朋友圈，或转发给朋友炫耀一下</text>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.share-page {
  min-height: 100vh;
  background-color: #f5f5f5;
  padding: 40rpx 24rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.share-card {
  width: 100%;
  max-width: 600rpx;
}

.card-bg {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 80rpx 40rpx 60rpx;
  border-radius: 32rpx;
  background: linear-gradient(135deg, #fff8e1 0%, #ffecb3 100%);
  overflow: hidden;
  box-shadow: 0 8rpx 32rpx rgba(0, 0, 0, 0.08);
}

.card-decoration {
  position: absolute;
  top: -60rpx;
  width: 300rpx;
  height: 300rpx;
  border-radius: 150rpx;
  background-color: rgba(255, 255, 255, 0.5);
}

.achievement-icon {
  position: relative;
  width: 200rpx;
  height: 200rpx;
  border-radius: 100rpx;
  background-color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 100rpx;
  box-shadow: 0 8rpx 24rpx rgba(0, 0, 0, 0.06);
  margin-bottom: 40rpx;
}

.achievement-name {
  position: relative;
  font-size: 44rpx;
  font-weight: 700;
  color: #f57f17;
  margin-bottom: 16rpx;
}

.achievement-desc {
  position: relative;
  font-size: 28rpx;
  color: #f9a825;
  margin-bottom: 48rpx;
}

.user-row {
  position: relative;
  display: flex;
  align-items: center;
}

.user-avatar {
  width: 72rpx;
  height: 72rpx;
  border-radius: 36rpx;
  overflow: hidden;
  background-color: #f5f5f5;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 20rpx;
}

.avatar-img {
  width: 72rpx;
  height: 72rpx;
  object-fit: cover;
}

.avatar-default {
  font-size: 40rpx;
}

.user-info {
  display: flex;
  flex-direction: column;
}

.user-name {
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
}

.unlock-date {
  font-size: 24rpx;
  color: #999;
  margin-top: 4rpx;
}

.share-canvas {
  position: absolute;
  left: -2px;
  top: -2px;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.action-bar {
  width: 100%;
  max-width: 600rpx;
  margin-top: 48rpx;
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}

.action-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 92rpx;
  border-radius: 16rpx;
}

.action-btn text {
  font-size: 32rpx;
  font-weight: 600;
}

.action-btn.primary {
  background-color: #f57f17;
}

.action-btn.primary text {
  color: #ffffff;
}

.action-btn.secondary {
  background-color: #ffffff;
  border: 2rpx solid #f57f17;
}

.action-btn.secondary text {
  color: #f57f17;
}

.share-button {
  margin: 0;
  padding: 0;
  line-height: inherit;
  border-radius: 16rpx;
}

.share-button::after {
  border: none;
}

.tips {
  margin-top: 32rpx;
  padding: 0 40rpx;
  text-align: center;
}

.tips text {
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
