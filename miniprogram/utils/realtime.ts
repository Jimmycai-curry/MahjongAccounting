// 实时数据库监听
// 用途：替代 WebSocket，实现多人实时同步

/**
 * 实时监听回调接口
 */
interface RealtimeCallbacks {
  onPlayersUpdate?: (players: any[]) => void      // 玩家列表更新
  onGameLogUpdate?: (log: any[]) => void         // 游戏日志更新
  onGameStatusChange?: (status: string) => void  // 游戏状态变化
  onRoomUpdate?: (room: any) => void             // 房间信息更新（通用）
}

/**
 * 实时同步服务类
 */
class RealtimeService {
  private watcher: any = null
  private roomId: string = ''
  private callbacks: RealtimeCallbacks = {}
  
  /**
   * 开始监听房间数据变化
   * @param roomId 房间ID
   * @param callbacks 回调函数
   */
  watchRoom(roomId: string, callbacks: RealtimeCallbacks) {
    // 如果已经在监听，先关闭
    if (this.watcher) {
      this.close()
    }
    
    this.roomId = roomId
    this.callbacks = callbacks
    
    const db = wx.cloud.database()
    
    console.log('📡 开始监听房间:', roomId)
    
    this.watcher = db.collection('rooms')
      .doc(roomId)
      .watch({
        onChange: (snapshot: any) => {
          console.log('🔔 房间数据变化', snapshot.docChanges.length, '个变更')
          this.handleChange(snapshot)
        },
        onError: (err: any) => {
          console.error('❌ watch 错误:', err)
          
          // 尝试重连（3秒后）
          setTimeout(() => {
            if (this.roomId) {
              console.log('🔄 尝试重新连接...')
              this.watchRoom(this.roomId, this.callbacks)
            }
          }, 3000)
        }
      })
  }
  
  /**
   * 处理数据变化
   */
  private handleChange(snapshot: any) {
    if (snapshot.docChanges.length === 0) {
      return
    }
    
    const change = snapshot.docChanges[0]
    const doc = snapshot.docs[0]
    
    if (!doc) {
      console.warn('⚠️ 房间数据不存在')
      return
    }
    
    // 初始化数据（第一次连接）
    if (change.queueType === 'init') {
      console.log('📥 初始化房间数据')
      if (this.callbacks.onRoomUpdate) {
        this.callbacks.onRoomUpdate(doc)
      }
      return
    }
    
    // 数据更新
    if (change.queueType === 'update') {
      const updatedFields = change.updatedFields || {}
      
      console.log('🔄 字段更新:', Object.keys(updatedFields))
      
      // 玩家列表变化
      if (updatedFields.players && this.callbacks.onPlayersUpdate) {
        this.callbacks.onPlayersUpdate(doc.players)
      }
      
      // 游戏日志变化
      if (updatedFields.gameLog && this.callbacks.onGameLogUpdate) {
        this.callbacks.onGameLogUpdate(doc.gameLog)
      }
      
      // 游戏状态变化
      if (updatedFields.status && this.callbacks.onGameStatusChange) {
        this.callbacks.onGameStatusChange(doc.status)
      }
      
      // 通用更新回调
      if (this.callbacks.onRoomUpdate) {
        this.callbacks.onRoomUpdate(doc)
      }
    }
  }
  
  /**
   * 注册单个回调
   */
  on(event: keyof RealtimeCallbacks, callback: Function) {
    this.callbacks[event] = callback as any
  }
  
  /**
   * 移除单个回调
   */
  off(event: keyof RealtimeCallbacks) {
    delete this.callbacks[event]
  }
  
  /**
   * 关闭监听
   */
  close() {
    if (this.watcher) {
      this.watcher.close()
      this.watcher = null
      this.roomId = ''
      this.callbacks = {}
      console.log('🔌 关闭房间监听')
    }
  }
  
  /**
   * 获取当前监听的房间ID
   */
  getCurrentRoomId(): string {
    return this.roomId
  }
  
  /**
   * 是否正在监听
   */
  isWatching(): boolean {
    return this.watcher !== null
  }
}

// 导出单例
export default new RealtimeService()

