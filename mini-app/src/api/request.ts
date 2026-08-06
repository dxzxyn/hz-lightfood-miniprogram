import { API_BASE_URL } from '@/config'

/** 请求配置 */
interface RequestOptions {
  url: string
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'
  data?: Record<string, any>
  params?: Record<string, any>
  header?: Record<string, string>
  showError?: boolean
}

/** 通用响应结构 */
interface ApiResponse<T = any> {
  data: T
  statusCode: number
  header: Record<string, string>
}

/** 判断当前是否运行在微信开发者工具模拟器中 */
function isDevTools(): boolean {
  try {
    const platform = typeof uni !== 'undefined' ? uni.getSystemInfoSync().platform : 'unknown'
    console.warn('[request] current platform:', platform)
    return platform === 'devtools'
  } catch {
    return false
  }
}

/** 构造完整 URL */
function buildUrl(url: string, params?: Record<string, any>): string {
  const fullUrl = url.startsWith('http') ? url : `${API_BASE_URL}${url}`
  if (!params || Object.keys(params).length === 0) {
    return fullUrl
  }

  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => {
      if (Array.isArray(value)) {
        return `${encodeURIComponent(key)}=${encodeURIComponent(value.join(','))}`
      }
      return `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`
    })
    .join('&')

  return query ? `${fullUrl}?${query}` : fullUrl
}

/** 将 uni.request 失败信息转换为用户友好提示 */
function formatFailMessage(err: any): string {
  const rawMsg = err?.errMsg || ''
  if (rawMsg.includes('timeout') || rawMsg.includes('超时')) {
    return '请求超时，请检查网络或后端服务'
  }
  if (rawMsg.includes('fail') || rawMsg.includes('connection')) {
    return '无法连接服务器，请检查 IP/端口或防火墙'
  }
  return rawMsg || '网络请求失败'
}

/** 内部请求实现，支持一次 devtools localhost 回退 */
function doRequest<T = any>(options: RequestOptions, retryCount = 0): Promise<T> {
  const { url, method = 'GET', data, params, header = {}, showError = true } = options
  const fullUrl = buildUrl(url, params)

  console.warn('[request] doRequest:', method, fullUrl, 'retryCount:', retryCount)

  return new Promise((resolve, reject) => {
    uni.request({
      url: fullUrl,
      method,
      data,
      timeout: 15000,
      header: {
        'Content-Type': 'application/json',
        ...header,
      },
      success: (res: ApiResponse<T>) => {
        const statusCode = res.statusCode || 200
        if (statusCode >= 200 && statusCode < 300) {
          resolve(res.data)
        } else {
          const message = (res.data as any)?.message || `请求失败：${statusCode}`
          if (showError) {
            uni.showToast({ title: message, icon: 'none' })
          }
          reject(new Error(message))
        }
      },
      fail: (err) => {
        const rawMsg = err?.errMsg || ''
        console.error('[request] fail:', fullUrl, rawMsg, err)

        // 真机调试阶段临时禁用 devtools localhost 回退，避免误判导致请求发往手机 localhost
        // 如需恢复，取消下面这段注释即可
        // const shouldFallback =
        //   retryCount === 0 &&
        //   isDevTools() &&
        //   !fullUrl.startsWith('http://localhost') &&
        //   !fullUrl.startsWith('http://127.0.0.1') &&
        //   (rawMsg.includes('fail') || rawMsg.includes('timeout') || rawMsg.includes('超时'))
        //
        // if (shouldFallback) {
        //   const localUrl = fullUrl.replace(/^https?:\/\/[^/]+/, 'http://localhost:3001')
        //   console.warn(`[devtools 网络回退] LAN 请求失败，尝试本地地址：${localUrl}`)
        //   doRequest<T>({ ...options, url: localUrl, params: undefined, showError: false }, retryCount + 1)
        //     .then(resolve)
        //     .catch(() => {
        //       const message = formatFailMessage(err)
        //       if (showError) { uni.showToast({ title: message, icon: 'none' }) }
        //       reject(new Error(message))
        //     })
        //   return
        // }

        const message = formatFailMessage(err)
        if (showError) {
          uni.showToast({ title: message, icon: 'none' })
        }
        reject(new Error(message))
      },
    })
  })
}

/** 通用请求封装 */
export function request<T = any>(options: RequestOptions): Promise<T> {
  return doRequest<T>(options)
}

/** GET 请求 */
export function get<T = any>(
  url: string,
  params?: Record<string, any>,
  options?: Partial<RequestOptions>
): Promise<T> {
  return request<T>({ url, method: 'GET', params, ...options })
}

/** POST 请求 */
export function post<T = any>(
  url: string,
  data?: Record<string, any>,
  options?: Partial<RequestOptions>
): Promise<T> {
  return request<T>({ url, method: 'POST', data, ...options })
}

/** PUT 请求 */
export function put<T = any>(
  url: string,
  data?: Record<string, any>,
  options?: Partial<RequestOptions>
): Promise<T> {
  return request<T>({ url, method: 'PUT', data, ...options })
}

/** DELETE 请求 */
export function del<T = any>(
  url: string,
  data?: Record<string, any>,
  options?: Partial<RequestOptions>
): Promise<T> {
  return request<T>({ url, method: 'DELETE', data, ...options })
}

/** PATCH 请求 */
export function patch<T = any>(
  url: string,
  data?: Record<string, any>,
  options?: Partial<RequestOptions>
): Promise<T> {
  return request<T>({ url, method: 'PATCH', data, ...options })
}
