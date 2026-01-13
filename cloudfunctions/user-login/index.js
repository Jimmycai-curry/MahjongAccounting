// 云函数：用户登录
// 用途：处理用户自动登录，创建或更新用户信息
const cloud = require('wx-server-sdk')

// 初始化云开发环境
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV  // 使用当前云开发环境
})

const db = cloud.database()

exports.main = async (event, context) => {
  try {
    // 获取调用者的微信 openid
    let { OPENID } = cloud.getWXContext()
    
    // ==================== 测试模式支持 ====================
    // 当 openid 获取失败时（通常是模拟器环境），启用测试模式
    const isTestMode = event.testMode === true
    
    if ((!OPENID || OPENID === '' || OPENID === 'undefined') && isTestMode) {
      // 使用传入的模拟 openid
      OPENID = event.mockOpenid || 'test_simulator_001'
      console.log('🧪 测试模式启用，使用模拟 openid:', OPENID)
      console.log('💡 提示：正式测试请使用"真机调试"获取真实 openid')
    }
    
    // ⭐ 检查 openid 是否有效（防止插入 null 值导致唯一索引冲突）
    if (!OPENID || OPENID === '' || OPENID === 'undefined') {
      console.error('❌ 无法获取用户 openid')
      console.error('💡 解决方案：')
      console.error('   1. 使用"真机调试"功能（推荐）')
      console.error('   2. 或在调用云函数时传入 { testMode: true }')
      return {
        success: false,
        data: null,
        message: '获取用户身份失败，请使用真机调试或启用测试模式'
      }
    }
    
    console.log('📡 用户登录请求, openid:', OPENID)
    
    // 查询用户是否已存在
    // ⭐ 修复：使用手动保存的 openid 字段查询，而非系统 _openid 字段
    // 这样可以保证在测试模式下也能正确查询
    const userRes = await db.collection('users')
      .where({ openid: OPENID })
      .get()
    
    let userInfo
    
    if (userRes.data.length === 0) {
      // ==================== 新用户：创建记录 ====================
      console.log('✨ 新用户注册')
      
      const createRes = await db.collection('users').add({
        data: {
          openid: OPENID,  // 显式保存 openid，方便后续查询和关联
          nickname: '麻将玩家',  // 默认昵称
          avatar: '/static/logo.png',  // 默认头像（使用本地资源路径）
          createdAt: Date.now(),
          updatedAt: Date.now()
        }
      })
      
      userInfo = {
        id: createRes._id,
        openid: OPENID,
        nickname: '麻将玩家',
        avatar: '/static/logo.png'  // 默认头像（使用本地资源路径）
      }
      
      // 初始化用户统计数据
      try {
        await db.collection('userStats').add({
          data: {
            _id: OPENID,  // 使用 openid 作为主键
            totalGames: 0,
            totalWins: 0,
            totalScore: 0,
            maxWinScore: 0,
            updatedAt: Date.now()
          }
        })
        console.log('✅ 用户统计数据初始化成功')
      } catch (err) {
        console.warn('⚠️ 用户统计数据初始化失败（可能已存在）:', err.message)
      }
      
      console.log('✅ 新用户创建成功:', userInfo.nickname)
      
    } else {
      // ==================== 老用户：返回信息 ====================
      const user = userRes.data[0]
      userInfo = {
        id: user._id,
        openid: OPENID,
        nickname: user.nickname,
        avatar: user.avatar
      }
      
      console.log('👋 老用户登录:', userInfo.nickname)
    }
    
    return {
      success: true,
      data: { userInfo },
      message: '登录成功'
    }
    
  } catch (err) {
    console.error('❌ 登录失败:', err)
    return {
      success: false,
      data: null,
      message: err.message || '登录失败，请重试'
    }
  }
}
