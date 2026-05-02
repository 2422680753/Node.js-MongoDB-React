const { Consultation, Lawyer, Document, Message, FileUpload, Review } = require('../models');
const mongoose = require('mongoose');

class PermissionError extends Error {
  constructor(message) {
    super(message);
    this.name = 'PermissionError';
    this.statusCode = 403;
  }
}

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = 400;
  }
}

const isValidObjectId = (id) => {
  return mongoose.Types.ObjectId.isValid(id);
};

const validateLawyerExists = async (lawyerId) => {
  if (!lawyerId) {
    throw new ValidationError('律师ID不能为空');
  }
  
  if (!isValidObjectId(lawyerId)) {
    throw new ValidationError('无效的律师ID格式');
  }
  
  const lawyer = await Lawyer.findOne({ 
    userId: lawyerId, 
    isVerified: true,
    isAvailable: true 
  });
  
  if (!lawyer) {
    throw new ValidationError('律师不存在或不可用');
  }
  
  return lawyer;
};

const validateUploadPermission = async (uploadId, userId) => {
  if (!uploadId) {
    throw new ValidationError('上传ID不能为空');
  }
  
  if (!isValidObjectId(uploadId)) {
    const fileUpload = await FileUpload.findOne({ uploadId, userId });
    if (!fileUpload) {
      throw new PermissionError('无权限访问此上传会话');
    }
    return fileUpload;
  }
  
  const fileUpload = await FileUpload.findById(uploadId);
  
  if (!fileUpload) {
    throw new PermissionError('上传会话不存在');
  }
  
  if (fileUpload.userId.toString() !== userId.toString()) {
    throw new PermissionError('无权限访问此上传会话');
  }
  
  return fileUpload;
};

const validateReviewOwnership = async (reviewId, userId) => {
  if (!reviewId) {
    throw new ValidationError('评价ID不能为空');
  }
  
  if (!isValidObjectId(reviewId)) {
    throw new ValidationError('无效的评价ID格式');
  }
  
  const review = await Review.findById(reviewId);
  
  if (!review) {
    throw new PermissionError('评价不存在');
  }
  
  if (review.userId.toString() !== userId.toString()) {
    throw new PermissionError('无权限操作此评价');
  }
  
  return review;
};

const checkConsultationPermission = async (consultationId, user) => {
  if (!consultationId) {
    throw new PermissionError('咨询ID不能为空');
  }

  const consultation = await Consultation.findById(consultationId);
  
  if (!consultation) {
    throw new PermissionError('咨询记录不存在');
  }

  let hasPermission = false;
  
  if (consultation.userId.toString() === user._id.toString()) {
    hasPermission = true;
  } else if (user.role === 'lawyer') {
    const lawyer = await Lawyer.findOne({ userId: user._id });
    if (lawyer && consultation.lawyerId.toString() === lawyer._id.toString()) {
      hasPermission = true;
    }
  }

  if (!hasPermission) {
    throw new PermissionError('无权限访问此咨询');
  }

  return consultation;
};

const checkDocumentPermission = async (documentId, user) => {
  if (!documentId) {
    throw new PermissionError('文档ID不能为空');
  }

  const document = await Document.findById(documentId);
  
  if (!document) {
    throw new PermissionError('文档不存在');
  }

  let hasPermission = false;
  
  if (document.ownerId.toString() === user._id.toString()) {
    hasPermission = true;
  } else if (document.sharedWith?.includes(user._id)) {
    hasPermission = true;
  } else if (document.isPublic) {
    hasPermission = true;
  } else if (document.consultationId) {
    const consultation = await Consultation.findById(document.consultationId);
    if (consultation) {
      if (consultation.userId.toString() === user._id.toString()) {
        hasPermission = true;
      } else if (user.role === 'lawyer') {
        const lawyer = await Lawyer.findOne({ userId: user._id });
        if (lawyer && consultation.lawyerId.toString() === lawyer._id.toString()) {
          hasPermission = true;
        }
      }
    }
  }

  if (!hasPermission) {
    throw new PermissionError('无权限访问此文档');
  }

  return document;
};

