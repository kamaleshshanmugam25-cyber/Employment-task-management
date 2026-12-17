// Main Application Controller & View Router
const App = {
  currentView: 'dashboard',

  async init() {
    Auth.init();

    // If not authenticated, ensure demo login is loaded
    if (!Auth.isAuthenticated()) {
       window.location.href = '/login.html';
    return;
  }
    this.setupEventListeners();
    this.setupRouter();
    this.checkNotifications();
    this.checkAttendanceStatus();

    // Auto refresh notifications every 30 seconds
    setInterval(() => this.checkNotifications(), 30000);
  },

  setupEventListeners() {
    // Sidebar toggle (collapse / expand)
    const toggleBtn = document.getElementById('sidebar-toggle-btn');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        document.body.classList.toggle('sidebar-collapsed');
      });
    }

//    // Mobile menu toggle
// const mobileMenuBtn = document.getElementById('mobile-menu-btn');

// if (mobileMenuBtn) {
//   mobileMenuBtn.addEventListener('click', () => {
//     document.body.classList.toggle('mobile-sidebar-open');
//   });
// }
    // Role switcher buttons
    document.querySelectorAll('.role-btn').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const role = btn.dataset.role;
        await Auth.quickSwitchRole(role);
      });
    });

    // Navigation links
    document.querySelectorAll('.nav-link[data-view]').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const view = link.dataset.view;
        this.navigate(view);
      });
    });

    // Notification dropdown toggle
    const notifBell = document.getElementById('notification-bell-btn');
    const notifDropdown = document.getElementById('notification-dropdown');
    if (notifBell && notifDropdown) {
      notifBell.addEventListener('click', (e) => {
        e.stopPropagation();
        notifDropdown.classList.toggle('open');
      });

      document.addEventListener('click', (e) => {
        if (!notifDropdown.contains(e.target) && e.target !== notifBell) {
          notifDropdown.classList.remove('open');
        }
      });
    }

    // Clock in / out widget click
    const clockWidget = document.getElementById('clock-widget');
    if (clockWidget) {
      clockWidget.addEventListener('click', () => {
        this.toggleClockInOut();
      });
    }

    // Global Search input
    const searchInput = document.getElementById('global-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const term = e.target.value.trim();
        if (this.currentView === 'tasks') {
          Tasks.filterTasks(term);
        } else if (this.currentView === 'employees') {
          Employees.searchEmployees(term);
        } else if (this.currentView === 'projects') {
          Projects.filterProjects(term);
        }
      });
    }

    // Close modals on backdrop click
    document.querySelectorAll('.modal-overlay').forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          this.closeModal(modal.id);
        }
      });
    });
  },

  setupRouter() {
    // Initial view navigation
    const hash = window.location.hash.replace('#', '') || 'dashboard';
    this.navigate(hash);
  },

  navigate(view) {
    this.currentView = view;
    window.location.hash = view;

    // Update active nav links
    document.querySelectorAll('.nav-link').forEach(link => {
      link.classList.toggle('active', link.dataset.view === view);
    });
    // Close mobile sidebar after navigation
document.body.classList.remove('mobile-sidebar-open');

    // Hide all view containers and show targeted view
    document.querySelectorAll('.view-section').forEach(section => {
      section.style.display = 'none';
    });

    const targetSection = document.getElementById(`view-${view}`);
    if (targetSection) {
      targetSection.style.display = 'block';
      targetSection.classList.remove('fadeIn');
      void targetSection.offsetWidth; // Trigger reflow
      targetSection.classList.add('fadeIn');
    }

    // Render corresponding view module
    switch (view) {
      case 'dashboard':
        Dashboard.render();
        break;
      case 'projects':
        Projects.render();
        break;
      case 'tasks':
        Tasks.render();
        break;
      case 'employees':
        Employees.render();
        break;
      case 'calendar':
        Calendar.render();
        break;
      case 'reports':
        Reports.render();
        break;
      case 'attendance':
        this.renderAttendanceView();
        break;
      case 'profile':
        this.renderProfileView();
        break;
      default:
        Dashboard.render();
    }
  },

  refreshCurrentView() {
    this.navigate(this.currentView);
    this.checkNotifications();
    this.checkAttendanceStatus();
  },

  openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.add('active');
    }
  },

  closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.remove('active');
    }
  },

  showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    let icon = 'fa-info-circle';
    if (type === 'success') icon = 'fa-check-circle';
    if (type === 'danger') icon = 'fa-exclamation-circle';
    if (type === 'warning') icon = 'fa-exclamation-triangle';

    toast.innerHTML = `
      <i class="fas ${icon}" style="font-size: 1.2rem;"></i>
      <span style="font-size: 0.9rem; font-weight: 600;">${message}</span>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  },

  async checkNotifications() {
    try {
      const data = await API.get('/api/notifications');
      if (data.success) {
        const badge = document.getElementById('notification-badge');
        const list = document.getElementById('notification-list');
        const unreadCount = data.unread_count || 0;

        if (badge) {
          badge.textContent = unreadCount;
          badge.style.display = unreadCount > 0 ? 'inline-block' : 'none';
        }

        if (list) {
          if (data.notifications.length === 0) {
            list.innerHTML = '<div style="padding: 16px; text-align: center; color: var(--text-dim); font-size: 0.85rem;">No new notifications</div>';
          } else {
            list.innerHTML = data.notifications.map(n => `
              <div class="notification-item ${n.is_read ? '' : 'unread'}" onclick="App.markNotificationRead(${n.id})">
                <div class="notification-msg">${n.message}</div>
                <div class="notification-time">${new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • ${new Date(n.created_at).toLocaleDateString()}</div>
              </div>
            `).join('');
          }
        }
      }
    } catch (e) {
      console.warn('Could not fetch notifications');
    }
  },

  async markNotificationRead(id) {
    try {
      await API.patch(`/api/notifications/${id}/read`);
      this.checkNotifications();
    } catch (e) {}
  },

  async markAllNotificationsRead() {
    try {
      await API.post('/api/notifications/mark-all-read');
      this.checkNotifications();
      this.showToast('All notifications marked as read', 'success');
    } catch (e) {}
  },

  async checkAttendanceStatus() {
    try {
      const data = await API.get('/api/attendance/today');
      const clockText = document.getElementById('clock-status-text');
      const clockPulse = document.getElementById('clock-pulse');
      if (data.success && data.attendance && data.attendance.clock_in) {
        if (data.attendance.clock_out) {
          if (clockText) clockText.textContent = `Out (${data.attendance.total_hours}h)`;
          if (clockPulse) clockPulse.style.background = 'var(--text-dim)';
        } else {
          if (clockText) clockText.textContent = 'Clocked In';
          if (clockPulse) clockPulse.style.background = 'var(--success)';
        }
      } else {
        if (clockText) clockText.textContent = 'Clock In';
        if (clockPulse) clockPulse.style.background = 'var(--warning)';
      }
    } catch (e) {}
  },

  async toggleClockInOut() {
    try {
      const data = await API.get('/api/attendance/today');
      const att = data.attendance;
      if (!att || !att.clock_in) {
        // Clock in
        const res = await API.post('/api/attendance/clock-in', { work_notes: 'Standard shift start' });
        this.showToast(res.message, 'success');
      } else if (!att.clock_out) {
        // Clock out
        const res = await API.post('/api/attendance/clock-out');
        this.showToast(res.message, 'info');
      } else {
        this.showToast('You have already completed your attendance for today.', 'info');
      }
      this.checkAttendanceStatus();
      if (this.currentView === 'attendance') {
        this.renderAttendanceView();
      }
    } catch (e) {
      this.showToast(e.message, 'danger');
    }
  },

  async renderAttendanceView() {
    const container = document.getElementById('view-attendance');
    if (!container) return;

    try {
      const logsData = await API.get('/api/attendance/logs');
      const todayData = await API.get('/api/attendance/today');
      const today = todayData.attendance || {};

      container.innerHTML = `
        <div class="dashboard-hero">
          <div class="hero-left">
            <h1>Employee In & Out Attendance Logs</h1>
            <p class="hero-subtitle">Track daily work shifts, clock-in timestamps, and logged hours.</p>
          </div>
          <div class="hero-actions">
            <button class="btn btn-success" onclick="App.toggleClockInOut()">
              <i class="fas fa-fingerprint"></i> ${today.clock_in && !today.clock_out ? 'Clock Out Now' : 'Clock In Now'}
            </button>
          </div>
        </div>

        <div class="kpi-grid">
          <div class="kpi-card">
            <div class="kpi-info">
              <span class="kpi-label">Today Status</span>
              <span class="kpi-value" style="font-size: 1.5rem; color: var(--success);">${today.status || 'Not Clocked In'}</span>
              <span class="kpi-subtext">Clocked In: ${today.clock_in ? new Date(today.clock_in).toLocaleTimeString() : 'N/A'}</span>
            </div>
            <div class="kpi-icon-wrap icon-green"><i class="fas fa-clock"></i></div>
          </div>
          <div class="kpi-card">
            <div class="kpi-info">
              <span class="kpi-label">Hours Worked Today</span>
              <span class="kpi-value">${today.total_hours || 0} <span style="font-size: 1rem;">hrs</span></span>
              <span class="kpi-subtext">Calculated automatically</span>
            </div>
            <div class="kpi-icon-wrap icon-blue"><i class="fas fa-business-time"></i></div>
          </div>
        </div>

        <div class="glass-panel" style="padding: 24px;">
          <h3 style="margin-bottom: 16px; font-weight: 800;"><i class="fas fa-history"></i> Recent Attendance History</h3>
          <table class="recent-tasks-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Employee</th>
                <th>Clock In</th>
                <th>Clock Out</th>
                <th>Total Hours</th>
                <th>Status</th>
                <th>Work Notes</th>
              </tr>
            </thead>
            <tbody>
              ${logsData.logs && logsData.logs.length ? logsData.logs.map(log => `
                <tr>
                  <td style="font-weight: 700;">${log.date}</td>
                  <td>${log.user_name} <span style="color: var(--text-dim); font-size: 0.8rem;">(${log.designation || 'Team'})</span></td>
                  <td>${log.clock_in ? new Date(log.clock_in).toLocaleTimeString() : '-'}</td>
                  <td>${log.clock_out ? new Date(log.clock_out).toLocaleTimeString() : '<span class="badge badge-inprogress">Working</span>'}</td>
                  <td style="font-weight: 700; color: var(--secondary);">${log.total_hours || 0} hrs</td>
                  <td><span class="badge badge-completed">${log.status}</span></td>
                  <td style="color: var(--text-muted);">${log.work_notes || 'Regular task development'}</td>
                </tr>
              `).join('') : '<tr><td colspan="7" style="text-align: center; padding: 24px;">No attendance logs found.</td></tr>'}
            </tbody>
          </table>
        </div>
      `;
    } catch (e) {
      container.innerHTML = `<div class="glass-panel" style="padding: 24px; color: var(--danger);">Failed to load attendance logs: ${e.message}</div>`;
    }
  },

  renderProfileView() {
    const container = document.getElementById('view-profile');
    if (!container) return;
    const user = Auth.getUser() || {};

    container.innerHTML = `
      <div class="dashboard-hero">
        <div class="hero-left">
          <h1>User Profile & Credentials</h1>
          <p class="hero-subtitle">Manage your personal details, designation, and security settings.</p>
        </div>
      </div>

      <div class="glass-panel" style="max-width: 700px; margin: 0 auto; padding: 32px;">
        <div style="display: flex; align-items: center; gap: 20px; margin-bottom: 24px; padding-bottom: 20px; border-bottom: 1px solid var(--border-color);">
          <div class="user-avatar" style="width: 70px; height: 70px; font-size: 1.8rem;">
            ${user.name ? user.name.substring(0, 2).toUpperCase() : 'U'}
          </div>
          <div>
            <h2 style="font-size: 1.4rem; font-weight: 800;">${user.name || 'User'}</h2>
            <p style="color: var(--secondary); font-weight: 700; font-size: 0.9rem;">${user.designation || user.role} • <span style="text-transform: capitalize;">${user.role}</span></p>
            <p style="color: var(--text-dim); font-size: 0.82rem;">${user.email}</p>
          </div>
        </div>

        <form id="profile-edit-form" onsubmit="App.handleProfileSave(event)">
          <div class="form-group">
            <label class="form-label">Full Name</label>
            <input type="text" id="profile-name" class="form-control" value="${user.name || ''}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Email Address</label>
            <input type="email" id="profile-email" class="form-control" value="${user.email || ''}" disabled />
          </div>
          <div class="form-group">
            <label class="form-label">Phone Number</label>
            <input type="text" id="profile-phone" class="form-control" value="${user.phone || '+1-555-0199'}" />
          </div>
          <div class="form-group">
            <label class="form-label">Designation</label>
            <input type="text" id="profile-designation" class="form-control" value="${user.designation || 'Software Engineer'}" ${Auth.isAdmin() ? '' : 'disabled'} />
          </div>
          <div class="form-group">
            <label class="form-label">Update Password (Optional)</label>
            <input type="password" id="profile-password" class="form-control" placeholder="Leave empty to keep current password" />
          </div>
          <button type="submit" class="btn btn-primary" style="width: 100%; margin-top: 10px;">
            <i class="fas fa-save"></i> Save Profile Changes
          </button>
        </form>
      </div>
    `;
  },

  async handleProfileSave(e) {
    e.preventDefault();
    const user = Auth.getUser();
    const name = document.getElementById('profile-name').value;
    const phone = document.getElementById('profile-phone').value;
    const designation = document.getElementById('profile-designation').value;
    const password = document.getElementById('profile-password').value;

    try {
      await API.put(`/api/users/${user.id}`, { name, phone, designation, password });
      await Auth.refreshUser();
      this.showToast('Profile updated successfully!', 'success');
    } catch (err) {
      this.showToast(err.message, 'danger');
    }
  }
};
