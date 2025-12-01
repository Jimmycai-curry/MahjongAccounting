// ============================================
// 示例：存储原始数据的完整实现
// ============================================

// ========== 1. 数据存储层（云数据库） ==========
// 只存储"发生了什么"，不存储计算结果

const 数据库中的日志 = [
  {
    id: 'action_001',
    type: 'win',           // 胡牌
    actorId: 'user123',    // 谁胡的
    winType: '自摸',       // 自摸还是接炮
    handTypes: [           // 什么牌型
      { name: '平胡', score: 1 }
    ],
    horseCount: 1,         // 中了几只马
    selectedPlayer: null,  // 谁放炮（接炮时才有）
    timestamp: 1234567890
    // ❌ 不存储 description（描述）
    // ❌ 不存储 points（分数）
  },
  {
    id: 'action_002',
    type: 'win',
    actorId: 'user456',
    winType: '接炮',
    handTypes: [
      { name: '七小对', score: 4 }
    ],
    horseCount: 0,
    selectedPlayer: 'user123',  // 张三放炮了
    timestamp: 1234567900
  },
  {
    id: 'action_003',
    type: 'gang',          // 杠牌
    actorId: 'user789',
    gangType: '暗杠',      // 什么杠
    targetPlayer: null,    // 被杠的人（明杠时才有）
    timestamp: 1234567910
  }
]

// ========== 2. 计算逻辑层（工具函数） ==========
// 根据原始数据计算分数和描述

/**
 * 计算胡牌分数
 * @param {object} logItem - 日志原始数据
 * @param {number} baseScore - 底分（从房间规则中获取）
 * @returns {number} 赢家实际获得的分数
 */
function calculateWinPoints(logItem, baseScore) {
  // 1. 计算番型总分
  const sumOfHandScores = logItem.handTypes.reduce((sum, hand) => {
    return sum + hand.score
  }, 0)
  
  // 2. 计算单人支付的分数
  // 公式：（番型总分）× 底分 × (中马数 + 1)
  const singlePayment = sumOfHandScores * baseScore * (logItem.horseCount + 1)
  
  // 3. 计算赢家实际获得的总分
  if (logItem.winType === '自摸') {
    // 自摸：三家各付，赢家得 3 倍
    return singlePayment * 3
  } else {
    // 接炮：一家付，赢家得 1 倍
    return singlePayment
  }
}

/**
 * 计算杠牌分数
 * @param {object} logItem - 日志原始数据
 * @param {number} baseScore - 底分
 * @returns {number} 开杠者实际获得的分数
 */
