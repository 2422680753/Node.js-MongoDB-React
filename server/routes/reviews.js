const express = require('express');
const auth = require('../middleware/auth');
const { Review, Consultation, Lawyer } = require('../models');
const { checkConsultationPermission, isValidObjectId, validateLawyerExists } = require('../middleware/permission');

const router = express.Router();

router.post('/', auth, async (req, res) => {
  try {
    const { lawyerId, consultationId, rating, comment, isAnonymous } = req.body;
    
    if (!lawyerId || !consultationId || !rating) {
      return res.status(400).json({ message: '缺少必要参数' });
    }
    
    if (!isValidObjectId(lawyerId)) {
      return res.status(400).json({ message: '无效的律师ID格式' });
    }
    
    if (!isValidObjectId(consultationId)) {
      return res.status(400).json({ message: '无效的咨询ID格式' });
    }
    
    const consultation = await Consultation.findById(consultationId);
    
    if (!consultation) {
      return res.status(404).json({ message: '咨询记录不存在' });
    }
    
    if (consultation.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: '无权限评价此咨询' });
    }
    
    if (consultation.status !== 'completed') {
      return res.status(400).json({ message: '只能评价已完成的咨询' });
    }
    
    const existingReview = await Review.findOne({
      userId: req.user._id,
      consultationId
    });
    
    if (existingReview) {
      return res.status(400).json({ message: '您已经评价过此咨询' });
    }
    
    const review = new Review({
      userId: req.user._id,
      lawyerId,
      consultationId,
      rating,
      comment,
      isAnonymous
    });
    
    await review.save();
    
    const lawyer = await Lawyer.findById(lawyerId);
    if (lawyer) {
      const reviews = await Review.find({ lawyerId });
      const totalRating = reviews.reduce((sum, r) => sum + r.rating, 0);
      lawyer.rating = totalRating / reviews.length;
      lawyer.reviewCount = reviews.length;
      await lawyer.save();
    }
    
    consultation.hasReviewed = true;
    await consultation.save();
    
    res.status(201).json({
      message: '评价提交成功',
      review: review.toObject()
    });
  } catch (error) {
    console.error('提交评价错误:', error);
    
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    
    res.status(500).json({ message: '服务器错误' });
  }
});

router.get('/lawyer/:lawyerId', async (req, res) => {
  try {
    const { lawyerId } = req.params;
    const { page = 1, limit = 10 } = req.query;
    
    if (!isValidObjectId(lawyerId)) {
      return res.status(400).json({ message: '无效的律师ID格式' });
    }
    
    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { createdAt: -1 }
    };
    
    const reviews = await Review.find({ lawyerId })
      .populate('userId', 'fullName avatar')
      .populate('consultationId', 'title')
      .sort(options.sort)
      .skip((options.page - 1) * options.limit)
      .limit(options.limit);
    
    const total = await Review.countDocuments({ lawyerId });
    
    const decryptedReviews = reviews.map(review => review.toObject());
    
    res.json({
      reviews: decryptedReviews,
      pagination: {
        currentPage: options.page,
        totalPages: Math.ceil(total / options.limit),
        totalReviews: total
      }
    });
  } catch (error) {
    console.error('获取律师评价错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

router.put('/:id/helpful', auth, async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: '无效的评价ID格式' });
    }
    
    const userId = req.user._id;
    
    const review = await Review.findById(id);
    
    if (!review) {
      return res.status(404).json({ message: '评价不存在' });
    }
    
    const alreadyMarked = review.helpfulUsers && review.helpfulUsers.some(
      markedUserId => markedUserId.toString() === userId.toString()
    );
    
    if (alreadyMarked) {
      return res.status(400).json({ 
        message: '您已标记过此评价',
        helpful: review.helpful 
      });
    }
    
    const updatedReview = await Review.findByIdAndUpdate(
      id,
      { 
        $inc: { helpful: 1 },
        $push: { helpfulUsers: userId }
      },
      { new: true }
    );
    
    res.json({
      message: '标记成功',
      helpful: updatedReview.helpful
    });
  } catch (error) {
    console.error('标记有帮助错误:', error);
    
    if (error.name === 'MongoError' && error.code === 11000) {
      return res.status(400).json({ message: '您已标记过此评价' });
    }
    
    res.status(500).json({ message: '服务器错误' });
  }
});

router.get('/my', auth, async (req, res) => {
  try {
    const reviews = await Review.find({ userId: req.user._id })
      .populate('lawyerId')
      .populate('consultationId', 'title')
      .sort({ createdAt: -1 });
    
    const decryptedReviews = reviews.map(review => review.toObject());
    
    res.json(decryptedReviews);
  } catch (error) {
    console.error('获取我的评价错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

router.get('/consultation/:consultationId', auth, async (req, res) => {
  try {
    const { consultationId } = req.params;
    
    if (!isValidObjectId(consultationId)) {
      return res.status(400).json({ message: '无效的咨询ID格式' });
    }
    
    await checkConsultationPermission(consultationId, req.user);
    
    const review = await Review.findOne({ 
      consultationId,
      userId: req.user._id
    })
      .populate('lawyerId')
      .populate('consultationId', 'title');
    
    if (!review) {
      return res.status(404).json({ message: '该咨询暂无评价' });
    }
    
    res.json(review.toObject());
  } catch (error) {
    console.error('获取咨询评价错误:', error);
    
    if (error.name === 'PermissionError') {
      return res.status(403).json({ message: error.message });
    }
    
    res.status(500).json({ message: '服务器错误' });
  }
});

module.exports = router;
