const express = require('express');
const auth = require('../middleware/auth');
const multer = require('multer');
const {
  CHUNK_SIZE,
  initializeUpload,
  uploadChunk,
  assembleFile,
  abortUpload,
  getUploadStatus
} = require('../services/chunkUploadService');

const router = express.Router();

const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: {
    fileSize: CHUNK_SIZE * 2
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
      'application/rtf',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ];
    
    const allowedExtensions = [
      '.pdf', '.doc', '.docx', '.txt', '.rtf', '.xls', '.xlsx'
    ];
    
    const ext = '.' + file.originalname.split('.').pop().toLowerCase();
    
    if (allowedTypes.includes(file.mimetype) || allowedExtensions.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('不支持的文件类型。只允许上传PDF、Word、Excel、文本等文档文件。'), false);
    }
  }
});

router.post('/initialize', auth, async (req, res) => {
  try {
    const { fileName, fileSize, fileType, fileHash, consultationId } = req.body;
    
    if (!fileName || !fileSize) {
      return res.status(400).json({
        success: false,
        message: '缺少必要参数: fileName 或 fileSize'
      });
    }
    
    const result = await initializeUpload({
      userId: req.user._id,
      consultationId,
      fileName,
      fileSize: Number(fileSize),
      fileType,
      fileHash
    });
    
    res.json({
      success: true,
      ...result,
      chunkSize: CHUNK_SIZE
    });
  } catch (error) {
    console.error('初始化上传失败:', error);
    res.status(500).json({
      success: false,
      message: error.message || '初始化上传失败'
    });
  }
});

router.post('/chunk', auth, upload.single('chunk'), async (req, res) => {
  try {
    const { uploadId, chunkIndex, chunkHash } = req.body;
    
    if (!uploadId || chunkIndex === undefined) {
      return res.status(400).json({
        success: false,
        message: '缺少必要参数: uploadId 或 chunkIndex'
      });
    }
    
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: '未找到分片数据'
      });
    }
    
    const result = await uploadChunk({
      uploadId,
      userId: req.user._id,
      chunkIndex: Number(chunkIndex),
      chunkData: req.file.buffer,
      chunkHash
    });
    
    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    console.error('上传分片失败:', error);
    res.status(500).json({
      success: false,
      message: error.message || '上传分片失败'
    });
  }
});

router.post('/complete', auth, async (req, res) => {
  try {
    const { uploadId } = req.body;
    
    if (!uploadId) {
      return res.status(400).json({
        success: false,
        message: '缺少必要参数: uploadId'
      });
    }
    
    const result = await assembleFile(uploadId, req.user._id);
    
    res.status(201).json({
      success: true,
      message: '文件上传完成',
      ...result
    });
  } catch (error) {
    console.error('完成上传失败:', error);
    res.status(500).json({
      success: false,
      message: error.message || '完成上传失败'
    });
  }
});

router.delete('/:uploadId', auth, async (req, res) => {
  try {
    const { uploadId } = req.params;
    
    const result = await abortUpload(uploadId, req.user._id);
    
    res.json({
      success: true,
      message: '上传已取消'
    });
  } catch (error) {
    console.error('取消上传失败:', error);
    res.status(500).json({
      success: false,
      message: error.message || '取消上传失败'
    });
  }
});

router.get('/:uploadId/status', auth, async (req, res) => {
  try {
    const { uploadId } = req.params;
    
    const status = await getUploadStatus(uploadId, req.user._id);
    
    if (!status) {
      return res.status(404).json({
        success: false,
        message: '上传会话不存在'
      });
    }
    
    res.json({
      success: true,
      ...status
    });
  } catch (error) {
    console.error('获取上传状态失败:', error);
    res.status(500).json({
      success: false,
      message: error.message || '获取上传状态失败'
    });
  }
});

module.exports = router;