function calculateGangPoints(logItem, baseScore) {
  if (logItem.gangType === '明杠') {
    // 明杠：点杠者一人付 3 倍底分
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
 * 生成日志描述文字
 * @param {object} logItem - 日志原始数据
 * @param {array} players - 玩家列表
 * @returns {string} 描述文字
 */
function generateDescription(logItem, players) {
  // 找到操作者的名字
  const actor = players.find(p => p.id === logItem.actorId)
  const actorName = actor ? actor.name : '未知玩家'
  
  if (logItem.type === 'win') {
    // 胡牌描述
    // 例如："张三 自摸 平胡 (中1马) [李四放炮]"
    
    // 番型名称
    const handNames = logItem.handTypes.map(h => h.name).join(' + ')
    
    // 中马描述
    const horseDesc = logItem.horseCount > 0 
      ? ` (中${logItem.horseCount}马)` 
      : ''
    
    // 基础描述
    let description = `${actorName} ${logItem.winType} ${handNames}${horseDesc}`
    
    // 接炮时，加上放炮者
    if (logItem.winType === '接炮' && logItem.selectedPlayer) {
      const loser = players.find(p => p.id === logItem.selectedPlayer)
      if (loser) {
        description += ` [${loser.name}放炮]`
      }
    }
    
    return description
    
  } else if (logItem.type === 'gang') {
    // 杠牌描述
    // 例如："张三 暗杠" 或 "张三 明杠 李四"
    let description = `${actorName} ${logItem.gangType}`
    
    // 明杠时，加上被杠者
    if (logItem.gangType === '明杠' && logItem.targetPlayer) {
      const target = players.find(p => p.id === logItem.targetPlayer)
      if (target) {
        description += ` ${target.name}`
      }
    }
    
    return description
  }
  
  return '未知操作'
}

// ========== 3. 展示层（小程序页面） ==========
// 将原始数据转换成可显示的数据

Page({
  data: {
    // 房间信息
    roomInfo: {
      rules: {
        baseScore: 1  // 底分
      }
    },
    
    // 玩家列表
    players: [
      { id: 'user123', name: '张三', score: 0 },
      { id: 'user456', name: '李四', score: 0 },
      { id: 'user789', name: '王五', score: 0 },
      { id: 'user000', name: '赵六', score: 0 }
    ],
    
    // 原始日志（从数据库读取）
    rawGameLog: [],
    
    // 显示用的日志（计算后的）
    displayLog: []
  },
  
  /**
   * 当数据库的日志更新时调用
   * 实时监听（watch）触发
   */
  onGameLogUpdate(newRawLog) {
    console.log('📥 收到新日志', newRawLog)
    
    // 重新计算显示数据
    const displayLog = this.calculateDisplayLog(newRawLog)
    
    // 更新页面
    this.setData({
      rawGameLog: newRawLog,
      displayLog: displayLog
    })
  },
  
  /**
   * 将原始日志转换为显示日志
   */
  calculateDisplayLog(rawLog) {
    const baseScore = this.data.roomInfo.rules.baseScore
    const players = this.data.players
    
    // 遍历每条日志，计算分数和描述
    return rawLog.map(item => {
      let points = 0
      let description = ''
      
      if (item.type === 'win') {
        // 计算胡牌分数
        points = calculateWinPoints(item, baseScore)
        description = generateDescription(item, players)
      } else if (item.type === 'gang') {
        // 计算杠牌分数
        points = calculateGangPoints(item, baseScore)
        description = generateDescription(item, players)
      }
      
      // 返回包含计算结果的显示对象
      return {
        ...item,           // 保留原始数据
        description,       // 添加描述（实时计算）
        points,            // 添加分数（实时计算）
        canUndo: true      // 是否可撤销
      }
    })
  },
  
  /**
   * 示例：底分改变时，所有历史记录自动更新
   */
  changeBaseScore(newBaseScore) {
    console.log(`💰 底分改变：${this.data.roomInfo.rules.baseScore} → ${newBaseScore}`)
    
    // 1. 更新规则
    this.setData({
      'roomInfo.rules.baseScore': newBaseScore
    })
    
    // 2. 重新计算所有显示数据
    const displayLog = this.calculateDisplayLog(this.data.rawGameLog)
    
    // 3. 更新页面
    this.setData({
      displayLog: displayLog
    })
    
    console.log('✅ 所有历史记录已自动更新！')
    
    // 🎯 关键：原始数据没变，但显示的分数自动更新了！
  }
})

// ========== 4. 实际运行示例 ==========

// 模拟页面实例
const page = {
  data: {
    roomInfo: { rules: { baseScore: 1 } },
    players: [
      { id: 'user123', name: '张三', score: 0 },
      { id: 'user456', name: '李四', score: 0 },
    ],
    rawGameLog: [],
    displayLog: []
  },
  setData(obj) {
    Object.assign(this.data, obj)
  },
  calculateDisplayLog(rawLog) {
    const baseScore = this.data.roomInfo.rules.baseScore
    const players = this.data.players
    
    return rawLog.map(item => {
      let points = 0
      let description = ''
      
      if (item.type === 'win') {
        points = calculateWinPoints(item, baseScore)
        description = generateDescription(item, players)
      } else if (item.type === 'gang') {
        points = calculateGangPoints(item, baseScore)
        description = generateDescription(item, players)
      }
      
      return { ...item, description, points, canUndo: true }
    })
  },
  onGameLogUpdate(newRawLog) {
    const displayLog = this.calculateDisplayLog(newRawLog)
    this.setData({ rawGameLog: newRawLog, displayLog })
  },
  changeBaseScore(newBaseScore) {
    this.data.roomInfo.rules.baseScore = newBaseScore
    const displayLog = this.calculateDisplayLog(this.data.rawGameLog)
    this.setData({ displayLog })
  }
}

// 测试
console.log('\n========== 测试开始 ==========\n')

// 1. 添加一条胡牌记录（底分=1）
page.onGameLogUpdate([
  {
    id: 'action_001',
    type: 'win',
    actorId: 'user123',
    winType: '自摸',
    handTypes: [{ name: '平胡', score: 1 }],
    horseCount: 1,
    selectedPlayer: null,
    timestamp: Date.now()
  }
])

console.log('📊 底分=1时的显示：')
console.log(page.data.displayLog[0])
// 输出：
// {
//   description: '张三 自摸 平胡 (中1马)',
//   points: 6,  // 1 × 1 × 2 × 3 = 6
//   ...
// }

// 2. 改变底分为2
console.log('\n💰 底分改为2...\n')
page.changeBaseScore(2)

console.log('📊 底分=2时的显示：')
console.log(page.data.displayLog[0])
// 输出：
// {
//   description: '张三 自摸 平胡 (中1马)',
//   points: 12,  // 1 × 2 × 2 × 3 = 12  ← 自动更新了！
//   ...
// }

console.log('\n✅ 看到了吗？')
console.log('原始数据没变，但分数从6变成了12！')
console.log('这就是"存储原始数据，显示时计算"的威力！')

console.log('\n========== 测试结束 ==========\n')

// ========== 5. 关键优势总结 ==========

/*
  🎯 为什么要"存储原始数据，显示时计算"？
  
  1️⃣ 规则改变时的灵活性
     - 底分从1改到2，所有历史记录自动更新
     - 不需要写脚本批量修正数据
  
  2️⃣ 修复bug的便利性
     - 计算公式有bug？改完后所有数据自动修正
     - 当前方案：旧数据永远是错的
  
  3️⃣ 数据一致性保障
     - 只有一个数据源（原始数据）
     - 不会出现"原始数据和计算结果不一致"的bug
  
  4️⃣ 统计分析能力
     - 想知道"平胡出现了多少次"？直接统计原始数据
     - 想知道"平均中马数"？直接分析原始数据
  
  5️⃣ 可审计追溯
     - 可以验证任何一条记录的分数是怎么算出来的
     - 可以重现任何历史时刻的游戏状态
  
  ⚠️ 唯一的代价
     - 每次显示要计算一遍（但100条日志也就几毫秒）
     - 代码稍微复杂一点（但更清晰）
*/

// ========== 6. 性能测试 ==========

console.log('\n========== 性能测试 ==========\n')

// 模拟100条日志
const bigRawLog = []
for (let i = 0; i < 100; i++) {
  bigRawLog.push({
    id: `action_${i}`,
    type: 'win',
    actorId: 'user123',
    winType: '自摸',
    handTypes: [{ name: '平胡', score: 1 }],
    horseCount: Math.floor(Math.random() * 4),
    selectedPlayer: null,
    timestamp: Date.now() + i
  })
}

// 测试计算时间
const startTime = Date.now()
const displayLog = page.calculateDisplayLog(bigRawLog)
const endTime = Date.now()

console.log(`📊 计算100条日志用时：${endTime - startTime}ms`)
console.log('💡 结论：性能完全不是问题！')

console.log('\n========== 性能测试结束 ==========\n')


