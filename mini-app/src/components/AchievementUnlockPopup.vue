<script setup lang="ts">
import { ref, watch, nextTick } from 'vue'

export interface UnlockAchievement {
  code: string
  name: string
  description: string
  icon: string
}

const props = defineProps<{
  achievements: UnlockAchievement[]
}>()

const emit = defineEmits<{
  close: []
}>()

const visible = ref(false)
const current = ref<UnlockAchievement | null>(null)
const queue = ref<UnlockAchievement[]>([])
const animating = ref(false)

watch(
  () => props.achievements,
  (list) => {
    if (!list || list.length === 0) return
    queue.value.push(...list)
    showNext()
  },
  { immediate: true },
)

async function showNext() {
  if (visible.value || queue.value.length === 0) {
    if (queue.value.length === 0 && !visible.value) {
      emit('close')
    }
    return
  }

  current.value = queue.value.shift() || null
  visible.value = true
  animating.value = true

  await nextTick()
  setTimeout(() => {
    animating.value = false
  }, 600)
}

function onClose() {
  visible.value = false
  current.value = null
  setTimeout(() => {
    showNext()
  }, 200)
}
</script>

<template>
  <view
    v-if="visible && current"
    class="achievement-popup-mask"
    @click="onClose"
  >
    <view class="achievement-popup-content" @click.stop>
      <view class="achievement-popup-glow" />
      <view
        class="achievement-popup-icon-wrap"
        :class="{ animating }"
      >
        <text class="achievement-popup-icon">{{ current.icon || '🏅' }}</text>
      </view>
      <text class="achievement-popup-title">解锁新成就</text>
      <text class="achievement-popup-name">{{ current.name }}</text>
      <text class="achievement-popup-desc">{{ current.description }}</text>
      <view class="achievement-popup-btn" @click="onClose">
        <text>收下勋章</text>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.achievement-popup-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.72);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.achievement-popup-content {
  position: relative;
  width: 560rpx;
  padding: 60rpx 48rpx 48rpx;
  background: linear-gradient(180deg, #ffffff 0%, #f1f8e9 100%);
  border-radius: 40rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-shadow: 0 24rpx 64rpx rgba(0, 0, 0, 0.24);
}

.achievement-popup-glow {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 300rpx;
  height: 300rpx;
  transform: translate(-50%, -50%);
  background: radial-gradient(circle, rgba(129, 199, 132, 0.35) 0%, rgba(129, 199, 132, 0) 70%);
  border-radius: 50%;
  animation: glowPulse 2s ease-in-out infinite;
}

@keyframes glowPulse {
  0%, 100% {
    opacity: 0.6;
    transform: translate(-50%, -50%) scale(1);
  }
  50% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1.15);
  }
}

.achievement-popup-icon-wrap {
  position: relative;
  width: 160rpx;
  height: 160rpx;
  border-radius: 80rpx;
  background: linear-gradient(135deg, #e8f5e9 0%, #c8e6c9 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8rpx 24rpx rgba(76, 175, 80, 0.25);
  margin-bottom: 32rpx;
  z-index: 1;
}

.achievement-popup-icon-wrap.animating {
  animation: medalPop 0.6s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
}

@keyframes medalPop {
  0% {
    transform: scale(0) rotate(-30deg);
    opacity: 0;
  }
  60% {
    transform: scale(1.15) rotate(5deg);
    opacity: 1;
  }
  100% {
    transform: scale(1) rotate(0deg);
    opacity: 1;
  }
}

.achievement-popup-icon {
  font-size: 80rpx;
  line-height: 1;
}

.achievement-popup-title {
  font-size: 28rpx;
  color: #81c784;
  margin-bottom: 16rpx;
  font-weight: 500;
  z-index: 1;
}

.achievement-popup-name {
  font-size: 40rpx;
  font-weight: 700;
  color: #2e7d32;
  margin-bottom: 16rpx;
  z-index: 1;
}

.achievement-popup-desc {
  font-size: 26rpx;
  color: #689f38;
  text-align: center;
  margin-bottom: 48rpx;
  z-index: 1;
}

.achievement-popup-btn {
  width: 320rpx;
  height: 80rpx;
  line-height: 80rpx;
  text-align: center;
  background: linear-gradient(135deg, #66bb6a 0%, #43a047 100%);
  color: #ffffff;
  font-size: 30rpx;
  font-weight: 600;
  border-radius: 40rpx;
  box-shadow: 0 8rpx 20rpx rgba(76, 175, 80, 0.35);
  z-index: 1;
}
</style>
