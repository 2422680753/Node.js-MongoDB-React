const express = require('express');
const fs = require('fs');
const path = require('path');
const auth = require('../middleware/auth');
const upload = require('../middleware/upload');
const { Document, Consultation, Lawyer } = require('../models');

const router = express.Router();
const uploadDir = path.join(__dirname, '../uploads');

router.get('/my', auth, async (req, res) => {
  try {
    const documents = await Document.find({ ownerId: req.user._id })
      .sort({ createdAt: -1 });
    
    res.json(documents);
  } catch (error) {
    console.error('获取我的文档错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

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
      return res.status(403).json({ message: '无权限访问此咨询的文档' });
    }
    
    const documents = await Document.find({ consultationId })
      .populate('ownerId', 'fullName avatar')
      .sort({ createdAt: -1 });
    
    res.json(documents);
  } catch (error) {
    console.error('获取咨询文档错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

router.get('/:id', auth, async (req, res) => {
  try {
    const document = await Document.findById(req.params.id)
      .populate('ownerId', 'fullName avatar')
      .populate('editedBy', 'fullName avatar');
    
    if (!document) {
      return res.status(404).json({ message: '文档不存在' });
    }
    
    let hasPermission = false;
    
    if (document.ownerId._id.toString() === req.user._id.toString()) {
      hasPermission = true;
    } else if (document.sharedWith.includes(req.user._id)) {
      hasPermission = true;
    } else if (document.consultationId) {
      const consultation = await Consultation.findById(document.consultationId);
      if (consultation) {
        if (consultation.userId.toString() === req.user._id.toString()) {
          hasPermission = true;
        } else if (req.user.role === 'lawyer') {
          const lawyer = await Lawyer.findOne({ userId: req.user._id });
          if (lawyer && consultation.lawyerId.toString() === lawyer._id.toString()) {
            hasPermission = true;
          }
        }
      }
    }
    
    if (!hasPermission && !document.isPublic) {
      return res.status(403).json({ message: '无权限访问此文档' });
    }
    
    res.json(document);
  } catch (error) {
    console.error('获取文档详情错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

router.get('/download/:id', auth, async (req, res) => {
  try {
    const document = await Document.findById(req.params.id);
    
    if (!document) {
      return res.status(404).json({ message: '文档不存在' });
    }
    
    let hasPermission = false;
    
    if (document.ownerId.toString() === req.user._id.toString()) {
      hasPermission = true;
    } else if (document.sharedWith.includes(req.user._id)) {
      hasPermission = true;
    } else if (document.consultationId) {
      const consultation = await Consultation.findById(document.consultationId);
      if (consultation) {
        if (consultation.userId.toString() === req.user._id.toString()) {
          hasPermission = true;
        } else if (req.user.role === 'lawyer') {
          const lawyer = await Lawyer.findOne({ userId: req.user._id });
          if (lawyer && consultation.lawyerId.toString() === lawyer._id.toString()) {
            hasPermission = true;
          }
        }
      }
    }
    
    if (!hasPermission && !document.isPublic) {
      return res.status(403).json({ message: '无权限下载此文档' });
    }
    
    const filePath = path.join(uploadDir, document.filePath);
    
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: '文件不存在' });
    }
    
    res.download(filePath, document.originalName || document.title);
  } catch (error) {
    console.error('下载文档错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

router.post('/upload', auth, upload.single('document'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: '请选择要上传的文件' });
    }
    
    const { title, description, consultationId } = req.body;
    
    if (consultationId) {
      const consultation = await Consultation.findById(consultationId);
      if (!consultation) {
        return res.status(404).json({ message: '咨询不存在' });
      }
    }
    
    const document = new Document({
      consultationId,
      ownerId: req.user._id,
      title: title || req.file.originalname,
      description,
      filePath: req.file.filename,
      fileType: req.file.mimetype,
      fileSize: req.file.size,
      originalName: req.file.originalname
    });
    
    await document.save();
    
    if (consultationId) {
      await Consultation.findByIdAndUpdate(
        consultationId,
        { $push: { documents: document._id } }
      );
    }
    
    res.status(201).json({
      message: '文档上传成功',
      document
    });
  } catch (error) {
    console.error('上传文档错误:', error);
    if (req.file && req.file.filename) {
      const filePath = path.join(uploadDir, req.file.filename);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    res.status(500).json({ message: '服务器错误', error: error.message });
  }
});

router.post('/:id/annotations', auth, async (req, res) => {
  try {
    const { content, position } = req.body;
    const document = await Document.findById(req.params.id);
    
    if (!document) {
      return res.status(404).json({ message: '文档不存在' });
    }
    
    let hasPermission = false;
    
    if (document.ownerId.toString() === req.user._id.toString()) {
      hasPermission = true;
    } else if (document.consultationId && req.user.role === 'lawyer') {
      const consultation = await Consultation.findById(document.consultationId);
      const lawyer = await Lawyer.findOne({ userId: req.user._id });
      if (consultation && lawyer && consultation.lawyerId.toString() === lawyer._id.toString()) {
        hasPermission = true;
      }
    }
    
    if (!hasPermission) {
      return res.status(403).json({ message: '无权限添加标注' });
    }
    
    const annotation = {
      userId: req.user._id,
      content,
      position
    };
    
    document.annotations.push(annotation);
    
    if (!document.editedBy.includes(req.user._id)) {
      document.editedBy.push(req.user._id);
    }
    
    await document.save();
    
    res.json({
      message: '标注添加成功',
      annotation: document.annotations[document.annotations.length - 1]
    });
  } catch (error) {
    console.error('添加标注错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

router.put('/:id', auth, async (req, res) => {
  try {
    const { title, description } = req.body;
    const document = await Document.findById(req.params.id);
    
    if (!document) {
      return res.status(404).json({ message: '文档不存在' });
    }
    
    if (document.ownerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: '无权限编辑此文档' });
    }
    
    document.title = title || document.title;
    document.description = description;
    
    await document.save();
    
    res.json({
      message: '文档信息更新成功',
      document
    });
  } catch (error) {
    console.error('更新文档错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

router.delete('/:id', auth, async (req, res) => {
  try {
    const document = await Document.findById(req.params.id);
    
    if (!document) {
      return res.status(404).json({ message: '文档不存在' });
    }
    
    if (document.ownerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: '无权限删除此文档' });
    }
    
    const filePath = path.join(uploadDir, document.filePath);
    
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    
    if (document.consultationId) {
      await Consultation.findByIdAndUpdate(
        document.consultationId,
        { $pull: { documents: document._id } }
      );
    }
    
    await Document.findByIdAndDelete(req.params.id);
    
    res.json({ message: '文档删除成功' });
  } catch (error) {
    console.error('删除文档错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

module.exports = router;
