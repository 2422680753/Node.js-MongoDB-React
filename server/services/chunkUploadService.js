const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { FileUpload, Document, Consultation } = require('../models');
const { generateSecureId } = require('../utils/encryption');

const CHUNK_SIZE = 5 * 1024 * 1024;
const UPLOAD_TIMEOUT = 30 * 60 * 1000;
const MAX_RETRY = 3;
const RETRY_DELAY = 1000;

const uploadsDir = path.join(__dirname, '../uploads');
const chunksDir = path.join(__dirname, '../chunks');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

if (!fs.existsSync(chunksDir)) {
  fs.mkdirSync(chunksDir, { recursive: true });
}

const calculateChunkHash = (chunk) => {
  return crypto.createHash('sha256').update(chunk).digest('hex');
};

const calculateFileHash = (filePath) => {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    
    stream.on('data', (data) => hash.update(data));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
};

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const withRetry = async (operation, maxRetries = MAX_RETRY, retryDelay = RETRY_DELAY) => {
  let lastError;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      console.warn(`操作尝试 ${attempt} 失败: ${error.message}`);
      
      if (attempt < maxRetries) {
        await sleep(retryDelay * attempt);
      }
    }
  }
  
  throw lastError;
};

const initializeUpload = async (options) => {
  const { userId, consultationId, fileName, fileSize, fileType, fileHash } = options;
  
  const existingUpload = await FileUpload.findOne({ 
    userId, 
    fileHash,
    status: { $in: ['uploading', 'completed'] }
  });
  
  if (existingUpload) {
    if (existingUpload.status === 'completed') {
      return {
        exists: true,
        uploadId: existingUpload.uploadId,
        uploadedChunks: existingUpload.uploadedChunks,
        totalChunks: existingUpload.totalChunks,
        missingChunks: existingUpload.getMissingChunks()
      };
    }
    
    return {
      exists: false,
      resumed: true,
      uploadId: existingUpload.uploadId,
      uploadedChunks: existingUpload.uploadedChunks,
      totalChunks: existingUpload.totalChunks,
      missingChunks: existingUpload.getMissingChunks()
    };
  }
  
  const chunkSize = CHUNK_SIZE;
  const totalChunks = Math.ceil(fileSize / chunkSize);
  const uploadId = generateSecureId(16);
  
  const fileUpload = new FileUpload({
    uploadId,
    userId,
    consultationId,
    fileName,
    fileSize,
    fileType,
    totalChunks,
    chunkSize,
    fileHash,
    status: 'uploading'
  });
  
  await fileUpload.save();
  
  const userChunksDir = path.join(chunksDir, uploadId);
  if (!fs.existsSync(userChunksDir)) {
    fs.mkdirSync(userChunksDir, { recursive: true });
  }
  
  return {
    exists: false,
    resumed: false,
    uploadId,
    chunkSize,
    totalChunks,
    uploadedChunks: 0,
    missingChunks: []
  };
};

const uploadChunk = async (options) => {
  const { uploadId, userId, chunkIndex, chunkData, chunkHash } = options;
  
  const fileUpload = await FileUpload.findOne({ uploadId, userId });
  
  if (!fileUpload) {
    throw new Error('上传会话不存在');
  }
  
  if (fileUpload.status === 'completed') {
    throw new Error('上传已完成');
  }
  
  if (fileUpload.status === 'aborted') {
    throw new Error('上传已取消');
  }
  
  const existingChunk = fileUpload.chunks.find(c => c.index === chunkIndex);
  if (existingChunk) {
    return {
      success: true,
      duplicate: true,
      uploadedChunks: fileUpload.uploadedChunks,
      totalChunks: fileUpload.totalChunks
    };
  }
  
  const calculatedHash = calculateChunkHash(chunkData);
  if (chunkHash && calculatedHash !== chunkHash) {
    throw new Error('分片数据校验失败');
  }
  
  const chunkPath = path.join(chunksDir, uploadId, `chunk-${chunkIndex}`);
  
  await withRetry(async () => {
    fs.writeFileSync(chunkPath, chunkData);
  });
  
  fileUpload.chunks.push({
    index: chunkIndex,
    hash: calculatedHash,
    size: chunkData.length
  });
  fileUpload.uploadedChunks = fileUpload.chunks.length;
  
  await fileUpload.save();
  
  return {
    success: true,
    uploadedChunks: fileUpload.uploadedChunks,
    totalChunks: fileUpload.totalChunks,
    isComplete: fileUpload.isComplete()
  };
};

