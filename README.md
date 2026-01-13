# 🀄️ 麻将极速记分

<div align="center">

**一款专为朋友间麻将局设计的极速计分小程序**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![WeChat MiniProgram](https://img.shields.io/badge/WeChat-MiniProgram-green.svg)](https://mp.weixin.qq.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-4.x-blue.svg)](https://www.typescriptlang.org/)

*从赢家报牌到全员分账，仅需8秒*

[快速开始](#-快速开始) • [功能特点](#-核心功能) • [技术栈](#-技术栈) • [文档](#-项目文档)

</div>

---

## 📖 项目简介

麻将极速记分是一款基于**微信小程序**和**云开发**的麻将计分工具，专为解决朋友聚会打麻将时"算分慢、算分错、记账乱"的痛点而生。

### 🎯 核心价值

- **⚡️ 极速体验**：8秒法则 - 从胡牌到结算，全程8秒内完成
- **🤝 透明公开**：实时同步所有玩家屏幕，杜绝记账纠纷
- **🔄 一键撤销**：误操作可立即撤回，无需二次确认
- **🎨 界面精美**：采用 TDesign 组件库，符合麻将国风审美
- **🔧 高度自定义**：支持自定义底分、番型、马数等规则

---

## ✨ 核心功能

### 1️⃣ 房间管理
- ✅ 快速创建房间，生成6位房间码
- ✅ 扫码/输入房间号加入游戏
- ✅ 实时同步房间信息到所有玩家
- ✅ 支持房间分享和小程序码生成

### 2️⃣ 计分系统
- ✅ **胡牌计分**：支持自摸/接炮，19种番型可选，自动计算分数
- ✅ **杠牌计分**：支持明杠/暗杠/补杠，自动分配积分
- ✅ **买马规则**：支持中马加倍计分
- ✅ **一键撤销**：点错立即撤回，重新操作

### 3️⃣ 游戏记录
- ✅ 完整的游戏流水日志
- ✅ 历史战绩查询
- ✅ 个人数据统计（胜率、自摸次数等）
- ✅ 结算页面支持截图分享

### 4️⃣ 个性化设置
- ✅ 自定义头像和昵称
- ✅ 自定义底分和番型规则
- ✅ 规则预设模板（新手/标准/高级）

---

## 🛠 技术栈

### 前端
- **框架**：微信小程序原生开发
- **语言**：TypeScript（严格模式）
- **UI组件库**：TDesign Weixin
- **状态管理**：自研 Store（发布-订阅模式）

### 后端
- **云服务**：微信云开发
- **云函数**：Node.js 16
- **数据库**：云数据库（NoSQL）
- **云存储**：用户头像存储

### 开发工具
- **IDE**：微信开发者工具
- **版本控制**：Git
- **代码规范**：TypeScript ESLint

---

## 🚀 快速开始

### 前置要求

- [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)
- 微信小程序账号（已完成认证）
- Node.js >= 14.x

### 1. 克隆项目

```bash
git clone https://github.com/Jimmycai-curry/MahjongAccounting.git
cd MahjongAccounting
```

### 2. 安装依赖

```bash
npm install
```

### 3. 配置云开发环境

1. 打开微信开发者工具，导入项目
2. 点击顶部【云开发】按钮，开通云开发服务
3. 记录云环境 ID（如：`cloud1-0geroyqk781b1e71`）
4. 修改 `miniprogram/app.ts`，填入你的环境 ID：

```typescript
wx.cloud.init({
  env: 'your-cloud-env-id', // 替换为你的云环境ID
  traceUser: true
})
```

### 4. 创建数据库集合

在云开发控制台 → 数据库，创建以下集合：

| 集合名 | 说明 | 索引配置 |
|--------|------|----------|
| `users` | 用户信息 | 无 |
| `rooms` | 房间信息 | `code` 字段建立唯一索引 |
| `gameHistory` | 游戏历史记录 | 无 |
| `userStats` | 用户统计数据 | 无 |

**重要**：`rooms` 集合的 `code` 字段必须创建唯一索引！

### 5. 上传云函数

在微信开发者工具中，右键点击 `cloudfunctions` 下的每个文件夹，选择【上传并部署：云端安装依赖】。

需要上传的云函数（共13个）：

```
user-login          # 用户登录
user-update         # 更新用户信息
user-uploadAvatar   # 上传头像
user-stats          # 用户统计
room-create         # 创建房间
room-join           # 加入房间
room-leave          # 离开房间
room-generateQRCode # 生成小程序码
game-submitWin      # 提交胡牌
game-submitGang     # 提交杠牌
game-undo           # 撤销操作
game-end            # 结束游戏
history-list        # 历史记录列表
history-detail      # 历史记录详情
```

### 6. 编译运行

点击【编译】按钮，即可在模拟器中预览。

---

## 📁 项目结构

```
MahjongAccounting/
├── cloudfunctions/        # 云函数目录
│   ├── user-login/       # 用户登录
│   ├── room-create/      # 创建房间
│   ├── game-submitWin/   # 提交胡牌
│   └── ...               # 其他云函数
├── miniprogram/          # 小程序前端
│   ├── pages/            # 页面文件
│   │   ├── index/        # 首页（创建/加入房间）
│   │   ├── game/         # 游戏记分台
│   │   ├── settlement/   # 结算页面
│   │   ├── history/      # 历史记录
│   │   ├── profile/      # 个人中心
│   │   └── rules/        # 规则设置
│   ├── store/            # 全局状态管理
│   ├── utils/            # 工具类
│   │   ├── cloud.ts      # 云函数调用封装
│   │   ├── realtime.ts   # 实时数据库封装
│   │   ├── calculator.ts # 分数计算工具
│   │   └── storage.ts    # 本地存储工具
│   ├── static/           # 静态资源
│   ├── types/            # TypeScript 类型定义
│   ├── app.ts            # 应用入口
│   ├── app.json          # 全局配置
│   └── app.wxss          # 全局样式
├── docs/                 # 项目文档
│   ├── prd.md           # 产品需求文档
│   ├── UIUX 设计需求文档.md
│   ├── 麻将计分规则-杠牌和胡牌.md
│   └── ...
├── typings/             # 微信小程序类型定义
├── tsconfig.json        # TypeScript 配置
├── project.config.json  # 项目配置
└── README.md           # 项目说明文档
```

---

## 🎮 使用指南

### 创建游戏

1. 打开小程序首页
2. 点击【创建房间】
3. 设置底分和规则（可使用预设模板）
4. 分享房间码给朋友

### 加入游戏

1. 选择【加入房间】
2. 输入6位房间码或扫描小程序码
3. 进入游戏记分台

### 记分操作

#### 胡牌
1. 点击【我胡了】
2. 选择胡牌类型（自摸/接炮）
3. 选择番型（可多选）
4. 设置中马数量
5. 确认提交，积分自动计算

#### 杠牌
1. 点击【我杠了】
2. 选择杠牌类型（明杠/暗杠/补杠）
3. 若是明杠，选择被杠者
4. 确认提交，积分自动分配

#### 撤销操作
在日志流中点击【撤销】按钮，立即回滚分数

### 结束游戏

1. 点击【结束游戏】
2. 查看结算页面
3. 可截图分享战绩

---

## 🎲 计分规则

### 杠牌计分

| 杠牌类型 | 计分方式 |
|---------|---------|
| **明杠** | 点杠者一人支付 **3倍底分** 给开杠者 |
| **暗杠** | 其他三家每人支付 **2倍底分** 给开杠者 |
| **补杠** | 其他三家每人支付 **1倍底分** 给开杠者 |

### 胡牌番型（部分）

| 番型 | 分数 | 番型 | 分数 |
|------|------|------|------|
| 平胡 | 1分 | 碰碰胡 | 2分 |
| 混一色 | 2分 | 七小对 | 4分 |
| 清一色 | 4分 | 豪华七对 | 6分 |
| 字一色 | 10分 | 十三幺 | 14分 |
| 天胡 | 14分 | 十八罗汉 | 14分 |

**完整规则详见**：[docs/麻将计分规则-杠牌和胡牌.md](docs/麻将计分规则-杠牌和胡牌.md)

### 买马规则

胡牌者中 n 只马，所有输家额外支付胡牌番型的 n 倍分数。

**计算公式**：`(番型1 + 番型2 + ...) × 底分 × (中马数 + 1)`

---

## 📚 项目文档

| 文档 | 说明 |
|------|------|
| [快速开始.md](快速开始.md) | 新手快速上手指南 |
| [prd.md](docs/prd.md) | 产品需求文档 |
| [UIUX 设计需求文档.md](docs/UIUX%20设计需求文档.md) | UI/UX 设计规范 |
| [麻将计分规则-杠牌和胡牌.md](docs/麻将计分规则-杠牌和胡牌.md) | 详细计分规则说明 |
| [环境配置指引.md](docs/环境配置指引.md) | 云开发环境配置 |
| [迁移完成报告.md](迁移完成报告.md) | 项目开发进度报告 |

---

## 🔧 开发规范

### TypeScript 严格模式

- 启用 `strict: true`
- 禁止使用 `any` 类型（除非有明确注释）
- 所有函数必须有参数和返回值类型注解

### 云函数调用规范

```typescript
// ✅ 正确：使用 cloudService 统一调用
try {
  wx.showLoading({ title: '加载中...' })
  const res = await cloudService.call('room-create', { rules })
  wx.hideLoading()
  // 处理成功逻辑
} catch (err: any) {
  wx.hideLoading()
  console.error('❌ 操作失败', err)
  wx.showToast({
    title: err.message || '操作失败',
    icon: 'none'
  })
}
```

### 状态管理规范

```typescript
// ✅ 正确：使用 store 管理状态
const userInfo = store.getUserInfo()
store.setUserInfo(updatedUserInfo)

// 订阅状态变化
store.subscribe('userInfo', (data) => {
  console.log('用户信息变化:', data)
})

// ❌ 错误：直接访问 globalData
const userInfo = getApp().globalData.userInfo
```

### 代码注释规范

- 所有文件顶部必须有用途说明
- 所有函数必须有中文 JSDoc 注释
- 关键业务逻辑必须有行内注释
- 使用 emoji 增强可读性（📄 📡 ✅ ❌）

---

## 🤝 贡献指南

欢迎提交 Issue 和 Pull Request！

### 提交 Issue

- 使用清晰的标题描述问题
- 提供复现步骤和截图
- 标注使用环境（手机型号、微信版本等）

### 提交 Pull Request

1. Fork 本仓库
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 发起 Pull Request

### 开发注意事项

- 遵循项目代码规范
- 补充必要的注释和文档
- 确保 TypeScript 编译无错误
- 测试功能正常后再提交

---

## 📝 待办事项

- [ ] 增加更多番型支持
- [ ] 支持房间密码保护
- [ ] 增加语音播报功能
- [ ] 支持多种计分规则（广东、四川等）
- [ ] 增加好友系统
- [ ] 数据统计图表可视化
- [ ] 暗黑模式支持

---

## 📄 许可证

本项目采用 [MIT](LICENSE) 许可证。

---

## 👨‍💻 作者

**Jimmycai-curry**

- GitHub: [@Jimmycai-curry](https://github.com/Jimmycai-curry)

---

## 🙏 致谢

- [微信小程序官方文档](https://developers.weixin.qq.com/miniprogram/dev/framework/)
- [TDesign Weixin](https://tdesign.tencent.com/miniprogram/getting-started)
- [微信云开发](https://developers.weixin.qq.com/miniprogram/dev/wxcloud/basis/getting-started.html)

---

<div align="center">

**如果这个项目对你有帮助，请给个 ⭐️ Star 支持一下！**

Made with ❤️ by Jimmycai-curry

</div>
