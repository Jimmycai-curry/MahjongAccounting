// =============================================================================
// 麻将极速记分 - 类型定义文件
// 用途：定义所有业务实体的 TypeScript 接口，消除 any 类型
// =============================================================================

/**
 * 游戏状态枚举
 */
export enum GameStatus {
  WAITING = 'waiting',    // 等待开始
  PLAYING = 'playing',    // 游戏中
  FINISHED = 'finished'   // 已结束
}

/**
 * 胡牌类型
 */
export enum WinType {
  ZIMO = '自摸',          // 自摸
  JIEPAO = '接炮'         // 接炮
}

/**
 * 杠牌类型
 */
export enum GangType {
  MINGGANG = '明杠',      // 明杠
  BUGANG = '补杠',        // 补杠
  ANGGANG = '暗杠'        // 暗杠
}

/**
 * 用户信息接口
 */
export interface UserInfo {
  id: string              // 用户ID（数据库自增ID）
  openid: string          // 微信OpenID
  nickname: string        // 用户昵称
  avatar: string          // 头像URL
  createdAt?: number       // 创建时间戳
  updatedAt?: number       // 更新时间戳
}

/**
 * 玩家信息接口
 */
export interface Player {
  id: string              // 玩家ID（对应用户openid）
  name: string            // 玩家昵称
  avatar: string          // 头像URL
  score: number           // 当前分数
  isOwner: boolean        // 是否是房主
  position?: number       // 座位位置（1-4）
}

/**
 * 番型接口
 */
export interface HandType {
  id: string              // 番型ID
  name: string            // 番型名称
  score: number           // 番型分数
  category: 'basic' | 'advanced'  // 番型类别
  description?: string    // 番型描述
  selected?: boolean      // 是否已选中
}

/**
 * 游戏规则接口
 */
export interface GameRules {
  baseScore: number       // 底分
  handTypes: HandType[]   // 番型设置
  maxPlayers: number      // 最大玩家数（固定4）
  customRules?: {        // 自定义规则
    enableBuyHorse?: boolean  // 是否启用买马
    horseCount?: number      // 默认中马数
  }
}

/**
 * 游戏日志记录接口
 */
export interface GameLog {
  id: string              // 记录ID（时间戳+随机数）
  type: 'win' | 'gang'    // 记录类型：胡牌或杠牌
  playerId: string        // 执行操作的玩家ID
  timestamp: number       // 操作时间戳
  
  // 胡牌记录
  winType?: WinType       // 胡牌类型（自摸/接炮）
  handTypes?: string[]    // 选中的番型名称数组
  horseCount?: number     // 中马数
  score?: number          // 本次得分
  loserId?: string        // 放炮的玩家ID（仅接炮时）
  
  // 杠牌记录
  gangType?: GangType     // 杠牌类型
  targetPlayerId?: string // 被杠的玩家ID（仅明杠时）
  gangScore?: number      // 杠牌得分
}

/**
 * 房间信息接口
 */
export interface RoomInfo {
  _id: string             // 数据库ID
  code: string            // 6位房间号
  ownerId: string         // 房主ID
  status: GameStatus      // 房间状态
  rules: GameRules        // 游戏规则
  players: Player[]       // 玩家列表
  gameLog: GameLog[]      // 游戏日志
  createdAt: number       // 创建时间
  updatedAt: number       // 更新时间
  startedAt: number | null // 游戏开始时间
  endedAt: number | null   // 游戏结束时间
}

/**
 * 用户统计接口
 */
export interface UserStats {
  _id: string             // 统计ID（对应用户openid）
  totalGames: number      // 总游戏场次
  totalWins: number       // 总胜利次数
  totalScore: number      // 总得分
  maxWinScore: number     // 单局最高得分
  winRate: number         // 胜率（计算得出）
  updatedAt: number       // 更新时间
}

/**
 * 历史记录接口（用于列表显示）
 */
export interface HistoryRecord {
  _id: string             // 历史记录ID
  roomCode: string        // 房间号
  roomId: string          // 房间数据库ID
  startTime: number       // 开始时间
  endTime: number         // 结束时间
  duration: number        // 游戏时长（毫秒）
  finalPlayers: Player[]  // 最终玩家排名
  winner: Player          // 获胜玩家
  gameLog: GameLog[]      // 完整游戏日志
  totalRounds: number     // 总局数
}

