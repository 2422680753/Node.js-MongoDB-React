import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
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
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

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
