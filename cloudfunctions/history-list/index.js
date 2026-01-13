// 云函数：获取历史记录列表
// 用途：分页查询用户的游戏历史记录
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

exports.main = async (event, context) => {
  try {
    const { OPENID } = cloud.getWXContext()
    const { page = 1, pageSize = 10 } = event
    
    console.log('📋 获取历史记录列表, page:', page, ', pageSize:', pageSize)
    
    // 计算跳过的记录数
    const skip = (page - 1) * pageSize
    
    // 查询用户的历史记录
    const listRes = await db.collection('gameHistory')
      .where({ userId: OPENID })
      .orderBy('createdAt', 'desc')  // 按时间倒序
      .skip(skip)
      .limit(pageSize)
      .get()
    
    // 获取总数
    const countRes = await db.collection('gameHistory')
      .where({ userId: OPENID })
      .count()
    
    // 格式化历史记录（简化数据，只返回必要字段）
    const list = listRes.data.map(item => {
      // 找到当前用户的分数
      const currentPlayer = item.players.find(p => p.id === OPENID)
      const score = currentPlayer ? currentPlayer.score : 0
      
      // 判断输赢
      const result = score > 0 ? 'win' : score < 0 ? 'lose' : 'draw'
      
      return {
        _id: item._id,
        roomCode: item.roomCode,
        score: score,
        result: result,
        rounds: item.rounds,
        duration: item.duration,
        createdAt: item.createdAt,
        playerCount: item.players.length,
        players: item.players  // 添加完整的玩家列表，用于界面显示
      }
    })
    
    console.log('✅ 查询成功, 共', countRes.total, '条记录')
    
    return {
      success: true,
      data: {
        list: list,
        total: countRes.total,
        page: page,
        pageSize: pageSize,
        hasMore: skip + list.length < countRes.total
      },
      message: '查询成功'
    }
    
  } catch (err) {
    console.error('❌ 获取历史记录失败:', err)
    return {
      success: false,
      message: err.message || '获取历史记录失败'
    }
  }
}

