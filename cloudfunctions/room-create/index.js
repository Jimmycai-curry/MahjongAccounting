// 云函数：创建房间
// 用途：创建新的麻将游戏房间
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

// 生成6位随机房间号
function generateRoomCode() {
  return Math.floor(100000 + Math.random() * 900000).toString()
}

exports.main = async (event, context) => {
  try {
    let { OPENID } = cloud.getWXContext()
    const { rules } = event  // 游戏规则（底分、番型等）
    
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
    
    console.log('🏠 创建房间请求, openid:', OPENID)
    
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
    
    // 生成唯一房间号（确保不重复）
    let roomCode = generateRoomCode()
    let codeExists = true
    let attempts = 0
    const maxAttempts = 10
    
    while (codeExists && attempts < maxAttempts) {
      const checkRes = await db.collection('rooms')
        .where({ code: roomCode })
        .count()
      
      if (checkRes.total === 0) {
        codeExists = false
      } else {
        roomCode = generateRoomCode()
        attempts++
      }
    }
    
    if (attempts >= maxAttempts) {
      return {
        success: false,
        message: '生成房间号失败，请重试'
      }
    }
    
    // 创建房间数据
    const now = Date.now()
    const roomData = {
      code: roomCode,
      ownerId: OPENID,
      status: 'waiting',  // waiting | playing | finished
      rules: rules || {
        baseScore: 1,
        handTypes: []
      },
      players: [{
        id: OPENID,
        name: user.nickname,
        avatar: user.avatar,
        score: 0,
        isOwner: true
      }],
      gameLog: [],
      createdAt: now,
      updatedAt: now,
      startedAt: null,
      endedAt: null
    }
    
    // 插入数据库
    const roomRes = await db.collection('rooms').add({
      data: roomData
    })
    
    console.log('✅ 房间创建成功, 房间号:', roomCode)
    
    return {
      success: true,
      data: {
        room: {
          _id: roomRes._id,
          ...roomData
        }
      },
      message: '房间创建成功'
    }
    
  } catch (err) {
    console.error('❌ 创建房间失败:', err)
    return {
      success: false,
      message: err.message || '创建房间失败'
    }
  }
}
