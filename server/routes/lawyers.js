const express = require('express');
const auth = require('../middleware/auth');
const { Lawyer, User, Consultation, Review } = require('../models');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const { specialization, minRating, search } = req.query;
    
    let query = { isVerified: true, isAvailable: true };
    
    if (specialization) {
      query.specialization = { $in: [specialization] };
    }
    
    if (minRating) {
      query.rating = { $gte: Number(minRating) };
    }
    
    if (search) {
      const users = await User.find({
        $or: [
          { fullName: { $regex: search, $options: 'i' } },
          { username: { $regex: search, $options: 'i' } }
        ],
        role: 'lawyer'
      }).select('_id');
      
      const userIds = users.map(u => u._id);
      query.userId = { $in: userIds };
    }
    
    const lawyers = await Lawyer.find(query)
      .populate('userId', 'fullName username avatar')
      .sort({ rating: -1, reviewCount: -1 });
    
    res.json(lawyers);
  } catch (error) {
    console.error('获取律师列表错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const lawyer = await Lawyer.findOne({ userId: req.params.id })
      .populate('userId', 'fullName username avatar email');
    
    if (!lawyer) {
      return res.status(404).json({ message: '律师不存在' });
    }
    
    const reviews = await Review.find({ lawyerId: lawyer._id })
      .populate('userId', 'fullName avatar')
      .sort({ createdAt: -1 })
      .limit(10);
    
    res.json({
      lawyer,
      reviews
    });
  } catch (error) {
    console.error('获取律师详情错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

router.put('/profile', auth, async (req, res) => {
  try {
    if (req.user.role !== 'lawyer') {
      return res.status(403).json({ message: '无权限访问' });
    }
    
    const {
      licenseNumber,
      specialization,
      experienceYears,
      education,
      certifications,
      hourlyRate,
      bio,
      languages,
      location
    } = req.body;
    
    const lawyer = await Lawyer.findOneAndUpdate(
      { userId: req.user._id },
      {
        licenseNumber,
        specialization,
        experienceYears,
        education,
        certifications,
        hourlyRate,
        bio,
        languages,
        location
      },
      { new: true, upsert: true }
    );
    
    res.json({
      message: '律师资料更新成功',
      lawyer
    });
  } catch (error) {
    console.error('更新律师资料错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

router.get('/consultations/my', auth, async (req, res) => {
  try {
    if (req.user.role !== 'lawyer') {
      return res.status(403).json({ message: '无权限访问' });
    }
    
    const lawyer = await Lawyer.findOne({ userId: req.user._id });
    
    const consultations = await Consultation.find({ lawyerId: lawyer._id })
      .populate('userId', 'fullName username avatar')
      .populate('documents')
      .sort({ createdAt: -1 });
    
    res.json(consultations);
  } catch (error) {
    console.error('获取律师咨询记录错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

module.exports = router;
