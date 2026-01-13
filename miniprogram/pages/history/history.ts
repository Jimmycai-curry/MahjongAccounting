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
    noMore: false,              // 是否没有更多数据
    maxFreeHistoryCount: 3,   // 保留字段，暂未使用
    historyUnlocked: true,      // 默认已解锁，允许查看全部历史
  },

  /**
   * 生命周期：页面加载
   */
  onLoad() {
    console.log('📄 历史记录页面加载')
    
    // 直接设置为已解锁，允许查看全部历史记录
    this.setData({ historyUnlocked: true })
    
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

    // 如果正在加载或没有更多数据，则不加载
    if (loading || noMore) {
      return
    }

    try {
      this.setData({ loading: true })

      console.log(`📡 加载历史记录 - 第 ${page} 页`)

      // 调用云函数获取历史记录
      const res = await cloudService.call('history-list', {
        page,
        pageSize: pageSize  // 直接使用完整的 pageSize，允许查看全部历史
      })

      // cloudService.call 成功时直接返回 data 对象，不需要再访问 res.data
      if (res && res.list) {
        const list = res.list

        // 格式化数据
        const formattedList = list.map((item: any) => ({
          ...item,
          dateStr: this.formatDate(item.createdAt),  // 使用 createdAt 字段
          durationStr: this.formatDuration(item.duration || 0),
          roundsCount: item.rounds || 0  // 使用 rounds 字段
        }))

        // 合并到列表
        const newList = [...this.data.historyList, ...formattedList]

        // 判断是否还有更多数据（使用云函数返回的 hasMore 字段）
        const hasMore = res.hasMore || false

        this.setData({
          historyList: newList,
          page: page + 1,
          noMore: !hasMore,
          loading: false
        })

        console.log(`✅ 加载成功，共 ${formattedList.length} 条，还有更多: ${hasMore}`)
      } else {
        throw new Error('数据格式错误')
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
   * 加载更多历史记录
   */
  loadMoreHistory() {
    // 直接加载更多历史记录
    this.loadHistory()
  },

  /**
   * 滚动到底部，加载更多
   */
  loadMore() {
    this.loadHistory()
  },

  /**
   * 跳转到历史记录详情页
   */
  goToDetail(e: any) {
    const id = e.currentTarget.dataset.id
    if (id) {
      console.log('📄 跳转到详情页', id)
      wx.navigateTo({
        url: `/pages/history/detail?id=${id}`
      })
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
