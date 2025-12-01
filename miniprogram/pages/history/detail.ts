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
        gameId: this.data.historyId
      })

      wx.hideLoading()

      if (res.success && res.data) {
        const data = res.data

        // 排序玩家（按分数降序）
        const sortedPlayers = [...(data.players || [])].sort((a: any, b: any) => b.score - a.score)

        // 格式化游戏日志
        const gameLog = (data.gameLog || []).map((entry: any) => ({
          ...entry,
          timeStr: this.formatTime(entry.timestamp)
        }))

        // 格式化日期和时长
        const dateStr = this.formatDate(data.endTime || data.createTime)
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
        throw new Error(res.message || '加载失败')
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





