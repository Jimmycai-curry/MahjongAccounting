// 云函数：获取历史记录详情
// 用途：查询单条游戏历史的完整信息
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

exports.main = async (event, context) => {
  try {
    const { OPENID } = cloud.getWXContext()
    const { historyId } = event
    
    console.log('📄 获取历史记录详情, historyId:', historyId)
    
    // 查询历史记录
    const historyRes = await db.collection('gameHistory').doc(historyId).get()
    
    if (!historyRes.data) {
      return { 
        success: false, 
        message: '历史记录不存在' 
      }
    }
    
    const history = historyRes.data
    
    // 权限检查：只能查看自己参与的游戏
    const isParticipant = history.players.some(p => p.id === OPENID)
    if (!isParticipant) {
      return { 
        success: false, 
        message: '无权查看此记录' 
      }
    }
    
    // 计算一些统计信息
    const currentPlayer = history.players.find(p => p.id === OPENID)
    const winCount = history.gameLog.filter(log => 
      log.type === 'win' && log.actorId === OPENID
    ).length
    const loseCount = history.gameLog.filter(log => 
      log.type === 'win' && log.details && log.details.selectedPlayer === OPENID
    ).length
    
    // 找出赢家和输家
    const sortedPlayers = [...history.players].sort((a, b) => b.score - a.score)
    const winner = sortedPlayers[0]
    const loser = sortedPlayers[sortedPlayers.length - 1]
    
    console.log('✅ 查询成功')
    
    return {
      success: true,
      data: {
        history: {
          ...history,
          stats: {
            currentPlayerScore: currentPlayer ? currentPlayer.score : 0,
            winCount: winCount,
            loseCount: loseCount,
            winner: winner,
            loser: loser
          }
        }
      },
      message: '查询成功'
    }
    
  } catch (err) {
    console.error('❌ 获取历史记录详情失败:', err)
    return {
      success: false,
      message: err.message || '获取历史记录详情失败'
    }
  }
}

