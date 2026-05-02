const mongoose = require('mongoose');
const { encrypt, decrypt } = require('../utils/encryption');

const consultationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  lawyerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Lawyer',
    required: true,
    index: true
  },
  title: {
    type: String,
    required: true
  },
  description_encrypted: {
    type: String
  },
  category: {
    type: String
  },
  status: {
    type: String,
    enum: ['pending', 'active', 'completed', 'cancelled'],
    default: 'pending'
  },
  startTime: {
    type: Date
  },
  endTime: {
    type: Date
  },
  duration: {
    type: Number
  },
  totalCost: {
    type: Number
  },
  hasReviewed: {
    type: Boolean,
    default: false
  },
  documents: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Document'
  }]
}, {
  timestamps: true,
  toJSON: { 
    virtuals: true,
    transform: function(doc, ret) {
      delete ret.description_encrypted;
      delete ret.__v;
      return ret;
    }
  },
  toObject: { 
    virtuals: true,
    transform: function(doc, ret) {
      delete ret.description_encrypted;
      delete ret.__v;
      return ret;
    }
  }
});

consultationSchema.index({ userId: 1, createdAt: -1 });
consultationSchema.index({ lawyerId: 1, createdAt: -1 });
consultationSchema.index({ status: 1, createdAt: -1 });

consultationSchema.virtual('description')
  .get(function() {
    if (this.description_encrypted) {
      try {
        return decrypt(this.description_encrypted);
      } catch (error) {
        console.error('解密咨询描述失败:', error);
        return null;
      }
    }
    return undefined;
  })
  .set(function(value) {
    if (value) {
      this.description_encrypted = encrypt(value);
    } else {
      this.description_encrypted = undefined;
    }
  });

consultationSchema.statics.decryptConsultations = function(consultations) {
  if (!consultations) return consultations;
  
  const isArray = Array.isArray(consultations);
  const consultList = isArray ? consultations : [consultations];
  
  const decryptedList = consultList.map(consult => {
    const obj = consult.toObject ? consult.toObject() : { ...consult };
    
    if (consult.description_encrypted) {
      try {
        obj.description = decrypt(consult.description_encrypted);
      } catch (error) {
        obj.description = null;
      }
    } else if (consult.description) {
      obj.description = consult.description;
    }
    
    delete obj.description_encrypted;
    
    return obj;
  });
  
  return isArray ? decryptedList : decryptedList[0];
};

consultationSchema.pre('save', function(next) {
  if (this.isModified('description') && this.description) {
    this.description_encrypted = encrypt(this.description);
  }
  next();
});

module.exports = mongoose.model('Consultation', consultationSchema);
