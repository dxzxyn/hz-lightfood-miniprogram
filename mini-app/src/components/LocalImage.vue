<script setup lang="ts">
import { ref, watch } from 'vue'
import { normalizeImageUrl } from '@/utils/image'

const props = defineProps<{
  src?: string
  mode?: string
  className?: string
}>()

const emit = defineEmits<{
  load: []
  error: []
  click: []
}>()

const localSrc = ref('')
const loading = ref(false)
const error = ref(false)

function isDevTools(): boolean {
  try {
    return typeof uni !== 'undefined' && uni.getSystemInfoSync().platform === 'devtools'
  } catch {
    return false
  }
}

function loadImage(url: string) {
  console.warn('[LocalImage] loadImage called, raw src:', url)

  if (!url) {
    console.warn('[LocalImage] empty src')
    localSrc.value = ''
    error.value = true
    return
  }

  loading.value = true
  error.value = false
  localSrc.value = ''

  const normalizedUrl = normalizeImageUrl(url)
  console.warn('[LocalImage] normalized url:', normalizedUrl)

  // 开发者工具模拟器直接走网络图片地址，避免 downloadFile 在 LAN IP 环境下超时
  if (isDevTools()) {
    console.warn('[LocalImage] devtools mode, use original url')
    localSrc.value = normalizedUrl
    loading.value = false
    emit('load')
    return
  }

  uni.downloadFile({
    url: normalizedUrl,
    success: (res) => {
      console.warn('[LocalImage] download response:', res.statusCode, res.tempFilePath)
      if (res.statusCode === 200 && res.tempFilePath) {
        localSrc.value = res.tempFilePath
        emit('load')
      } else {
        console.error('[LocalImage] download invalid response:', res)
        error.value = true
        emit('error')
      }
    },
    fail: (err) => {
      console.error('[LocalImage] download fail:', err)
      error.value = true
      emit('error')
    },
    complete: () => {
      loading.value = false
    },
  })
}

watch(() => props.src, (newSrc) => {
  loadImage(newSrc || '')
}, { immediate: true })
</script>

<template>
  <image
    v-if="localSrc"
    :class="className"
    :src="localSrc"
    :mode="mode || 'aspectFill'"
    @click="emit('click')"
  />
  <view
    v-else-if="loading"
    :class="className"
    class="image-placeholder image-loading"
  >
    <up-loading-icon mode="circle" size="20" />
  </view>
  <view
    v-else
    :class="className"
    class="image-placeholder image-error"
    @click="emit('click')"
  >
    <text class="error-text">图片加载失败</text>
  </view>
</template>

<style lang="scss" scoped>
.image-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #f5f5f5;
}

.image-error {
  background-color: #ffebee;
}

.error-text {
  font-size: 20rpx;
  color: #999;
}
</style>
