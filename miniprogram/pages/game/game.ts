// 游戏记分台页面
// 功能：显示玩家信息、记录游戏日志、提交胡牌/杠牌、撤销操作、结束游戏

import cloudService from '../../utils/cloud'
import realtimeService from '../../utils/realtime'
import store from '../../store/index'
import { calculateAllLogDisplays, calculatePlayerPointsInLog } from '../../utils/calculator'

// ==================== 分数滚动动画工具 ====================
/**
 * 分数滚动动画
 * @param element 页面实例(this)
 * @param targetDataKey 目标数据key,如'players[0].score'
 * @param oldScore 旧分数
 * @param newScore 新分数
 * @param duration 动画时长(毫秒),默认1000ms
 */
function animateScoreChange(
  element: any,
  targetDataKey: string,
  oldScore: number,
  newScore: number,
  duration: number = 1000
) {
  const startTime = Date.now();
  const diff = newScore - oldScore;

  const animate = () => {
    const elapsed = Date.now() - startTime;
    const progress = Math.min(elapsed / duration, 1);

    // 使用缓动函数: easeOutCubic - 开始快,结束慢
    const easeProgress = 1 - Math.pow(1 - progress, 3);
    const currentScore = Math.round(oldScore + diff * easeProgress);

    // 更新分数显示
    const setDataObj: any = {};
    setDataObj[targetDataKey] = currentScore;
    element.setData(setDataObj);

    if (progress < 1) {
      // 小程序环境不支持 requestAnimationFrame，使用 setTimeout 替代
      setTimeout(animate, 16); // 约 60fps
    }
  };

  animate();
}