/**
 * 云函数返回结果接口
 */
export interface CloudFunctionResult {
  success: boolean        // 是否成功
  data?: any              // 成功时的数据
  message?: string        // 成功/失败消息
  errorCode?: string      // 错误代码
  errorDetail?: string    // 错误详情
}

/**
 * 分数动画参数接口
 */
export interface ScoreAnimationParams {
  element: any            // 页面实例（因为小程序Page类型复杂，暂时用any）
  targetDataKey: string   // 目标数据key，如'players[0].score'
  oldScore: number        // 旧分数
  newScore: number        // 新分数
  duration?: number       // 动画时长（毫秒），默认1000ms
  onComplete?: () => void // 动画完成回调
}

/**
 * 实时监听配置接口
 */
export interface RealtimeConfig {
  roomId: string          // 房间ID
  onRoomUpdate?: (roomInfo: RoomInfo) => void  // 房间更新回调
  onPlayerUpdate?: (players: Player[]) => void // 玩家更新回调
  onLogUpdate?: (gameLog: GameLog[]) => void   // 日志更新回调
  onError?: (error: Error) => void             // 错误回调
}

/**
 * 创建房间参数接口
 */
export interface CreateRoomParams {
  rules: GameRules        // 游戏规则
  testMode?: boolean      // 是否启用测试模式
  mockOpenid?: string     // 模拟openid（测试模式用）
}

/**
 * 加入房间参数接口
 */
export interface JoinRoomParams {
  roomCode: string        // 房间号
  testMode?: boolean      // 是否启用测试模式
  mockOpenid?: string     // 模拟openid（测试模式用）
}

/**
 * 提交胡牌参数接口
 */
export interface SubmitWinParams {
  roomId: string          // 房间ID
  winType: WinType        // 胡牌类型
  handTypeNames: string[] // 选中的番型名称
  horseCount: number      // 中马数
  loserId?: string        // 放炮玩家ID（接炮时）
}

/**
 * 提交杠牌参数接口
 */
export interface SubmitGangParams {
  roomId: string          // 房间ID
  gangType: GangType      // 杠牌类型
  targetPlayerId?: string // 被杠玩家ID（明杠时）
}

/**
 * 撤销操作参数接口
 */
export interface UndoParams {
  roomId: string          // 房间ID
  logId: string           // 要撤销的日志ID
}

/**
 * 游戏页数据接口
 */
export interface GamePageData {
  // 房间信息
  roomInfo: RoomInfo
  
  // 玩家相关
  players: Player[]
  otherPlayers: Player[]  // 其他玩家（不包括自己）
  currentUser: UserInfo   // 当前用户
  
  // 游戏相关
  gameLog: GameLog[]
  reversedLog: GameLog[]  // 倒序日志（用于显示）
  
  // 规则相关
  baseScore: number
  handTypes: HandType[]
  basicHandTypes: HandType[]
  advancedHandTypes: HandType[]
  
  // UI状态
  showWinPanel: boolean
  showGangPanel: boolean
  showMenuPanel: boolean
  showEditPanel: boolean
  showShareModal: boolean
  
  // 胡牌面板状态
  winType: WinType
  selectedLoser: string
  horseCount: number
  selectedHandTypes: HandType[]
  totalScore: number
  selectedHandTypeNames: string
  
  // 杠牌面板状态
  gangType: GangType
}

/**
 * 首页数据接口
 */
export interface IndexPageData {
  currentUser: UserInfo
  roomCode: string
  isLoading: boolean
}

/**
 * 规则页数据接口
 */
export interface RulesPageData {
  baseScore: number
  handTypes: HandType[]
  isLoading: boolean
}

/**
 * 个人中心数据接口
 */
export interface ProfilePageData {
  userInfo: UserInfo
  userStats: UserStats | null
  isLoading: boolean
}

/**
 * 历史记录数据接口
 */
export interface HistoryPageData {
  historyList: HistoryRecord[]
  page: number
  pageSize: number
  hasMore: boolean
  isLoading: boolean
}

/**
 * 结算页数据接口
 */
export interface SettlementPageData {
  players: Player[]
  winner: Player | null
  roomCode: string
  startTime: number
  endTime: number
  duration: number
}