const checkMessagePermission = async (messageId, user) => {
  if (!messageId) {
    throw new PermissionError('消息ID不能为空');
  }

  const message = await Message.findById(messageId);
  
  if (!message) {
    throw new PermissionError('消息不存在');
  }

  let hasPermission = false;
  
  if (message.senderId.toString() === user._id.toString()) {
    hasPermission = true;
  } else if (message.receiverId.toString() === user._id.toString()) {
    hasPermission = true;
  } else if (message.consultationId) {
    const consultation = await Consultation.findById(message.consultationId);
    if (consultation) {
      if (consultation.userId.toString() === user._id.toString()) {
        hasPermission = true;
      } else if (user.role === 'lawyer') {
        const lawyer = await Lawyer.findOne({ userId: user._id });
        if (lawyer && consultation.lawyerId.toString() === lawyer._id.toString()) {
          hasPermission = true;
        }
      }
    }
  }

  if (!hasPermission) {
    throw new PermissionError('无权限访问此消息');
  }

  return message;
};

const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: '请先登录' });
    }
    
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        message: `无权限访问，需要角色: ${roles.join(', ')}' 
      });
    }
    
    next();
  };
};

const requireLawyer = requireRole('lawyer', 'admin');
const requireAdmin = requireRole('admin');

const validateConsultationAccess = async (req, res, next) => {
  const consultationId = req.params.consultationId || req.body.consultationId;
  
  if (!consultationId) {
    return next();
  }

  checkConsultationPermission(consultationId, req.user)
    .then((consultation) => {
      req.consultation = consultation;
      next();
    })
    .catch((error) => {
      if (error instanceof PermissionError) {
        return res.status(error.statusCode).json({ message: error.message });
      }
      return res.status(500).json({ message: '权限验证失败' });
    });
};

const validateDocumentAccess = async (req, res, next) => {
  const documentId = req.params.id;
  
  if (!documentId) {
    return next();
  }

  checkDocumentPermission(documentId, req.user)
    .then((document) => {
      req.document = document;
      next();
    })
    .catch((error) => {
      if (error instanceof PermissionError) {
        return res.status(error.statusCode).json({ message: error.message });
      }
      return res.status(500).json({ message: '权限验证失败' });
    });
};

const validateMessageAccess = async (req, res, next) => {
  const messageId = req.params.id;
  
  if (!messageId) {
    return next();
  }

  checkMessagePermission(messageId, req.user)
    .then((message) => {
      req.message = message;
      next();
    })
    .catch((error) => {
      if (error instanceof PermissionError) {
        return res.status(error.statusCode).json({ message: error.message });
      }
      return res.status(500).json({ message: '权限验证失败' });
    });
};

const canAccessOwnData = (model, ownerIdField = 'userId') => {
  return async (req, res, next) => {
    if (req.user.role === 'admin') {
      return next();
    }
    
    const resourceId = req.params.id;
    
    if (!resourceId) {
      return next();
    }
    
    try {
      const resource = await model.findById(resourceId);
      
      if (!resource) {
        return res.status(404).json({ message: '资源不存在' });
      }
      
      const ownerId = resource[ownerIdField];
      
      if (ownerId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: '无权限访问此资源' });
      }
      
      req.resource = resource;
      next();
    } catch (error) {
      console.error('权限检查错误:', error);
      res.status(500).json({ message: '权限验证失败' });
    }
  };
};

module.exports = {
  PermissionError,
  ValidationError,
  checkConsultationPermission,
  checkDocumentPermission,
  checkMessagePermission,
  requireRole,
  requireLawyer,
  requireAdmin,
  validateConsultationAccess,
  validateDocumentAccess,
  validateMessageAccess,
  canAccessOwnData,
  validateLawyerExists,
  validateUploadPermission,
  validateReviewOwnership,
  isValidObjectId
};
