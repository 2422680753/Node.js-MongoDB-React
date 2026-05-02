const jwt = require('jsonwebtoken');
const { User, Message, Consultation, Lawyer } = require('../models');

const activeUsers = new Map();

const socketHandler = (io) => {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token?.replace('Bearer ', '');
      
      if (!token) {
        return next(new Error('无访问权限'));
      }
      
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.userId).select('-password');
      
      if (!user) {
        return next(new Error('用户不存在'));
      }
      
      socket.user = user;
      next();
    } catch (error) {
      next(new Error('认证失败'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`用户连接: ${socket.user._id}`);
    
    activeUsers.set(socket.user._id.toString(), socket.id);
    
    socket.on('join_room', async (roomId) => {
      try {
        const consultation = await Consultation.findById(roomId);
        
        if (!consultation) {
          socket.emit('error', { message: '房间不存在' });
          return;
        }
        
        let hasPermission = false;
        
        if (consultation.userId.toString() === socket.user._id.toString()) {
          hasPermission = true;
        } else if (socket.user.role === 'lawyer') {
          const lawyer = await Lawyer.findOne({ userId: socket.user._id });
          if (lawyer && consultation.lawyerId.toString() === lawyer._id.toString()) {
            hasPermission = true;
          }
        }
        
        if (!hasPermission) {
          socket.emit('error', { message: '无权限加入此房间' });
          return;
        }
        
        socket.join(roomId);
        console.log(`用户 ${socket.user._id} 加入房间 ${roomId}`);
        
        socket.to(roomId).emit('user_joined', {
          userId: socket.user._id,
          username: socket.user.username,
          fullName: socket.user.fullName
        });
      } catch (error) {
        console.error('加入房间错误:', error);
        socket.emit('error', { message: '加入房间失败' });
      }
    });
    
    socket.on('leave_room', (roomId) => {
      socket.leave(roomId);
      console.log(`用户 ${socket.user._id} 离开房间 ${roomId}`);
      
      socket.to(roomId).emit('user_left', {
        userId: socket.user._id,
        username: socket.user.username,
        fullName: socket.user.fullName
      });
    });
    
    socket.on('send_message', async (data) => {
      try {
        const { roomId, receiverId, content, type } = data;
        
        if (!content || !content.trim()) {
          socket.emit('error', { message: '消息内容不能为空' });
          return;
        }
        
        const consultation = await Consultation.findById(roomId);
        
        if (!consultation) {
          socket.emit('error', { message: '咨询不存在' });
          return;
        }
        
        let hasPermission = false;
        
        if (consultation.userId.toString() === socket.user._id.toString()) {
          hasPermission = true;
        } else if (socket.user.role === 'lawyer') {
          const lawyer = await Lawyer.findOne({ userId: socket.user._id });
          if (lawyer && consultation.lawyerId.toString() === lawyer._id.toString()) {
            hasPermission = true;
          }
        }
        
        if (!hasPermission) {
          socket.emit('error', { message: '无权限在此咨询中发送消息' });
          return;
        }
        
        let validReceiver = false;
        if (socket.user.role === 'user') {
          const lawyer = await Lawyer.findById(consultation.lawyerId);
          if (lawyer && lawyer.userId.toString() === receiverId) {
            validReceiver = true;
          }
        } else if (socket.user.role === 'lawyer') {
          if (consultation.userId.toString() === receiverId) {
            validReceiver = true;
          }
        }
        
        if (!validReceiver) {
          socket.emit('error', { message: '无效的接收者' });
          return;
        }
        
        const message = new Message({
          consultationId: roomId,
          senderId: socket.user._id,
          receiverId,
          content,
          type: type || 'text'
        });
        
        await message.save();
        await message.populate('senderId', 'fullName avatar');
        
        io.to(roomId).emit('new_message', {
          message: message.toObject(),
          timestamp: new Date()
        });
        
        const receiverSocketId = activeUsers.get(receiverId);
        if (receiverSocketId) {
          io.to(receiverSocketId).emit('message_notification', {
            message: message.toObject(),
            senderName: socket.user.fullName
          });
        }
      } catch (error) {
        console.error('发送消息错误:', error);
        socket.emit('error', { message: '消息发送失败' });
      }
    });
    
    socket.on('typing', (data) => {
      socket.to(data.roomId).emit('user_typing', {
        userId: socket.user._id,
        username: socket.user.username,
        fullName: socket.user.fullName
      });
    });
    
    socket.on('stop_typing', (data) => {
      socket.to(data.roomId).emit('user_stop_typing', {
        userId: socket.user._id,
        username: socket.user.username,
        fullName: socket.user.fullName
      });
    });
    
    socket.on('mark_read', async (data) => {
      try {
        const { messageId } = data;
        
        const message = await Message.findById(messageId);
        
        if (message && message.receiverId.toString() === socket.user._id.toString()) {
          message.isRead = true;
          message.readAt = Date.now();
          await message.save();
          
          io.to(message.consultationId.toString()).emit('message_read', {
            messageId,
            readAt: message.readAt
          });
        }
      } catch (error) {
        console.error('标记已读错误:', error);
      }
    });
    
    socket.on('disconnect', () => {
      console.log(`用户断开连接: ${socket.user._id}`);
      activeUsers.delete(socket.user._id.toString());
    });
  });
};

module.exports = socketHandler;
