# 双人壁球在线对战游戏 - 技术架构文档

## 1. 系统架构设计

### 1.1 整体架构图
```mermaid
flowchart LR
    subgraph Client[客户端]
        UI[用户界面]
        Game[游戏引擎]
        WS[WebSocket客户端]
    end
    
    subgraph Server[服务器]
        HTTP[HTTP服务器]
        WS_Server[WebSocket服务器]
        Room[房间管理]
    end
    
    UI <--> Game
    Game <--> WS
    WS <--> WS_Server
    WS_Server <--> Room
    HTTP <--> Room
```

### 1.2 架构说明
- **客户端**: 纯前端实现，负责游戏渲染和用户输入
- **服务器**: Node.js + ws 库，负责房间管理和实时消息转发
- **通信**: WebSocket 实现低延迟实时同步

## 2. 技术选型

### 2.1 前端技术栈
| 技术 | 用途 | 版本 |
|------|------|------|
| HTML5 | 页面结构 | - |
| CSS3 | 样式和动画 | - |
| Canvas API | 游戏渲染 | - |
| JavaScript | 游戏逻辑 | ES6+ |
| WebSocket API | 实时通信 | - |

### 2.2 后端技术栈
| 技术 | 用途 | 版本 |
|------|------|------|
| Node.js | 运行时环境 | 18+ |
| Express | HTTP 服务器 | 4.x |
| ws | WebSocket 服务 | 8.x |
| uuid | 房间ID生成 | 9.x |

## 3. 目录结构

```
/workspace/
├── index.html          # 主页面
├── css/
│   └── style.css      # 样式文件
├── js/
│   ├── game.js        # 游戏主逻辑
│   ├── network.js     # 网络通信
│   └── ui.js          # UI控制
├── server/
│   └── index.js       # 服务器入口
├── package.json       # 依赖配置
└── .trae/
    └── documents/
        ├── PRD-doubles-squash.md
        └── Tech-Architecture.md
```

## 4. 功能模块设计

### 4.1 游戏引擎模块 (game.js)
| 功能 | 描述 |
|------|------|
| 游戏循环 | 60 FPS 主循环 |
| 物理模拟 | 球的运动和碰撞 |
| 碰撞检测 | 球与球拍、墙壁的碰撞 |
| 状态管理 | 游戏状态（等待/进行中/结束） |

### 4.2 网络通信模块 (network.js)
| 功能 | 描述 |
|------|------|
| WebSocket连接 | 建立与管理连接 |
| 消息发送 | 发送玩家输入和状态 |
| 消息接收 | 接收服务器广播 |
| 重连机制 | 断线自动重连 |

### 4.3 服务器模块 (server/index.js)
| 功能 | 描述 |
|------|------|
| 房间管理 | 创建/加入/离开房间 |
| 消息转发 | 转发玩家消息 |
| 状态同步 | 广播游戏状态 |
| 心跳检测 | 保持连接活跃 |

## 5. 数据结构设计

### 5.1 消息协议 (JSON)
```javascript
// 客户端 -> 服务器
{ type: "create_room" }
{ type: "join_room", roomId: "xxx" }
{ type: "player_input", direction: "left" | "right" | "stop" }
{ type: "restart_game" }

// 服务器 -> 客户端
{ type: "room_created", roomId: "xxx" }
{ type: "player_joined", playerId: 1 | 2 }
{ type: "game_state", ball: {...}, paddles: {...}, score: {...} }
{ type: "game_over", winner: 1 | 2 }
{ type: "error", message: "xxx" }
```

### 5.2 游戏状态对象
```javascript
{
  ball: {
    x: number,      // 球X坐标
    y: number,      // 球Y坐标
    vx: number,     // 球X速度
    vy: number,     // 球Y速度
    radius: number  // 球半径
  },
  paddles: {
    player1: { y: number, score: number },
    player2: { y: number, score: number }
  },
  status: "waiting" | "playing" | "paused" | "ended"
}
```

## 6. 游戏物理参数

| 参数 | 值 | 描述 |
|------|-----|------|
| 场地宽度 | 800 | 游戏区域宽度(px) |
| 场地高度 | 500 | 游戏区域高度(px) |
| 球拍宽度 | 100 | 球拍宽度(px) |
| 球拍高度 | 15 | 球拍高度(px) |
| 球半径 | 10 | 球半径(px) |
| 球初始速度 | 5 | 初始速度(px/frame) |
| 球拍速度 | 8 | 球拍移动速度(px/frame) |
| 速度增量 | 1.05 | 每次击球速度增加系数 |

## 7. API 接口定义

### 7.1 HTTP 接口
| 路径 | 方法 | 描述 |
|------|------|------|
| / | GET | 返回主页面 |

### 7.2 WebSocket 消息
| 事件 | 方向 | 描述 |
|------|------|------|
| create_room | C→S | 创建房间 |
| join_room | C→S | 加入房间 |
| player_input | C→S | 玩家输入 |
| restart_game | C→S | 重新开始 |
| room_created | S→C | 房间已创建 |
| player_joined | S→C | 玩家已加入 |
| game_state | S→C | 游戏状态更新 |
| game_over | S→C | 游戏结束 |
| error | S→C | 错误信息 |

## 8. 部署方案

### 8.1 开发环境
- 前端: 直接打开 index.html
- 后端: node server/index.js

### 8.2 生产环境
- 服务器: Railway / Render / Vercel
- 前端: 静态部署
- WebSocket: 与HTTP服务同端口

### 8.3 环境变量
```
PORT=3000           # 服务器端口
```
