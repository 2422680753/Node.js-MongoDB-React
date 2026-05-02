import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
const CHUNK_SIZE = 5 * 1024 * 1024;
const MAX_RETRIES = 3;
const RETRY_DELAY = 1000;
const UPLOAD_TIMEOUT = 5 * 60 * 1000;

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const calculateFileHash = async (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    const chunkSize = 64 * 1024;
    const hash = crypto.subtle ? crypto.subtle.createHash?.('sha-256') : null;
    
    if (hash) {
      let offset = 0;
      const readNextChunk = () => {
        const slice = file.slice(offset, Math.min(offset + chunkSize, file.size));
        reader.readAsArrayBuffer(slice);
      };
      
      reader.onload = (e) => {
        hash.update(e.target.result);
        offset += chunkSize;
        if (offset < file.size) {
          readNextChunk();
        } else {
          const hashBuffer = hash.digest();
          const hashArray = Array.from(new Uint8Array(hashBuffer));
          const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
          resolve(hashHex);
        }
      };
      
      reader.onerror = reject;
      readNextChunk();
    } else {
      const simpleHash = `${file.name}-${file.size}-${file.lastModified}`;
      const encoder = new TextEncoder();
      const data = encoder.encode(simpleHash);
      if (crypto.subtle) {
        crypto.subtle.digest('SHA-256', data).then(hashBuffer => {
          const hashArray = Array.from(new Uint8Array(hashBuffer));
          const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
          resolve(hashHex);
        }).catch(() => {
          resolve(simpleHash);
        });
      } else {
        resolve(simpleHash);
      }
    }
  });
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
      
      if (originalRequest._retryCount <= MAX_RETRIES) {
        const delay = RETRY_DELAY * Math.pow(2, originalRequest._retryCount - 1);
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
    
    const response = await uploadApi.post('/upload/initialize', {
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type,
      fileHash,
      consultationId
    });
    
    return response.data;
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
    
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        const response = await uploadApi.post('/upload/chunk', formData, config);
        return response.data;
      } catch (error) {
        if (attempt === MAX_RETRIES) {
          throw error;
        }
        await sleep(RETRY_DELAY * attempt);
      }
    }
  },

  completeUpload: async (uploadId) => {
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        const response = await uploadApi.post('/upload/complete', { uploadId });
        return response.data;
      } catch (error) {
        if (attempt === MAX_RETRIES) {
          throw error;
        }
        await sleep(RETRY_DELAY * attempt);
      }
    }
  },

  abortUpload: async (uploadId) => {
    const response = await uploadApi.delete(`/upload/${uploadId}`);
    return response.data;
  },

  getUploadStatus: async (uploadId) => {
    const response = await uploadApi.get(`/upload/${uploadId}/status`);
    return response.data;
  },

  uploadFileWithChunks: async (file, consultationId = null, onProgress = null) => {
    const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
    
    const initResult = await chunkUploadApi.initializeUpload(file, consultationId);
    
    if (initResult.exists) {
      return {
        success: true,
        exists: true,
        documentId: initResult.documentId,
        fileName: file.name
      };
    }
    
    const uploadId = initResult.uploadId;
    const missingChunks = initResult.missingChunks || [];
    
    let uploadedChunks = initResult.uploadedChunks || 0;
    const results = [];
    
    const chunkUploadPromises = [];
    const concurrency = 3;
    let currentChunk = 0;
    
    const uploadNextChunk = async () => {
      while (currentChunk < totalChunks) {
        const chunkIndex = currentChunk++;
        
        if (initResult.resumed && !missingChunks.includes(chunkIndex)) {
          continue;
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
              const progress = (uploadedChunks + chunkProgress) / totalChunks * 100;
              onProgress(progress);
            }
          }
        );
        
        results.push(result);
        uploadedChunks++;
        
        if (onProgress) {
          const progress = (uploadedChunks / totalChunks) * 100;
          onProgress(progress);
        }
      }
    };
    
    const workers = [];
    for (let i = 0; i < concurrency; i++) {
      workers.push(uploadNextChunk());
    }
    
    await Promise.all(workers);
    
    const completeResult = await chunkUploadApi.completeUpload(uploadId);
    
    return {
      success: true,
      ...completeResult,
      chunksUploaded: uploadedChunks,
      totalChunks
    };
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
