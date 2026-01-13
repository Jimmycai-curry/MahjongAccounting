// 云函数：获取用户统计数据
// 用途：查询用户的游戏统计数据（总场数、胜率、总分等）
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

exports.main = async (event, context) => {
  try {
    const { OPENID } = cloud.getWXContext()
    console.log('📊 获取用户统计, openid:', OPENID)

    // 查询用户统计
    const statsRes = await db.collection('userStats')
      .doc(OPENID)
      .get()

    if (!statsRes.data) {
      // 如果统计数据不存在，返回默认值
      return {
        success: true,
        data: {
          totalGames: 0,
          totalWins: 0,
          totalScore: 0,
          maxWinScore: 0,
          winRate: '0%'
        }
      }
    }

    const stats = statsRes.data

    // 计算胜率
    const winRate = stats.totalGames > 0
      ? Math.round((stats.totalWins / stats.totalGames) * 100) + '%'
      : '0%'

    console.log('✅ 获取统计成功:', stats)

    return {
      success: true,
      data: {
        totalGames: stats.totalGames || 0,
        totalWins: stats.totalWins || 0,
        totalScore: stats.totalScore || 0,
        maxWinScore: stats.maxWinScore || 0,
        winRate: winRate
      }
    }

  } catch (err) {
    console.error('❌ 获取用户统计失败:', err)
    return {
      success: false,
      message: err.message || '获取统计失败'
    }
  }
}