const assembleFile = async (uploadId, userId) => {
  const fileUpload = await FileUpload.findOne({ uploadId, userId });
  
  if (!fileUpload) {
    throw new Error('上传会话不存在');
  }
  
  if (!fileUpload.isComplete()) {
    throw new Error(`上传未完成，已上传: ${fileUpload.uploadedChunks}/${fileUpload.totalChunks}`);
  }
  
  const tempPath = path.join(uploadsDir, `temp-${uploadId}`);
  const finalFilename = `${uploadId}${path.extname(fileUpload.fileName)}`;
  const finalPath = path.join(uploadsDir, finalFilename);
  
  try {
    const sortedChunks = [...fileUpload.chunks].sort((a, b) => a.index - b.index);
    
    const writeStream = fs.createWriteStream(tempPath);
    
    for (const chunk of sortedChunks) {
      const chunkPath = path.join(chunksDir, uploadId, `chunk-${chunk.index}`);
      
      if (!fs.existsSync(chunkPath)) {
        throw new Error(`分片文件不存在: ${chunk.index}`);
      }
      
      const chunkData = fs.readFileSync(chunkPath);
      writeStream.write(chunkData);
    }
    
    writeStream.end();
    
    await new Promise((resolve, reject) => {
      writeStream.on('finish', resolve);
      writeStream.on('error', reject);
    });
    
    if (fileUpload.fileHash) {
      const actualHash = await calculateFileHash(tempPath);
      if (actualHash !== fileUpload.fileHash) {
        throw new Error('文件校验失败，哈希值不匹配');
      }
    }
    
    if (fs.existsSync(finalPath)) {
      fs.unlinkSync(finalPath);
    }
    fs.renameSync(tempPath, finalPath);
    
    fileUpload.status = 'completed';
    fileUpload.completedAt = Date.now();
    await fileUpload.save();
    
    const document = new Document({
      consultationId: fileUpload.consultationId,
      ownerId: userId,
      title: fileUpload.fileName,
      filePath: finalFilename,
      fileType: fileUpload.fileType,
      fileSize: fileUpload.fileSize,
      originalName: fileUpload.fileName,
      fileHash: fileUpload.fileHash
    });
    
    await document.save();
    
    if (fileUpload.consultationId) {
      await Consultation.findByIdAndUpdate(
        fileUpload.consultationId,
        { $push: { documents: document._id } }
      );
    }
    
    try {
      const userChunksDir = path.join(chunksDir, uploadId);
      if (fs.existsSync(userChunksDir)) {
        const files = fs.readdirSync(userChunksDir);
        for (const file of files) {
          fs.unlinkSync(path.join(userChunksDir, file));
        }
        fs.rmdirSync(userChunksDir);
      }
    } catch (error) {
      console.warn('清理分片文件失败:', error.message);
    }
    
    return {
      success: true,
      documentId: document._id,
      fileName: fileUpload.fileName,
      fileSize: fileUpload.fileSize,
      filePath: finalFilename
    };
  } catch (error) {
    if (fs.existsSync(tempPath)) {
      fs.unlinkSync(tempPath);
    }
    
    fileUpload.status = 'error';
    fileUpload.errorMessage = error.message;
    await fileUpload.save();
    
    throw error;
  }
};

const abortUpload = async (uploadId, userId) => {
  const fileUpload = await FileUpload.findOne({ uploadId, userId });
  
  if (!fileUpload) {
    throw new Error('上传会话不存在');
  }
  
  fileUpload.status = 'aborted';
  await fileUpload.save();
  
  try {
    const userChunksDir = path.join(chunksDir, uploadId);
    if (fs.existsSync(userChunksDir)) {
      const files = fs.readdirSync(userChunksDir);
      for (const file of files) {
        fs.unlinkSync(path.join(userChunksDir, file));
      }
      fs.rmdirSync(userChunksDir);
    }
  } catch (error) {
    console.warn('清理分片文件失败:', error.message);
  }
  
  return { success: true };
};

const getUploadStatus = async (uploadId, userId) => {
  const fileUpload = await FileUpload.findOne({ uploadId, userId });
  
  if (!fileUpload) {
    return null;
  }
  
  return {
    uploadId: fileUpload.uploadId,
    status: fileUpload.status,
    uploadedChunks: fileUpload.uploadedChunks,
    totalChunks: fileUpload.totalChunks,
    progress: Math.round((fileUpload.uploadedChunks / fileUpload.totalChunks) * 100),
    missingChunks: fileUpload.getMissingChunks(),
    errorMessage: fileUpload.errorMessage
  };
};

module.exports = {
  CHUNK_SIZE,
  MAX_RETRY,
  RETRY_DELAY,
  UPLOAD_TIMEOUT,
  initializeUpload,
  uploadChunk,
  assembleFile,
  abortUpload,
  getUploadStatus,
  calculateChunkHash,
  calculateFileHash,
  withRetry
};