Page({
  /**
   * 页面数据
   */
  data: {
    // 房间信息
    roomInfo: {
      _id: '',
      code: '',
      status: 'waiting',
      players: []
    } as any,

    // 玩家列表
    players: [] as any[],

    // 游戏日志
    gameLog: [] as any[],

    // 倒序日志（用于显示）
    reversedLog: [] as any[],

    // 游戏规则
    baseScore: 1,
    handTypes: [] as any[],
    basicHandTypes: [] as any[],   // 基础番型（常用）
    advancedHandTypes: [] as any[],  // 进阶番型（高级）

    // 当前用户信息
    currentUser: null as any,

    // 其他玩家（不包括自己）
    otherPlayers: [] as any[],

    // Modal 显示状态
    showWinPanel: false,
    showGangPanel: false,
    showMenuPanel: false,
    showEditPanel: false,    // 编辑玩家信息面板
    showShareModal: false,   // 分享悬浮窗

    // 胡牌面板状态
    winType: '自摸',         // '自摸' 或 '接炮'
    selectedLoser: '',       // 选中的放炮玩家ID
    horseCount: 0,           // 中马数
    selectedHandTypes: [] as any[],  // 选中的番型
    totalScore: 0,           // 总分
    selectedHandTypeNames: '', // 选中的番型名称（逗号分隔）

    // 杠牌面板状态
    gangType: '',            // '明杠'、'补杠'、'暗杠'
    gangTarget: '',          // 被杠玩家ID（明杠时需要）

    // 编辑玩家信息面板状态
    editNickname: '',        // 编辑中的昵称
    editAvatar: '',          // 编辑中的头像（临时 URL，用于显示）
    editAvatarFileId: '',    // 编辑中的头像（云存储 fileID，用于保存）

    // 分享悬浮窗状态
    qrCodeImage: '',         // 小程序码图片地址

    // 是否可以游戏
    canPlayGame: false,
  },

  /**
   * 生命周期：页面加载
   */
  onLoad(options: any) {
    console.log('📄 游戏页面加载', options)

    // 1. 获取用户信息
    const userInfo = store.getUserInfo()
    
    // 断言：进入游戏页面时必须已登录
    // 小程序环境不支持 console.assert，使用条件检查替代
    if (!(store.isLoggedIn && userInfo !== null)) {
      console.error('❌ 断言失败：进入游戏页面时用户应该已登录', {
        isLoggedIn: store.isLoggedIn,
        userInfo
      })
    }
    
    this.setData({
      currentUser: userInfo
    })

    // 2. 获取房间信息
    const roomInfo = store.getRoomInfo()
    if (!roomInfo || !roomInfo._id) {
      console.error('❌ 房间信息不存在')
      wx.showToast({
        title: '房间不存在',
        icon: 'none'
      })
      setTimeout(() => {
        wx.redirectTo({ url: '/pages/index/index' })
      }, 1500)
      return
    }

    // 3. 从房间信息中加载游戏规则（修复：不再从本地存储读取，改为从房间数据读取）
    // 这样可以确保所有玩家（包括加入者）都能看到相同的规则
    const rules = roomInfo.rules || { baseScore: 1, handTypes: [] }
    const handTypes = (rules.handTypes || []).map((h: any) => ({
      ...h,
      selected: false  // 初始化时所有番型都未选中
    }))

    // 将番型分为基础番型和进阶番型
    // 基础番型：平胡、抢杠胡、杠上开花、碰碰胡、混一色
    const basicHandTypes = handTypes.filter((h: any) => 
      ['平胡', '抢杠胡', '杠上开花', '碰碰胡', '混一色'].includes(h.name)
    )
    // 进阶番型：其余所有番型
    const advancedHandTypes = handTypes.filter((h: any) => 
      !['平胡', '抢杠胡', '杠上开花', '碰碰胡', '混一色'].includes(h.name)
    )

    this.setData({
      baseScore: rules.baseScore || 1,
      handTypes,
      basicHandTypes,
      advancedHandTypes
    })

    // 4. 初始化房间数据
    this.setData({
      roomInfo,
      players: roomInfo.players || [],
      gameLog: roomInfo.gameLog || []
    })
    this.updateDerivedData()

    // 5. 启动实时监听
    this.startRealtime(roomInfo._id)

    // 6. 如果是新创建的房间，生成小程序码并显示分享悬浮窗
    if (options.showShare === 'true') {
      this.generateQRCodeAndShowShare(roomInfo.code)
    }
  },

  /**
   * 生命周期：页面卸载
   */
  onUnload() {
    console.log('📄 游戏页面卸载')
    // 关闭实时监听
    realtimeService.close()
  },

  /**
   * 分享配置
   * 当用户点击右上角转发按钮或点击 open-type="share" 的按钮时触发
   * 任何玩家都可以分享房间链接
   */
  onShareAppMessage() {
    const roomInfo = this.data.roomInfo
    const currentUser = this.data.currentUser

    console.log('📤 用户分享房间，房间号:', roomInfo.code, '分享者:', currentUser?.nickname)

    return {
      title: `${currentUser?.nickname} 邀请你加入麻将局`,
      path: `/pages/index/index?roomCode=${roomInfo.code}`,
      imageUrl: this.data.qrCodeImage || '/static/logo.png'
    }
  },

  /**
   * 启动实时监听
   * 注意：watchRoom 第二个参数是回调对象，不是函数
   */
  startRealtime(roomId: string) {
    console.log('📡 启动实时监听', roomId)

    // 使用正确的 API 格式：传入回调对象
    realtimeService.watchRoom(roomId, {
      onRoomUpdate: (updatedRoomInfo: any) => {
        console.log('🔄 房间数据更新', updatedRoomInfo)

        // 检测游戏是否结束（状态从非finished变为finished）
        const oldStatus = this.data.roomInfo.status
        const newStatus = updatedRoomInfo.status
        
        if (oldStatus !== 'finished' && newStatus === 'finished') {
          // 游戏已结束，触发自动跳转到结算页
          console.log('🏁 检测到游戏结束，准备跳转到结算页')
          this.handleGameFinished(updatedRoomInfo)
          return  // 不再更新页面数据，直接跳转
        }

        // 更新房间信息
        this.setData({
          roomInfo: updatedRoomInfo,
          players: updatedRoomInfo.players || [],
          gameLog: updatedRoomInfo.gameLog || []
        })

        // 更新派生数据
        this.updateDerivedData()

        // 更新全局 store
        store.setRoomInfo(updatedRoomInfo)
      }
    })
  },

  /**
   * 更新派生数据（根据主数据计算）
   */
  async updateDerivedData() {
    const { players, gameLog, currentUser, baseScore } = this.data

    // 转换玩家头像（云存储 fileID 转临时链接）
    const playersWithTempUrl = await this.convertPlayerAvatars(players)

    // 计算显示日志（从原始数据计算 description 和 points）
    const displayLog = calculateAllLogDisplays(gameLog, playersWithTempUrl, baseScore)

    // 找到全局最后一条胡牌的索引
    const lastWinIndex = gameLog.map((a: any) => a.type).lastIndexOf('win')
    
    // 找到当前用户最后一条杠牌的索引
    const currentUserGangActions = gameLog
      .map((a: any, index: number) => ({ action: a, index }))
      .filter((item: any) => item.action.type === 'gang' && item.action.actorId === currentUser?.openid)
    const lastUserGangIndex = currentUserGangActions.length > 0 
      ? currentUserGangActions[currentUserGangActions.length - 1].index 
      : -1

    // 为每条日志添加撤销权限标记和当前玩家的个人得失分
    const displayLogWithPermission = displayLog.map((item: any, index: number) => {
      let canUndoByMe = false
      
      if (item.actorId === currentUser?.openid) {
        if (item.type === 'win') {
          // 胡牌：只有全局最后一条可以撤销
          canUndoByMe = index === lastWinIndex
        } else if (item.type === 'gang') {
          // 杠牌：该玩家的最后一条可以撤销
          canUndoByMe = index === lastUserGangIndex
        }
      }
      
      return {
        ...item,
        canUndoByMe,
        // 计算当前玩家在这条日志中的个人得失分
        myPoints: currentUser?.openid 
          ? calculatePlayerPointsInLog(item, currentUser.openid, baseScore)
          : 0
      }
    })

    // 倒序日志
    const reversedLog = [...displayLogWithPermission].reverse()

    // 其他玩家（玩家数据中的 id 字段对应用户的 openid）
    const otherPlayers = playersWithTempUrl.filter((p: any) => p.id !== currentUser?.openid)

    // 是否可以游戏
    const canPlayGame = playersWithTempUrl.length === 4 && this.data.roomInfo.status === 'playing'

    // 保存旧分数，用于滚动动画
    const oldPlayers = this.data.players

    this.setData({
      players: playersWithTempUrl,  // 使用转换后的玩家数据
      reversedLog,
      otherPlayers,
      canPlayGame
    }, () => {
      // setData回调：为每个分数发生变化的玩家执行滚动动画
      playersWithTempUrl.forEach((player: any, index: number) => {
        if (oldPlayers[index] && oldPlayers[index].score !== player.score) {
          animateScoreChange(
            this,
            `players[${index}].score`,
            oldPlayers[index].score,
            player.score,
            1000
          )
        }
      })
    })
  },

  /**
   * 转换玩家头像为临时链接
   * 云存储的 fileID 需要转换为临时URL才能被其他用户访问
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
      return players.map(player => ({
        ...player,
        // 处理无效的云存储路径
        avatar: player.avatar && player.avatar.startsWith('cloud://') && player.avatar !== 'cloud://default-avatar.png'
          ? player.avatar
          : '/static/logo.png'
      }))
    }

    try {
      // 批量获取临时链接
      const res = await wx.cloud.getTempFileURL({
        fileList: fileIds
      })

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
      console.error('⚠️ 转换头像链接失败:', err)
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
   * 复制房间号
   */
  copyRoomCode() {
    wx.setClipboardData({
      data: this.data.roomInfo.code,
      success: () => {
        wx.showToast({
          title: '房间号已复制',
          icon: 'success'
        })
      }
    })
  },

  /**
   * 分享房间（点击添加好友卡片）
   * 直接显示分享悬浮窗
   */
  shareRoom() {
    const roomCode = this.data.roomInfo.code
    
    // 如果已经有小程序码，直接显示悬浮窗
    if (this.data.qrCodeImage) {
      console.log('📤 复用已生成的小程序码，显示分享窗口')
      this.setData({
        showShareModal: true
      })
    } else {
      // 如果还没有生成小程序码，调用生成方法
      console.log('📤 首次分享，生成小程序码')
      this.generateQRCodeAndShowShare(roomCode)
    }
  },

  /**
   * 点击玩家卡片
   * 如果点击的是当前用户，则打开编辑面板
   */
  onPlayerTap(e: any) {
    const player = e.currentTarget.dataset.player
    console.log('点击玩家', player)
    
    // 检查是否点击的是当前用户
    const currentUser = this.data.currentUser
    if (!currentUser) {
      console.warn('⚠️ 当前用户信息不存在')
      return
    }
    
    // 只有点击自己的卡片才能编辑
    if (player.id === currentUser.openid) {
      this.openEditPanel()
    } else {
      // 点击其他玩家，可以显示提示（可选）
      wx.showToast({
        title: '只能编辑自己的信息',
        icon: 'none',
        duration: 1500
      })
    }
  },

  /**
   * 打开编辑玩家信息面板
   * 需要将云存储 fileID 转换为临时 URL 才能正常显示
   */
  async openEditPanel() {
    const currentUser = this.data.currentUser
    if (!currentUser) {
      wx.showToast({
        title: '用户信息不存在',
        icon: 'none'
      })
      return
    }
    
    // 转换头像（如果是云存储 fileID，需要转换成临时 URL）
    let avatarUrl = currentUser.avatar || '/static/logo.png'
    if (avatarUrl.startsWith('cloud://')) {
      try {
        const res = await wx.cloud.getTempFileURL({
          fileList: [avatarUrl]
        })
        if (res.fileList && res.fileList[0] && res.fileList[0].tempFileURL) {
          avatarUrl = res.fileList[0].tempFileURL
        }
      } catch (err) {
        console.error('⚠️ 转换头像链接失败:', err)
        // 转换失败时使用默认头像
        avatarUrl = '/static/logo.png'
      }
    }
    
    // 预填充当前用户信息
    this.setData({
      showEditPanel: true,
      editNickname: currentUser.nickname || '麻将玩家',
      editAvatar: avatarUrl  // 使用转换后的 URL
    })
  },

  /**
   * 关闭编辑玩家信息面板
   */
  closeEditPanel() {
    this.setData({
      showEditPanel: false,
      editNickname: '',
      editAvatar: '',
      editAvatarFileId: ''
    })
  },

  /**
   * 处理昵称输入
   * type="nickname" 的输入框会在键盘上方自动显示"用微信昵称XXX"
   * 用户点击后微信会自动填充，无需额外处理
   */
  onNicknameInput(e: any) {
    this.setData({
      editNickname: e.detail.value
    })
  },

  /**
   * 微信头像选择回调
   * 从 button open-type="chooseAvatar" 的事件中获取头像
   * 微信原生API会弹出选择界面，用户可以选择：微信头像、相册、拍照
   * 
   * 流程：
   * 1. 上传文件到云存储
   * 2. 调用云函数更新数据库（用户信息 + 房间信息）
   * 3. 转换为临时 URL 用于预览
   */
  async onChooseWechatAvatar(e: any) {
    const { avatarUrl } = e.detail
    console.log('📸 选择头像:', avatarUrl)
    
    if (!avatarUrl) {
      wx.showToast({
        title: '未获取到头像',
        icon: 'none'
      })
      return
    }
    
    try {
      // 显示加载提示
      wx.showLoading({
        title: '上传中...',
        mask: true
      })
      
      // 1. 上传文件到云存储
      // avatarUrl 是临时文件路径（wxfile://...），可以直接上传
      const cloudPath = `avatars/${Date.now()}-${Math.random().toString(36).substr(2, 9)}.jpg`
      const uploadRes = await wx.cloud.uploadFile({
        cloudPath,
        filePath: avatarUrl
      })
      
      console.log('✅ 文件上传成功:', uploadRes.fileID)
      
      // 2. 调用云函数更新数据库（用户信息 + 房间信息）
      // 这样可以确保数据库中的数据立即更新，其他用户也能立即看到
      try {
        await cloudService.call('user-uploadAvatar', {
          fileID: uploadRes.fileID,
          roomId: this.data.roomInfo._id  // 传入房间ID，同步更新房间玩家信息
        })
        console.log('✅ 数据库更新成功')
      } catch (dbErr: any) {
        // 数据库更新失败不影响本地预览，但需要记录错误
        console.error('⚠️ 数据库更新失败:', dbErr)
        wx.showToast({
          title: '同步失败，请稍后重试',
          icon: 'none',
          duration: 2000
        })
      }
      
      // 3. 转换为临时 URL 用于预览显示
      const tempRes = await wx.cloud.getTempFileURL({
        fileList: [uploadRes.fileID]
      })
      
      wx.hideLoading()
      
      const tempUrl = tempRes.fileList[0].tempFileURL
      
      // 4. 更新预览界面
      // editAvatar: 临时 URL，用于显示
      // editAvatarFileId: 云存储 fileID，用于保存
      this.setData({
        editAvatar: tempUrl,
        editAvatarFileId: uploadRes.fileID
      })
      
      wx.showToast({
        title: '头像已选择',
        icon: 'success',
        duration: 1500
      })
      
    } catch (err: any) {
      wx.hideLoading()
      console.error('❌ 上传头像失败:', err)
      wx.showToast({
        title: err.errMsg || '上传失败',
        icon: 'none',
        duration: 2000
      })
    }
  },

  /**
   * 保存玩家信息
   * 调用云函数更新用户信息和房间信息
   */
  async savePlayerInfo() {
    const { editNickname, editAvatar, editAvatarFileId, roomInfo, currentUser } = this.data
    
    // 验证昵称
    if (!editNickname || editNickname.trim() === '') {
      wx.showToast({
        title: '昵称不能为空',
        icon: 'none',
        duration: 1500
      })
      return
    }
    
    // 显示加载提示
    wx.showLoading({
      title: '保存中...',
      mask: true
    })
    
    try {
      // 确定要保存的头像：
      // 1. 如果上传了新头像，使用 editAvatarFileId（云存储 fileID）
      // 2. 如果没有上传新头像，使用原始的 currentUser.avatar
      // 3. 注意：editAvatar 可能是临时 URL，不能直接保存！
      let avatarToSave = currentUser?.avatar || '/static/logo.png'
      if (editAvatarFileId) {
        // 用户上传了新头像，使用新的 fileID
        avatarToSave = editAvatarFileId
      } else if (editAvatar && editAvatar.startsWith('cloud://')) {
        // editAvatar 本身就是 fileID（未更换头像的情况）
        avatarToSave = editAvatar
      }
      
      // 调用云函数更新信息（保存云存储 fileID）
      const res = await wx.cloud.callFunction({
        name: 'user-update',
        data: {
          nickname: editNickname.trim(),
          avatar: avatarToSave,  // 保存云存储 fileID，不是临时 URL！
          roomId: roomInfo._id  // 传入房间ID，云函数会同步更新房间信息
        }
      })
      
      wx.hideLoading()
      
      if (res.result && (res.result as any).success) {
        const updatedUserInfo = (res.result as any).data.userInfo
        
        // 更新本地 store
        store.setUserInfo(updatedUserInfo)
        
        // 更新本地缓存
        wx.setStorageSync('userInfo', updatedUserInfo)
        
        // 更新页面的当前用户信息
        this.setData({
          currentUser: updatedUserInfo
        })
        
        // 关闭面板
        this.closeEditPanel()
        
        // 显示成功提示
        wx.showToast({
          title: '保存成功',
          icon: 'success',
          duration: 1500
        })
        
        // 房间中的玩家信息会通过实时监听自动更新
        console.log('✅ 玩家信息更新成功:', updatedUserInfo.nickname)
      } else {
        throw new Error((res.result as any)?.message || '保存失败')
      }
    } catch (err: any) {
      wx.hideLoading()
      console.error('❌ 保存玩家信息失败:', err)
      wx.showToast({
        title: err.message || '保存失败',
        icon: 'none',
        duration: 2000
      })
    }
  },

  /**
   * 阻止事件冒泡
   */
  stopPropagation() {
    // 空函数，用于阻止冒泡
  },

  /**
   * 阻止滚动穿透
   */
  preventMove() {
    return false
  },

  /* ==================== 胡牌面板 ==================== */

  /**
   * 打开胡牌面板
   */
  openWinPanel() {
    if (!this.data.canPlayGame) {
      wx.showToast({
        title: '游戏尚未开始',
        icon: 'none'
      })
      return
    }

    this.setData({
      showWinPanel: true,
      winType: '自摸',
      selectedLoser: '',
      horseCount: 0,
      selectedHandTypes: [],
      totalScore: 0,
      selectedHandTypeNames: '',
      // 重置所有番型的选中状态
      handTypes: this.data.handTypes.map((h: any) => ({ ...h, selected: false }))
    })
  },

  /**
   * 选择自摸
   */
  selectSelfWin() {
    this.setData({
      winType: '自摸',
      selectedLoser: ''
    })
  },

  /**
   * 选择接炮
   */
  selectOtherWin() {
    this.setData({
      winType: '接炮'
    })
  },

  /**
   * 选择放炮玩家
   */
  selectLoser(e: any) {
    const id = e.currentTarget.dataset.id
    this.setData({
      selectedLoser: id
    })
  },

  /**
   * 输入中马数
   */
  onHorseCountInput(e: any) {
    const value = parseInt(e.detail.value) || 0
    this.setData({
      horseCount: value
    })
    this.calculateTotalScore()
  },

  /**
   * 切换番型选择
   */
  toggleHandType(e: any) {
    const name = e.currentTarget.dataset.name
    const handTypes = this.data.handTypes.map((h: any) => {
      if (h.name === name) {
        return { ...h, selected: !h.selected }
      }
      return h
    })

    // 同时更新基础番型和进阶番型
    const basicHandTypes = handTypes.filter((h: any) => 
      ['平胡', '抢杠胡', '杠上开花', '碰碰胡', '混一色'].includes(h.name)
    )
    const advancedHandTypes = handTypes.filter((h: any) => 
      !['平胡', '抢杠胡', '杠上开花', '碰碰胡', '混一色'].includes(h.name)
    )

    this.setData({
      handTypes,
      basicHandTypes,
      advancedHandTypes
    })

    this.calculateTotalScore()
  },

  /**
   * 计算总分
   */
  calculateTotalScore() {
    const selectedHandTypes = this.data.handTypes.filter((h: any) => h.selected)
    const sumOfHandScores = selectedHandTypes.reduce((sum: number, hand: any) => sum + hand.score, 0)
    const totalScore = sumOfHandScores * this.data.baseScore * (this.data.horseCount + 1)
    const selectedHandTypeNames = selectedHandTypes.map((h: any) => h.name).join('、')

    this.setData({
      selectedHandTypes,
      totalScore,
      selectedHandTypeNames
    })
  },

  /**
   * 确认胡牌
   */
  async confirmWin() {
    const { winType, selectedLoser, selectedHandTypes, horseCount, roomInfo, currentUser } = this.data

    // 0. 验证用户信息存在（防止未登录状态下操作）
    if (!currentUser || !currentUser.openid) {
      wx.showToast({
        title: '用户信息异常，请重新登录',
        icon: 'none'
      })
      console.error('❌ currentUser 为空或缺少 openid', currentUser)
      return
    }

    // 1. 验证番型
    if (selectedHandTypes.length === 0) {
      wx.showToast({
        title: '请选择番型',
        icon: 'none'
      })
      return
    }

    // 2. 验证放炮玩家（接炮时必选）
    if (winType === '接炮' && !selectedLoser) {
      wx.showToast({
        title: '请选择放炮玩家',
        icon: 'none'
      })
      return
    }

    try {
      wx.showLoading({ title: '提交中...' })

      // 3. 调用云函数提交胡牌
      // cloudService.call 成功时只返回 data 部分，失败会直接抛异常
      await cloudService.call('game-submitWin', {
        roomId: roomInfo._id,
        winType: winType,  // 胡牌类型：'自摸' 或 '接炮'
        selectedPlayer: winType === '接炮' ? selectedLoser : null,  // 放炮玩家ID（仅接炮时需要）
        handTypes: selectedHandTypes,  // 完整的番型对象数组（包含name和score字段）
        horseCount: horseCount  // 中马数
      })

      // 能执行到这里说明已经成功了
      wx.hideLoading()

      wx.showToast({
        title: '提交成功',
        icon: 'success'
      })
      this.closeAllPanels()

    } catch (err: any) {
      wx.hideLoading()
      console.error('❌ 提交胡牌失败', err)
      wx.showToast({
        title: err.message || '提交失败',
        icon: 'none'
      })
    }
  },

  /* ==================== 杠牌面板 ==================== */

  /**
   * 打开杠牌面板
   */
  openGangPanel() {
    if (!this.data.canPlayGame) {
      wx.showToast({
        title: '游戏尚未开始',
        icon: 'none'
      })
      return
    }

    this.setData({
      showGangPanel: true,
      gangType: '',
      gangTarget: ''
    })
  },

  /**
   * 选择明杠
   */
  selectMingGang() {
    this.setData({
      gangType: '明杠',
      gangTarget: ''
    })
  },

  /**
   * 选择补杠
   */
  selectBuGang() {
    this.setData({
      gangType: '补杠',
      gangTarget: ''
    })
  },

  /**
   * 选择暗杠
   */
  selectAnGang() {
    this.setData({
      gangType: '暗杠',
      gangTarget: ''
    })
  },

  /**
   * 选择被杠玩家（明杠时需要）
   */
  selectGangTarget(e: any) {
    const id = e.currentTarget.dataset.id
    this.setData({
      gangTarget: id
    })
  },

  /**
   * 确认杠牌
   */
  async confirmGang() {
    const { gangType, gangTarget, roomInfo, currentUser } = this.data

    // 0. 验证用户信息存在（防止未登录状态下操作）
    if (!currentUser || !currentUser.openid) {
      wx.showToast({
        title: '用户信息异常，请重新登录',
        icon: 'none'
      })
      console.error('❌ currentUser 为空或缺少 openid', currentUser)
      return
    }

    // 1. 验证杠牌类型
    if (!gangType) {
      wx.showToast({
        title: '请选择杠牌类型',
        icon: 'none'
      })
      return
    }

    // 2. 验证被杠玩家（明杠时必选）
    if (gangType === '明杠' && !gangTarget) {
      wx.showToast({
        title: '请选择被杠玩家',
        icon: 'none'
      })
      return
    }

    try {
      wx.showLoading({ title: '提交中...' })

      // 3. 调用云函数提交杠牌
      // cloudService.call 成功时只返回 data 部分，失败会直接抛异常
      await cloudService.call('game-submitGang', {
        roomId: roomInfo._id,
        gangType: gangType,
        targetPlayer: gangType === '明杠' ? gangTarget : null  // 明杠时需要指定被杠玩家
      })

      wx.hideLoading()

      wx.showToast({
        title: '提交成功',
        icon: 'success'
      })
      this.closeAllPanels()

    } catch (err: any) {
      wx.hideLoading()
      console.error('❌ 提交杠牌失败', err)
      wx.showToast({
        title: err.message || '提交失败',
        icon: 'none'
      })
    }
  },

  /* ==================== 菜单面板 ==================== */

  /**
   * 打开菜单面板
   */
  openMenuPanel() {
    this.setData({
      showMenuPanel: true
    })
  },

  /**
   * 结束游戏
   */
  endGame() {
    wx.showModal({
      title: '结束牌局',
      content: '确定要结束当前牌局吗？',
      success: (res) => {
        if (res.confirm) {
          this.doEndGame()
        }
      }
    })
  },

  /**
   * 执行结束游戏（房主专用）
   * 职责：调用云函数更新房间状态为 finished
   * 跳转逻辑：所有玩家（包括房主）都通过实时监听 handleGameFinished() 统一跳转
   */
  async doEndGame() {
    const { roomInfo, currentUser } = this.data

    try {
      // 1. 前置检查：验证房主身份
      if (!currentUser || !currentUser.openid) {
        wx.showToast({
          title: '用户信息异常',
          icon: 'none'
        })
        console.error('❌ currentUser 为空或缺少 openid', currentUser)
        return
      }

      if (roomInfo.ownerId !== currentUser.openid) {
        wx.showToast({
          title: '只有房主可以结束游戏',
          icon: 'none',
          duration: 2000
        })
        console.warn('⚠️ 非房主尝试结束游戏', {
          currentUserId: currentUser.openid,
          ownerId: roomInfo.ownerId
        })
        return
      }

      // 2. 显示加载提示
      wx.showLoading({ title: '结束中...', mask: true })

      console.log('🏁 房主：开始结束游戏', {
        roomId: roomInfo._id,
        roomCode: roomInfo.code,
        ownerId: roomInfo.ownerId,
        playersCount: this.data.players.length,
        logCount: this.data.gameLog.length
      })

      // 3. 调用云函数结束游戏
      // 云函数会更新房间状态为 finished，触发所有人（包括房主）的实时监听
      await cloudService.call('game-end', {
        roomId: roomInfo._id
      })

      console.log('✅ 房主：云函数调用成功，等待实时监听触发跳转...')
      
      // 注意：这里不做任何跳转操作！
      // 房主的实时监听会收到状态变化通知，自动调用 handleGameFinished() 跳转
      // 这样所有玩家（包括房主）都通过统一的跳转逻辑处理，避免冲突

      wx.hideLoading()

    } catch (err: any) {
      wx.hideLoading()
      console.error('❌ 房主：结束游戏失败', err)
      
      // 显示详细的错误信息
      const errorMsg = err.message || err.errMsg || '结束失败，请重试'
      wx.showModal({
        title: '结束游戏失败',
        content: errorMsg,
        showCancel: false,
        confirmText: '知道了'
      })
    }
  },

  /**
   * 处理游戏结束（所有玩家统一跳转逻辑）
   * 当实时监听检测到房间状态变为finished时调用
   * 所有玩家（包括房主）都通过此方法跳转到结算页
   * @param updatedRoomInfo 更新后的房间信息
   */
  async handleGameFinished(updatedRoomInfo: any) {
    console.log('🎊 游戏已结束，准备跳转到结算页', {
      roomId: updatedRoomInfo._id,
      roomCode: updatedRoomInfo.code,
      playersCount: updatedRoomInfo.players?.length || 0,
      logCount: updatedRoomInfo.gameLog?.length || 0
    })

    try {
      // 1. 关闭实时监听
      realtimeService.close()
      console.log('🔌 实时监听已关闭')

      // 2. 准备结算数据（转换字段名：name -> nickname，确保结算页能正确显示）
      const finalPlayers = (updatedRoomInfo.players || []).map((p: any) => ({
        ...p,
        nickname: p.name || p.nickname || '玩家',  // 兼容两种字段名
        name: p.name || p.nickname || '玩家'       // 保留原字段
      }))

      // 3. 保存最终数据到本地存储
      try {
        wx.setStorageSync('finalPlayers', finalPlayers)
        wx.setStorageSync('finalGameLog', updatedRoomInfo.gameLog || [])
        console.log('💾 数据已保存到本地存储', {
          playersCount: finalPlayers.length,
          logCount: (updatedRoomInfo.gameLog || []).length
        })
      } catch (storageErr: any) {
        console.error('❌ 保存数据到本地存储失败', storageErr)
        wx.showToast({
          title: '数据保存失败',
          icon: 'none'
        })
        return
      }

      // 4. 显示提示并跳转到结算页
      wx.showToast({
        title: '房主已结束游戏',
        icon: 'success',
        duration: 1500
      })

      // 延迟500ms后跳转，让提示有时间显示
      setTimeout(() => {
        console.log('🚀 准备跳转到结算页')
        wx.redirectTo({
          url: '/pages/settlement/settlement',
          success: () => {
            console.log('✅ 成功跳转到结算页')
          },
          fail: (err) => {
            console.error('❌ 跳转失败', err)
            wx.showModal({
              title: '跳转失败',
              content: '无法打开结算页面，请返回首页重试',
              showCancel: false,
              confirmText: '返回首页',
              success: () => {
                wx.reLaunch({ url: '/pages/index/index' })
              }
            })
          }
        })
      }, 500)

    } catch (err: any) {
      console.error('❌ 处理游戏结束失败', err)
      
      // 显示错误信息
      wx.showModal({
        title: '游戏结束处理失败',
        content: err.message || '无法跳转到结算页，请返回首页重试',
        showCancel: false,
        confirmText: '返回首页',
        success: () => {
          wx.reLaunch({ url: '/pages/index/index' })
        }
      })
    }
  },

  /* ==================== 撤销操作 ==================== */

  /**
   * 撤销操作
   */
  async undoAction(e: any) {
    const actionId = e.currentTarget.dataset.actionId
    const actionType = e.currentTarget.dataset.actionType
    const description = e.currentTarget.dataset.description
    const { roomInfo } = this.data

    wx.showModal({
      title: '撤销操作',
      content: `确定要撤销"${description}"吗？`,
      success: async (res) => {
        if (res.confirm) {
          try {
            wx.showLoading({ title: '撤销中...' })

            // 调用云函数撤销
            const result = await cloudService.call('game-undo', {
              roomId: roomInfo._id,
              actionId: actionId
            })

            wx.hideLoading()

            wx.showToast({
              title: '撤销成功',
              icon: 'success'
            })

            // 如果撤销的是胡牌，自动重新打开胡牌面板
            if (result.undoType === 'win' || actionType === 'win') {
              setTimeout(() => {
                this.openWinPanel()
              }, 500)
            }

          } catch (err: any) {
            wx.hideLoading()
            console.error('❌ 撤销失败', err)
            wx.showToast({
              title: err.message || '撤销失败',
              icon: 'none'
            })
          }
        }
      }
    })
  },

  /* ==================== 通用方法 ==================== */

  /**
   * 关闭所有面板
   */
  closeAllPanels() {
    this.setData({
      showWinPanel: false,
      showGangPanel: false,
      showMenuPanel: false
    })
  },

  /* ==================== 分享功能 ==================== */

  /**
   * 生成小程序码并显示分享悬浮窗
   * 注意：小程序码生成接口在开发者工具模拟器中会失败，但真机调试和生产环境都可以正常使用
   */
  async generateQRCodeAndShowShare(roomCode: string) {
    try {
      console.log('🎨 开始生成小程序码，房间号:', roomCode)
      
      // 显示加载提示
      wx.showLoading({
        title: '生成分享码...',
        mask: true
      })
      
      // 调用云函数生成小程序码
      // 真机调试和生产环境都会正常生成，只有开发者工具模拟器会失败
      const result = await cloudService.call('room-generateQRCode', { 
        roomCode: roomCode 
      })
      
      wx.hideLoading()
      
      if (result && result.tempUrl) {
        console.log('✅ 小程序码生成成功')
        
        // 显示分享悬浮窗
        this.setData({
          qrCodeImage: result.tempUrl,
          showShareModal: true
        })
      } else {
        throw new Error('生成小程序码失败')
      }
      
    } catch (err: any) {
      wx.hideLoading()
      console.error('❌ 生成小程序码失败:', err)

      // 显示友好提示
      wx.showModal({
        title: '二维码生成失败',
        content: '可以使用"转发给朋友"功能分享房间链接，或让朋友手动输入房间号加入',
        showCancel: false,
        confirmText: '知道了',
        success: () => {
          // 仍然显示分享悬浮窗（不显示二维码）
          this.setData({
            qrCodeImage: '',
            showShareModal: true
          })
        }
      })
    }
  },

  /**
   * 关闭分享悬浮窗
   */
  closeShareModal() {
    this.setData({
      showShareModal: false
    })
  }
})

