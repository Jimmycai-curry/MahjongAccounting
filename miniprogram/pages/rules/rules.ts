// 规则设置页面
// 功能：设置底分和番型分值，创建房间并开始游戏

import cloudService from '../../utils/cloud'
import store from '../../store/index'

Page({
  /**
   * 页面数据
   */
  data: {
    baseScore: 1,  // 底分，默认 1 分
    handTypes: [   // 19 种番型配置（按常用度排序）
      { name: '平胡', score: 1 },
      { name: '抢杠胡', score: 2 },
      { name: '杠上开花', score: 2 },
      { name: '碰碰胡', score: 2 },
      { name: '混一色', score: 2 },
      { name: '七小对', score: 4 },
      { name: '清一色', score: 4 },
      { name: '豪华七对', score: 6 },
      { name: '混幺九', score: 6 },
      { name: '小三元', score: 8 },
      { name: '小四喜', score: 8 },
      { name: '清幺九', score: 10 },
      { name: '字一色', score: 10 },
      { name: '大三元', score: 12 },
      { name: '大四喜', score: 12 },
      { name: '十三幺', score: 14 },
      { name: '天胡', score: 14 },
      { name: '地胡', score: 14 },
      { name: '十八罗汉', score: 14 }
    ]
  },

  /**
   * 底分输入处理
   */
  onBaseScoreInput(e: any) {
    const value = parseInt(e.detail.value) || 0
    this.setData({
      baseScore: value
    })
  },

  /**
   * 番型分值输入处理
   */
  onScoreInput(e: any) {
    const index = e.currentTarget.dataset.index
    const value = parseInt(e.detail.value) || 0
    
    // 更新指定番型的分值
    this.setData({
      [`handTypes[${index}].score`]: value
    })
  },

  /**
   * 开始游戏（创建房间）
   */
  async startGame() {
    // 1. 验证底分必须大于 0
    if (this.data.baseScore <= 0) {
      wx.showToast({
        title: '底分必须大于0',
        icon: 'none'
      })
      return
    }

    // 2. 检查登录状态（关键修复：防止用户登录未完成就创建房间）
    if (!store.isLoggedIn || !store.getUserInfo()) {
      console.warn('⚠️ 用户未登录，等待登录完成...')
      wx.showLoading({ title: '正在登录...' })
      
      // 等待登录完成（最多等待 5 秒）
      const maxWaitTime = 5000  // 5秒超时
      const startTime = Date.now()
      
      while (!store.isLoggedIn && (Date.now() - startTime < maxWaitTime)) {
        // 每 200ms 检查一次登录状态
        await new Promise(resolve => setTimeout(resolve, 200))
      }
      
      wx.hideLoading()
      
      // 如果还是没有登录成功，提示用户
      if (!store.isLoggedIn) {
        wx.showModal({
          title: '登录超时',
          content: '网络连接较慢，请检查网络后重试',
          showCancel: false
        })
        return
      }
      
      console.log('✅ 登录完成，继续创建房间')
    }

    // 3. 构建游戏规则对象
    const gameRules = {
      baseScore: this.data.baseScore,
      handTypes: this.data.handTypes
    }

    try {
      // 4. 显示加载提示
      wx.showLoading({ title: '创建房间中...' })

      // 5. 调用云函数创建房间
      const result = await cloudService.call('room-create', { rules: gameRules })
      
      wx.hideLoading()

      // 6. 检查返回结果（修复：room-create 返回的是 room，不是 roomInfo）
      if (result && result.room) {
        console.log('✅ 房间创建成功:', result.room)

        // 7. 保存房间信息到全局状态
        store.setRoomInfo(result.room)

        // 8. 【移除】不再需要保存规则到本地存储，因为规则已保存在房间数据中
        // 这样可以确保所有玩家（创建者和加入者）都从同一数据源读取规则

        // 9. 跳转到游戏页面（携带 showShare 参数，自动弹出分享弹窗）
        wx.redirectTo({
          url: '/pages/game/game?showShare=true'
        })
      } else {
        throw new Error('创建房间返回数据异常')
      }

    } catch (err: any) {
      wx.hideLoading()
      console.error('❌ 创建房间失败:', err)
      wx.showToast({
        title: err.message || '创建房间失败',
        icon: 'none',
        duration: 2000
      })
    }
  },

  /**
   * 生命周期：页面加载
   */
  onLoad() {
    console.log('📄 规则设置页面加载')
  },

  /**
   * 生命周期：页面显示
   */
  onShow() {
    console.log('👀 规则设置页面显示')
  }
})

