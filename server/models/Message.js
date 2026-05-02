const mongoose = require('mongoose');
const { encrypt, decrypt } = require('../utils/encryption');

const messageSchema = new mongoose.Schema({
  consultationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Consultation',
    required: true,
    index: true
  },
  senderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  receiverId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  content_encrypted: {
    type: String,
    required: true
  },
  content_hash: {
    type: String,
    index: true
  },
  type: {
    type: String,
    enum: ['text', 'image', 'file'],
    default: 'text'
  },
  isRead: {
    type: Boolean,
    default: false
  },
  readAt: {
    type: Date
  },
  isEncrypted: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

messageSchema.virtual('content')
  .get(function() {
    if (this.isEncrypted && this.content_encrypted) {
      const decrypted = decrypt(this.content_encrypted);
      return decrypted !== null ? decrypted : this.content_encrypted;
    }
    return this.content_encrypted;
  })
  .set(function(value) {
    if (value) {
      this.content_encrypted = encrypt(value);
    }
  });

messageSchema.pre('save', async function(next) {
  if (this.isModified('content_encrypted')) {
    this.isEncrypted = true;
  }
  next();
});

messageSchema.set('toJSON', {
  virtuals: true,
  transform: function(doc, ret) {
    delete ret.content_encrypted;
    delete ret.content_hash;
    return ret;
  }
});

messageSchema.set('toObject', {
  virtuals: true,
  transform: function(doc, ret) {
    delete ret.content_encrypted;
    delete ret.content_hash;
    return ret;
  }
});

messageSchema.index({ consultationId: 1, createdAt: 1 });
messageSchema.index({ senderId: 1, createdAt: 1 });
messageSchema.index({ receiverId: 1, createdAt: 1 });

module.exports = mongoose.model('Message', messageSchema);
