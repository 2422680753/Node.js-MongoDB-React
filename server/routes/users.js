const express = require('express');
const auth = require('../middleware/auth');
const { User, Consultation, Review, Lawyer } = require('../models');
const { isValidObjectId, checkConsultationPermission } = require('../middleware/permission');
const { encrypt, decrypt } = require('../utils/encryption');

const router = express.Router();

router.get('/consultations', auth, async (req, res) => {
  try {
    const consultations = await Consultation.find({ userId: req.user._id })
      .populate('lawyerId')
      .populate('documents')
      .sort({ createdAt: -1 });
    
    const decryptedConsultations = consultations.map(consultation => {
      const obj = consultation.toObject();
      return obj;
    });
    
    res.json(decryptedConsultations);
  } catch (error) {
    console.error('获取咨询记录错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

router.get('/consultations/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: '无效的咨询ID格式' });
    }
    
    await checkConsultationPermission(id, req.user);
    
    const consultation = await Consultation.findById(id)
      .populate('lawyerId')
      .populate('documents');
    
    if (!consultation) {
      return res.status(404).json({ message: '咨询记录不存在' });
    }
    
    res.json(consultation.toObject());
  } catch (error) {
    console.error('获取咨询详情错误:', error);
    
    if (error.name === 'PermissionError') {
      return res.status(403).json({ message: error.message });
    }
    
    res.status(500).json({ message: '服务器错误' });
  }
});

router.post('/consultations', auth, async (req, res) => {
  try {
    const { lawyerId, title, description, category } = req.body;
    
    if (!lawyerId) {
      return res.status(400).json({ message: '请选择律师' });
    }
    
    if (!title || !title.trim()) {
      return res.status(400).json({ message: '咨询标题不能为空' });
    }
    
    if (!isValidObjectId(lawyerId)) {
      return res.status(400).json({ message: '无效的律师ID格式' });
    }
    
    const lawyer = await Lawyer.findOne({ 
      userId: lawyerId, 
      isVerified: true,
      isAvailable: true 
    });
    
    if (!lawyer) {
      return res.status(404).json({ message: '律师不存在或不可用' });
    }
    
    const consultation = new Consultation({
      userId: req.user._id,
      lawyerId: lawyer._id,
      title: title.trim(),
      description: description || '',
      category: category || 'general',
      status: 'pending'
    });
    
    await consultation.save();
    
    await consultation.populate('lawyerId');
    
    res.status(201).json({
      message: '咨询创建成功',
      consultation: consultation.toObject()
    });
  } catch (error) {
    console.error('创建咨询错误:', error);
    
    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({ message: errors[0] || '数据验证失败' });
    }
    
    res.status(500).json({ message: '服务器错误' });
  }
});

router.get('/reviews', auth, async (req, res) => {
  try {
    const reviews = await Review.find({ userId: req.user._id })
      .populate('lawyerId')
      .populate('consultationId')
      .sort({ createdAt: -1 });
    
    const decryptedReviews = reviews.map(review => review.toObject());
    
    res.json(decryptedReviews);
  } catch (error) {
    console.error('获取评价记录错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

router.get('/profile', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    
    if (!user) {
      return res.status(404).json({ message: '用户不存在' });
    }
    
    let profile = user.toObject();
    
    if (user.role === 'lawyer') {
      const lawyer = await Lawyer.findOne({ userId: user._id });
      if (lawyer) {
        profile.lawyerProfile = lawyer.toObject();
      }
    }
    
    res.json(profile);
  } catch (error) {
    console.error('获取用户资料错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

router.put('/profile', auth, async (req, res) => {
  try {
    const { fullName, avatar, phone, bio, languages, location } = req.body;
    
    const updateData = {};
    
    if (fullName !== undefined) {
      if (!fullName || !fullName.trim()) {
        return res.status(400).json({ message: '姓名不能为空' });
      }
      updateData.fullName = fullName.trim();
    }
    
    if (avatar !== undefined) {
      updateData.avatar = avatar;
    }
    
    if (phone !== undefined) {
      updateData.phone = phone;
    }
    
    if (bio !== undefined) {
      updateData.bio = bio;
    }
    
    if (languages !== undefined) {
      updateData.languages = languages;
    }
    
    if (location !== undefined) {
      updateData.location = location;
    }
    
    const user = await User.findByIdAndUpdate(
      req.user._id,
      updateData,
      { new: true }
    ).select('-password');
    
    if (!user) {
      return res.status(404).json({ message: '用户不存在' });
    }
    
    res.json({
      message: '资料更新成功',
      user: user.toObject()
    });
  } catch (error) {
    console.error('更新用户资料错误:', error);
    
    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({ message: errors[0] || '数据验证失败' });
    }
    
    res.status(500).json({ message: '服务器错误' });
  }
});

module.exports = router;
