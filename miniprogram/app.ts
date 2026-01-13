// app.ts
// 导入全局状态管理
import store from './store/index'

// 全局数据接口定义
// 注意：用户信息和房间信息已迁移到 store 统一管理，不再使用 globalData
interface IAppOption {
  globalData: {
    cloudEnvId: string       // 云开发环境 ID
  }
  autoLogin: () => Promise<void>  // 自动登录方法
}

App<IAppOption>({
  globalData: {
    // 云开发环境 ID（已配置）
    // 环境名称：cloud1-0geroyqk781b1e71
    cloudEnvId: 'cloud1-0geroyqk781b1e71' 
  },
  
  onLaunch() {
    console.log('🚀 小程序启动')
    
    // ==================== 初始化云开发 ====================
    if (wx.cloud) {
      wx.cloud.init({
        env: this.globalData.cloudEnvId,
        traceUser: true,  // 记录用户访问记录，用于分析
      })
      console.log('✅ 云开发初始化成功，环境ID:', this.globalData.cloudEnvId)
    } else {
      console.error('❌ 当前微信版本不支持云开发，请更新微信版本')
      wx.showModal({
        title: '提示',
        content: '当前微信版本过低，无法使用该小程序',
        showCancel: false
      })
    }
    
  // ==================== 自动登录 ====================
  this.autoLogin()
    
    // 展示本地存储能力（用于调试）
    const logs = wx.getStorageSync('logs') || []
    logs.unshift(Date.now())
    wx.setStorageSync('logs', logs)
  },

  
  /**
   * 自动登录
   * 云开发模式下，无需手动调用 wx.login，云函数会自动获取 openid
   */
  async autoLogin() {
    try {
      // 检查是否已有缓存的用户信息
      const cachedUserInfo = wx.getStorageSync('userInfo')
      if (cachedUserInfo) {
        // 统一使用 store 作为唯一数据源
        store.setUserInfo(cachedUserInfo)
        console.log('✅ 从缓存加载用户信息:', cachedUserInfo.nickname)
        
        // 验证 store 状态一致性（开发环境检查）
        if (!store.isLoggedIn) {
          console.error('❌ 状态不一致：从缓存加载后应该处于登录状态')
        }
        if (store.getUserInfo() === null) {
          console.error('❌ 状态不一致：用户信息不应为空')
        }
      }
      
      // 调用云函数进行登录
      console.log('📡 调用云函数登录...')
      const res = await wx.cloud.callFunction({
        name: 'user-login',
        data: {}
      })
      
      if (res.result && (res.result as any).success) {
        const userInfo = (res.result as any).data.userInfo
        
        // 统一使用 store 作为唯一数据源
        store.setUserInfo(userInfo)
        wx.setStorageSync('userInfo', userInfo)
        console.log('✅ 自动登录成功:', userInfo.nickname)
        
        // 验证 store 状态一致性（开发环境检查）
        if (!store.isLoggedIn) {
          console.error('❌ 状态不一致：登录成功后应该处于登录状态')
        }
        if (store.getUserInfo()?.openid !== userInfo.openid) {
          console.error('❌ 状态不一致：store 中的 openid 应该与登录返回的一致', {
            storeOpenid: store.getUserInfo()?.openid,
            loginOpenid: userInfo.openid
          })
        }
      } else {
        console.warn('⚠️ 登录失败:', res.result)
      }
    } catch (err: any) {
      console.error('❌ 自动登录失败:', err)
      
      // 显示友好的错误提示
      const errorMsg = err.errMsg || err.message || '网络连接失败'
      
      // 如果是网络错误，给予用户提示和重试选项
      if (errorMsg.includes('网络') || errorMsg.includes('network') || errorMsg.includes('timeout')) {
        wx.showModal({
          title: '登录失败',
          content: '网络连接失败，是否重新尝试登录？',
          confirmText: '重试',
          cancelText: '稍后',
          success: (res) => {
            if (res.confirm) {
              // 用户选择重试，再次调用登录
              this.autoLogin()
            }
          }
        })
      } else {
        // 其他错误只在控制台记录，不阻塞应用启动
        console.warn('⚠️ 登录失败，将在后续需要时引导用户登录')
      }
    }
  },
})