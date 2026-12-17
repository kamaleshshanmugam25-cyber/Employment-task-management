// Employees & Departments Management Controller
const Employees = {
  usersList: [],

  async render() {
    const container = document.getElementById('view-employees');
    if (!container) return;

    try {
      const [usersRes, deptsRes] = await Promise.all([
        API.get('/api/users'),
        API.get('/api/departments')
      ]);

      this.usersList = usersRes.users || [];
      const departments = deptsRes.departments || [];

      container.innerHTML = `
        <div class="dashboard-hero">
          <div class="hero-left">
            <h1>Employee Directory & Team Management</h1>
            <p class="hero-subtitle">View workloads, assign roles, monitor individual productivity and task metrics.</p>
          </div>
          <div class="hero-actions">
            ${Auth.isManager() ? `
              <button class="btn btn-primary" onclick="Employees.openCreateModal()">
                <i class="fas fa-user-plus"></i> Add Employee
              </button>
            ` : ''}
          </div>
        </div>

        <div class="glass-panel" style="padding: 24px; overflow-x: auto;">
          <table class="recent-tasks-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Department</th>
                <th>Role</th>
                <th>Active Tasks</th>
                <th>Completed</th>
                <th>Overdue</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${this.usersList.map(u => `
                <tr>
                  <td>
                    <div style="display: flex; align-items: center; gap: 10px;">
                      <div class="user-avatar" style="width: 36px; height: 36px; font-size: 0.85rem;">
                        ${u.name.substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div style="font-weight: 700;">${u.name}</div>
                        <div style="font-size: 0.76rem; color: var(--text-dim);">${u.email}</div>
                      </div>
                    </div>
                  </td>
                  <td><strong>${u.department_name || 'General'}</strong></td>
                  <td><span class="badge ${u.role === 'admin' ? 'badge-critical' : u.role === 'manager' ? 'badge-high' : 'badge-low'}">${u.role}</span></td>
                  <td style="font-weight: 700; color: #38bdf8;">${u.active_tasks || 0}</td>
                  <td style="font-weight: 700; color: #34d399;">${u.completed_tasks || 0}</td>
                  <td style="font-weight: 700; color: ${u.overdue_tasks > 0 ? '#f87171' : 'var(--text-dim)'};">${u.overdue_tasks || 0}</td>
                  <td><span class="badge ${u.status === 'active' ? 'badge-completed' : 'badge-cancelled'}">${u.status}</span></td>
                  <td>
                    <button class="btn btn-secondary btn-sm" onclick="Employees.openEmployeeModal(${u.id})">
                      <i class="fas fa-chart-line"></i> Profile
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <!-- Add Employee Modal -->
        <div id="create-employee-modal" class="modal-overlay">
          <div class="modal-card">
            <div class="modal-header">
              <h3><i class="fas fa-user-plus" style="color: var(--primary);"></i> Add Team Member</h3>
              <button class="modal-close" onclick="App.closeModal('create-employee-modal')">&times;</button>
            </div>
            <form onsubmit="Employees.handleCreateSubmit(event)">
              <div class="modal-body">
                <div class="form-group">
                  <label class="form-label">Full Name *</label>
                  <input type="text" id="emp-create-name" class="form-control" placeholder="e.g. Alex Rivera" required />
                </div>
                <div class="form-group">
                  <label class="form-label">Work Email *</label>
                  <input type="email" id="emp-create-email" class="form-control" placeholder="e.g. alex@company.com" required />
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                  <div class="form-group">
                    <label class="form-label">Role *</label>
                    <select id="emp-create-role" class="form-control">
                      <option value="employee" selected>Employee</option>
                      <option value="manager">Manager</option>
                      ${Auth.isAdmin() ? '<option value="admin">Admin</option>' : ''}
                    </select>
                  </div>
                  <div class="form-group">
                    <label class="form-label">Department *</label>
                    <select id="emp-create-dept" class="form-control">
                      ${departments.map(d => `<option value="${d.id}">${d.name}</option>`).join('')}
                    </select>
                  </div>
                </div>
                <div class="form-group">
                  <label class="form-label">Designation / Title</label>
                  <input type="text" id="emp-create-desig" class="form-control" placeholder="e.g. Senior Backend Engineer" value="Software Engineer" />
                </div>
                <div class="form-group">
                  <label class="form-label">Initial Password</label>
                  <input type="password" id="emp-create-pass" class="form-control" value="Password@123" required />
                </div>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-secondary" onclick="App.closeModal('create-employee-modal')">Cancel</button>
                <button type="submit" class="btn btn-primary"><i class="fas fa-check"></i> Create Account</button>
              </div>
            </form>
          </div>
        </div>

        <!-- Employee Profile & Performance Modal -->
        <div id="employee-details-modal" class="modal-overlay">
          <div class="modal-card" id="employee-details-content"></div>
        </div>
      `;
    } catch (e) {
      container.innerHTML = `<div class="glass-panel" style="padding: 24px; color: var(--danger);">Failed to load employee directory: ${e.message}</div>`;
    }
  },

  async openEmployeeModal(userId) {
    try {
      const data = await API.get(`/api/users/${userId}`);
      const u = data.user;
      const tasks = data.tasks || [];
      const stats = data.stats || {};

      const content = document.getElementById('employee-details-content');
      content.innerHTML = `
        <div class="modal-header">
          <div style="display: flex; align-items: center; gap: 14px;">
            <div class="user-avatar" style="width: 44px; height: 44px; font-size: 1.1rem;">
              ${u.name.substring(0, 2).toUpperCase()}
            </div>
            <div>
              <h3>${u.name}</h3>
              <span style="font-size: 0.8rem; color: var(--secondary); font-weight: 700;">${u.designation} • ${u.department_name}</span>
            </div>
          </div>
          <button class="modal-close" onclick="App.closeModal('employee-details-modal')">&times;</button>
        </div>
        <div class="modal-body">
          <div class="kpi-grid" style="grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 20px;">
            <div class="kpi-card" style="padding: 14px;">
              <div>
                <div class="kpi-label">Completed</div>
                <div class="kpi-value" style="font-size: 1.4rem; color: #34d399;">${stats.completed || 0}</div>
              </div>
            </div>
            <div class="kpi-card" style="padding: 14px;">
              <div>
                <div class="kpi-label">Active Tasks</div>
                <div class="kpi-value" style="font-size: 1.4rem; color: #38bdf8;">${stats.in_progress || 0}</div>
              </div>
            </div>
            <div class="kpi-card" style="padding: 14px;">
              <div>
                <div class="kpi-label">Rate</div>
                <div class="kpi-value" style="font-size: 1.4rem;">${stats.completion_rate || 0}%</div>
              </div>
            </div>
          </div>

          <h4 style="font-weight: 800; font-size: 0.95rem; margin-bottom: 10px;"><i class="fas fa-tasks"></i> Assigned Workload (${tasks.length})</h4>
          <div style="display: flex; flex-direction: column; gap: 8px; max-height: 240px; overflow-y: auto;">
            ${tasks.map(t => `
              <div style="display: flex; align-items: center; justify-content: space-between; background: var(--bg-card); padding: 10px 14px; border-radius: var(--radius-md); border: 1px solid var(--border-color);">
                <div>
                  <div style="font-weight: 700; font-size: 0.88rem;">${t.title}</div>
                  <div style="font-size: 0.74rem; color: var(--text-dim);">${t.project_title || 'General'} • Due: ${t.due_date}</div>
                </div>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <span class="badge badge-${t.priority.toLowerCase()}">${t.priority}</span>
                  <span class="badge badge-${t.status.toLowerCase().replace(' ', '')}">${t.status}</span>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" onclick="App.closeModal('employee-details-modal')">Close</button>
        </div>
      `;

      App.openModal('employee-details-modal');
    } catch (e) {
      App.showToast(e.message, 'danger');
    }
  },

  openCreateModal() {
    App.openModal('create-employee-modal');
  },

  async handleCreateSubmit(e) {
    e.preventDefault();
    const name = document.getElementById('emp-create-name').value.trim();
    const email = document.getElementById('emp-create-email').value.trim();
    const role = document.getElementById('emp-create-role').value;
    const department_id = document.getElementById('emp-create-dept').value;
    const designation = document.getElementById('emp-create-desig').value.trim();
    const password = document.getElementById('emp-create-pass').value;

    try {
      await API.post('/api/users', {
        name,
        email,
        role,
        department_id: parseInt(department_id),
        designation,
        password
      });

      App.showToast('Employee account created successfully!', 'success');
      App.closeModal('create-employee-modal');
      this.render();
    } catch (err) {
      App.showToast(err.message, 'danger');
    }
  },

  searchEmployees(term) {
    if (!term) {
      this.render();
      return;
    }
    const t = term.toLowerCase();
    this.usersList = this.usersList.filter(u =>
      u.name.toLowerCase().includes(t) ||
      u.email.toLowerCase().includes(t) ||
      (u.designation && u.designation.toLowerCase().includes(t))
    );
    this.render();
  }
};
