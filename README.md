# 法律咨询平台 (Legal Consultation Platform)

一个连接用户与专业律师的在线法律咨询平台，支持实时文字聊天、文档上传与审核、咨询记录管理等功能。

## 功能特性

### 用户功能
- 📝 用户注册与登录（支持普通用户和律师角色）
- 🔍 浏览和搜索律师列表（按专业领域、评分筛选）
- 💬 与律师进行实时文字聊天
- 📄 上传合同、协议等法律文档
- 📋 查看历史咨询记录
- ⭐ 对律师服务进行评价和打分

### 律师功能
- 👨‍⚖️ 管理个人资料和专业信息
- 📊 律师工作台（查看咨询统计）
- ✏️ 在线编辑文档并标注修改建议
- 📋 管理咨询状态（接受、进行中、完成）
- 💬 实时回复用户咨询

### 核心功能
- ⚡ 实时聊天（基于 Socket.io）
- 📁 文件上传与下载
- 📝 文档标注功能
- 🔐 JWT 身份认证
- 🌟 律师评分系统
- 📱 响应式设计

## 技术栈

### 后端
- **Node.js** - 服务器运行环境
- **Express.js** - Web 应用框架
- **MongoDB** - 数据库
- **Mongoose** - MongoDB ODM
- **Socket.io** - 实时通信
- **JWT** - 身份认证
- **Multer** - 文件上传
- **Bcrypt.js** - 密码加密

### 前端
- **React** - 用户界面框架
- **React Router** - 路由管理
- **Axios** - HTTP 客户端
- **Socket.io-client** - 实时通信客户端
- **React Quill** - 富文本编辑器

## 项目结构

```
Node.js-MongoDB-React/
├── server/                    # 后端代码
│   ├── middleware/           # 中间件
│   │   ├── auth.js          # JWT 认证中间件
│   │   └── upload.js        # 文件上传中间件
│   ├── models/              # 数据库模型
│   │   ├── User.js          # 用户模型
│   │   ├── Lawyer.js        # 律师模型
│   │   ├── Message.js       # 消息模型
│   │   ├── Document.js      # 文档模型
│   │   ├── Review.js        # 评价模型
│   │   ├── Consultation.js  # 咨询模型
│   │   └── index.js         # 模型导出
│   ├── routes/              # API 路由
│   │   ├── auth.js          # 认证路由
│   │   ├── users.js         # 用户路由
│   │   ├── lawyers.js       # 律师路由
│   │   ├── messages.js      # 消息路由
│   │   ├── documents.js     # 文档路由
│   │   ├── reviews.js       # 评价路由
│   │   └── consultations.js # 咨询路由
│   ├── sockets/             # Socket.io 处理
│   │   └── chat.js          # 聊天功能
│   ├── server.js            # 服务器入口
│   ├── package.json         # 后端依赖
│   └── .env.example         # 环境变量示例
├── client/                   # 前端代码
│   ├── public/              # 静态资源
│   │   └── index.html       # HTML 入口
│   ├── src/
│   │   ├── components/      # 组件
│   │   │   └── Header.js    # 头部导航
│   │   ├── context/         # React Context
│   │   │   ├── AuthContext.js    # 认证上下文
│   │   │   └── SocketContext.js  # Socket 上下文
│   │   ├── pages/           # 页面组件
│   │   │   ├── Home.js           # 首页
│   │   │   ├── Login.js          # 登录页
│   │   │   ├── Register.js       # 注册页
│   │   │   ├── LawyerList.js     # 律师列表
│   │   │   ├── LawyerDetail.js   # 律师详情
│   │   │   ├── ChatRoom.js       # 聊天室
│   │   │   ├── Consultations.js  # 咨询记录
│   │   │   ├── Documents.js      # 文档管理
│   │   │   ├── Profile.js        # 个人资料
│   │   │   └── LawyerDashboard.js # 律师工作台
│   │   ├── services/        # API 服务
│   │   │   └── api.js       # API 封装
│   │   ├── App.js           # 主应用组件
│   │   ├── index.js         # 入口文件
│   │   └── index.css        # 全局样式
│   └── package.json         # 前端依赖
├── .gitignore
└── README.md
```

## 安装与运行

### 前置要求
- Node.js (v16+)
- MongoDB (v4.4+)
- npm 或 yarn

### 安装步骤

1. **克隆仓库**
```bash
git clone <repository-url>
cd Node.js-MongoDB-React
```

2. **安装后端依赖**
```bash
cd server
npm install
```

3. **安装前端依赖**
```bash
cd ../client
npm install
```

4. **配置环境变量**
```bash
cd ../server
cp .env.example .env
```

编辑 `.env` 文件：
```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/legal-consultation
JWT_SECRET=your_secure_jwt_secret_key_here
NODE_ENV=development
```

5. **启动 MongoDB**
确保 MongoDB 服务正在运行：
```bash
mongod
```

6. **启动后端服务器**
```bash
cd server
npm run dev
```
后端服务器将运行在 http://localhost:5000

7. **启动前端开发服务器**
```bash
cd client
npm start
```
前端应用将运行在 http://localhost:3000

### 生产环境部署

1. **构建前端**
```bash
cd client
npm run build
```

2. **启动生产服务器**
```bash
cd server
npm start
```

## API 文档

### 认证 API
- `POST /api/auth/register` - 用户注册
- `POST /api/auth/login` - 用户登录
- `GET /api/auth/me` - 获取当前用户信息
- `PUT /api/auth/me` - 更新用户信息

