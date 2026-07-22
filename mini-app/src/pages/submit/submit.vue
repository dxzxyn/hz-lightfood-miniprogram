<script setup lang="ts">
import { ref, computed } from 'vue'
import { getUserId } from '@/utils/user'
import { submitShop } from '@/api/submission'
import { DISTRICT_OPTIONS, TYPE_OPTIONS, HEALTH_TAG_OPTIONS } from '@/config'

const form = ref({
  name: '',
  district: '惠城区',
  address: '',
  type: '能量轻食',
  tags: [] as string[],
  signatureDishes: '',
  priceMin: '',
  priceMax: '',
  description: '',
})

const loading = ref(false)

const districtIndex = computed(() => DISTRICT_OPTIONS.findIndex((item) => item.value === form.value.district))
const typeIndex = computed(() => TYPE_OPTIONS.findIndex((item) => item.value === form.value.type))

function onDistrictChange(e: any) {
  const index = Number(e.detail.value)
  form.value.district = DISTRICT_OPTIONS[index]?.value || '惠城区'
}

function onTypeChange(e: any) {
  const index = Number(e.detail.value)
  form.value.type = TYPE_OPTIONS[index]?.value || '能量轻食'
}

function toggleTag(tag: string) {
  const list = form.value.tags
  const index = list.indexOf(tag)
  if (index > -1) {
    list.splice(index, 1)
  } else {
    list.push(tag)
  }
}

function validate(): string | null {
  if (!form.value.name.trim()) return '请输入店铺名称'
  if (!form.value.district) return '请选择区域'
  if (!form.value.address.trim()) return '请输入详细地址'
  if (!form.value.type) return '请选择店铺类型'
  const min = parseInt(form.value.priceMin, 10)
  const max = parseInt(form.value.priceMax, 10)
  if (Number.isNaN(min) || min < 0) return '请输入正确的人均最低价格'
  if (Number.isNaN(max) || max < 0) return '请输入正确的人均最高价格'
  if (max < min) return '最高价格不能低于最低价格'
  return null
}

