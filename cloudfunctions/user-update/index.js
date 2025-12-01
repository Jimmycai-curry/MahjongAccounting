// 云函数：更新用户信息
// 用途：用户修改昵称、头像等个人信息
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

exports.main = async (event, context) => {
  try {
    let { OPENID } = cloud.getWXContext()
    const { nickname, avatar, roomId } = event  // 新增 roomId 参数
    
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
    
    console.log('📝 更新用户信息, openid:', OPENID)
    
    // 构建更新数据
    const updateData = {
      updatedAt: Date.now()
    }
    
    if (nickname) updateData.nickname = nickname
    if (avatar) updateData.avatar = avatar
    
    // 更新用户信息
    // ⭐ 修复：使用手动保存的 openid 字段查询，而非系统 _openid 字段
    await db.collection('users')
      .where({ openid: OPENID })
      .update({
        data: updateData
      })
    
    // 获取更新后的用户信息
    // ⭐ 修复：使用手动保存的 openid 字段查询
    const userRes = await db.collection('users')
      .where({ openid: OPENID })
      .get()
    
    if (userRes.data.length === 0) {
      return {
        success: false,
        message: '用户不存在'
      }
    }
    
    const user = userRes.data[0]
    const userInfo = {
      id: user._id,
      openid: OPENID,
      nickname: user.nickname,
      avatar: user.avatar
    }
    
    console.log('✅ 用户信息更新成功:', userInfo.nickname)
    
    // ==================== 同步更新房间中的玩家信息 ====================
    // 如果提供了 roomId，则同时更新房间中该玩家的昵称和头像
    if (roomId) {
      console.log('🏠 同步更新房间玩家信息, roomId:', roomId)
      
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
              name: user.nickname,    // 更新昵称
              avatar: user.avatar     // 更新头像
            }
            
            // 更新房间数据（会触发实时监听，自动同步到所有客户端）
            await db.collection('rooms').doc(roomId).update({
              data: {
                players: newPlayers,
                updatedAt: Date.now()
              }
            })
            
            console.log('✅ 房间玩家信息同步成功')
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
      data: { userInfo },
      message: '更新成功'
    }
    
  } catch (err) {
    console.error('❌ 更新用户信息失败:', err)
    return {
      success: false,
      message: err.message || '更新失败'
    }
  }
}
