const mongoose = require('mongoose');
const { encrypt, decrypt } = require('../utils/encryption');

const reviewSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  lawyerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Lawyer',
    required: true
  },
  consultationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Consultation',
    required: true
  },
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5
  },
  comment_encrypted: {
    type: String
  },
  isAnonymous: {
    type: Boolean,
    default: false
  },
  helpful: {
    type: Number,
    default: 0
  },
  helpfulUsers: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: []
  }]
}, {
  timestamps: true,
  toJSON: { virtuals: true, transform: function(doc, ret) {
    delete ret.comment_encrypted;
    delete ret.helpfulUsers;
    delete ret.__v;
    return ret;
  }},
  toObject: { virtuals: true }
});

reviewSchema.index({ userId: 1, lawyerId: 1, consultationId: 1 }, { unique: true });
reviewSchema.index({ lawyerId: 1, createdAt: -1 });

reviewSchema.virtual('comment')
  .get(function() {
    if (this.comment_encrypted) {
      try {
        return decrypt(this.comment_encrypted);
      } catch (error) {
        console.error('解密评论失败:', error);
        return null;
      }
    }
    return undefined;
  })
  .set(function(value) {
    if (value) {
      this.comment_encrypted = encrypt(value);
    } else {
      this.comment_encrypted = undefined;
    }
  });

reviewSchema.statics.decryptReviews = function(reviews) {
  if (!reviews) return reviews;
  
  const isArray = Array.isArray(reviews);
  const reviewList = isArray ? reviews : [reviews];
  
  const decryptedList = reviewList.map(review => {
    const obj = review.toObject ? review.toObject() : { ...review };
    
    if (review.comment_encrypted) {
      try {
        obj.comment = decrypt(review.comment_encrypted);
      } catch (error) {
        obj.comment = null;
      }
    } else if (review.comment) {
      obj.comment = review.comment;
    }
    
    delete obj.comment_encrypted;
    delete obj.helpfulUsers;
    
    return obj;
  });
  
  return isArray ? decryptedList : decryptedList[0];
};

reviewSchema.pre('save', function(next) {
  if (this.isModified('comment') && this.comment) {
    this.comment_encrypted = encrypt(this.comment);
  }
  next();
});

module.exports = mongoose.model('Review', reviewSchema);
