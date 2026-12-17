// Authentication & Role Management
const Auth = {
  currentUser: null,

  init() {
    this.currentUser = API.getUser();
    this.updateRoleUI();
  },

  isAuthenticated() {
    return !!API.getToken() && !!this.currentUser;
  },

  getUser() {
    return this.currentUser;
  },

  isAdmin() {
    return this.currentUser && this.currentUser.role === 'admin';
  },

  isManager() {
    return this.currentUser && (this.currentUser.role === 'manager' || this.currentUser.role === 'admin');
  },

  isEmployee() {
    return this.currentUser && this.currentUser.role === 'employee';
  },

  async login(email, password) {
    const data = await API.post('/api/auth/login', { email, password });
    if (data.success) {
      API.setToken(data.token);
      API.setUser(data.user);
      this.currentUser = data.user;
      this.updateRoleUI();
      return data;
    }
    throw new Error(data.message);
  }, async quickSwitchRole(role) {
    const data = await API.post('/api/auth/quick-login', { role });

    if (data.success) {
      API.setToken(data.token);
      API.setUser(data.user);
      this.currentUser = data.user;

      this.updateRoleUI();

      if (typeof App !== 'undefined') {
        App.refreshCurrentView();
      }

      return data;
    }

    throw new Error(data.message || 'Quick login failed');
  },

  async refreshUser() {
    try {
      const data = await API.get('/api/auth/me');
      if (data.success) {
        API.setUser(data.user);
        this.currentUser = data.user;
        this.updateRoleUI();
      }
    } catch (e) {
      console.warn('Could not refresh user session');
    }
  },

  logout() {
    API.clearAuth();
    this.currentUser = null;
    window.location.href = "/login.html";
  },

  updateRoleUI() {
    const user = this.currentUser;
    if (!user) return;

    // Update avatar and labels in Navbar & Sidebar
    const navName = document.getElementById('nav-user-name');
    const navRole = document.getElementById('nav-user-role');
    const navAvatar = document.getElementById('nav-user-avatar');
    const sideName = document.getElementById('side-user-name');
    const sideRole = document.getElementById('side-user-role');
    const sideAvatar = document.getElementById('side-user-avatar');

    const initials = user.name ? user.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() : 'U';

    if (navName) navName.textContent = user.name;
    if (navRole) navRole.textContent = user.role.toUpperCase();
    if (navAvatar) navAvatar.textContent = initials;
    if (sideName) sideName.textContent = user.name;
    if (sideRole) sideRole.textContent = `${user.designation || user.role}`;
    if (sideAvatar) sideAvatar.textContent = initials;

    // Update Quick Role Buttons active state
    document.querySelectorAll('.role-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.role === user.role);
    });

    // Hide or show admin-only elements
    document.querySelectorAll('.admin-only').forEach(el => {
      el.style.display = this.isAdmin() ? '' : 'none';
    });

    // Hide or show manager/admin elements
    document.querySelectorAll('.manager-only').forEach(el => {
      el.style.display = this.isManager() ? '' : 'none';
    });
  }
};
