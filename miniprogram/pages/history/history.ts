// 历史记录列表页面
// 功能：加载和显示历史记录列表，支持分页加载

import cloudService from '../../utils/cloud'

Page({
  /**
   * 页面数据
   */
  data: {
    historyList: [] as any[],  // 历史记录列表
    page: 1,                    // 当前页码
    pageSize: 20,               // 每页条数
    loading: false,             // 是否正在加载
    noMore: false               // 是否没有更多数据
  },

  /**
   * 生命周期：页面加载
   */
  onLoad() {
    console.log('📄 历史记录页面加载')
    this.loadHistory()
  },

  /**
   * 生命周期：页面显示
   */
  onShow() {
    // 从详情页返回时刷新列表
    if (this.data.historyList.length > 0) {
      this.refreshHistory()
    }
  },

  /**
   * 下拉刷新
   */
  onPullDownRefresh() {
    this.refreshHistory()
  },

  /**
   * 刷新历史记录（重新加载第一页）
   */
  async refreshHistory() {
    this.setData({
      page: 1,
      historyList: [],
      noMore: false
    })
    await this.loadHistory()
    wx.stopPullDownRefresh()
  },

  /**
   * 加载历史记录
   */
  async loadHistory() {
    const { loading, noMore, page, pageSize } = this.data

    // 如果正在加载或已经没有更多数据，则不加载
    if (loading || noMore) {
      return
    }

    try {
      this.setData({ loading: true })

      console.log(`📡 加载历史记录 - 第 ${page} 页`)

      // 调用云函数获取历史记录
      const res = await cloudService.call('history-list', {
        page,
        pageSize
      })

      if (res.success && res.data && res.data.list) {
        const list = res.data.list

        // 格式化数据
        const formattedList = list.map((item: any) => ({
          ...item,
          dateStr: this.formatDate(item.endTime || item.createTime),
          durationStr: this.formatDuration(item.duration || 0),
          roundsCount: item.gameLog ? item.gameLog.length : 0
        }))

        // 合并到列表
        const newList = [...this.data.historyList, ...formattedList]

        // 判断是否还有更多数据
        const noMore = list.length < pageSize

        this.setData({
          historyList: newList,
          page: page + 1,
          noMore,
          loading: false
        })

        console.log(`✅ 加载成功，共 ${formattedList.length} 条`)
      } else {
        throw new Error(res.message || '加载失败')
      }

    } catch (err: any) {
      console.error('❌ 加载历史记录失败', err)
      this.setData({ loading: false })

      wx.showToast({
        title: err.message || '加载失败',
        icon: 'none'
      })
    }
  },

  /**
   * 加载更多（滚动到底部触发）
   */
  loadMore() {
    console.log('📜 滚动到底部，加载更多')
    this.loadHistory()
  },

  /**
   * 查看详情
   */
  goToDetail(e: any) {
    const id = e.currentTarget.dataset.id
    console.log('查看详情', id)

    wx.navigateTo({
      url: `/pages/history/detail?id=${id}`
    })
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





