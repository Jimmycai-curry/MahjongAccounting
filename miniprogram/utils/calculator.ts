// 通用计算工具模块（小程序版本）
// 用途：统一处理麻将游戏的分数计算和描述生成
// 与云函数的 calculator.js 逻辑完全一致

/**
 * 计算胡牌分数
 * @param logItem - 胡牌日志原始数据
 * @param baseScore - 底分（从房间规则中获取）
 * @returns 赢家实际获得的总分
 */
export function calculateWinPoints(logItem: any, baseScore: number): number {
  // 兼容旧数据格式
  const winType = logItem.winType || logItem.details?.winType || '自摸'
  const handTypes = logItem.handTypes || logItem.details?.handTypes || []
  const horseCount = logItem.horseCount ?? logItem.details?.horseCount ?? 0
  
  // 1. 计算番型总分（所有番型分数相加）
  const sumOfHandScores = handTypes.reduce((sum: number, hand: any) => {
    return sum + hand.score
  }, 0)
  
  // 2. 计算单个玩家支付的分数
  // 公式：（番型总分）× 底分 × (中马数 + 1)
  const singlePayment = sumOfHandScores * baseScore * (horseCount + 1)
  
  // 3. 计算赢家实际获得的总分
  if (winType === '自摸') {
    // 自摸：三家各付 singlePayment，赢家得 3 倍
    return singlePayment * 3
  } else {
    // 接炮：一家付 singlePayment，赢家得 1 倍
    return singlePayment
  }
}

/**
 * 计算杠牌分数
 * @param logItem - 杠牌日志原始数据
 * @param baseScore - 底分
 * @returns 开杠者实际获得的总分
 */
export function calculateGangPoints(logItem: any, baseScore: number): number {
  // 兼容旧数据格式
  const gangType = logItem.gangType || logItem.details?.gangType || '明杠'
  
  if (gangType === '明杠') {
    // 明杠：点杠者一人支付 3 倍底分
    return baseScore * 3
  } else if (gangType === '补杠') {
    // 补杠：三家各付 1 倍底分，总共 3 倍
    return baseScore * 3
  } else if (gangType === '暗杠') {
    // 暗杠：三家各付 2 倍底分，总共 6 倍
    return baseScore * 6
  }
  return 0
}

/**
 * 生成胡牌描述文字
 * @param logItem - 胡牌日志原始数据
 * @param players - 玩家列表 [{id, name}]
 * @returns 描述文字，例如："张三 自摸 平胡 (中1马) [李四放炮]"
 */
export function generateWinDescription(logItem: any, players: any[]): string {
  // 兼容旧数据格式：优先从顶层读取，如果没有则从 details 中读取
  const winType = logItem.winType || logItem.details?.winType || '自摸'
  const handTypes = logItem.handTypes || logItem.details?.handTypes || []
  const horseCount = logItem.horseCount ?? logItem.details?.horseCount ?? 0
  const selectedPlayer = logItem.selectedPlayer || logItem.details?.selectedPlayer || null
  
  // 1. 找到胡牌者的名字
  const actor = players.find(p => p.id === logItem.actorId)
  const actorName = actor ? actor.name : '未知玩家'
  
  // 2. 拼接番型名称（多个番型用 + 连接）
  // 加强容错：确保 handTypes 是数组，过滤掉无效数据
  const safeHandTypes = Array.isArray(handTypes) ? handTypes : []
  const handNames = safeHandTypes
    .filter(h => h && h.name)
    .map((h: any) => h.name)
    .join(' + ')
  
  // 如果没有番型名称，使用默认值避免显示空白
  const displayHandNames = handNames || '胜利'
  
  // 3. 生成中马描述
  const horseDesc = horseCount > 0 
    ? ` (中${horseCount}马)` 
    : ''
  
  // 4. 基础描述：玩家名 + 胡牌类型 + 番型 + 中马数
  let description = `${actorName} ${winType} ${displayHandNames}${horseDesc}`
  
  // 5. 如果是接炮，加上放炮者信息
  if (winType === '接炮' && selectedPlayer) {
    const loser = players.find(p => p.id === selectedPlayer)
    if (loser) {
      description += ` [${loser.name}放炮]`
    }
  }
  
  return description
}

/**
 * 生成杠牌描述文字
 * @param logItem - 杠牌日志原始数据
 * @param players - 玩家列表
 * @returns 描述文字，例如："张三 暗杠" 或 "张三 明杠 李四"
 */
