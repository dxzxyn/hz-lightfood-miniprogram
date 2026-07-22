const MINIO_PUBLIC_URL = import.meta.env.VITE_MINIO_PUBLIC_URL || 'http://192.168.2.104:9002'

/**
 * 规范化图片 URL：将旧数据中的 localhost:9002 或历史局域网 IP:9002 替换为当前配置的 MinIO 公网地址
 * 解决真机调试时无法访问 localhost / 旧 IP 的问题
 */
export function normalizeImageUrl(url?: string): string {
  if (!url) return ''
  // 替换所有指向 MinIO 的地址（localhost 或任意局域网 IP + 9002 端口）
  return url.replace(/http:\/\/[^/]+:9002/, MINIO_PUBLIC_URL)
}

/**
 * 规范化图片 URL 数组
 */
export function normalizeImageUrls(urls?: string[]): string[] {
  if (!urls || !urls.length) return []
  return urls.map((url) => normalizeImageUrl(url))
}
