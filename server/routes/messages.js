const express = require('express');
const auth = require('../middleware/auth');
const { Message, Consultation, Lawyer } = require('../models');

const router = express.Router();

router.get('/consultation/:consultationId', auth, async (req, res) => {
  try {
    const { consultationId } = req.params;
    const consultation = await Consultation.findById(consultationId);
    
    if (!consultation) {
      return res.status(404).json({ message: '咨询不存在' });
    }
    
    let hasPermission = false;
    
    if (consultation.userId.toString() === req.user._id.toString()) {
      hasPermission = true;
    } else if (req.user.role === 'lawyer') {
      const lawyer = await Lawyer.findOne({ userId: req.user._id });
      if (lawyer && consultation.lawyerId.toString() === lawyer._id.toString()) {
        hasPermission = true;
      }
    }
    
    if (!hasPermission) {
      return res.status(403).json({ message: '无权限访问此咨询的消息' });
    }
    
    const messages = await Message.find({ consultationId })
      .populate('senderId', 'fullName avatar')
      .sort({ createdAt: 1 });
    
    res.json(messages);
  } catch (error) {
    console.error('获取消息列表错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

router.post('/', auth, async (req, res) => {
  try {
    const { consultationId, receiverId, content, type } = req.body;
    
    const consultation = await Consultation.findById(consultationId);
    
    if (!consultation) {
      return res.status(404).json({ message: '咨询不存在' });
    }
    
    let hasPermission = false;
    
    if (consultation.userId.toString() === req.user._id.toString()) {
      hasPermission = true;
    } else if (req.user.role === 'lawyer') {
      const lawyer = await Lawyer.findOne({ userId: req.user._id });
      if (lawyer && consultation.lawyerId.toString() === lawyer._id.toString()) {
        hasPermission = true;
      }
    }
    
    if (!hasPermission) {
      return res.status(403).json({ message: '无权限发送消息' });
    }
    
    const message = new Message({
      consultationId,
      senderId: req.user._id,
      receiverId,
      content,
      type: type || 'text'
    });
    
    await message.save();
    
    await message.populate('senderId', 'fullName avatar');
    
    res.status(201).json({
      message: '消息发送成功',
      data: message
    });
  } catch (error) {
    console.error('发送消息错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

router.put('/:id/read', auth, async (req, res) => {
  try {
    const message = await Message.findById(req.params.id);
    
    if (!message) {
      return res.status(404).json({ message: '消息不存在' });
    }
    
    if (message.receiverId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: '无权限标记此消息' });
    }
    
    message.isRead = true;
    message.readAt = Date.now();
    
    await message.save();
    
    res.json({
      message: '消息已标记为已读',
      data: message
    });
  } catch (error) {
    console.error('标记消息已读错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

module.exports = router;
