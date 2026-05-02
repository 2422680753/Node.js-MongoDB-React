const express = require('express');
const jwt = require('jsonwebtoken');
const { User, Lawyer } = require('../models');
const auth = require('../middleware/auth');

const router = express.Router();

const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

router.post('/register', async (req, res) => {
  try {
    const { username, email, password, fullName, phone, role } = req.body;
    
    const existingUser = await User.findOne({
      $or: [{ email }, { username }]
    });
    
    if (existingUser) {
      return res.status(400).json({
        message: existingUser.email === email ? '邮箱已被注册' : '用户名已被使用'
      });
    }
    
    const user = new User({
      username,
      email,
      password,
      fullName,
      phone,
      role: role || 'user'
    });
    
    await user.save();
    
    if (role === 'lawyer') {
      const lawyer = new Lawyer({
        userId: user._id,
        licenseNumber: '',
        specialization: [],
        experienceYears: 0,
        hourlyRate: 0
      });
      await lawyer.save();
    }
    
    const token = generateToken(user._id);
    
    res.status(201).json({
      message: '注册成功',
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        role: user.role
      }
    });
  } catch (error) {
    console.error('注册错误:', error);
    res.status(500).json({ message: '服务器错误', error: error.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: '邮箱或密码错误' });
    }
    
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(400).json({ message: '邮箱或密码错误' });
    }
    
    user.lastLogin = Date.now();
    await user.save();
    
    const token = generateToken(user._id);
    
    let lawyerInfo = null;
    if (user.role === 'lawyer') {
      lawyerInfo = await Lawyer.findOne({ userId: user._id });
    }
    
    res.json({
      message: '登录成功',
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        avatar: user.avatar
      },
      lawyerInfo
    });
  } catch (error) {
    console.error('登录错误:', error);
    res.status(500).json({ message: '服务器错误', error: error.message });
  }
});

router.get('/me', auth, async (req, res) => {
  try {
    let lawyerInfo = null;
    if (req.user.role === 'lawyer') {
      lawyerInfo = await Lawyer.findOne({ userId: req.user._id });
    }
    
    res.json({
      user: req.user,
      lawyerInfo
    });
  } catch (error) {
    console.error('获取用户信息错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

router.put('/me', auth, async (req, res) => {
  try {
    const { fullName, phone, avatar } = req.body;
    
    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { fullName, phone, avatar },
      { new: true }
    ).select('-password');
    
    res.json({
      message: '信息更新成功',
      user: updatedUser
    });
  } catch (error) {
    console.error('更新用户信息错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

module.exports = router;
