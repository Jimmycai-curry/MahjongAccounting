// 云函数：提交杠牌
// 用途：处理玩家杠牌，计算分数
// 采用"存储原始数据"方案：只保存杠牌的原始信息，不保存计算结果
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command

// 引入统一的计算工具模块（从同目录下的 calculator.js）
const calculator = require('./calculator')

exports.main = async (event, context) => {
  try {
    const { OPENID } = cloud.getWXContext()
    const { roomId, gangType, targetPlayer } = event
    
    console.log('🎴 提交杠牌, roomId:', roomId, ', gangType:', gangType)
    
    // 获取房间信息
    const roomRes = await db.collection('rooms').doc(roomId).get()
    if (!roomRes.data) {
      return { 
        success: false, 
        message: '房间不存在' 
      }
    }
    
    const room = roomRes.data
    
    // 检查游戏状态
    if (room.status !== 'playing') {
      return { 
        success: false, 
        message: '游戏未开始' 
      }
    }
    
    // 获取操作者名称
    const actor = room.players.find(p => p.id === OPENID)
    if (!actor) {
      return { 
        success: false, 
        message: '你不在房间内' 
      }
    }
    
    // 创建操作记录 - 只保存原始数据，不保存计算结果
    const action = {
      id: 'action_' + Date.now(),
      type: 'gang',
      actorId: OPENID,
      // ❌ 不再保存 description（描述）
      // ❌ 不再保存 points（分数）
      // ✅ 只保存原始数据
      gangType: gangType,
      targetPlayer: targetPlayer || null,
      canUndo: true,
      timestamp: Date.now()
    }
    
    // 更新玩家分数
    const baseScore = room.rules.baseScore || 1
    const newPlayers = calculator.updateGangScores(
      room.players,
      OPENID,
      gangType,
      targetPlayer,
      baseScore
    )
    
    // 更新房间数据（会触发 watch 推送）
    await db.collection('rooms').doc(roomId).update({
      data: {
        gameLog: _.push(action),
        players: newPlayers,
        updatedAt: Date.now()
      }
    })
    
    console.log('✅ 杠牌提交成功')
    
    return {
      success: true,
      data: {
        action,
        players: newPlayers
      },
      message: '提交成功'
    }
    
  } catch (err) {
    console.error('❌ 提交杠牌失败:', err)
    return {
      success: false,
      message: err.message || '提交失败'
    }
  }
}
