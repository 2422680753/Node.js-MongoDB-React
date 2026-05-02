const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.NODE_ENV === 'production' 
      ? process.env.CLIENT_ORIGIN || 'http://localhost:3000'
      : 'http://localhost:3000',
    methods: ["GET", "POST"],
    credentials: true
  },
  pingTimeout: 60000,
  pingInterval: 25000
});

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));

const corsOptions = {
  origin: process.env.NODE_ENV === 'production'
    ? process.env.CLIENT_ORIGIN || 'http://localhost:3000'
    : ['http://localhost:3000'],
  credentials: true,
  optionsSuccessStatus: 200
};
app.use(cors(corsOptions));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { message: '请求过于频繁，请稍后再试' },
  standardHeaders: true,
  legacyHeaders: false,
});

const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 50,
  message: { message: '上传请求过于频繁，请稍后再试' },
});

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/legal-consultation';

mongoose.connect(MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
  serverSelectionTimeoutMS: 30000,
  socketTimeoutMS: 45000,
});

const db = mongoose.connection;
db.on('error', console.error.bind(console, 'MongoDB连接错误:'));
db.once('open', () => {
  console.log('MongoDB数据库连接成功');
});

db.on('disconnected', () => {
  console.log('MongoDB连接断开，尝试重新连接...');
  mongoose.connect(MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });
});

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const lawyerRoutes = require('./routes/lawyers');
const messageRoutes = require('./routes/messages');
const documentRoutes = require('./routes/documents');
const reviewRoutes = require('./routes/reviews');
const consultationRoutes = require('./routes/consultations');
const uploadRoutes = require('./routes/upload');

app.use('/api', apiLimiter);

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/lawyers', lawyerRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/consultations', consultationRoutes);
app.use('/api/upload', uploadLimiter, uploadRoutes);

const socketHandler = require('./sockets/chat');
socketHandler(io);

app.get('/', (req, res) => {
  res.send('法律咨询平台API服务正在运行');
});

app.use((err, req, res, next) => {
  console.error('错误:', err.message);
  
  if (err.name === 'PermissionError') {
    return res.status(err.statusCode || 403).json({ message: err.message });
  }
  
  if (err.name === 'UnauthorizedError') {
    return res.status(401).json({ message: '无访问权限，请先登录' });
  }
  
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ message: '文件大小超过限制' });
  }
  
  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    return res.status(400).json({ message: '上传文件数量超过限制' });
  }
  
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ message: '请求体过大' });
  }
  
  if (process.env.NODE_ENV === 'production') {
    res.status(500).json({ message: '服务器内部错误' });
  } else {
    res.status(500).json({ message: err.message, stack: err.stack });
  }
});

app.use('*', (req, res) => {
  res.status(404).json({ message: '请求的资源不存在' });
});

process.on('uncaughtException', (err) => {
  console.error('未捕获的异常:', err);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('未处理的Promise拒绝:', reason);
});

const PORT = process.env.PORT || 5000;

server.keepAliveTimeout = 120000;
server.headersTimeout = 120000;

server.listen(PORT, () => {
  console.log(`服务器运行在端口 ${PORT}`);
  console.log(`环境: ${process.env.NODE_ENV || 'development'}`);
});
