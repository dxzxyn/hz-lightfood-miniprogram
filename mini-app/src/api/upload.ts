import { API_BASE_URL } from '@/config'

/** 上传单张图片到 MinIO
 * @param filePath 本地临时文件路径
 * @param prefix 文件在 bucket 中的目录前缀，默认 food-logs
 */
export function uploadImage(filePath: string, prefix = 'food-logs'): Promise<{ url: string }> {
  let url = `${API_BASE_URL}/api/upload`
  if (prefix) {
    url += `?prefix=${encodeURIComponent(prefix)}`
  }

  return new Promise((resolve, reject) => {
    uni.uploadFile({
      url,
      filePath,
      name: 'file',
      timeout: 30000,
      success: (res) => {
        try {
          const data = JSON.parse(res.data)
          if (data.code === 0) {
            resolve(data.data)
          }
          else {
            uni.showToast({ title: data.message || '上传失败', icon: 'none' })
            reject(new Error(data.message || '上传失败'))
          }
        }
        catch {
          reject(new Error('上传响应解析失败'))
        }
      },
      fail: (err) => {
        const rawMsg = err?.errMsg || ''
        const message = rawMsg.includes('timeout') || rawMsg.includes('超时')
          ? '图片上传超时，请重试'
          : rawMsg || '图片上传失败'
        uni.showToast({ title: message, icon: 'none' })
        reject(new Error(message))
      },
    })
  })
}
