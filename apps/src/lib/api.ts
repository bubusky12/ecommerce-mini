import axios from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL.replace(/\/$/, '');
export const API_ORIGIN = new URL(API_BASE_URL).origin;

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('admin_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle token expiration
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 || error.response?.status === 403) {
      localStorage.removeItem('admin_token');
      localStorage.removeItem('admin_user');
      window.location.href = '/admin/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: async (username: string, password: string) => {
    const response = await api.post('/auth/login', { username, password });
    return response.data;
  },
  
  setup: async (username: string, password: string) => {
    const response = await api.post('/auth/setup', { username, password });
    return response.data;
  },
};

// Products API
export const productsAPI = {
  getAll: async () => {
    const response = await api.get('/products');
    return response.data;
  },
  
  getById: async (id: string) => {
    const response = await api.get(`/products/${id}`);
    return response.data;
  },
  
  create: async (product: any) => {
    const response = await api.post('/products', product);
    return response.data;
  },
  
  update: async (id: string, product: any) => {
    const response = await api.put(`/products/${id}`, product);
    return response.data;
  },
  
  delete: async (id: string) => {
    const response = await api.delete(`/products/${id}`);
    return response.data;
  },
};

// Settings API
export const settingsAPI = {
  get: async (key: string) => {
    const response = await api.get(`/settings/${key}`);
    return response.data;
  },
  
  update: async (key: string, value: string) => {
    const response = await api.put(`/settings/${key}`, { value });
    return response.data;
  },
  
  getAll: async () => {
    const response = await api.get('/settings');
    return response.data;
  },
};

// Upload API
export const uploadAPI = {
  uploadImage: async (file: File) => {
    const formData = new FormData();
    formData.append('image', file);
    
    const response = await api.post('/upload/image', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  uploadDigitalFile: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post('/upload/digital-file', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },
  
  deleteImage: async (filename: string) => {
    const response = await api.delete(`/upload/image/${filename}`);
    return response.data;
  },
};

// Payment API
export const paymentAPI = {
  getTripayChannels: async () => {
    const response = await api.get('/payment/tripay/channels');
    return response.data;
  },
  createTripayPayment: async (orderData: any) => {
    const response = await api.post('/payment/tripay/create', orderData);
    return response.data;
  },
  checkTripayStatus: async (orderId: string, email?: string) => {
    const response = await api.get(`/payment/tripay/status/${encodeURIComponent(orderId)}`, {
      params: email ? { email } : undefined,
    });
    return response.data;
  },
};

// Orders API
export const ordersAPI = {
  create: async (orderData: any) => {
    const response = await api.post('/orders', orderData);
    return response.data;
  },
  
  getAll: async (status?: string) => {
    const params = status ? { status } : {};
    const response = await api.get('/orders', { params });
    return response.data;
  },
  
  getById: async (orderId: string) => {
    const response = await api.get(`/orders/${orderId}`);
    return response.data;
  },
  
  track: async (orderId: string, phone: string) => {
    const response = await api.post('/orders/track', { orderId, phone });
    return response.data;
  },
  
  getStats: async () => {
    const response = await api.get('/orders/stats/summary');
    return response.data;
  },
  
  updateStatus: async (orderId: string, status: string) => {
    const response = await api.put(`/orders/${orderId}/status`, { status });
    return response.data;
  },
  
  updateShipping: async (orderId: string, orderStatus: string, trackingNumber?: string) => {
    const response = await api.put(`/orders/${orderId}/shipping`, { orderStatus, trackingNumber });
    return response.data;
  },
};

// Variants API
export const variantsAPI = {
  getByProduct: async (productId: number) => {
    const response = await api.get(`/variants/product/${productId}`);
    return response.data;
  },
  
  saveVariants: async (productId: number, variants: any[]) => {
    const response = await api.post(`/variants/product/${productId}`, { variants });
    return response.data;
  },
};

export default api;
