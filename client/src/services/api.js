import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
const CHUNK_SIZE = 5 * 1024 * 1024;
const MAX_RETRIES = 5;
const RETRY_DELAY_BASE = 1000;
const RETRY_DELAY_MAX = 10000;
const UPLOAD_TIMEOUT = 5 * 60 * 1000;
const CONCURRENT_CHUNKS = 3;
const HEARTBEAT_INTERVAL = 30000;

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

class UploadError extends Error {
  constructor(message, { isRecoverable = true, retryAfter = null } = {}) {
    super(message);
    this.name = 'UploadError';
    this.isRecoverable = isRecoverable;
    this.retryAfter = retryAfter;
  }
}

const calculateFileHash = async (file, onProgress = null) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    const chunkSize = 64 * 1024;
    let processed = 0;
    const totalChunks = Math.ceil(file.size / chunkSize);
    
    if (crypto.subtle && crypto.subtle.digest) {
      const readNextChunk = async () => {
        if (processed >= file.size) {
          const simpleHash = `${file.name}-${file.size}-${file.lastModified}`;
          const encoder = new TextEncoder();
          const data = encoder.encode(simpleHash);
          crypto.subtle.digest('SHA-256', data).then(hashBuffer => {
            const hashArray = Array.from(new Uint8Array(hashBuffer));
            const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
            resolve(hashHex);
          }).catch(() => {
            resolve(simpleHash);
          });
          return;
        }
        
        const slice = file.slice(processed, Math.min(processed + chunkSize, file.size));
        reader.readAsArrayBuffer(slice);
      };
      
      reader.onload = (e) => {
        processed += e.target.result.byteLength;
        
        if (onProgress) {
          const progress = (processed / file.size) * 100;
          onProgress(progress);
        }
        
        readNextChunk();
      };
      
      reader.onerror = reject;
      readNextChunk();
    } else {
      const simpleHash = `${file.name}-${file.size}-${file.lastModified}`;
      resolve(simpleHash);
    }
  });
};

const getRetryDelay = (attempt) => {
  const delay = RETRY_DELAY_BASE * Math.pow(2, attempt - 1);
  return Math.min(delay, RETRY_DELAY_MAX);
};

const isRetriableError = (error) => {
  if (!error) return false;
  
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT' || error.code === 'ERR_NETWORK') {
    return true;
  }
  
  if (!error.response) {
    return true;
  }
  
  const status = error.response.status;
  return status >= 500 || status === 429;
};

const withExponentialBackoff = async (operation, options = {}) => {
  const { 
    maxRetries = MAX_RETRIES, 
    onRetry = null,
    shouldRetry = isRetriableError
  } = options;
  
  let lastError;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation(attempt);
    } catch (error) {
      lastError = error;
      
      if (attempt === maxRetries) {
        break;
      }
      
      if (!shouldRetry(error)) {
        throw error;
      }
      
      const delay = getRetryDelay(attempt);
      
      if (onRetry) {
        onRetry(attempt, error, delay);
      }
      
      console.warn(`上传操作尝试 ${attempt} 失败，将在 ${delay}ms 后重试:`, error.message);
      
      await sleep(delay);
    }
  }
  
  throw lastError;
};

const saveUploadState = (fileHash, state) => {
  try {
    const key = `upload_state_${fileHash}`;
    localStorage.setItem(key, JSON.stringify({
      ...state,
      timestamp: Date.now()
    }));
  } catch (error) {
    console.warn('保存上传状态失败:', error);
  }
};

const loadUploadState = (fileHash) => {
  try {
    const key = `upload_state_${fileHash}`;
    const stored = localStorage.getItem(key);
    if (!stored) return null;
    
    const state = JSON.parse(stored);
    const age = Date.now() - state.timestamp;
    
    if (age > 24 * 60 * 60 * 1000) {
      localStorage.removeItem(key);
      return null;
    }
    
    return state;
  } catch (error) {
    console.warn('加载上传状态失败:', error);
    return null;
  }
};

const clearUploadState = (fileHash) => {
  try {
    const key = `upload_state_${fileHash}`;
    localStorage.removeItem(key);
  } catch (error) {
    console.warn('清除上传状态失败:', error);
  }
};

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
      return Promise.reject(error);
    }
    
    if (!originalRequest._retry && 
        (error.code === 'ECONNABORTED' || 
         !error.response || 
         error.response.status >= 500)) {
      
      originalRequest._retry = true;
      originalRequest._retryCount = (originalRequest._retryCount || 0) + 1;
      
      if (originalRequest._retryCount <= 3) {
        const delay = RETRY_DELAY_BASE * Math.pow(2, originalRequest._retryCount - 1);
        await sleep(delay);
        return api(originalRequest);
      }
    }
    
    return Promise.reject(error);
  }
);

const uploadApi = axios.create({
  baseURL: API_BASE_URL,
  timeout: UPLOAD_TIMEOUT,
  maxContentLength: Infinity,
  maxBodyLength: Infinity,
});

