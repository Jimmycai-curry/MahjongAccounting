// 历史记录详情页面
// 功能：显示单条历史记录的详细信息

import cloudService from '../../utils/cloud'

Page({
  /**
   * 页面数据
   */
  data: {
    historyId: '',               // 历史记录ID
    historyData: {} as any,      // 历史记录数据
    sortedPlayers: [] as any[],  // 排序后的玩家列表
    gameLog: [] as any[],        // 游戏日志
    dateStr: '',                 // 格式化的日期
    durationStr: ''              // 格式化的时长
  },

  /**
   * 生命周期：页面加载
   */
  onLoad(options: any) {
    console.log('📄 历史记录详情页面加载', options)

    if (options.id) {
      this.setData({
        historyId: options.id
      })
      this.loadHistoryDetail()
    } else {
      wx.showToast({
        title: '缺少记录ID',
        icon: 'none'
      })
      setTimeout(() => {
        wx.navigateBack()
      }, 1500)
    }
  },

  /**
   * 加载历史记录详情
   */
  async loadHistoryDetail() {
    try {
      wx.showLoading({ title: '加载中...' })

      console.log('📡 加载历史记录详情', this.data.historyId)

      // 调用云函数获取详情
      const res = await cloudService.call('history-detail', {
        historyId: this.data.historyId  // 参数名改为 historyId
      })

      wx.hideLoading()

      // cloudService.call 成功时直接返回 data 对象，数据在 history 字段中
      if (res && res.history) {
        const data = res.history

        // 排序玩家（按分数降序）
        const sortedPlayers = [...(data.players || [])].sort((a: any, b: any) => b.score - a.score)

        // 格式化游戏日志（需要根据原始数据生成 description 和 points）
        const gameLog = (data.gameLog || []).map((entry: any) => {
          let description = ''
          let points = 0
          
          if (entry.type === 'win') {
            // 胡牌：生成描述和计算分数
            const actor = data.players.find((p: any) => p.id === entry.actorId)
            const actorName = actor ? actor.name : '未知'
            
            // 番型名称
            const handNames = (entry.handTypes || []).map((h: any) => h.name).join('、')
            
            // 中马描述
            const horseDesc = entry.horseCount > 0 ? ` 中${entry.horseCount}马` : ''
            
            description = `${actorName} ${entry.winType} ${handNames}${horseDesc}`
            
            // 如果是接炮，添加放炮者信息
            if (entry.winType === '接炮' && entry.selectedPlayer) {
              const loser = data.players.find((p: any) => p.id === entry.selectedPlayer)
              if (loser) {
                description += ` [${loser.name}放炮]`
              }
            }
            
            // 计算分数
            const baseScore = data.rules?.baseScore || 1
            const sumOfHandScores = (entry.handTypes || []).reduce((sum: number, h: any) => sum + h.score, 0)
            points = sumOfHandScores * baseScore * (entry.horseCount + 1)
            
          } else if (entry.type === 'gang') {
            // 杠牌：生成描述和计算分数
            const actor = data.players.find((p: any) => p.id === entry.actorId)
            const actorName = actor ? actor.name : '未知'
            
            description = `${actorName} ${entry.gangType}`
            
            // 如果是明杠，添加被杠者信息
            if (entry.gangType === '明杠' && entry.targetPlayer) {
              const target = data.players.find((p: any) => p.id === entry.targetPlayer)
              if (target) {
                description += ` ${target.name}`
              }
            }
            
            // 计算分数
            const baseScore = data.rules?.baseScore || 1
            if (entry.gangType === '明杠') {
              points = baseScore  // 明杠 1 番
            } else if (entry.gangType === '补杠') {
              points = baseScore  // 补杠 1 番
            } else if (entry.gangType === '暗杠') {
              points = baseScore * 2  // 暗杠 2 番
            }
          }
          
          return {
            ...entry,
            timeStr: this.formatTime(entry.timestamp),
            description: description,
            points: points
          }
        })

        // 格式化日期和时长
        const dateStr = this.formatDate(data.createdAt)  // 使用 createdAt 字段
        const durationStr = this.formatDuration(data.duration || 0)

        this.setData({
          historyData: data,
          sortedPlayers,
          gameLog,
          dateStr,
          durationStr
        })

        console.log('✅ 加载成功')
      } else {
        throw new Error('数据格式错误')
      }

    } catch (err: any) {
      wx.hideLoading()
      console.error('❌ 加载历史记录详情失败', err)

      wx.showToast({
        title: err.message || '加载失败',
        icon: 'none'
      })

      setTimeout(() => {
        wx.navigateBack()
      }, 1500)
    }
  },

  /**
   * 格式化日期
   */
  formatDate(timestamp: number): string {
    if (!timestamp) return '未知时间'

    const date = new Date(timestamp)
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    const hour = String(date.getHours()).padStart(2, '0')
    const minute = String(date.getMinutes()).padStart(2, '0')

    return `${year}-${month}-${day} ${hour}:${minute}`
  },

  /**
   * 格式化时间（仅时分秒）
   */
  formatTime(timestamp: number): string {
    if (!timestamp) return ''

    const date = new Date(timestamp)
    const hour = String(date.getHours()).padStart(2, '0')
    const minute = String(date.getMinutes()).padStart(2, '0')
    const second = String(date.getSeconds()).padStart(2, '0')

    return `${hour}:${minute}:${second}`
  },

  /**
   * 格式化时长
   */
  formatDuration(milliseconds: number): string {
    if (!milliseconds) return '0分钟'

    const minutes = Math.floor(milliseconds / 60000)
    if (minutes < 60) {
      return `${minutes}分钟`
    }

    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    return `${hours}小时${mins}分钟`
  }
})