### 律师 API
- `GET /api/lawyers` - 获取律师列表
- `GET /api/lawyers/:id` - 获取律师详情
- `PUT /api/lawyers/profile` - 更新律师资料
- `GET /api/lawyers/consultations/my` - 获取律师的咨询记录

### 咨询 API
- `POST /api/users/consultations` - 创建咨询
- `GET /api/users/consultations` - 获取用户咨询列表
- `GET /api/consultations/:id` - 获取咨询详情
- `PUT /api/consultations/:id/status` - 更新咨询状态

### 消息 API
- `GET /api/messages/consultation/:id` - 获取咨询的消息列表
- `POST /api/messages` - 发送消息
- `PUT /api/messages/:id/read` - 标记消息已读

### 文档 API
- `GET /api/documents/my` - 获取我的文档
- `GET /api/documents/consultation/:id` - 获取咨询的文档
- `POST /api/documents/upload` - 上传文档
- `GET /api/documents/download/:id` - 下载文档
- `POST /api/documents/:id/annotations` - 添加文档标注
- `DELETE /api/documents/:id` - 删除文档

### 评价 API
- `POST /api/reviews` - 创建评价
- `GET /api/reviews/lawyer/:id` - 获取律师评价
- `GET /api/reviews/my` - 获取我的评价

## 数据模型

### User (用户)
```javascript
{
  username: String,
  email: String,
  password: String (加密),
  fullName: String,
  phone: String,
  avatar: String,
  role: 'user' | 'lawyer' | 'admin',
  isVerified: Boolean,
  lastLogin: Date
}
```

### Lawyer (律师)
```javascript
{
  userId: ObjectId (引用 User),
  licenseNumber: String,
  specialization: [String],
  experienceYears: Number,
  education: [{ degree, university, year }],
  certifications: [{ name, issuingAuthority, date }],
  hourlyRate: Number,
  bio: String,
  languages: [String],
  location: String,
  rating: Number,
  reviewCount: Number,
  isAvailable: Boolean,
  isVerified: Boolean
}
```

### Consultation (咨询)
```javascript
{
  userId: ObjectId (引用 User),
  lawyerId: ObjectId (引用 Lawyer),
  title: String,
  description: String,
  category: String,
  status: 'pending' | 'active' | 'completed' | 'cancelled',
  startTime: Date,
  endTime: Date,
  duration: Number (分钟),
  totalCost: Number,
  hasReviewed: Boolean,
  documents: [ObjectId (引用 Document)]
}
```

### Message (消息)
```javascript
{
  consultationId: ObjectId (引用 Consultation),
  senderId: ObjectId (引用 User),
  receiverId: ObjectId (引用 User),
  content: String,
  type: 'text' | 'image' | 'file',
  isRead: Boolean,
  readAt: Date
}
```

### Document (文档)
```javascript
{
  consultationId: ObjectId (引用 Consultation),
  ownerId: ObjectId (引用 User),
  title: String,
  description: String,
  filePath: String,
  fileType: String,
  fileSize: Number,
  originalName: String,
  version: Number,
  previousVersions: [{ version, filePath, createdAt }],
  annotations: [{
    userId: ObjectId,
    content: String,
    position: { start, end },
    createdAt: Date
  }],
  editedBy: [ObjectId],
  isPublic: Boolean,
  sharedWith: [ObjectId]
}
```

### Review (评价)
```javascript
{
  userId: ObjectId (引用 User),
  lawyerId: ObjectId (引用 Lawyer),
  consultationId: ObjectId (引用 Consultation),
  rating: Number (1-5),
  comment: String,
  isAnonymous: Boolean,
  helpful: Number
}
```

## 使用指南

### 1. 用户注册与登录
1. 访问首页 http://localhost:3000
2. 点击"注册"按钮
3. 选择角色（普通用户或律师）
4. 填写注册信息
5. 使用注册的邮箱和密码登录

### 2. 用户发起咨询
1. 登录后，点击"律师列表"
2. 浏览或搜索律师
3. 点击律师进入详情页
4. 点击"发起咨询"按钮
5. 填写咨询信息并提交

### 3. 实时聊天
1. 进入"我的咨询"页面
2. 点击"开始聊天"
3. 在聊天界面发送消息
4. 可上传文档供律师查看

### 4. 律师接受咨询
1. 律师登录后进入"律师工作台"
2. 查看待处理的咨询
3. 点击"接受咨询"
4. 开始与用户聊天

### 5. 文档标注
1. 在聊天界面上传文档
2. 律师可在"我的文档"中查看文档
3. 点击"添加标注"添加修改建议
4. 用户可查看律师的标注

### 6. 评价律师
1. 咨询完成后
2. 在咨询记录中点击"评价律师"
3. 给出评分和评论
4. 提交评价

## 开发说明

### 添加新功能
1. 后端：在 `server/routes/` 添加路由，`server/models/` 添加模型
2. 前端：在 `client/src/pages/` 添加页面，`client/src/services/api.js` 添加 API 调用

### 代码规范
- 使用 ES6+ 语法
- 遵循 RESTful API 设计规范
- 使用 JWT 进行身份认证
- 密码使用 bcrypt 加密存储

### 安全性考虑
- JWT Token 过期时间：7天
- 密码使用 bcrypt 加盐加密
- 文件上传限制类型和大小（最大10MB）
- API 端点需要认证才能访问

## 许可证

MIT License

## 贡献

欢迎提交 Issue 和 Pull Request！
