// 云函数：结束游戏
// 用途：结束游戏，保存历史记录，更新用户统计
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
    
    console.log('🏁 结束游戏, roomId:', roomId)
    
    // 获取房间信息
    const roomRes = await db.collection('rooms').doc(roomId).get()
    if (!roomRes.data) {
      return { 
        success: false, 
        message: '房间不存在' 
      }
    }
    
    const room = roomRes.data
    
    // 权限检查：只有房主可以结束游戏
    if (room.ownerId !== OPENID) {
      return { 
        success: false, 
        message: '只有房主可以结束游戏' 
      }
    }
    
    // 计算游戏时长（秒）
    const duration = room.startedAt 
      ? Math.floor((Date.now() - room.startedAt) / 1000)
      : 0
    
    // 保存历史记录（为每个玩家创建一条记录）
    const historyPromises = room.players.map(player => {
      return db.collection('gameHistory').add({
        data: {
          roomId: roomId,
          roomCode: room.code,
          userId: player.id,
          players: room.players,
          gameLog: room.gameLog,
          rules: room.rules,
          duration: duration,
          rounds: room.gameLog.length,
          createdAt: Date.now()
        }
      })
    })
    
    await Promise.all(historyPromises)
    console.log('✅ 历史记录保存成功')
    
    // 更新用户统计（异步，不阻塞响应）
    for (const player of room.players) {
      try {
        const isWinner = player.score > 0
        
        // 获取当前统计
        const statsRes = await db.collection('userStats').doc(player.id).get()
        
        if (statsRes.data) {
          // 更新统计
          const currentMaxWin = statsRes.data.maxWinScore || 0
          await db.collection('userStats').doc(player.id).update({
            data: {
              totalGames: _.inc(1),
              totalWins: isWinner ? _.inc(1) : _.inc(0),
              totalScore: _.inc(player.score),
              maxWinScore: player.score > currentMaxWin ? player.score : currentMaxWin,
              updatedAt: Date.now()
            }
          })
        } else {
          // 创建统计（如果不存在）
          await db.collection('userStats').add({
            data: {
              _id: player.id,
              totalGames: 1,
              totalWins: isWinner ? 1 : 0,
              totalScore: player.score,
              maxWinScore: player.score > 0 ? player.score : 0,
              updatedAt: Date.now()
            }
          })
        }
      } catch (err) {
        console.error('⚠️ 更新用户统计失败:', player.name, err.message)
      }
    }
    
    console.log('✅ 用户统计更新成功')
    
    // 更新房间状态为已结束
    await db.collection('rooms').doc(roomId).update({
      data: {
        status: 'finished',
        endedAt: Date.now(),
        updatedAt: Date.now()
      }
    })
    
    console.log('✅ 游戏结束')
    
    return {
      success: true,
      data: {
        players: room.players,
        duration: duration
      },
      message: '游戏已结束'
    }
    
  } catch (err) {
    console.error('❌ 结束游戏失败:', err)
    return {
      success: false,
      message: err.message || '结束游戏失败'
    }
  }
}