async function handleSubmit() {
  const error = validate()
  if (error) {
    uni.showToast({ title: error, icon: 'none' })
    return
  }

  const userId = getUserId()
  if (!userId) {
    uni.showToast({ title: '请先登录', icon: 'none' })
    return
  }

  loading.value = true
  try {
    const dishes = form.value.signatureDishes
      .split(/[,，、]/)
      .map((item) => item.trim())
      .filter(Boolean)

    await submitShop(userId, {
      name: form.value.name.trim(),
      district: form.value.district,
      address: form.value.address.trim(),
      type: form.value.type,
      tags: form.value.tags,
      signatureDishes: dishes,
      priceMin: parseInt(form.value.priceMin, 10),
      priceMax: parseInt(form.value.priceMax, 10),
      description: form.value.description.trim(),
    })

    uni.showToast({ title: '提交成功，等待审核', icon: 'success' })
    setTimeout(() => {
      uni.navigateBack()
    }, 1500)
  } catch (error: any) {
    uni.showToast({ title: error.message || '提交失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <view class="submit-page">
    <view class="form-card">
      <view class="form-item">
        <text class="form-label">店铺名称</text>
        <input v-model="form.name" class="form-input" placeholder="例如：轻食光年" maxlength="30" />
      </view>

      <view class="form-item">
        <text class="form-label">所属区域</text>
        <picker mode="selector" :range="DISTRICT_OPTIONS.map(item => item.label)" :value="districtIndex" @change="onDistrictChange">
          <view class="form-picker">
            <text>{{ form.district || '请选择' }}</text>
            <up-icon name="arrow-right" size="14" color="#999" />
          </view>
        </picker>
      </view>

      <view class="form-item">
        <text class="form-label">详细地址</text>
        <input v-model="form.address" class="form-input" placeholder="例如：江北街道云山路 12 号" maxlength="100" />
      </view>

      <view class="form-item">
        <text class="form-label">店铺类型</text>
        <picker mode="selector" :range="TYPE_OPTIONS.map(item => item.label)" :value="typeIndex" @change="onTypeChange">
          <view class="form-picker">
            <text>{{ form.type || '请选择' }}</text>
            <up-icon name="arrow-right" size="14" color="#999" />
          </view>
        </picker>
      </view>

      <view class="form-item">
        <text class="form-label">人均价格区间</text>
        <view class="price-row">
          <input v-model="form.priceMin" class="form-input price-input" type="digit" placeholder="最低" />
          <text class="price-separator">~</text>
          <input v-model="form.priceMax" class="form-input price-input" type="digit" placeholder="最高" />
          <text class="price-unit">元</text>
        </view>
      </view>

      <view class="form-item">
        <text class="form-label">健康标签</text>
        <view class="tag-list">
          <text
            v-for="tag in HEALTH_TAG_OPTIONS"
            :key="tag.value"
            class="tag-item"
            :class="{ active: form.tags.includes(tag.value) }"
            :style="form.tags.includes(tag.value) ? { color: tag.color, backgroundColor: tag.bgColor } : {}"
            @click="toggleTag(tag.value)"
          >
            {{ tag.label }}
          </text>
        </view>
      </view>

      <view class="form-item">
        <text class="form-label">招牌菜</text>
        <input v-model="form.signatureDishes" class="form-input" placeholder="多个用逗号分隔，例如：鸡胸肉沙拉，牛油果吐司" maxlength="100" />
      </view>

      <view class="form-item">
        <text class="form-label">店铺描述</text>
        <textarea v-model="form.description" class="form-textarea" placeholder="简单介绍这家店的特色，例如：主打低卡沙拉，食材新鲜..." maxlength="200" />
      </view>
    </view>

    <view class="submit-tip">
      <text>提交后需管理员审核，审核通过将获得 20 绿叶积分并解锁「城市探索者」成就 🏙️</text>
    </view>

    <button class="submit-btn" :loading="loading" :disabled="loading" @click="handleSubmit">
      {{ loading ? '提交中...' : '提交新店' }}
    </button>
  </view>
</template>

<style lang="scss" scoped>
.submit-page {
  min-height: 100vh;
  background-color: #f5f7fa;
  padding: 24rpx;
  padding-bottom: 48rpx;
}

.form-card {
  background-color: #ffffff;
  border-radius: 24rpx;
  padding: 0 32rpx;
  margin-bottom: 24rpx;
}

.form-item {
  padding: 28rpx 0;
  border-bottom: 1rpx solid #f0f0f0;
}

.form-item:last-child {
  border-bottom: none;
}

.form-label {
  display: block;
  font-size: 28rpx;
  font-weight: 600;
  color: #333;
  margin-bottom: 16rpx;
}

.form-input {
  height: 72rpx;
  font-size: 28rpx;
  color: #333;
}

.form-picker {
  height: 72rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 28rpx;
  color: #333;
}

.price-row {
  display: flex;
  align-items: center;
}

.price-input {
  width: 160rpx;
  height: 72rpx;
  background-color: #f5f7fa;
  border-radius: 12rpx;
  text-align: center;
  padding: 0 16rpx;
}

.price-separator {
  margin: 0 20rpx;
  font-size: 28rpx;
  color: #999;
}

.price-unit {
  margin-left: 16rpx;
  font-size: 28rpx;
  color: #666;
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}

.tag-item {
  padding: 10rpx 24rpx;
  border-radius: 28rpx;
  font-size: 26rpx;
  color: #666;
  background-color: #f5f7fa;
  border: 1rpx solid #e8e8e8;
}

.form-textarea {
  width: 100%;
  height: 160rpx;
  font-size: 28rpx;
  color: #333;
  line-height: 1.6;
}

.submit-tip {
  padding: 0 16rpx;
  margin-bottom: 32rpx;
}

.submit-tip text {
  font-size: 24rpx;
  color: #81c784;
  line-height: 1.6;
}

.submit-btn {
  margin: 0 16rpx;
  height: 88rpx;
  line-height: 88rpx;
  background: linear-gradient(135deg, #66bb6a 0%, #43a047 100%);
  color: #ffffff;
  font-size: 32rpx;
  font-weight: 600;
  border-radius: 44rpx;
  border: none;
}
</style>
