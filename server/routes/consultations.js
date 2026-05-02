const express = require('express');
const auth = require('../middleware/auth');
const { Consultation, Lawyer } = require('../models');

const router = express.Router();

router.get('/:id', auth, async (req, res) => {
  try {
    const consultation = await Consultation.findById(req.params.id)
      .populate('userId', 'fullName username avatar')
      .populate('lawyerId')
      .populate('documents');
    
    if (!consultation) {
      return res.status(404).json({ message: '咨询记录不存在' });
    }
    
    if (
      consultation.userId._id.toString() !== req.user._id.toString() &&
      consultation.lawyerId.userId.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ message: '无权限访问此咨询' });
    }
    
    res.json(consultation);
  } catch (error) {
    console.error('获取咨询详情错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

router.put('/:id/status', auth, async (req, res) => {
  try {
    const { status } = req.body;
    const consultation = await Consultation.findById(req.params.id);
    
    if (!consultation) {
      return res.status(404).json({ message: '咨询记录不存在' });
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
      return res.status(403).json({ message: '无权限修改此咨询' });
    }
    
    consultation.status = status;
    
    if (status === 'active') {
      consultation.startTime = Date.now();
    } else if (status === 'completed') {
      consultation.endTime = Date.now();
      if (consultation.startTime) {
        consultation.duration = (consultation.endTime - consultation.startTime) / 1000 / 60;
      }
    }
    
    await consultation.save();
    
    res.json({
      message: '咨询状态更新成功',
      consultation
    });
  } catch (error) {
    console.error('更新咨询状态错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

module.exports = router;
