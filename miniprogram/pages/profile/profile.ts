// 个人中心页面
// 功能：显示用户信息、统计数据、快捷菜单

import store from '../../store/index'
import cloudService from '../../utils/cloud'

Page({
  /**
   * 页面数据
   */
  data: {
    userInfo: {} as any,  // 用户信息
    stats: {              // 统计数据
      totalGames: 0,      // 总场次
      winRate: '0%',      // 胜率
      totalScore: 0,      // 总得分
      maxWinScore: 0      // 最高分
    }
  },

  /**
   * 生命周期：页面加载
   */
  onLoad() {
    console.log('📄 个人中心页面加载')
    
    // 检查是否已解锁高级统计
    const advancedStatsUnlocked = wx.getStorageSync('advancedStatsUnlocked') || false
    this.setData({ advancedStatsUnlocked })
    
    this.loadUserInfo()
    this.loadUserStats()
  },

  /**
   * 生命周期：页面显示
   */
  onShow() {
    // 每次显示时刷新用户信息
    this.loadUserInfo()
  },

  /**
   * 加载用户信息
   */
  loadUserInfo() {
    const userInfo = store.getUserInfo()
    console.log('👤 用户信息:', userInfo)

    // 验证 store 状态一致性（开发环境检查）
    if ((userInfo !== null) !== store.isLoggedIn) {
      console.error('❌ 状态不一致：用户信息与登录状态不匹配', {
        userInfo,
        isLoggedIn: store.isLoggedIn,
        userInfoExists: userInfo !== null
      })
    }

    if (userInfo) {
      this.setData({
        userInfo
      })
    } else {
      console.warn('⚠️ 未找到用户信息')
      // 显示默认信息（使用 openid 字段，与云函数返回格式一致）
      this.setData({
        userInfo: {
          nickname: '麻将玩家',
          avatar: '/static/logo.png',
          openid: '未登录'
        }
      })
    }
  },

  /**
   * 加载用户统计数据
   * 调用云函数获取用户统计
   */
  async loadUserStats() {
    try {
      // 调用云函数获取用户统计
      const res = await cloudService.call('user-stats', {})

      // 使用云函数返回的真实数据
      const stats = {
        totalGames: res.totalGames || 0,
        winRate: res.winRate || '0%',
        totalScore: res.totalScore || 0,
        maxWinScore: res.maxWinScore || 0
      }

      this.setData({
        stats
      })

      console.log('📊 统计数据:', stats)
    } catch (err: any) {
      console.error('❌ 加载统计数据失败', err)
      // 失败时使用默认值，不影响页面展示
      this.setData({
        stats: {
          totalGames: 0,
          winRate: '0%',
          totalScore: 0,
          maxWinScore: 0
        }
      })
    }
  },

  /**
   * 前往历史记录
   */
  goToHistory() {
    console.log('🔄 跳转到历史记录')
    wx.navigateTo({
      url: '/pages/history/history'
    })
  },

  /**
   * 显示关于我们
   */
  showAbout() {
    wx.showModal({
      title: '关于我们',
      content: '麻将极速记分\n\n专为朋友间麻将局设计的极速计分器\n赢家一触即发，算分永不出错\n\nv1.0.0',
      showCancel: false,
      confirmText: '知道了'
    })
  }
})

