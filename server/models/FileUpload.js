const mongoose = require('mongoose');

const chunkSchema = new mongoose.Schema({
  index: {
    type: Number,
    required: true
  },
  hash: {
    type: String,
    index: true
  },
  size: {
    type: Number,
    required: true
  },
  uploadedAt: {
    type: Date,
    default: Date.now
  }
});

const fileUploadSchema = new mongoose.Schema({
  uploadId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  consultationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Consultation',
    index: true
  },
  fileName: {
    type: String,
    required: true
  },
  fileSize: {
    type: Number,
    required: true
  },
  fileType: {
    type: String
  },
  totalChunks: {
    type: Number,
    required: true
  },
  chunkSize: {
    type: Number,
    required: true
  },
  fileHash: {
    type: String,
    index: true
  },
  chunks: [chunkSchema],
  uploadedChunks: {
    type: Number,
    default: 0
  },
  status: {
    type: String,
    enum: ['uploading', 'completed', 'error', 'aborted'],
    default: 'uploading'
  },
  errorMessage: {
    type: String
  },
  completedAt: {
    type: Date
  },
  expiresAt: {
    type: Date,
    index: { expires: '1d' }
  }
}, {
  timestamps: true
});

fileUploadSchema.methods.getMissingChunks = function() {
  const uploaded = this.chunks.map(c => c.index);
  const missing = [];
  for (let i = 0; i < this.totalChunks; i++) {
    if (!uploaded.includes(i)) {
      missing.push(i);
    }
  }
  return missing;
};

fileUploadSchema.methods.isComplete = function() {
  return this.uploadedChunks === this.totalChunks;
};

fileUploadSchema.statics.findOrCreate = async function(options) {
  const { uploadId, userId, ...rest } = options;
  
  let upload = await this.findOne({ uploadId, userId });
  
  if (!upload) {
    upload = new this({
      uploadId,
      userId,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      ...rest
    });
  }
  
  return upload;
};

fileUploadSchema.index({ userId: 1, createdAt: 1 });
fileUploadSchema.index({ status: 1, createdAt: 1 });

module.exports = mongoose.model('FileUpload', fileUploadSchema);
