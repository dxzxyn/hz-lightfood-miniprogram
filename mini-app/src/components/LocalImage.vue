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

function loadImage(url: string) {
  console.log('[LocalImage] loadImage called, raw src:', url)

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
  console.log('[LocalImage] normalized url:', normalizedUrl)

  uni.downloadFile({
    url: normalizedUrl,
    success: (res) => {
      console.log('[LocalImage] download response:', res.statusCode, res.tempFilePath)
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
