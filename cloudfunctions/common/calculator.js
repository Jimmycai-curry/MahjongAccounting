// 通用计算工具模块
// 用途：统一处理麻将游戏的分数计算和描述生成
// 所有云函数和小程序都使用这个模块，保证计算逻辑一致

/**
 * 计算胡牌分数
 * @param {object} logItem - 胡牌日志原始数据
 * @param {string} logItem.winType - 胡牌类型：'自摸' 或 '接炮'
 * @param {array} logItem.handTypes - 番型列表 [{name: '平胡', score: 1}]
 * @param {number} logItem.horseCount - 中马数
 * @param {number} baseScore - 底分（从房间规则中获取）
 * @returns {number} 赢家实际获得的总分
 */
function calculateWinPoints(logItem, baseScore) {
  // 1. 计算番型总分（所有番型分数相加）
  const sumOfHandScores = (logItem.handTypes || []).reduce((sum, hand) => {
    return sum + hand.score
  }, 0)
  
  // 2. 计算单个玩家支付的分数
  // 公式：（番型总分）× 底分 × (中马数 + 1)
  const singlePayment = sumOfHandScores * baseScore * (logItem.horseCount + 1)
  
  // 3. 计算赢家实际获得的总分
  if (logItem.winType === '自摸') {
    // 自摸：三家各付 singlePayment，赢家得 3 倍
    return singlePayment * 3
  } else {
    // 接炮：一家付 singlePayment，赢家得 1 倍
    return singlePayment
  }
}

/**
 * 计算杠牌分数
 * @param {object} logItem - 杠牌日志原始数据
 * @param {string} logItem.gangType - 杠牌类型：'明杠'、'补杠'、'暗杠'
 * @param {number} baseScore - 底分
 * @returns {number} 开杠者实际获得的总分
 */
function calculateGangPoints(logItem, baseScore) {
  if (logItem.gangType === '明杠') {
    // 明杠：点杠者一人支付 3 倍底分
    return baseScore * 3
  } else if (logItem.gangType === '补杠') {
    // 补杠：三家各付 1 倍底分，总共 3 倍
    return baseScore * 3
  } else if (logItem.gangType === '暗杠') {
    // 暗杠：三家各付 2 倍底分，总共 6 倍
    return baseScore * 6
  }
  return 0
}

/**
 * 生成胡牌描述文字
 * @param {object} logItem - 胡牌日志原始数据
 * @param {array} players - 玩家列表 [{id, name}]
 * @returns {string} 描述文字，例如："张三 自摸 平胡 (中1马) [李四放炮]"
 */
function generateWinDescription(logItem, players) {
  // 1. 找到胡牌者的名字
  const actor = players.find(p => p.id === logItem.actorId)
  const actorName = actor ? actor.name : '未知玩家'
  
  // 2. 拼接番型名称（多个番型用 + 连接）
  const handNames = (logItem.handTypes || []).map(h => h.name).join(' + ')
  
  // 3. 生成中马描述
  const horseDesc = logItem.horseCount > 0 
    ? ` (中${logItem.horseCount}马)` 
    : ''
  
  // 4. 基础描述：玩家名 + 胡牌类型 + 番型 + 中马数
  let description = `${actorName} ${logItem.winType} ${handNames}${horseDesc}`
  
  // 5. 如果是接炮，加上放炮者信息
  if (logItem.winType === '接炮' && logItem.selectedPlayer) {
    const loser = players.find(p => p.id === logItem.selectedPlayer)
    if (loser) {
      description += ` [${loser.name}放炮]`
    }
  }
  
  return description
}

/**
 * 生成杠牌描述文字
 * @param {object} logItem - 杠牌日志原始数据
 * @param {array} players - 玩家列表
 * @returns {string} 描述文字，例如："张三 暗杠" 或 "张三 明杠 李四"
 */
function generateGangDescription(logItem, players) {
  // 1. 找到开杠者的名字
  const actor = players.find(p => p.id === logItem.actorId)
  const actorName = actor ? actor.name : '未知玩家'
  
  // 2. 基础描述：玩家名 + 杠牌类型
  let description = `${actorName} ${logItem.gangType}`
  
  // 3. 如果是明杠，加上被杠者信息
  if (logItem.gangType === '明杠' && logItem.targetPlayer) {
    const target = players.find(p => p.id === logItem.targetPlayer)
    if (target) {
      description += ` ${target.name}`
    }
  }
  
  return description
}

/**
 * 计算单条日志的显示数据
 * @param {object} logItem - 日志原始数据
 * @param {array} players - 玩家列表
 * @param {number} baseScore - 底分
 * @returns {object} 包含 description 和 points 的显示对象
 */
function calculateLogDisplay(logItem, players, baseScore) {
  let points = 0
  let description = ''
  
  if (logItem.type === 'win') {
    // 胡牌
    points = calculateWinPoints(logItem, baseScore)
    description = generateWinDescription(logItem, players)
  } else if (logItem.type === 'gang') {
    // 杠牌
    points = calculateGangPoints(logItem, baseScore)
    description = generateGangDescription(logItem, players)
  }
  
  return { description, points }
}

