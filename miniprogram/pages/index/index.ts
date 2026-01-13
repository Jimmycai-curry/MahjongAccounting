// 首页逻辑
// 功能：创建房间、加入房间、扫码进房

import cloudService from '../../utils/cloud'
import realtimeService from '../../utils/realtime'
import * as calculator from '../../utils/calculator'
import store from '../../store/index'

Page({
  /**
   * 页面数据
   */
  data: {
    showJoinModal: false,  // 是否显示加入房间弹窗
    roomCode: '',          // 输入的房间号
  },

  /**
   * 生命周期：页面加载
   */
  onLoad(options: any) {
    console.log('📄 首页加载', options)

    // 检查是否通过分享链接进入（带 roomCode 参数）
    if (options.roomCode) {
      console.log('🔗 通过分享链接进入，房间号:', options.roomCode)
      this.handleShareEnter(options.roomCode)
      return
    }

    // 检查是否通过扫描小程序码进入（带 scene 参数）
    if (options.scene) {
      try {
        // scene 参数是经过 encodeURIComponent 编码的，需要先解码
        const scene = decodeURIComponent(options.scene)
        console.log('📱 扫描小程序码进入，scene:', scene)

        // 解析 scene 参数（格式：code=123456）
        const roomCode = this.parseQRCodeResult(scene)
        if (roomCode) {
          console.log('✅ 解析到房间号:', roomCode)
          this.handleShareEnter(roomCode)
        } else {
          console.error('❌ 无法解析房间号，scene:', scene)
          wx.showToast({
            title: '无效的小程序码',
            icon: 'none',
            duration: 2000
          })
        }
      } catch (err) {
        console.error('❌ 解析场景值失败:', err)
        wx.showToast({
          title: '小程序码解析失败',
          icon: 'none',
          duration: 2000
        })
      }
    }
  },

  /**
   * 生命周期：页面显示
   */
  onShow() {
    console.log('👀 首页显示')
    
    // 关闭可能存在的实时监听
    realtimeService.close()
    
    // 清空房间信息
    store.resetRoom()
  },

  /**
   * 创建房间
   */
  createRoom() {
    if (!this.checkUserLogin()) return

    // 跳转到规则设置页面
    wx.navigateTo({
      url: '/pages/rules/rules'
    })
  },

  /**
   * 加入房间（显示弹窗）
   */
  joinRoom() {
    if (!this.checkUserLogin()) return

    this.setData({
      showJoinModal: true,
      roomCode: ''
    })
  },

  /**
   * 扫码进房
   */
  async scanToJoinRoom() {
    if (!this.checkUserLogin()) return

    try {
      // 调用微信扫码 API
      const res = await wx.scanCode({
        scanType: ['qrCode', 'barCode'],
        onlyFromCamera: false
      })

      console.log('扫码成功:', res)

      // 解析二维码内容
      const roomCode = this.parseQRCodeResult(res.result)

      if (!roomCode) {
        wx.showToast({
          title: '无效的二维码',
          icon: 'none',
          duration: 2000
        })
        return
      }

      // 加入房间
      await this.joinRoomByCode(roomCode)
    } catch (err: any) {
      console.error('扫码失败:', err)

      // 用户取消扫码不提示错误
      if (err.errMsg && err.errMsg.includes('cancel')) {
        return
      }

      // 权限被拒绝
      if (err.errMsg && err.errMsg.includes('authorize')) {
        wx.showModal({
          title: '需要相机权限',
          content: '请在设置中允许访问相机',
          success: (res) => {
            if (res.confirm) {
              wx.openSetting()
            }
          }
        })
        return
      }

      wx.showToast({
        title: '扫码失败，请重试',
        icon: 'none'
      })
    }
  },

  /**
   * 输入房间号
   */
  onRoomCodeInput(e: any) {
    this.setData({
      roomCode: e.detail.value
    })
  },

  /**
   * 确认加入房间
   */
  async confirmJoinRoom() {
    const roomCode = this.data.roomCode

    if (!roomCode || roomCode.length !== 6) {
      wx.showToast({
        title: '请输入6位房间号',
        icon: 'none'
      })
      return
    }

    await this.joinRoomByCode(roomCode)
    this.setData({ showJoinModal: false })
  },

  /**
   * 通过房间号加入房间
   */
  async joinRoomByCode(roomCode: string) {
    try {
      wx.showLoading({ title: '加入中...' })

      // 调用云函数加入房间
      const res = await cloudService.call('room-join', { roomCode })

      wx.hideLoading()

      // 保存房间信息到全局状态
      store.setRoomInfo(res.room)

      // 跳转到游戏页面
      wx.navigateTo({
        url: '/pages/game/game'
      })

      wx.showToast({
        title: '加入成功！',
        icon: 'success'
      })
    } catch (err: any) {
      wx.hideLoading()
      wx.showToast({
        title: err.message || '加入房间失败',
        icon: 'none',
        duration: 2000
      })
    }
  },

  /**
   * 前往个人中心
   */
  goToProfile() {
    wx.navigateTo({
      url: '/pages/profile/profile'
    })
  },

  /**
   * 关闭弹窗
   */
  closeModal() {
    this.setData({
      showJoinModal: false
    })
  },

  /**
   * 阻止事件冒泡
   */
  stopPropagation() {
    // 空函数，用于阻止点击弹窗内容时关闭弹窗
  },

  /**
   * 检查用户登录状态
   */
  checkUserLogin(): boolean {
    // 验证 store 状态一致性（开发环境检查）
    const userInfo = store.getUserInfo()
    const isLoggedIn = store.isLoggedIn
    
    // 检查状态一致性：用户信息存在性必须与登录状态一致
    if ((userInfo !== null) !== isLoggedIn) {
      console.error('❌ 状态不一致：用户信息存在性与登录状态不匹配', {
        userInfo,
        isLoggedIn,
        userInfoExists: userInfo !== null
      })
    }
    
    if (!isLoggedIn) {
      wx.showToast({
        title: '请先登录',
        icon: 'none'
      })
      return false
    }
    return true
  },

  /**
   * 解析二维码内容，提取房间号
   */
  parseQRCodeResult(qrCodeContent: string): string | null {
    console.log('解析二维码:', qrCodeContent)

    // 格式 1: 小程序场景值 "code=123456"
    if (qrCodeContent.startsWith('code=')) {
      const roomCode = qrCodeContent.replace('code=', '')
      if (calculator.isValidRoomCode(roomCode)) {
        return roomCode
      }
    }

    // 格式 2: URL 参数（使用正则表达式提取，兼容小程序环境）
    try {
      // 匹配 URL 中的 code 参数（支持 ?code=xxx 或 &code=xxx）
      const match = qrCodeContent.match(/[?&]code=(\d{6})/)
      if (match && match[1]) {
        const roomCode = match[1]
        if (calculator.isValidRoomCode(roomCode)) {
          return roomCode
        }
      }
    } catch (e) {
      // 解析失败，继续尝试其他格式
    }

    // 格式 3: 纯数字
    if (calculator.isValidRoomCode(qrCodeContent)) {
      return qrCodeContent
    }

    return null
  },

  /**
   * 处理通过分享链接进入的场景
   */
  async handleShareEnter(roomCode: string) {
    wx.showModal({
      title: '加入房间',
      content: `是否加入房间：${roomCode}？`,
      success: async (res) => {
        if (res.confirm) {
          await this.joinRoomByCode(roomCode)
        }
      }
    })
  }
})
