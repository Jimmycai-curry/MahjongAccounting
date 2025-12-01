// 全局状态管理
// 用途：替代 Vuex，管理全局状态（用户信息、房间信息等）

/**
 * 监听器类型
 */
type Listener = (data: any) => void

/**
 * 全局状态管理类
 */
class Store {
  // ==================== 用户相关状态 ====================
  userInfo: any = null
  isLoggedIn: boolean = false
  
  // ==================== 房间相关状态 ====================
  roomInfo: any = null
  roomId: string = ''
  roomCode: string = ''
  
  // ==================== 游戏相关状态 ====================
  players: any[] = []
  gameLog: any[] = []
  gameStatus: string = 'waiting'  // waiting | playing | finished
  gameRules: any = null
  
  // ==================== 监听器管理 ====================
  private listeners: Map<string, Listener[]> = new Map()
  
  /**
   * 订阅状态变化
   * @param key 状态键名
   * @param callback 回调函数
   */
  subscribe(key: string, callback: Listener) {
    if (!this.listeners.has(key)) {
      this.listeners.set(key, [])
    }
    this.listeners.get(key)!.push(callback)
  }
  
  /**
   * 取消订阅
   * @param key 状态键名
   * @param callback 回调函数
   */
  unsubscribe(key: string, callback: Listener) {
    const callbacks = this.listeners.get(key)
    if (callbacks) {
      const index = callbacks.indexOf(callback)
      if (index > -1) {
        callbacks.splice(index, 1)
      }
    }
  }
  
  /**
   * 触发状态更新通知
   * @param key 状态键名
   */
  private notify(key: string, data?: any) {
    const callbacks = this.listeners.get(key)
    if (callbacks) {
      callbacks.forEach(cb => cb(data))
    }
  }
  
  // ==================== 用户信息管理 ====================
  
  /**
   * 设置用户信息
   */
  setUserInfo(userInfo: any) {
    this.userInfo = userInfo
    this.isLoggedIn = !!userInfo
    this.notify('userInfo', userInfo)
    console.log('📝 用户信息已更新:', userInfo?.nickname)
  }
  
  /**
   * 获取用户信息
   */
  getUserInfo() {
    return this.userInfo
  }
  
  /**
   * 清空用户信息
   */
  clearUserInfo() {
    this.userInfo = null
    this.isLoggedIn = false
    this.notify('userInfo', null)
  }
  
  // ==================== 房间信息管理 ====================
  
  /**
   * 设置房间信息
   */
  setRoomInfo(roomInfo: any) {
    this.roomInfo = roomInfo
    this.roomId = roomInfo._id
    this.roomCode = roomInfo.code
    this.players = roomInfo.players || []
    this.gameLog = roomInfo.gameLog || []
    this.gameStatus = roomInfo.status || 'waiting'
    this.gameRules = roomInfo.rules
    
    this.notify('roomInfo', roomInfo)
    console.log('🏠 房间信息已更新, 房间号:', this.roomCode)
  }
  
  /**
   * 获取房间信息
   * 用于页面获取当前房间的完整信息
   */
  getRoomInfo() {
    return this.roomInfo
  }
  
  /**
   * 更新玩家列表
   */
  updatePlayers(players: any[]) {
    this.players = players
    this.notify('players', players)
    console.log('👥 玩家列表已更新, 人数:', players.length)
  }
  
  /**
   * 更新游戏日志
   */
  updateGameLog(gameLog: any[]) {
    this.gameLog = gameLog
    this.notify('gameLog', gameLog)
    console.log('📜 游戏日志已更新, 记录数:', gameLog.length)
  }
  
  /**
   * 更新游戏状态
   */
  updateGameStatus(status: string) {
    this.gameStatus = status
    this.notify('gameStatus', status)
    console.log('🎮 游戏状态已更新:', status)
  }
  
  /**
   * 重置房间信息
   */
  resetRoom() {
    this.roomInfo = null
    this.roomId = ''
    this.roomCode = ''
    this.players = []
    this.gameLog = []
    this.gameStatus = 'waiting'
    this.gameRules = null
    
    this.notify('roomInfo', null)
    console.log('🏠 房间信息已重置')
  }
  
  // ==================== 辅助方法 ====================
  
  /**
   * 获取当前用户的玩家信息
   */
  getCurrentPlayer() {
    if (!this.userInfo) return null
    return this.players.find(p => p.id === this.userInfo.openid)
  }
  
  /**
   * 判断当前用户是否是房主
   */
  isRoomOwner(): boolean {
    if (!this.userInfo || !this.roomInfo) return false
    return this.roomInfo.ownerId === this.userInfo.openid
  }
  
  /**
   * 获取最新的游戏日志
   */
  getLatestLog() {
    if (this.gameLog.length === 0) return null
    return this.gameLog[this.gameLog.length - 1]
  }
  
  /**
   * 判断游戏是否开始
   */
  isGameStarted(): boolean {
    return this.gameStatus === 'playing'
  }
  
  /**
   * 判断游戏是否结束
   */
  isGameEnded(): boolean {
    return this.gameStatus === 'finished'
  }
  
  /**
   * 导出状态（用于调试）
   */
  dump() {
    return {
      userInfo: this.userInfo,
      isLoggedIn: this.isLoggedIn,
      roomInfo: {
        roomId: this.roomId,
        roomCode: this.roomCode,
        gameStatus: this.gameStatus,
        playerCount: this.players.length,
        logCount: this.gameLog.length
      }
    }
  }
}

// 导出单例
const store = new Store()

// 在开发环境下，将 store 挂载到 global 供调试
if (typeof global !== 'undefined') {
  (global as any).store = store
}

export default store