export function generateGangDescription(logItem: any, players: any[]): string {
  // 兼容旧数据格式
  const gangType = logItem.gangType || logItem.details?.gangType || '明杠'
  const targetPlayer = logItem.targetPlayer || logItem.details?.targetPlayer || null
  
  // 1. 找到开杠者的名字
  const actor = players.find(p => p.id === logItem.actorId)
  const actorName = actor ? actor.name : '未知玩家'
  
  // 2. 基础描述：玩家名 + 杠牌类型
  let description = `${actorName} ${gangType}`
  
  // 3. 如果是明杠，加上被杠者信息
  if (gangType === '明杠' && targetPlayer) {
    const target = players.find(p => p.id === targetPlayer)
    if (target) {
      description += ` ${target.name}`
    }
  }
  
  return description
}

/**
 * 计算单条日志的显示数据
 * @param logItem - 日志原始数据
 * @param players - 玩家列表
 * @param baseScore - 底分
 * @returns 包含 description 和 points 的显示对象
 */
export function calculateLogDisplay(logItem: any, players: any[], baseScore: number): { description: string, points: number } {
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
 * 计算特定玩家在某条日志中的个人得失分
 * @param logItem - 日志原始数据
 * @param playerId - 玩家ID（openid）
 * @param baseScore - 底分
 * @returns 该玩家的得分（正数）或失分（负数）
 */
export function calculatePlayerPointsInLog(logItem: any, playerId: string, baseScore: number): number {
  if (logItem.type === 'win') {
    // 兼容旧数据格式
    const winType = logItem.winType || logItem.details?.winType || '自摸'
    const handTypes = logItem.handTypes || logItem.details?.handTypes || []
    const horseCount = logItem.horseCount ?? logItem.details?.horseCount ?? 0
    const selectedPlayer = logItem.selectedPlayer || logItem.details?.selectedPlayer || null
    
    // 胡牌逻辑
    const sumOfHandScores = handTypes.reduce((sum: number, hand: any) => {
      return sum + hand.score
    }, 0)
    const singlePayment = sumOfHandScores * baseScore * (horseCount + 1)
    
    if (playerId === logItem.actorId) {
      // 当前玩家是赢家
      if (winType === '自摸') {
        return singlePayment * 3  // 自摸得3倍
      } else {
        return singlePayment  // 接炮得1倍
      }
    } else {
      // 当前玩家不是赢家
      if (winType === '自摸') {
        return -singlePayment  // 自摸时每人失1倍
      } else if (winType === '接炮' && playerId === selectedPlayer) {
        return -singlePayment  // 接炮时只有放炮者失分
      } else {
        return 0  // 接炮时其他人不失分
      }
    }
  } else if (logItem.type === 'gang') {
    // 兼容旧数据格式
    const gangType = logItem.gangType || logItem.details?.gangType || '明杠'
    const targetPlayer = logItem.targetPlayer || logItem.details?.targetPlayer || null
    
    // 杠牌逻辑
    if (playerId === logItem.actorId) {
      // 当前玩家是开杠者
      return calculateGangPoints(logItem, baseScore)
    } else {
      // 当前玩家不是开杠者
      if (gangType === '明杠') {
        // 明杠：只有被杠者失分
        if (playerId === targetPlayer) {
          return -(baseScore * 3)
        } else {
          return 0
        }
      } else if (gangType === '补杠') {
        // 补杠：三家各失1倍底分
        return -baseScore
      } else if (gangType === '暗杠') {
        // 暗杠：三家各失2倍底分
        return -(baseScore * 2)
      }
    }
  }
  
  return 0
}

/**
 * 批量计算游戏日志的显示数据
 * @param rawLog - 原始日志列表
 * @param players - 玩家列表
 * @param baseScore - 底分
 * @returns 包含显示信息的日志列表
 */
export function calculateAllLogDisplays(rawLog: any[], players: any[], baseScore: number): any[] {
  return rawLog.map(item => {
    // ⭐ 优先使用数据库中已有的 description 和 points（兼容旧数据）
    // 如果不存在，则重新计算
    let description = item.description
    let points = item.points
    
    if (!description || points === undefined) {
      const calculated = calculateLogDisplay(item, players, baseScore)
      description = calculated.description
      points = calculated.points
    }
    
    return {
      ...item,           // 保留原始数据
      description,       // 使用已有的或计算后的描述
      points             // 使用已有的或计算后的分数
    }
  })
}

/**
 * 验证房间号是否合法
 * @param roomCode - 房间号
 * @returns 是否合法（6位数字）
 */
export function isValidRoomCode(roomCode: string): boolean {
  // 房间号必须是6位数字
  return /^\d{6}$/.test(roomCode)
}
