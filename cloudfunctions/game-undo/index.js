// 云函数：撤销操作
// 用途：撤销最近的胡牌或杠牌操作
// 采用"存储原始数据"方案：使用统一的计算工具重新计算分数
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

// 引入统一的计算工具模块（从同目录下的 calculator.js）
const calculator = require('./calculator')

exports.main = async (event, context) => {
  try {
    const { OPENID } = cloud.getWXContext()
    const { roomId, actionId } = event
    
    console.log('↩️ 撤销操作, roomId:', roomId, ', actionId:', actionId)
    
    // 获取房间信息
    const roomRes = await db.collection('rooms').doc(roomId).get()
    if (!roomRes.data) {
      return { 
        success: false, 
        message: '房间不存在' 
      }
    }
    
    const room = roomRes.data
    
    // 查找要撤销的操作
    const actionIndex = room.gameLog.findIndex(a => a.id === actionId)
    if (actionIndex === -1) {
      return { 
        success: false, 
        message: '操作不存在' 
      }
    }
    
    const action = room.gameLog[actionIndex]
    
    // 权限检查：只有操作者本人可以撤销
    if (action.actorId !== OPENID) {
      return { 
        success: false, 
        message: '只能撤销自己的操作' 
      }
    }
    
    // 检查是否可撤销
    if (action.type === 'win') {
      // 胡牌：只能撤销全局最后一条胡牌
      const lastWinIndex = room.gameLog.map(a => a.type).lastIndexOf('win')
      if (actionIndex !== lastWinIndex) {
        return { 
          success: false, 
          message: '只能撤销最近的胡牌' 
        }
      }
    } else if (action.type === 'gang') {
      // 杠牌：可以撤销该玩家自己的最后一条杠牌
      // 找到该玩家所有的杠牌操作
      const playerGangActions = room.gameLog
        .map((a, index) => ({ ...a, originalIndex: index }))
        .filter(a => a.type === 'gang' && a.actorId === OPENID)
      
      // 找到最后一条
      const lastPlayerGangAction = playerGangActions[playerGangActions.length - 1]
      
      if (!lastPlayerGangAction || lastPlayerGangAction.originalIndex !== actionIndex) {
        return { 
          success: false, 
          message: '只能撤销您自己最近的杠牌' 
        }
      }
    }
    
    // 移除该操作
    const newGameLog = room.gameLog.filter(a => a.id !== actionId)
    
    // 使用统一的计算工具重新计算所有玩家分数
    const newPlayers = calculator.recalculateAllScores(
      newGameLog, 
      room.players, 
      room.rules
    )
    
    // 更新房间数据（会触发 watch 推送）
    await db.collection('rooms').doc(roomId).update({
      data: {
        gameLog: newGameLog,
        players: newPlayers,
        updatedAt: Date.now()
      }
    })
    
    console.log('✅ 撤销成功')
    
    return {
      success: true,
      data: {
        gameLog: newGameLog,
        players: newPlayers,
        undoType: action.type  // 返回撤销的类型，前端可以重新打开对应面板
      },
      message: '撤销成功'
    }
    
  } catch (err) {
    console.error('❌ 撤销操作失败:', err)
    return {
      success: false,
      message: err.message || '撤销失败'
    }
  }
}
