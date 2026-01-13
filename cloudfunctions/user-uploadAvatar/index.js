// 云函数：用户头像上传后更新数据库
// 用途：在用户上传头像后，同步更新用户信息和房间信息
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

exports.main = async (event, context) => {
  try {
    let { OPENID } = cloud.getWXContext()
    const { fileID, roomId } = event
    
    // ==================== 测试模式支持 ====================
    // 当 openid 获取失败时（通常是模拟器环境），使用传入的模拟 openid
    const isTestMode = event.testMode === true
    
    if ((!OPENID || OPENID === '' || OPENID === 'undefined') && isTestMode) {
      OPENID = event.mockOpenid || 'test_simulator_001'
      console.log('🧪 测试模式，使用模拟 openid:', OPENID)
    }
    
    // 检查 openid 是否有效
    if (!OPENID || OPENID === '' || OPENID === 'undefined') {
      return {
        success: false,
        message: '获取用户身份失败，请重新登录'
      }
    }
    
    // 检查 fileID 是否提供
    if (!fileID) {
      return {
        success: false,
        message: '头像文件ID不能为空'
      }
    }
    
    console.log('📸 更新用户头像, openid:', OPENID, 'fileID:', fileID)
    
    // ==================== 1. 更新用户信息 ====================
    await db.collection('users')
      .where({ openid: OPENID })
      .update({
        data: {
          avatar: fileID,
          updatedAt: Date.now()
        }
      })
    
    console.log('✅ 用户头像更新成功')
    
    // ==================== 2. 同步更新房间中的玩家信息 ====================
    // 如果在房间中，同步更新房间的玩家信息
    if (roomId) {
      console.log('🏠 同步更新房间玩家头像, roomId:', roomId)
      
      try {
        // 获取房间信息
        const roomRes = await db.collection('rooms').doc(roomId).get()
        
        if (roomRes.data) {
          const room = roomRes.data
          // 找到当前用户在玩家列表中的索引
          const playerIndex = room.players.findIndex(p => p.id === OPENID)
          
          if (playerIndex !== -1) {
            // 更新玩家信息（需要更新整个 players 数组）
            const newPlayers = [...room.players]
            newPlayers[playerIndex] = {
              ...newPlayers[playerIndex],
              avatar: fileID  // 更新头像
            }
            
            // 更新房间数据（会触发实时监听，自动同步到所有客户端）
            await db.collection('rooms').doc(roomId).update({
              data: {
                players: newPlayers,
                updatedAt: Date.now()
              }
            })
            
            console.log('✅ 房间玩家头像同步成功')
          } else {
            console.warn('⚠️ 用户不在该房间内')
          }
        }
      } catch (roomErr) {
        // 房间更新失败不影响用户信息更新
        console.error('⚠️ 更新房间信息失败:', roomErr)
      }
    }
    
    return {
      success: true,
      data: { fileID },
      message: '头像更新成功'
    }
    
  } catch (err) {
    console.error('❌ 上传头像失败:', err)
    return {
      success: false,
      message: err.message || '上传失败'
    }
  }
}


