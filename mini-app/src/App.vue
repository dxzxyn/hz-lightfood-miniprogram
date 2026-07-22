<script setup lang="ts">
import { onLaunch, onShow, onHide } from '@dcloudio/uni-app'
import { ensureWeappLogin } from '@/utils/user'

onLaunch(() => {
  console.log('App Launch')
  // 启动时自动执行微信静默登录，已有登录态则直接复用
  ensureWeappLogin().catch((err) => {
    console.warn('自动登录失败:', err.message)
  })
})

onShow(() => {
  console.log('App Show')
})

onHide(() => {
  console.log('App Hide')
})
</script>

<style lang="scss">
/* 引入 uview-plus 基础样式 */
@import 'uview-plus/index.scss';

/* 显式设置页面背景色，避免微信小程序在页面切换时因主题色读取异常而报错 */
page,
uni-page-body {
  background-color: #f5f5f5;
}
</style>
