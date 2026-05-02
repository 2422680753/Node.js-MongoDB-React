const mongoose = require('mongoose');
const { encrypt, decrypt } = require('../utils/encryption');

const annotationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  content_encrypted: {
    type: String,
    required: true
  },
  content_hash: {
    type: String
  },
  position: {
    start: Number,
    end: Number
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

annotationSchema.virtual('content')
  .get(function() {
    if (this.content_encrypted) {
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

const documentSchema = new mongoose.Schema({
  consultationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Consultation',
    index: true
  },
  ownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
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
  filePath: {
    type: String,
    required: true
  },
  fileType: {
    type: String,
    required: true
  },
  fileSize: {
    type: Number
  },
  originalName: {
    type: String
  },
  fileHash: {
    type: String,
    index: true
  },
  version: {
    type: Number,
    default: 1
  },
  previousVersions: [{
    version: Number,
    filePath: String,
    fileHash: String,
    createdAt: Date
  }],
  annotations: [annotationSchema],
  editedBy: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  isPublic: {
    type: Boolean,
    default: false
  },
  sharedWith: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  isEncrypted: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

documentSchema.virtual('description')
  .get(function() {
    if (this.isEncrypted && this.description_encrypted) {
      const decrypted = decrypt(this.description_encrypted);
      return decrypted !== null ? decrypted : this.description_encrypted;
    }
    return this.description_encrypted;
  })
  .set(function(value) {
    if (value) {
      this.description_encrypted = encrypt(value);
    } else {
      this.description_encrypted = null;
    }
  });

documentSchema.pre('save', async function(next) {
  if (this.isModified('description_encrypted')) {
    this.isEncrypted = true;
  }
  next();
});

documentSchema.set('toJSON', {
  virtuals: true,
  transform: function(doc, ret) {
    delete ret.description_encrypted;
    delete ret.fileHash;
    if (ret.annotations) {
      ret.annotations = ret.annotations.map(annotation => {
        if (annotation.toObject) {
          return annotation.toObject();
        }
        const { content_encrypted, content_hash, ...rest } = annotation;
        return rest;
      });
    }
    return ret;
  }
});

documentSchema.set('toObject', {
  virtuals: true,
  transform: function(doc, ret) {
    delete ret.description_encrypted;
    delete ret.fileHash;
    if (ret.annotations) {
      ret.annotations = ret.annotations.map(annotation => {
        if (annotation.toObject) {
          return annotation.toObject();
        }
        const { content_encrypted, content_hash, ...rest } = annotation;
        return rest;
      });
    }
    return ret;
  }
});

documentSchema.index({ ownerId: 1, createdAt: 1 });
documentSchema.index({ consultationId: 1, createdAt: 1 });

module.exports = mongoose.model('Document', documentSchema);
