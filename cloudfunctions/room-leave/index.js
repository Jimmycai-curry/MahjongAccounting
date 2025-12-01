// 云函数：离开房间
// 用途：玩家退出房间
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  try {
    const { OPENID } = cloud.getWXContext()
    const { roomId } = event
    
    console.log('🚪 离开房间请求, roomId:', roomId, ', openid:', OPENID)
    
    // 获取房间信息
    const roomRes = await db.collection('rooms').doc(roomId).get()
    
    if (!roomRes.data) {
      return { 
        success: false, 
        message: '房间不存在' 
      }
    }
    
    const room = roomRes.data
    
    // 检查用户是否在房间内
    const playerIndex = room.players.findIndex(p => p.id === OPENID)
    if (playerIndex === -1) {
      return { 
        success: false, 
        message: '你不在房间内' 
      }
    }
    
    // 如果游戏已开始，不允许离开
    if (room.status === 'playing') {
      return { 
        success: false, 
        message: '游戏进行中，无法离开' 
      }
    }
    
    // 移除玩家
    const newPlayers = room.players.filter(p => p.id !== OPENID)
    
    // 如果房主离开且还有其他玩家，转让房主
    if (room.ownerId === OPENID && newPlayers.length > 0) {
      newPlayers[0].isOwner = true
      await db.collection('rooms').doc(roomId).update({
        data: {
          ownerId: newPlayers[0].id,
          players: newPlayers,
          updatedAt: Date.now()
        }
      })
      console.log('👑 房主转让给:', newPlayers[0].name)
    } else if (newPlayers.length === 0) {
      // 如果没有玩家了，删除房间
      await db.collection('rooms').doc(roomId).remove()
      console.log('🗑️ 房间已清空，自动删除')
    } else {
      // 普通玩家离开
      await db.collection('rooms').doc(roomId).update({
        data: {
          players: newPlayers,
          updatedAt: Date.now()
        }
      })
    }
    
    console.log('✅ 离开房间成功')
    
    return {
      success: true,
      message: '已离开房间'
    }
    
  } catch (err) {
    console.error('❌ 离开房间失败:', err)
    return {
      success: false,
      message: err.message || '离开房间失败'
    }
  }
}