uploadApi.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export const chunkUploadApi = {
  initializeUpload: async (file, consultationId = null) => {
    const fileHash = await calculateFileHash(file);
    
    const result = await withExponentialBackoff(async () => {
      const response = await uploadApi.post('/upload/initialize', {
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type,
        fileHash,
        consultationId
      });
      return response.data;
    });
    
    return { ...result, fileHash };
  },

  uploadChunk: async (uploadId, chunkIndex, chunk, onProgress = null) => {
    const formData = new FormData();
    formData.append('uploadId', uploadId);
    formData.append('chunkIndex', chunkIndex);
    formData.append('chunk', chunk);
    
    const config = {
      onUploadProgress: (progressEvent) => {
        if (onProgress) {
          onProgress(progressEvent.loaded, progressEvent.total);
        }
      }
    };
    
    const result = await withExponentialBackoff(
      async (attempt) => {
        const response = await uploadApi.post('/upload/chunk', formData, {
          ...config,
          headers: {
            'X-Upload-Attempt': attempt
          }
        });
        return response.data;
      },
      {
        maxRetries: MAX_RETRIES,
        onRetry: (attempt, error, delay) => {
          console.warn(`分片 ${chunkIndex} 上传尝试 ${attempt} 失败，将在 ${delay}ms 后重试`);
        }
      }
    );
    
    return result;
  },

  completeUpload: async (uploadId) => {
    const result = await withExponentialBackoff(
      async () => {
        const response = await uploadApi.post('/upload/complete', { uploadId });
        return response.data;
      },
      {
        maxRetries: 3,
        shouldRetry: (error) => {
          if (error.response?.status === 400 && 
              error.response.data?.message?.includes('未完成')) {
            return false;
          }
          return isRetriableError(error);
        }
      }
    );
    
    return result;
  },

  abortUpload: async (uploadId) => {
    try {
      const response = await uploadApi.delete(`/upload/${uploadId}`);
      return response.data;
    } catch (error) {
      console.warn('取消上传失败:', error);
      return { success: false, message: error.message };
    }
  },

  getUploadStatus: async (uploadId) => {
    try {
      const response = await uploadApi.get(`/upload/${uploadId}/status`);
      return response.data;
    } catch (error) {
      console.warn('获取上传状态失败:', error);
      return null;
    }
  },

  uploadFileWithChunks: async (file, consultationId = null, callbacks = {}) => {
    const {
      onProgress = null,
      onError = null,
      onComplete = null,
      onRetry = null,
      onPause = null,
      onResume = null
    } = callbacks;
    
    const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
    
    let initResult;
    let fileHash;
    let savedState = null;
    
    try {
      initResult = await chunkUploadApi.initializeUpload(file, consultationId);
      fileHash = initResult.fileHash;
      
      savedState = loadUploadState(fileHash);
      
      if (initResult.exists) {
        clearUploadState(fileHash);
        if (onComplete) {
          onComplete({
            success: true,
            exists: true,
            documentId: initResult.documentId,
            fileName: file.name
          });
        }
        return {
          success: true,
          exists: true,
          documentId: initResult.documentId,
          fileName: file.name
        };
      }
    } catch (error) {
      if (onError) {
        onError(error);
      }
      throw error;
    }
    
    const uploadId = initResult.uploadId;
    let missingChunks = initResult.missingChunks || [];
    let uploadedChunks = initResult.uploadedChunks || 0;
    
    if (savedState && savedState.uploadId === uploadId && initResult.resumed) {
      if (onResume) {
        onResume(savedState);
      }
      uploadedChunks = savedState.uploadedChunks || uploadedChunks;
    }
    
    let isPaused = false;
    let failedChunks = [];
    const chunkResults = new Map();
    
    const isChunkUploaded = (chunkIndex) => {
      if (initResult.resumed && missingChunks.length > 0) {
        return !missingChunks.includes(chunkIndex);
      }
      return initResult.resumed && chunkIndex < uploadedChunks;
    };
    
    const uploadChunkWithRetry = async (chunkIndex) => {
      if (isPaused) {
        throw new UploadError('上传已暂停', { isRecoverable: true });
      }
      
      if (chunkResults.has(chunkIndex)) {
        return chunkResults.get(chunkIndex);
      }
      
      const start = chunkIndex * CHUNK_SIZE;
      const end = Math.min(start + CHUNK_SIZE, file.size);
      const chunk = file.slice(start, end);
      
      const result = await chunkUploadApi.uploadChunk(
        uploadId, 
        chunkIndex, 
        chunk,
        (loaded, total) => {
          if (onProgress) {
            const chunkProgress = (loaded / total) / totalChunks;
            const baseProgress = (uploadedChunks / totalChunks) * 100;
            const progress = baseProgress + chunkProgress * 100;
            onProgress(Math.min(progress, 100));
          }
        }
      );
      
      chunkResults.set(chunkIndex, result);
      uploadedChunks++;
      
      saveUploadState(fileHash, {
        uploadId,
        uploadedChunks,
        totalChunks,
        fileName: file.name,
        fileSize: file.size,
        consultationId
      });
      
      if (onProgress) {
        const progress = (uploadedChunks / totalChunks) * 100;
        onProgress(progress);
      }
      
      return result;
    };
    
    const processQueue = async (queue) => {
      const concurrency = CONCURRENT_CHUNKS;
      const workers = [];
      let queueIndex = 0;
      
      const worker = async () => {
        while (queueIndex < queue.length && !isPaused) {
          const chunkIndex = queue[queueIndex++];
          
          try {
            await uploadChunkWithRetry(chunkIndex);
          } catch (error) {
            if (error instanceof UploadError && error.isRecoverable) {
              failedChunks.push(chunkIndex);
              if (onRetry) {
                onRetry(chunkIndex, error);
              }
            } else {
              throw error;
            }
          }
        }
      };
      
      for (let i = 0; i < concurrency; i++) {
        workers.push(worker());
      }
      
      await Promise.all(workers);
    };
    
    try {
      const chunksToUpload = [];
      for (let i = 0; i < totalChunks; i++) {
        if (!isChunkUploaded(i)) {
          chunksToUpload.push(i);
        }
      }
      
      await processQueue(chunksToUpload);
      
      if (failedChunks.length > 0) {
        console.warn(`有 ${failedChunks.length} 个分片失败，正在重试...`);
        await processQueue([...failedChunks]);
      }
      
      const finalStatus = await chunkUploadApi.getUploadStatus(uploadId);
      
      if (finalStatus && finalStatus.status === 'error') {
        throw new UploadError(`上传失败: ${finalStatus.errorMessage}`, { isRecoverable: false });
      }
      
      const completeResult = await chunkUploadApi.completeUpload(uploadId);
      
      clearUploadState(fileHash);
      
      if (onProgress) {
        onProgress(100);
      }
      
      if (onComplete) {
        onComplete({
          success: true,
          ...completeResult
        });
      }
      
      return {
        success: true,
        ...completeResult,
        chunksUploaded: uploadedChunks,
        totalChunks
      };
      
    } catch (error) {
      if (onError) {
        onError(error);
      }
      
      if (!(error instanceof UploadError) || !error.isRecoverable) {
        await chunkUploadApi.abortUpload(uploadId);
        clearUploadState(fileHash);
      }
      
      throw error;
    }
  },
  
  pause: (fileHash) => {
    const state = loadUploadState(fileHash);
    if (state) {
      saveUploadState(fileHash, { ...state, paused: true, pausedAt: Date.now() });
    }
  },
  
  resume: async (file, consultationId = null, callbacks = {}) => {
    const fileHash = await calculateFileHash(file);
    const savedState = loadUploadState(fileHash);
    
    if (!savedState) {
      return chunkUploadApi.uploadFileWithChunks(file, consultationId, callbacks);
    }
    
    if (callbacks.onResume) {
      callbacks.onResume(savedState);
    }
    
    return chunkUploadApi.uploadFileWithChunks(file, consultationId, callbacks);
  }
};

