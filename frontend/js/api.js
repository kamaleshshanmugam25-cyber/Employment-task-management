// Centralized REST API Client
const API = {
  baseUrl: (window.location.origin.startsWith('http') && window.location.port !== '5500' && window.location.port !== '5501')
    ? window.location.origin
    : 'http://localhost:5050',

  getToken() {
    return localStorage.getItem('etms_token');
  },

  setToken(token) {
    localStorage.setItem('etms_token', token);
  },

  clearAuth() {
    localStorage.removeItem('etms_token');
    localStorage.removeItem('etms_user');
  },

  getUser() {
    try {
      return JSON.parse(localStorage.getItem('etms_user'));
    } catch (e) {
      return null;
    }
  },

  setUser(user) {
    localStorage.setItem('etms_user', JSON.stringify(user));
  },

  async request(endpoint, options = {}) {
    const url = `${this.baseUrl}${endpoint}`;
    const headers = {
      ...(options.isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers || {})
    };

    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const config = {
        ...options,
        headers
      };

      if (options.body && !options.isFormData && typeof options.body === 'object') {
        config.body = JSON.stringify(options.body);
      }

      const response = await fetch(url, config);
      const data = await response.json();

      if (!response.ok) {
        if (response.status === 401 && !endpoint.includes('/auth/login')) {
          this.clearAuth();
          if (window.location.pathname !== '/login.html') {
            window.location.reload();
          }
        }
        throw new Error(data.message || `Request failed with status ${response.status}`);
      }

      return data;
    } catch (err) {
      console.error(`API Error on ${endpoint}:`, err);
      throw err;
    }
  },

  get(endpoint, params = {}) {
    const query = new URLSearchParams(params).toString();
    const url = query ? `${endpoint}?${query}` : endpoint;
    return this.request(url, { method: 'GET' });
  },

  post(endpoint, body) {
    return this.request(endpoint, { method: 'POST', body });
  },

  put(endpoint, body) {
    return this.request(endpoint, { method: 'PUT', body });
  },

  patch(endpoint, body) {
    return this.request(endpoint, { method: 'PATCH', body });
  },

  delete(endpoint) {
    return this.request(endpoint, { method: 'DELETE' });
  },

  upload(endpoint, formData) {
    return this.request(endpoint, {
      method: 'POST',
      body: formData,
      isFormData: true
    });
  }
};
