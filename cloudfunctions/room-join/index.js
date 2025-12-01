// 云函数：加入房间
// 用途：玩家通过房间号加入游戏
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  try {
    let { OPENID } = cloud.getWXContext()
    const { roomCode } = event
    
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
    
    console.log('🚪 加入房间请求, 房间号:', roomCode, ', openid:', OPENID)
    
    // 验证房间号格式
    if (!roomCode || roomCode.length !== 6) {
      return {
        success: false,
        message: '房间号格式错误'
      }
    }
    
    // 查找房间
    const roomRes = await db.collection('rooms')
      .where({ code: roomCode })
      .get()
    
    if (roomRes.data.length === 0) {
      return { 
        success: false, 
        message: '房间不存在' 
      }
    }
    
    const room = roomRes.data[0]
    
    // 检查房间状态
    if (room.status !== 'waiting') {
      return { 
        success: false, 
        message: '游戏已开始，无法加入' 
      }
    }
    
    // 检查是否已在房间内
    const isInRoom = room.players.some(p => p.id === OPENID)
    if (isInRoom) {
      console.log('✅ 用户已在房间内，直接返回房间信息')
      return {
        success: true,
        data: { room },
        message: '已在房间内'
      }
    }
    
    // 检查房间人数
    if (room.players.length >= 4) {
      return { 
        success: false, 
        message: '房间已满（4/4）' 
      }
    }
    
    // 获取用户信息
    // ⭐ 修复：使用手动保存的 openid 字段查询，而非系统 _openid 字段
    const userRes = await db.collection('users')
      .where({ openid: OPENID })
      .get()
    
    if (userRes.data.length === 0) {
      return { 
        success: false, 
        message: '用户不存在，请先登录' 
      }
    }
    
    const user = userRes.data[0]
    
    // 添加玩家到房间
    const newPlayer = {
      id: OPENID,
      name: user.nickname,
      avatar: user.avatar,
      score: 0,
      isOwner: false
    }
    
    await db.collection('rooms').doc(room._id).update({
      data: {
        players: _.push(newPlayer),
        updatedAt: Date.now()
      }
    })
    
    // 如果凑齐4人，自动开始游戏
    if (room.players.length + 1 === 4) {
      console.log('🎮 房间人数已满，自动开始游戏')
      await db.collection('rooms').doc(room._id).update({
        data: {
          status: 'playing',
          startedAt: Date.now()
        }
      })
    }
    
    // 重新获取房间信息
    const updatedRoomRes = await db.collection('rooms').doc(room._id).get()
    
    console.log('✅ 加入房间成功, 当前人数:', updatedRoomRes.data.players.length)
    
    return {
      success: true,
      data: {
        room: updatedRoomRes.data
      },
      message: '加入成功'
    }
    
  } catch (err) {
    console.error('❌ 加入房间失败:', err)
    return {
      success: false,
      message: err.message || '加入房间失败'
    }
  }
}
