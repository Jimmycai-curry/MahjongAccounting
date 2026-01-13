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
   * 转换玩家头像为临时链接
   * 云存储的 fileID 需要转换为临时URL才能被显示
   * @param players 玩家列表
   * @returns 转换后的玩家列表
   */
  async convertPlayerAvatars(players: any[]) {
    // 收集所有需要转换的云存储 fileID（排除无效路径）
    const fileIds = players
      .map(p => p.avatar)
      .filter(avatar => {
        // 排除：空值、非云存储路径、无效的默认头像路径
        if (!avatar || !avatar.startsWith('cloud://')) {
          return false
        }
        // 排除旧版本的无效默认头像
        if (avatar === 'cloud://default-avatar.png') {
          console.warn('⚠️ 发现无效的默认头像路径，将使用本地默认头像')
          return false
        }
        return true
      })
    
    // 如果没有有效的云存储头像，直接返回（使用默认头像）
    if (fileIds.length === 0) {
      console.log('📸 没有需要转换的云存储头像')
      return players.map(player => ({
        ...player,
        // 处理无效的云存储路径
        avatar: player.avatar && player.avatar.startsWith('cloud://') && player.avatar !== 'cloud://default-avatar.png'
          ? player.avatar
          : '/static/logo.png'
      }))
    }

    try {
      console.log('📸 开始转换头像', { count: fileIds.length })
      
      // 批量获取临时链接
      const res = await wx.cloud.getTempFileURL({
        fileList: fileIds
      })

      console.log('✅ 头像转换成功', res)

      // 创建 fileID 到临时URL的映射
      const urlMap: { [key: string]: string } = {}
      res.fileList.forEach((item: any) => {
        if (item.tempFileURL) {
          urlMap[item.fileID] = item.tempFileURL
        } else {
          console.warn('⚠️ 转换失败:', item.fileID, item.errMsg)
        }
      })

      // 替换玩家头像
      return players.map(player => {
        // 处理无效的默认头像路径
        if (player.avatar === 'cloud://default-avatar.png' || !player.avatar) {
          return {
            ...player,
            avatar: '/static/logo.png'
          }
        }
        
        // 如果是云存储路径且转换成功，使用临时URL；否则使用默认头像
        if (player.avatar.startsWith('cloud://')) {
          return {
            ...player,
            avatar: urlMap[player.avatar] || '/static/logo.png'
          }
        }
        
        // 本地路径直接使用
        return {
          ...player,
          avatar: player.avatar
        }
      })
    } catch (err) {
      console.error('❌ 转换头像链接失败:', err)
      // 转换失败时使用默认头像
      return players.map(player => ({
        ...player,
        avatar: player.avatar && !player.avatar.startsWith('cloud://') 
          ? player.avatar 
          : '/static/logo.png'
      }))
    }
  },

  /**
   * 计算每个玩家的详细统计数据
   * @param gameLog 游戏日志
   * @returns 每个玩家的统计数据
   */
  calculatePlayerStats(gameLog: any[]) {
    const stats: { [key: string]: any } = {}

    gameLog.forEach((log: any) => {
      const actorId = log.actorId
      if (!stats[actorId]) {
        stats[actorId] = {
          selfWin: 0,      // 自摸次数
          catchWin: 0,      // 接炮次数
          lose: 0          // 点炮次数
        }
      }

      if (log.type === 'win') {
        // 胡牌：判断是自摸还是接炮
        if (log.winType === '自摸') {
          stats[actorId].selfWin += 1
        } else if (log.winType === '接炮') {
          stats[actorId].catchWin += 1
          // 记录放炮玩家
          const loserId = log.loserId
          if (loserId && !stats[loserId]) {
            stats[loserId] = { selfWin: 0, catchWin: 0, lose: 0 }
          }
          if (loserId && stats[loserId]) {
            stats[loserId].lose += 1
          }
        }
      }
    })

    return stats
  },

  /**
   * 生命周期：页面加载
   */
  async onLoad() {
    console.log('📄 结算页面加载')

    // 从本地存储加载最终玩家数据
    const finalPlayers = wx.getStorageSync('finalPlayers')
    const finalGameLog = wx.getStorageSync('finalGameLog') || []
    
    console.log('📦 从本地存储读取数据', {
      playersCount: finalPlayers?.length || 0,
      logCount: finalGameLog?.length || 0
    })
    
    if (finalPlayers && finalPlayers.length > 0) {
      // 1. 转换玩家头像（云存储 fileID 转临时 URL）
      const playersWithTempAvatar = await this.convertPlayerAvatars(finalPlayers)
      
      // 2. 计算每个玩家的详细统计
      const playerStats = this.calculatePlayerStats(finalGameLog)
      
      // 3. 将统计数据合并到玩家数据中，并确保字段名一致
      const playersWithStats = playersWithTempAvatar.map((player: any) => ({
        ...player,
        // 兼容 name 和 nickname 两种字段名
        nickname: player.nickname || player.name || '玩家',
        name: player.name || player.nickname || '玩家',
        // 添加统计数据
        stats: playerStats[player.id] || { selfWin: 0, catchWin: 0, lose: 0 }
      }))
      
      // 4. 按分数降序排序
      const sortedPlayers = [...playersWithStats].sort((a: any, b: any) => b.score - a.score)

      this.setData({
        players: playersWithStats as any,
        sortedPlayers: sortedPlayers as any
      })

      console.log('✅ 加载玩家数据成功', {
        playersCount: sortedPlayers.length,
        topPlayer: sortedPlayers[0]?.nickname,
        topScore: sortedPlayers[0]?.score,
        avatars: sortedPlayers.map((p: any) => p.avatar)
      })
      
    } else {
      console.error('❌ 没有找到玩家数据', {
        finalPlayers,
        finalGameLog
      })
      
      wx.showModal({
        title: '数据加载失败',
        content: '未找到游戏数据，可能是页面刷新或数据丢失',
        showCancel: false,
        confirmText: '返回首页',
        success: () => {
          wx.reLaunch({ url: '/pages/index/index' })
        }
      })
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