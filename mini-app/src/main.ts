import { createSSRApp } from 'vue'
import { createPinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import uviewPlus, { setConfig } from 'uview-plus'
import App from './App.vue'

/**
 * 判断当前运行环境是否为微信开发者工具（devtools）。
 * 真机（ios/android）和 H5 环境下返回 false。
 */
function isDevTools(): boolean {
  if (typeof uni === 'undefined') return false
  try {
    return uni.getSystemInfoSync().platform === 'devtools'
  } catch {
    return false
  }
}

/**
 * 微信小程序开发者工具模拟器的部分原生 API（如 getLocation、getNetworkType）
 * 经常超时并抛红框，且不影响功能。为彻底消除此类 timeout 报错，在 devtools
 * 环境下将相关 API 替换为立即返回默认值的 mock。
 * 真机（ios/android）不受影响，仍会正常调用原生 API。
 */
function patchDevToolsAPIs() {
  if (!isDevTools()) return

  // 通用成功回调触发器
  const invoke = (options: any, res: any) => {
    if (typeof options?.success === 'function') {
      try {
        options.success(res)
      } catch {
        /* ignore */
      }
    }
    if (typeof options?.complete === 'function') {
      try {
        options.complete(res)
      } catch {
        /* ignore */
      }
    }
    return Promise.resolve(res)
  }

  const targets: any[] = []
  if (typeof uni !== 'undefined') targets.push(uni)
  if (typeof wx !== 'undefined') targets.push(wx)

  for (const target of targets) {
    if (!target) continue

    // mock getLocation
    if (target.getLocation) {
      try {
        target.getLocation = function (options: any) {
          return invoke(options, {
            latitude: 23.0833,
            longitude: 114.4167,
            speed: 0,
            accuracy: 65,
            altitude: 0,
            verticalAccuracy: 0,
            horizontalAccuracy: 65,
            errMsg: 'getLocation:ok',
          })
        }
      } catch {
        /* ignore */
      }
    }

    // mock getNetworkType，避免部分框架/库调用时超时
    if (target.getNetworkType) {
      try {
        target.getNetworkType = function (options: any) {
          return invoke(options, {
            networkType: 'wifi',
            signalStrength: 100,
            errMsg: 'getNetworkType:ok',
          })
        }
      } catch {
        /* ignore */
      }
    }
  }
}

patchDevToolsAPIs()

/**
 * 将 console.error 参数统一转换为字符串，尽量保留 Error 的 message 和 stack。
 */
function argsToText(args: any[]): string {
  try {
    return args
      .map((arg) => {
        if (arg instanceof Error) {
          return `${arg.message || ''}\n${arg.stack || ''}`
        }
        if (typeof arg === 'object' && arg !== null) {
          try {
            return JSON.stringify(arg)
          } catch {
            return String(arg)
          }
        }
        return String(arg)
      })
      .join(' ')
  } catch {
    return ''
  }
}

/**
 * 判断一段错误文本是否为微信开发者工具（devtools）内部的无业务影响噪音。
 * 常见形态：SystemError timeout、appServiceSDKScriptError timeout、
 * WAServiceMainContext 内部 timeout、backgroundfetch 异常、webapi_getwxaasyncsecinfo、
 * operateWXData 受限、真机调试文件系统错误等。
 */
function isDevToolsNoise(text: string): boolean {
  if (!text) return false
  const lower = text.toLowerCase()

  // 1. 微信底层运行时错误（无业务堆栈）：timeout、SystemError、WAServiceMainContext、
  //    appServiceSDKScriptError 等，均属于开发者工具内部噪音
  const hasTimeout = lower.includes('timeout') || lower.includes('timed out')
  const hasWechatStack =
    lower.includes('waservicemaincontext') || lower.includes('appservicesdkscripterror')
  const isInternalTimeout = hasTimeout && hasWechatStack
  const isWechatInternalError =
    lower.includes('waservicemaincontext') || lower.includes('appservicesdkscripterror')

  // 2. backgroundfetch / privacy 相关
  const hasBackgroundFetch = lower.includes('backgroundfetch')

  // 3. 微信小程序安全/隐私 API 在游客模式/测试号下失败
  const hasSecInfoError = lower.includes('webapi_getwxaasyncsecinfo')

  // 4. wx.operateWXData 在游客模式下 scope 受限
  const hasOperateWXDataError =
    lower.includes('operatewxdata') && lower.includes('invalid scope')

  // 5. 广告/托管相关内部错误
  const hasAdError = lower.includes('recovertuoguanoptimizead')

  // 6. 真机调试时微信开发者工具内部文件系统错误
  const hasFileSystemNoise =
    lower.includes('not node js file system') ||
    (lower.includes('no such file or directory') && lower.includes('wxfile://')) ||
    lower.includes('better_log_persist.log') ||
    lower.includes('miniprogramlog/log')

  return (
    isInternalTimeout ||
    isWechatInternalError ||
    hasBackgroundFetch ||
    hasSecInfoError ||
    hasOperateWXDataError ||
    hasAdError ||
    hasFileSystemNoise
  )
}

/**
 * 微信小程序开发者工具（devtools）偶尔会抛出无业务堆栈的内部错误（timeout、
 * secinfo、backgroundfetch、文件系统等），均不影响业务功能。为避免红框干扰开发，
 * 在 devtools 环境下对 console.error 和全局 onError 做过滤，仅屏蔽这类已知的、
 * 无业务影响的噪音。其他业务错误仍然正常输出。真机环境不做此过滤。
 */
function suppressDevToolsNoise() {
  if (!isDevTools()) return

  const originalError = console.error
  console.error = function (...args: any[]) {
    try {
      if (args.length > 0) {
        const text = argsToText(args)
        if (isDevToolsNoise(text)) {
          return
        }
      }
    } catch {
      /* ignore */
    }
    originalError.apply(console, args)
  }

  // 同步屏蔽 uni.onError / wx.onError 中的同类噪音，减少弹窗
  const targets: any[] = []
  if (typeof uni !== 'undefined') targets.push(uni)
  if (typeof wx !== 'undefined') targets.push(wx)

  for (const target of targets) {
    if (target?.onError) {
      try {
        target.onError((err: string | Error) => {
          const text = err instanceof Error ? `${err.message}\n${err.stack || ''}` : String(err)
          if (isDevToolsNoise(text)) {
            return
          }
          console.error(err)
        })
      } catch {
        /* ignore */
      }
    }
  }
}

suppressDevToolsNoise()

export function createApp() {
  const app = createSSRApp(App)
  const pinia = createPinia()
  pinia.use(piniaPluginPersistedstate)

  // 微信开发者工具的内部错误（timeout、secinfo 等）会被 Vue 的 errorHandler 再次打印，
  // 在 devtools 环境下再次过滤，避免红框干扰开发。
  if (isDevTools()) {
    app.config.errorHandler = (err: unknown) => {
      const text = err instanceof Error ? `${err.message}\n${err.stack || ''}` : String(err)
      if (isDevToolsNoise(text)) {
        return
      }
      console.error(err)
    }
    app.config.warnHandler = (msg: string) => {
      if (isDevToolsNoise(msg)) {
        return
      }
      console.warn(msg)
    }
  }

  // 先初始化 uview-plus 配色与 props，避免微信小程序主题系统读取到空值
  setConfig({
    color: {
      primary: '#4CAF50',
      info: '#909399',
      success: '#5ac725',
      warning: '#f9ae3d',
      error: '#f56c6c',
      mainColor: '#303133',
      contentColor: '#606266',
      tipsColor: '#909399',
      lightColor: '#c0c4cc',
      borderColor: '#e4e7ed',
      bgColor: '#f3f4f6',
    },
  })

  app.use(pinia)
  app.use(uviewPlus)

  // 再次确保 uni.$u 配色对象存在，防止部分组件在异步初始化时读到 null
  const DEFAULT_COLORS = {
    primary: '#4CAF50',
    info: '#909399',
    success: '#5ac725',
    warning: '#f9ae3d',
    error: '#f56c6c',
    mainColor: '#303133',
    contentColor: '#606266',
    tipsColor: '#909399',
    lightColor: '#c0c4cc',
    borderColor: '#e4e7ed',
    bgColor: '#f3f4f6',
  }

  if (typeof uni !== 'undefined') {
    if (!uni.$u) {
      uni.$u = {} as any
    }
    if (!uni.$u.color) {
      uni.$u.color = { ...DEFAULT_COLORS }
    } else {
      uni.$u.color = {
        ...DEFAULT_COLORS,
        ...uni.$u.color,
      }
    }
  }

  return {
    app,
    pinia,
  }
}
