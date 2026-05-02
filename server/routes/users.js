const express = require('express');
const auth = require('../middleware/auth');
const { User, Consultation, Review } = require('../models');

const router = express.Router();

router.get('/consultations', auth, async (req, res) => {
  try {
    const consultations = await Consultation.find({ userId: req.user._id })
      .populate('lawyerId')
      .populate('documents')
      .sort({ createdAt: -1 });
    
    res.json(consultations);
  } catch (error) {
    console.error('获取咨询记录错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

router.get('/consultations/:id', auth, async (req, res) => {
  try {
    const consultation = await Consultation.findOne({
      _id: req.params.id,
      userId: req.user._id
    })
      .populate('lawyerId')
      .populate('documents');
    
    if (!consultation) {
      return res.status(404).json({ message: '咨询记录不存在' });
    }
    
    res.json(consultation);
  } catch (error) {
    console.error('获取咨询详情错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

router.post('/consultations', auth, async (req, res) => {
  try {
    const { lawyerId, title, description, category } = req.body;
    
    const consultation = new Consultation({
      userId: req.user._id,
      lawyerId,
      title,
      description,
      category,
      status: 'pending'
    });
    
    await consultation.save();
    
    res.status(201).json({
      message: '咨询创建成功',
      consultation
    });
  } catch (error) {
    console.error('创建咨询错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

router.get('/reviews', auth, async (req, res) => {
  try {
    const reviews = await Review.find({ userId: req.user._id })
      .populate('lawyerId')
      .populate('consultationId')
      .sort({ createdAt: -1 });
    
    res.json(reviews);
  } catch (error) {
    console.error('获取评价记录错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

module.exports = router;
