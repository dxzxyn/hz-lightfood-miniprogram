// 全局配置

/**
 * API 基地址
 *
 * 微信小程序运行在微信 Runtime 中，`localhost` 指向的是手机/模拟器自身，
 * 无法访问开发电脑上的后端。开发阶段请改为开发电脑的内网 IP，例如：
 *   http://10.200.150.197:3001
 *
 * 可通过环境变量 VITE_API_BASE_URL 覆盖，默认保持 localhost（H5 / 浏览器调试可用）。
 */
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001').trim()

/** 默认分页大小 */
export const DEFAULT_PAGE_SIZE = 10

/** 区域选项 */
export const DISTRICT_OPTIONS = [
  { label: '全部区域', value: '' },
  { label: '惠城区', value: '惠城区' },
  { label: '惠阳区', value: '惠阳区' },
  { label: '大亚湾区', value: '大亚湾区' },
  { label: '仲恺区', value: '仲恺区' },
  { label: '博罗县', value: '博罗县' },
]

/** 餐厅类型选项 */
export const TYPE_OPTIONS = [
  { label: '全部类型', value: '' },
  { label: '能量轻食', value: '能量轻食' },
  { label: '轻食沙拉', value: '轻食沙拉' },
  { label: '中式热轻食', value: '中式热轻食' },
  { label: '咖啡+轻食', value: '咖啡+轻食' },
  { label: '烘焙轻食', value: '烘焙轻食' },
]

/** 健康标签选项 */
export const HEALTH_TAG_OPTIONS = [
  { label: '低热量', value: '低热量', color: '#4CAF50', bgColor: '#E8F5E9' },
  { label: '高蛋白', value: '高蛋白', color: '#2196F3', bgColor: '#E3F2FD' },
  { label: '高纤维', value: '高纤维', color: '#FF9800', bgColor: '#FFF3E0' },
  { label: '低碳水', value: '低碳水', color: '#9C27B0', bgColor: '#F3E5F5' },
  { label: '低脂', value: '低脂', color: '#00BCD4', bgColor: '#E0F7FA' },
  { label: '无麸质', value: '无麸质', color: '#795548', bgColor: '#EFEBE9' },
  { label: '素食', value: '素食', color: '#8BC34A', bgColor: '#F1F8E9' },
  { label: '控糖', value: '控糖', color: '#FF5722', bgColor: '#FBE9E7' },
]

/** 排序选项 */
export const SORT_OPTIONS = [
  { label: '距离最近', value: 'distance:asc' },
  { label: '最新入驻', value: 'createdAt:desc' },
  { label: '健康分最高', value: 'healthScore:desc' },
  { label: '评分最高', value: 'rating:desc' },
  { label: '价格最低', value: 'priceMin:asc' },
]

/** 默认用户定位（惠州市中心，定位失败时作为兜底） */
export const DEFAULT_LOCATION = {
  lat: 23.08,
  lng: 114.41,
}

/** 收藏类型配置 */
export const FAVORITE_CONFIG = {
  treasure: { label: '宝藏之家', color: '#FF6B6B', icon: 'star-fill' },
  pass: { label: 'Pass', color: '#999999', icon: 'close-circle' },
  want: { label: '想试试', color: '#4CAF50', icon: 'heart' },
}

/** 食记评分配置 */
export const RATING_CONFIG = {
  amazing: { label: '惊艳之作', color: '#FF6B6B', icon: 'fire', desc: '会无限回购的封神之作' },
  worth_trying: { label: '值得一试', color: '#4CAF50', icon: 'thumb-up', desc: '整体不错，值得专门跑一趟' },
  average: { label: '中规中矩', color: '#909399', icon: 'minus-circle', desc: '不出错，但也没太多记忆点' },
  avoid: { label: '避雷勿入', color: '#f56c6c', icon: 'close-circle', desc: '踩雷了，帮大家避坑' },
}

export type RatingKey = keyof typeof RATING_CONFIG
