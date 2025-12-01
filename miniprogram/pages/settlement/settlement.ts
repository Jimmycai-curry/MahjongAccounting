// 结算页面
// 功能：显示最终排名和分数，提供再开一局或返回首页选项

Page({
  /**
   * 页面数据
   */
  data: {
    players: [] as any[],        // 玩家列表
    sortedPlayers: [] as any[],  // 按分数排序的玩家列表
  },

  /**
   * 生命周期：页面加载
   */
  onLoad() {
    console.log('📄 结算页面加载')

    // 从本地存储加载最终玩家数据
    const finalPlayers = wx.getStorageSync('finalPlayers')
    
    if (finalPlayers && finalPlayers.length > 0) {
      // 按分数降序排序
      const sortedPlayers = [...finalPlayers].sort((a: any, b: any) => b.score - a.score)

      this.setData({
        players: finalPlayers,
        sortedPlayers
      })

      console.log('✅ 加载玩家数据:', sortedPlayers)
    } else {
      console.warn('⚠️ 没有找到玩家数据')
      wx.showToast({
        title: '数据加载失败',
        icon: 'none'
      })
      // 延迟跳转回首页
      setTimeout(() => {
        wx.reLaunch({ url: '/pages/index/index' })
      }, 1500)
    }
  },

  /**
   * 再开一局
   * 保留规则，返回规则设置页
   */
  playAgain() {
    console.log('🎮 再开一局')

    // 清除游戏数据（但保留规则）
    wx.removeStorageSync('finalPlayers')
    wx.removeStorageSync('finalGameLog')

    // 跳转到规则设置页（游戏规则会从 gameRules 中读取）
    wx.redirectTo({
      url: '/pages/rules/rules'
    })
  },

  /**
   * 返回首页
   * 清除所有游戏数据
   */
  backToHome() {
    console.log('🏠 返回首页')

    // 清除所有游戏数据
    wx.removeStorageSync('finalPlayers')
    wx.removeStorageSync('finalGameLog')

    // 使用 reLaunch 重新启动到首页（清除页面栈）
    wx.reLaunch({
      url: '/pages/index/index'
    })
  }
})





