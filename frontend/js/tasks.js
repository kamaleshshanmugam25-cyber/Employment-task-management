// Tasks Controller: Kanban, List View, 0-100% Progress Slider, Comments & Attachments
const Tasks = {
  currentViewMode: 'kanban', // 'kanban' or 'list'
  allTasks: [],
  filters: {
    status: 'All',
    priority: 'All',
    department_id: '',
    search: '',
    overdue_only: false
  },

  async render() {
    const container = document.getElementById('view-tasks');
    if (!container) return;

    try {
      const [tasksRes, usersRes, deptsRes, projectsRes] = await Promise.all([
        API.get('/api/tasks', { all_tasks: Auth.isAdmin() || Auth.isManager() ? 'true' : '' }),
        API.get('/api/users'),
        API.get('/api/departments'),
        API.get('/api/projects')
      ]);

      this.allTasks = tasksRes.tasks || [];
      const users = usersRes.users || [];
      const departments = deptsRes.departments || [];
      const projects = projectsRes.projects || [];

      container.innerHTML = `
        <div class="dashboard-hero">
          <div class="hero-left">
            <h1>Task Management Workspace</h1>
            <p class="hero-subtitle">Organize, track progress from 0% to 100%, and collaborate in real time.</p>
          </div>
          <div class="hero-actions">
            ${Auth.isManager() ? `
              <button class="btn btn-primary" onclick="Tasks.openCreateModal()">
                <i class="fas fa-plus"></i> New Task
              </button>
            ` : ''}
          </div>
        </div>

        <!-- Filter & View Controls -->
        <div class="workspace-toolbar glass-panel">
          <div class="toolbar-filters">
            <select id="task-filter-status" class="filter-select" onchange="Tasks.handleFilterChange()">
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="On Hold">On Hold</option>
              <option value="Completed">Completed</option>
            </select>

            <select id="task-filter-priority" class="filter-select" onchange="Tasks.handleFilterChange()">
              <option value="All">All Priorities</option>
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </select>

            <select id="task-filter-dept" class="filter-select" onchange="Tasks.handleFilterChange()">
              <option value="">All Departments</option>
              ${departments.map(d => `<option value="${d.id}">${d.name}</option>`).join('')}
            </select>

            <button class="btn btn-secondary btn-sm" id="btn-filter-overdue" onclick="Tasks.toggleOverdueFilter()">
              <i class="fas fa-clock"></i> Overdue Only
            </button>

            <button class="btn btn-secondary btn-sm" onclick="Tasks.resetFilters()">
              <i class="fas fa-undo"></i> Reset
            </button>
          </div>

          <div class="view-toggle">
            <button class="view-toggle-btn ${this.currentViewMode === 'kanban' ? 'active' : ''}" onclick="Tasks.switchViewMode('kanban')">
              <i class="fas fa-columns"></i> Kanban
            </button>
            <button class="view-toggle-btn ${this.currentViewMode === 'list' ? 'active' : ''}" onclick="Tasks.switchViewMode('list')">
              <i class="fas fa-list"></i> List Table
            </button>
          </div>
        </div>

        <!-- Tasks Display Container -->
        <div id="tasks-content-area"></div>

        <!-- Create Task Modal -->
        <div id="create-task-modal" class="modal-overlay">
          <div class="modal-card">
            <div class="modal-header">
              <h3><i class="fas fa-plus-circle" style="color: var(--primary);"></i> Create & Assign New Task</h3>
              <button class="modal-close" onclick="App.closeModal('create-task-modal')">&times;</button>
            </div>
            <form onsubmit="Tasks.handleCreateTaskSubmit(event)">
              <div class="modal-body">
                <div class="form-group">
                  <label class="form-label">Task Title *</label>
                  <input type="text" id="task-create-title" class="form-control" placeholder="e.g. Implement OAuth2 flow" required minlength="3" />
                </div>
                <div class="form-group">
                  <label class="form-label">Task Description</label>
                  <textarea id="task-create-desc" class="form-control" placeholder="Detailed requirements and deliverables..."></textarea>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                  <div class="form-group">
                    <label class="form-label">Assign To Employee *</label>
                    <select id="task-create-assignee" class="form-control" required>
                      <option value="">Select Employee</option>
                      ${users.map(u => `<option value="${u.id}">${u.name} (${u.role} - ${u.designation || 'Team'})</option>`).join('')}
                    </select>
                  </div>
                  <div class="form-group">
                    <label class="form-label">Associated Project</label>
                    <select id="task-create-project" class="form-control">
                      <option value="">None (Standalone Task)</option>
                      ${projects.map(p => `<option value="${p.id}">${p.title}</option>`).join('')}
                    </select>
                  </div>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                  <div class="form-group">
                    <label class="form-label">Priority *</label>
                    <select id="task-create-priority" class="form-control">
                      <option value="Low">Low</option>
                      <option value="Medium" selected>Medium</option>
                      <option value="High">High</option>
                      <option value="Critical">Critical</option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label class="form-label">Category</label>
                    <input type="text" id="task-create-category" class="form-control" placeholder="e.g. Frontend, Backend, QA" value="Development" />
                  </div>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                  <div class="form-group">
                    <label class="form-label">Start Date *</label>
                    <input type="date" id="task-create-start" class="form-control" value="${new Date().toISOString().split('T')[0]}" required />
                  </div>
                  <div class="form-group">
                    <label class="form-label">Due Date *</label>
                    <input type="date" id="task-create-due" class="form-control" value="${new Date(Date.now() + 7*24*60*60*1000).toISOString().split('T')[0]}" required />
                  </div>
                </div>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-secondary" onclick="App.closeModal('create-task-modal')">Cancel</button>
                <button type="submit" class="btn btn-primary"><i class="fas fa-check"></i> Assign Task</button>
              </div>
            </form>
          </div>
        </div>

        <!-- Task Details & Progress Slider Modal -->
        <div id="task-details-modal" class="modal-overlay">
          <div class="modal-card" id="task-details-content"></div>
        </div>
      `;

      this.renderTasksList();
    } catch (e) {
      container.innerHTML = `<div class="glass-panel" style="padding: 24px; color: var(--danger);">Failed to load tasks: ${e.message}</div>`;
    }
  },

  renderTasksList() {
    const area = document.getElementById('tasks-content-area');
    if (!area) return;

    let filtered = this.allTasks.filter(t => {
      if (this.filters.status !== 'All' && t.status !== this.filters.status) return false;
      if (this.filters.priority !== 'All' && t.priority !== this.filters.priority) return false;
      if (this.filters.department_id && String(t.department_id) !== String(this.filters.department_id)) return false;
      if (this.filters.overdue_only) {
        const today = new Date().toISOString().split('T')[0];
        if (t.status === 'Completed' || !t.due_date || t.due_date >= today) return false;
      }
      if (this.filters.search) {
        const term = this.filters.search.toLowerCase();
        const matchTitle = t.title && t.title.toLowerCase().includes(term);
        const matchDesc = t.description && t.description.toLowerCase().includes(term);
        const matchAssignee = t.assigned_to_name && t.assigned_to_name.toLowerCase().includes(term);
        if (!matchTitle && !matchDesc && !matchAssignee) return false;
      }
      return true;
    });

    if (this.currentViewMode === 'kanban') {
      const statuses = ['Pending', 'In Progress', 'On Hold', 'Completed'];
      const columnsHtml = statuses.map(st => {
        const statusTasks = filtered.filter(t => t.status === st);
        const dotClass = st.toLowerCase().replace(' ', '');
        return `
          <div class="kanban-column">
            <div class="kanban-column-header">
              <div class="column-title-wrap">
                <span class="column-dot dot-${dotClass}"></span>
                <span>${st}</span>
              </div>
              <span class="column-count">${statusTasks.length}</span>
            </div>
            <div class="kanban-cards-wrap" ondragover="event.preventDefault()" ondrop="Tasks.handleDropOnColumn(event, '${st}')">
              ${statusTasks.length ? statusTasks.map(t => this.createTaskCardHtml(t)).join('') : '<div style="text-align: center; color: var(--text-dim); padding: 30px 10px; font-size: 0.82rem;">No tasks in this column</div>'}
            </div>
          </div>
        `;
      }).join('');

      area.innerHTML = `<div class="kanban-board">${columnsHtml}</div>`;
    } else {
      area.innerHTML = `
        <div class="glass-panel" style="padding: 20px; overflow-x: auto;">
          <table class="recent-tasks-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Task Title</th>
                <th>Project</th>
                <th>Assignee</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Progress (0-100%)</th>
                <th>Due Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.length ? filtered.map(t => `
                <tr>
                  <td style="font-weight: 700; color: var(--secondary);">#${t.id}</td>
                  <td style="font-weight: 700;">${t.title}</td>
                  <td><span class="project-tag">${t.project_title || 'General'}</span></td>
                  <td>${t.assigned_to_name || 'Unassigned'}</td>
                  <td><span class="badge badge-${t.priority.toLowerCase()}">${t.priority}</span></td>
                  <td><span class="badge badge-${t.status.toLowerCase().replace(' ', '')}">${t.status}</span></td>
                  <td>
                    <div style="display: flex; align-items: center; gap: 8px;">
                      <div class="progress-mini-bar" style="width: 100px;"><div class="progress-mini-fill ${t.progress === 100 ? 'fill-100' : ''}" style="width: ${t.progress}%;"></div></div>
                      <span style="font-size: 0.8rem; font-weight: 800;">${t.progress}%</span>
                    </div>
                  </td>
                  <td>
                    <span class="${t.due_date && t.due_date < new Date().toISOString().split('T')[0] && t.status !== 'Completed' ? 'due-date-badge is-overdue' : 'due-date-badge'}">
                      <i class="far fa-calendar-alt"></i> ${t.due_date || '-'}
                    </span>
                  </td>
                  <td>
                    <button class="btn btn-secondary btn-sm" onclick="Tasks.openTaskDetails(${t.id})">
                      <i class="fas fa-sliders-h"></i> Manage
                    </button>
                  </td>
                </tr>
              `).join('') : '<tr><td colspan="9" style="text-align: center; padding: 30px; color: var(--text-muted);">No tasks match your filters.</td></tr>'}
            </tbody>
          </table>
        </div>
      `;
    }
  },

  createTaskCardHtml(t) {
    const isOverdue = t.due_date && t.due_date < new Date().toISOString().split('T')[0] && t.status !== 'Completed';
    const initials = t.assigned_to_name ? t.assigned_to_name.split(' ').map(n=>n[0]).join('').substring(0,2) : 'NA';
    return `
      <div class="task-card" data-priority="${t.priority}" draggable="true" ondragstart="event.dataTransfer.setData('text/plain', ${t.id})" onclick="Tasks.openTaskDetails(${t.id})">
        <div class="task-card-header">
          <span class="project-tag">${t.project_title || 'General'}</span>
          <span class="badge badge-${t.priority.toLowerCase()}">${t.priority}</span>
        </div>
        <div class="task-card-title">${t.title}</div>
        ${t.description ? `<div class="task-card-desc">${t.description}</div>` : ''}
        
        <div class="task-progress-container">
          <div class="progress-header">
            <span>Progress</span>
            <span>${t.progress}%</span>
          </div>
          <div class="progress-bar-track">
            <div class="progress-bar-fill ${t.progress === 100 ? 'fill-100' : ''}" style="width: ${t.progress}%;"></div>
          </div>
        </div>

        <div class="task-card-footer">
          <div class="assignee-chip">
            <div class="assignee-avatar-sm">${initials}</div>
            <span>${t.assigned_to_name ? t.assigned_to_name.split(' ')[0] : 'Unassigned'}</span>
          </div>
          <div class="due-date-badge ${isOverdue ? 'is-overdue' : ''}">
            <i class="far fa-calendar-alt"></i> ${t.due_date || 'No date'}
          </div>
        </div>
      </div>
    `;
  },

  async openTaskDetails(taskId) {
    try {
      const data = await API.get(`/api/tasks/${taskId}`);
      const t = data.task;
      const comments = data.comments || [];
      const attachments = data.attachments || [];

      const modalContent = document.getElementById('task-details-content');
      modalContent.innerHTML = `
        <div class="modal-header">
          <div>
            <div style="font-size: 0.8rem; color: var(--secondary); font-weight: 700;">Task #${t.id} • ${t.project_title || 'General Task'}</div>
            <h3 style="margin-top: 2px;">${t.title}</h3>
          </div>
          <button class="modal-close" onclick="App.closeModal('task-details-modal')">&times;</button>
        </div>
        <div class="modal-body">
          <p style="color: var(--text-muted); font-size: 0.92rem; line-height: 1.5; margin-bottom: 20px;">
            ${t.description || 'No description provided.'}
          </p>

          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 20px; background: var(--bg-card); padding: 14px; border-radius: var(--radius-md); border: 1px solid var(--border-color);">
            <div>
              <span style="font-size: 0.72rem; color: var(--text-dim); text-transform: uppercase;">Assignee</span>
              <div style="font-weight: 700; font-size: 0.88rem;">${t.assigned_to_name || 'Unassigned'}</div>
            </div>
            <div>
              <span style="font-size: 0.72rem; color: var(--text-dim); text-transform: uppercase;">Priority</span>
              <div><span class="badge badge-${t.priority.toLowerCase()}">${t.priority}</span></div>
            </div>
            <div>
              <span style="font-size: 0.72rem; color: var(--text-dim); text-transform: uppercase;">Due Date</span>
              <div style="font-weight: 700; font-size: 0.88rem;">${t.due_date || 'N/A'}</div>
            </div>
          </div>

          <!-- Interactive 0% to 100% Progress Slider -->
          <div class="progress-slider-box">
            <div class="slider-label-row">
              <span style="font-weight: 700; font-size: 0.9rem;">
                <i class="fas fa-gauge-high" style="color: var(--secondary);"></i> Task Completion Slider (0% - 100%)
              </span>
              <span class="slider-value-pill" id="slider-val-display">${t.progress}%</span>
            </div>
            <input type="range" min="0" max="100" value="${t.progress}" class="progress-range-input" id="task-progress-slider" oninput="Tasks.handleSliderChange(this.value)" />
            <div style="display: flex; justify-content: space-between; font-size: 0.75rem; color: var(--text-dim); margin-top: 6px;">
              <span>0% (Pending)</span>
              <span>50% (In Progress)</span>
              <span>100% (Completed)</span>
            </div>
            <button class="btn btn-primary btn-sm" style="margin-top: 12px; width: 100%;" onclick="Tasks.saveProgress(${t.id})">
              <i class="fas fa-save"></i> Update Progress & Status
            </button>
          </div>

          <!-- Quick Status Dropdown -->
          <div class="form-group" style="margin-top: 14px;">
            <label class="form-label">Status Transition</label>
            <select id="task-detail-status" class="form-control" onchange="Tasks.updateStatus(${t.id}, this.value)">
              <option value="Pending" ${t.status === 'Pending' ? 'selected' : ''}>Pending</option>
              <option value="In Progress" ${t.status === 'In Progress' ? 'selected' : ''}>In Progress</option>
              <option value="On Hold" ${t.status === 'On Hold' ? 'selected' : ''}>On Hold</option>
              <option value="Completed" ${t.status === 'Completed' ? 'selected' : ''}>Completed (100%)</option>
              <option value="Cancelled" ${t.status === 'Cancelled' ? 'selected' : ''}>Cancelled</option>
            </select>
          </div>

          <!-- Attachments Section -->
          <div style="margin-top: 24px;">
            <h4 style="font-weight: 800; font-size: 0.95rem; margin-bottom: 10px;"><i class="fas fa-paperclip"></i> Attachments (${attachments.length})</h4>
            <div style="display: flex; flex-direction: column; gap: 8px; margin-bottom: 12px;">
              ${attachments.map(a => `
                <div style="display: flex; align-items: center; justify-content: space-between; background: var(--bg-card); padding: 8px 12px; border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
                  <div style="font-size: 0.85rem;"><i class="fas fa-file-alt" style="color: var(--secondary);"></i> ${a.file_name}</div>
                  <a href="${a.file_path}" target="_blank" class="btn btn-secondary btn-sm" download><i class="fas fa-download"></i></a>
                </div>
              `).join('')}
            </div>
            <form onsubmit="Tasks.handleFileUpload(event, ${t.id})" style="display: flex; gap: 8px;">
              <input type="file" id="task-file-input" class="form-control" style="padding: 6px;" required />
              <button type="submit" class="btn btn-secondary btn-sm"><i class="fas fa-upload"></i> Upload</button>
            </form>
          </div>

          <!-- Comments Feed Section -->
          <div style="margin-top: 24px;">
            <h4 style="font-weight: 800; font-size: 0.95rem; margin-bottom: 10px;"><i class="fas fa-comments"></i> Task Discussions (${comments.length})</h4>
            <div class="comments-stream" id="task-comments-list">
              ${comments.map(c => `
                <div class="comment-bubble">
                  <div class="comment-author-row">
                    <span class="comment-author">${c.user_name} <span class="comment-role">(${c.user_role})</span></span>
                    <span style="color: var(--text-dim); font-size: 0.72rem;">${new Date(c.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                  </div>
                  <div class="comment-text">${c.comment}</div>
                </div>
              `).join('')}
            </div>
            <form onsubmit="Tasks.handleAddComment(event, ${t.id})" style="display: flex; gap: 8px; margin-top: 12px;">
              <input type="text" id="task-comment-input" class="form-control" placeholder="Write a comment or update for the manager/employee..." required />
              <button type="submit" class="btn btn-primary"><i class="fas fa-paper-plane"></i></button>
            </form>
          </div>
        </div>
        <div class="modal-footer">
          ${Auth.isManager() ? `
            <button class="btn btn-danger btn-sm" onclick="Tasks.deleteTask(${t.id})" style="margin-right: auto;">
              <i class="fas fa-trash"></i> Delete
            </button>
          ` : ''}
          <button class="btn btn-secondary" onclick="App.closeModal('task-details-modal')">Close</button>
        </div>
      `;

      App.openModal('task-details-modal');
    } catch (err) {
      App.showToast(err.message, 'danger');
    }
  },

  handleSliderChange(val) {
    const display = document.getElementById('slider-val-display');
    if (display) display.textContent = `${val}%`;
  },

  async saveProgress(taskId) {
    const slider = document.getElementById('task-progress-slider');
    if (!slider) return;
    const progress = parseInt(slider.value);

    try {
      const res = await API.patch(`/api/tasks/${taskId}/progress`, { progress });
      App.showToast(res.message, 'success');
      this.render();
      this.openTaskDetails(taskId);
    } catch (e) {
      App.showToast(e.message, 'danger');
    }
  },

  async updateStatus(taskId, status) {
    try {
      const res = await API.patch(`/api/tasks/${taskId}/status`, { status });
      App.showToast(res.message, 'success');
      this.render();
      this.openTaskDetails(taskId);
    } catch (e) {
      App.showToast(e.message, 'danger');
    }
  },

  async handleDropOnColumn(event, newStatus) {
    event.preventDefault();
    const taskId = event.dataTransfer.getData('text/plain');
    if (taskId) {
      await this.updateStatus(taskId, newStatus);
    }
  },

  async handleAddComment(e, taskId) {
    e.preventDefault();
    const input = document.getElementById('task-comment-input');
    if (!input || !input.value.trim()) return;

    try {
      await API.post(`/api/tasks/${taskId}/comments`, { comment: input.value.trim() });
      input.value = '';
      this.openTaskDetails(taskId);
    } catch (err) {
      App.showToast(err.message, 'danger');
    }
  },

  async handleFileUpload(e, taskId) {
    e.preventDefault();
    const fileInput = document.getElementById('task-file-input');
    if (!fileInput || !fileInput.files.length) return;

    const formData = new FormData();
    formData.append('file', fileInput.files[0]);

    try {
      await API.upload(`/api/tasks/${taskId}/attachments`, formData);
      App.showToast('File uploaded successfully!', 'success');
      this.openTaskDetails(taskId);
    } catch (err) {
      App.showToast(err.message, 'danger');
    }
  },

  openCreateModal() {
    App.openModal('create-task-modal');
  },

  async handleCreateTaskSubmit(e) {
    e.preventDefault();
    const title = document.getElementById('task-create-title').value.trim();
    const description = document.getElementById('task-create-desc').value.trim();
    const assigned_to = document.getElementById('task-create-assignee').value;
    const project_id = document.getElementById('task-create-project').value || null;
    const priority = document.getElementById('task-create-priority').value;
    const category = document.getElementById('task-create-category').value;
    const start_date = document.getElementById('task-create-start').value;
    const due_date = document.getElementById('task-create-due').value;

    if (due_date < start_date) {
      App.showToast('Due date cannot be earlier than start date.', 'danger');
      return;
    }

    try {
      await API.post('/api/tasks', {
        title,
        description,
        assigned_to: parseInt(assigned_to),
        project_id: project_id ? parseInt(project_id) : null,
        priority,
        category,
        start_date,
        due_date
      });

      App.showToast('Task created and employee notified!', 'success');
      App.closeModal('create-task-modal');
      this.render();
    } catch (err) {
      App.showToast(err.message, 'danger');
    }
  },

  async deleteTask(taskId) {
    if (!confirm('Are you sure you want to delete this task?')) return;
    try {
      await API.delete(`/api/tasks/${taskId}`);
      App.showToast('Task deleted successfully', 'info');
      App.closeModal('task-details-modal');
      this.render();
    } catch (e) {
      App.showToast(e.message, 'danger');
    }
  },

  switchViewMode(mode) {
    this.currentViewMode = mode;
    document.querySelectorAll('.view-toggle-btn').forEach(btn => {
      btn.classList.toggle('active', btn.textContent.toLowerCase().includes(mode));
    });
    this.renderTasksList();
  },

  handleFilterChange() {
    const st = document.getElementById('task-filter-status');
    const pr = document.getElementById('task-filter-priority');
    const dp = document.getElementById('task-filter-dept');

    if (st) this.filters.status = st.value;
    if (pr) this.filters.priority = pr.value;
    if (dp) this.filters.department_id = dp.value;

    this.renderTasksList();
  },

  toggleOverdueFilter() {
    this.filters.overdue_only = !this.filters.overdue_only;
    const btn = document.getElementById('btn-filter-overdue');
    if (btn) {
      btn.classList.toggle('btn-primary', this.filters.overdue_only);
      btn.classList.toggle('btn-secondary', !this.filters.overdue_only);
    }
    this.renderTasksList();
  },

  applyQuickFilter(type, val) {
    App.navigate('tasks');
    setTimeout(() => {
      if (type === 'status') {
        this.filters.status = val;
        const select = document.getElementById('task-filter-status');
        if (select) select.value = val;
      } else if (type === 'overdue') {
        this.filters.overdue_only = true;
        const btn = document.getElementById('btn-filter-overdue');
        if (btn) {
          btn.classList.add('btn-primary');
          btn.classList.remove('btn-secondary');
        }
      }
      this.renderTasksList();
    }, 100);
  },

  filterTasks(searchTerm) {
    this.filters.search = searchTerm;
    this.renderTasksList();
  },

  resetFilters() {
    this.filters = { status: 'All', priority: 'All', department_id: '', search: '', overdue_only: false };
    const st = document.getElementById('task-filter-status');
    const pr = document.getElementById('task-filter-priority');
    const dp = document.getElementById('task-filter-dept');
    const btn = document.getElementById('btn-filter-overdue');
    if (st) st.value = 'All';
    if (pr) pr.value = 'All';
    if (dp) dp.value = '';
    if (btn) {
      btn.classList.remove('btn-primary');
      btn.classList.add('btn-secondary');
    }
    this.renderTasksList();
  }
};