export const authApi = {
  register: (userData) => api.post('/auth/register', userData),
  login: (credentials) => api.post('/auth/login', credentials),
  getCurrentUser: () => api.get('/auth/me'),
  updateProfile: (data) => api.put('/auth/me', data),
};

export const lawyerApi = {
  getAll: (params) => api.get('/lawyers', { params }),
  getById: (id) => api.get(`/lawyers/${id}`),
  updateProfile: (data) => api.put('/lawyers/profile', data),
  getMyConsultations: () => api.get('/lawyers/consultations/my'),
};

export const consultationApi = {
  create: (data) => api.post('/users/consultations', data),
  getMyConsultations: () => api.get('/users/consultations'),
  getById: (id) => api.get(`/consultations/${id}`),
  updateStatus: (id, status) => api.put(`/consultations/${id}/status`, { status }),
};

export const messageApi = {
  getByConsultation: (consultationId) => api.get(`/messages/consultation/${consultationId}`),
  send: (data) => api.post('/messages', data),
  markAsRead: (id) => api.put(`/messages/${id}/read`),
};

export const documentApi = {
  getMyDocuments: () => api.get('/documents/my'),
  getByConsultation: (consultationId) => api.get(`/documents/consultation/${consultationId}`),
  getById: (id) => api.get(`/documents/${id}`),
  upload: (formData) => api.post('/documents/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  }),
  addAnnotation: (id, data) => api.post(`/documents/${id}/annotations`, data),
  update: (id, data) => api.put(`/documents/${id}`, data),
  delete: (id) => api.delete(`/documents/${id}`),
  download: (id) => `${API_BASE_URL}/documents/download/${id}`,
};

export const reviewApi = {
  create: (data) => api.post('/reviews', data),
  getByLawyer: (lawyerId, params) => api.get(`/reviews/lawyer/${lawyerId}`, { params }),
  getMyReviews: () => api.get('/reviews/my'),
  markHelpful: (id) => api.put(`/reviews/${id}/helpful`),
};

export default api;