/**
 * 更新玩家分数（胡牌）
 * @param {array} players - 玩家列表
 * @param {string} actorId - 胡牌者ID
 * @param {string} winType - 胡牌类型
 * @param {string} selectedPlayer - 放炮者ID（接炮时）
 * @param {number} singlePayment - 单个玩家支付的分数
 * @returns {array} 更新后的玩家列表
 */
function updateWinScores(players, actorId, winType, selectedPlayer, singlePayment) {
  const newPlayers = JSON.parse(JSON.stringify(players))  // 深拷贝
  
  if (winType === '自摸') {
    // 自摸：三家各付，赢家得 3 倍
    newPlayers.forEach(p => {
      if (p.id === actorId) {
        p.score += singlePayment * 3
      } else {
        p.score -= singlePayment
      }
    })
  } else if (winType === '接炮') {
    // 接炮：放炮者独付
    newPlayers.forEach(p => {
      if (p.id === actorId) {
        p.score += singlePayment
      } else if (p.id === selectedPlayer) {
        p.score -= singlePayment
      }
    })
  }
  
  return newPlayers
}

/**
 * 更新玩家分数（杠牌）
 * @param {array} players - 玩家列表
 * @param {string} actorId - 开杠者ID
 * @param {string} gangType - 杠牌类型
 * @param {string} targetPlayer - 被杠者ID（明杠时）
 * @param {number} baseScore - 底分
 * @returns {array} 更新后的玩家列表
 */
function updateGangScores(players, actorId, gangType, targetPlayer, baseScore) {
  const newPlayers = JSON.parse(JSON.stringify(players))  // 深拷贝
  
  if (gangType === '明杠') {
    // 明杠：点杠者一人支付 3 倍底分
    const payment = baseScore * 3
    newPlayers.forEach(p => {
      if (p.id === actorId) {
        p.score += payment
      } else if (p.id === targetPlayer) {
        p.score -= payment
      }
    })
  } else if (gangType === '补杠') {
    // 补杠：三家各付 1 倍底分
    const singlePayment = baseScore
    newPlayers.forEach(p => {
      if (p.id === actorId) {
        p.score += singlePayment * 3
      } else {
        p.score -= singlePayment
      }
    })
  } else if (gangType === '暗杠') {
    // 暗杠：三家各付 2 倍底分
    const singlePayment = baseScore * 2
    newPlayers.forEach(p => {
      if (p.id === actorId) {
        p.score += singlePayment * 3
      } else {
        p.score -= singlePayment
      }
    })
  }
  
  return newPlayers
}

/**
 * 重新计算所有玩家分数（用于撤销操作）
 * @param {array} gameLog - 游戏日志列表
 * @param {array} initialPlayers - 初始玩家列表
 * @param {object} rules - 游戏规则 {baseScore}
 * @returns {array} 重新计算后的玩家列表
 */
function recalculateAllScores(gameLog, initialPlayers, rules) {
  // 1. 重置所有玩家分数为 0
  const players = initialPlayers.map(p => ({ ...p, score: 0 }))
  const baseScore = rules.baseScore || 1
  
  // 2. 重新应用所有操作
  gameLog.forEach(action => {
    if (action.type === 'win') {
      // 胡牌：计算单人支付分数，然后更新所有玩家分数
      const sumOfHandScores = (action.handTypes || []).reduce((sum, h) => sum + h.score, 0)
      const singlePayment = sumOfHandScores * baseScore * (action.horseCount + 1)
      
      if (action.winType === '自摸') {
        players.forEach(p => {
          if (p.id === action.actorId) {
            p.score += singlePayment * 3
          } else {
            p.score -= singlePayment
          }
        })
      } else if (action.winType === '接炮') {
        players.forEach(p => {
          if (p.id === action.actorId) {
            p.score += singlePayment
          } else if (p.id === action.selectedPlayer) {
            p.score -= singlePayment
          }
        })
      }
    } else if (action.type === 'gang') {
      // 杠牌：根据类型更新分数
      if (action.gangType === '明杠') {
        const payment = baseScore * 3
        players.forEach(p => {
          if (p.id === action.actorId) {
            p.score += payment
          } else if (p.id === action.targetPlayer) {
            p.score -= payment
          }
        })
      } else if (action.gangType === '补杠') {
        const singlePayment = baseScore
        players.forEach(p => {
          if (p.id === action.actorId) {
            p.score += singlePayment * 3
          } else {
            p.score -= singlePayment
          }
        })
      } else if (action.gangType === '暗杠') {
        const singlePayment = baseScore * 2
        players.forEach(p => {
          if (p.id === action.actorId) {
            p.score += singlePayment * 3
          } else {
            p.score -= singlePayment
          }
        })
      }
    }
  })
  
  return players
}

// 导出所有函数
module.exports = {
  calculateWinPoints,
  calculateGangPoints,
  generateWinDescription,
  generateGangDescription,
  calculateLogDisplay,
  updateWinScores,
  updateGangScores,
  recalculateAllScores
}


