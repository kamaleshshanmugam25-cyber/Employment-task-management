// Dashboard View & Analytics Controller
const Dashboard = {
  statusChart: null,
  priorityChart: null,

  async render() {
    const container = document.getElementById('view-dashboard');
    if (!container) return;

    try {
      const user = Auth.getUser() || {};
      const [reportsData, tasksData, employeesData] = await Promise.all([
        API.get('/api/reports/tasks'),
        API.get('/api/tasks', { sort_by: 'due_date', sort_dir: 'ASC' }),
        API.get('/api/reports/employees')
      ]);

      const metrics = reportsData.metrics || {};
      const recentTasks = (tasksData.tasks || []).slice(0, 6);
      const topEmployees = (employeesData.employees || []).slice(0, 5);

      container.innerHTML = `
        <!-- Welcome Hero Banner -->
        <div class="dashboard-hero">
          <div class="hero-left">
            <h1>Welcome, ${user.name || 'Team Member'} 👋</h1>
            <p class="hero-subtitle">Role: <span style="color: var(--secondary); font-weight: 700; text-transform: uppercase;">${user.role}</span> • Department: ${user.department_name || 'Engineering'} • ${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
          </div>
          <div class="hero-actions">
            ${Auth.isManager() ? `
              <button class="btn btn-primary" onclick="Tasks.openCreateModal()">
                <i class="fas fa-plus-circle"></i> Create Task
              </button>
              <button class="btn btn-secondary" onclick="Projects.openCreateModal()">
                <i class="fas fa-layer-group"></i> Assign Project
              </button>
            ` : `
              <button class="btn btn-success" onclick="App.toggleClockInOut()">
                <i class="fas fa-fingerprint"></i> Quick Attendance
              </button>
            `}
          </div>
        </div>

        <!-- KPI Statistic Cards -->
        <div class="kpi-grid">
          <div class="kpi-card" onclick="App.navigate('tasks')">
            <div class="kpi-info">
              <span class="kpi-label">Total Tasks</span>
              <span class="kpi-value">${metrics.total_tasks || 0}</span>
              <span class="kpi-subtext">Across active sprints</span>
            </div>
            <div class="kpi-icon-wrap icon-blue">
              <i class="fas fa-tasks"></i>
            </div>
          </div>

          <div class="kpi-card" onclick="Tasks.applyQuickFilter('status', 'In Progress')">
            <div class="kpi-info">
              <span class="kpi-label">In Progress</span>
              <span class="kpi-value" style="color: #38bdf8;">${metrics.in_progress_tasks || 0}</span>
              <span class="kpi-subtext">Currently being worked on</span>
            </div>
            <div class="kpi-icon-wrap icon-yellow">
              <i class="fas fa-spinner fa-spin-pulse"></i>
            </div>
          </div>

          <div class="kpi-card" onclick="Tasks.applyQuickFilter('status', 'Completed')">
            <div class="kpi-info">
              <span class="kpi-label">Completed</span>
              <span class="kpi-value" style="color: #34d399;">${metrics.completed_tasks || 0}</span>
              <span class="kpi-subtext">${metrics.completion_rate || 0}% Completion Rate</span>
            </div>
            <div class="kpi-icon-wrap icon-green">
              <i class="fas fa-check-double"></i>
            </div>
          </div>

          <div class="kpi-card" onclick="Tasks.applyQuickFilter('overdue', 'true')">
            <div class="kpi-info">
              <span class="kpi-label">Overdue Tasks</span>
              <span class="kpi-value" style="color: #f87171;">${metrics.overdue_tasks || 0}</span>
              <span class="kpi-subtext">${metrics.due_today_tasks || 0} tasks due today</span>
            </div>
            <div class="kpi-icon-wrap icon-red">
              <i class="fas fa-exclamation-triangle"></i>
            </div>
          </div>
        </div>

        <!-- Charts Row -->
        <div class="charts-grid">
          <div class="chart-card glass-panel">
            <div class="section-header">
              <h3 class="section-title"><i class="fas fa-chart-pie"></i> Task Status Distribution</h3>
              <span class="badge badge-inprogress">Real-time</span>
            </div>
            <div class="chart-container">
              <canvas id="dashboard-status-chart"></canvas>
            </div>
          </div>

          <div class="chart-card glass-panel">
            <div class="section-header">
              <h3 class="section-title"><i class="fas fa-chart-bar"></i> Tasks by Priority Matrix</h3>
              <span class="badge badge-high">Sprint Focus</span>
            </div>
            <div class="chart-container">
              <canvas id="dashboard-priority-chart"></canvas>
            </div>
          </div>
        </div>

        <!-- Main Dashboard Split (Recent Tasks + Employee Leaderboard) -->
        <div class="dashboard-row">
          <div class="dashboard-section glass-panel">
            <div class="section-header">
              <h3 class="section-title"><i class="fas fa-list-check"></i> ${Auth.isEmployee() ? 'My Priority Tasks' : 'Recent Project Tasks'}</h3>
              <button class="btn btn-secondary btn-sm" onclick="App.navigate('tasks')">View All Tasks <i class="fas fa-arrow-right"></i></button>
            </div>
            <div style="overflow-x: auto;">
              <table class="recent-tasks-table">
                <thead>
                  <tr>
                    <th>Task Title</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Progress</th>
                    <th>Due Date</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${recentTasks.length ? recentTasks.map(t => `
                    <tr>
                      <td style="font-weight: 700;">
                        ${t.title}
                        <div style="font-size: 0.75rem; color: var(--text-dim);">${t.project_title || 'General'} • Assignee: ${t.assigned_to_name || 'Unassigned'}</div>
                      </td>
                      <td><span class="badge badge-${t.priority.toLowerCase()}">${t.priority}</span></td>
                      <td><span class="badge badge-${t.status.toLowerCase().replace(' ', '')}">${t.status}</span></td>
                      <td>
                        <div style="display: flex; align-items: center; gap: 8px;">
                          <div class="progress-mini-bar"><div class="progress-mini-fill" style="width: ${t.progress}%;"></div></div>
                          <span style="font-size: 0.78rem; font-weight: 700;">${t.progress}%</span>
                        </div>
                      </td>
                      <td>
                        <span class="${t.due_date && t.due_date < new Date().toISOString().split('T')[0] && t.status !== 'Completed' ? 'due-date-badge is-overdue' : 'due-date-badge'}">
                          <i class="far fa-calendar-alt"></i> ${t.due_date || 'No Date'}
                        </span>
                      </td>
                      <td>
                        <button class="btn btn-secondary btn-sm" onclick="Tasks.openTaskDetails(${t.id})">
                          <i class="fas fa-eye"></i> Details
                        </button>
                      </td>
                    </tr>
                  `).join('') : '<tr><td colspan="6" style="text-align: center; padding: 24px; color: var(--text-muted);">No tasks found.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>

          <!-- Employee Productivity Leaderboard -->
          <div class="dashboard-section glass-panel">
            <div class="section-header">
              <h3 class="section-title"><i class="fas fa-award"></i> Team Leaderboard</h3>
              <button class="btn btn-secondary btn-sm" onclick="App.navigate('employees')">Directory</button>
            </div>
            <div class="leaderboard-list">
              ${topEmployees.length ? topEmployees.map((emp, idx) => `
                <div class="leaderboard-item" onclick="Employees.openEmployeeModal(${emp.id})">
                  <div class="leaderboard-user">
                    <span class="leaderboard-rank">#${idx + 1}</span>
                    <div class="user-avatar" style="width: 34px; height: 34px; font-size: 0.8rem;">
                      ${emp.name.split(' ').map(n=>n[0]).join('').substring(0,2)}
                    </div>
                    <div>
                      <div style="font-weight: 700; font-size: 0.88rem;">${emp.name}</div>
                      <div style="font-size: 0.75rem; color: var(--text-dim);">${emp.department_name || 'Tech'}</div>
                    </div>
                  </div>
                  <div style="text-align: right;">
                    <div style="font-weight: 800; color: var(--success); font-size: 0.95rem;">${emp.performance_score}%</div>
                    <div style="font-size: 0.72rem; color: var(--text-dim);">${emp.completed_tasks}/${emp.total_assigned} tasks</div>
                  </div>
                </div>
              `).join('') : '<div style="color: var(--text-dim); padding: 12px;">No team stats available.</div>'}
            </div>
          </div>
        </div>
      `;

      this.renderCharts(metrics);
    } catch (err) {
      console.error('Error rendering dashboard:', err);
      container.innerHTML = `<div class="glass-panel" style="padding: 24px; color: var(--danger);">Failed to load dashboard: ${err.message}</div>`;
    }
  },

  renderCharts(metrics) {
    // 1. Status Chart
    const statusCtx = document.getElementById('dashboard-status-chart');
    if (statusCtx && typeof Chart !== 'undefined') {
      if (this.statusChart) this.statusChart.destroy();

      this.statusChart = new Chart(statusCtx, {
        type: 'doughnut',
        data: {
          labels: ['Completed', 'In Progress', 'Pending', 'On Hold', 'Overdue'],
          datasets: [{
            data: [
              metrics.completed_tasks || 0,
              metrics.in_progress_tasks || 0,
              metrics.pending_tasks || 0,
              metrics.on_hold_tasks || 0,
              metrics.overdue_tasks || 0
            ],
            backgroundColor: ['#10b981', '#0ea5e9', '#94a3b8', '#f59e0b', '#ef4444'],
            borderWidth: 0,
            hoverOffset: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'bottom',
              labels: { color: '#94a3b8', boxWidth: 12, padding: 14 }
            }
          },
          cutout: '70%'
        }
      });
    }

    // 2. Priority Chart
    const priorityCtx = document.getElementById('dashboard-priority-chart');
    if (priorityCtx && typeof Chart !== 'undefined') {
      if (this.priorityChart) this.priorityChart.destroy();

      const priorities = metrics.by_priority || [];
      const priorityMap = { 'Low': 0, 'Medium': 0, 'High': 0, 'Critical': 0 };
      priorities.forEach(p => { priorityMap[p.priority] = p.count; });

      this.priorityChart = new Chart(priorityCtx, {
        type: 'bar',
        data: {
          labels: ['Low', 'Medium', 'High', 'Critical'],
          datasets: [{
            label: 'Tasks',
            data: [priorityMap['Low'], priorityMap['Medium'], priorityMap['High'], priorityMap['Critical']],
            backgroundColor: ['#3b82f6', '#f59e0b', '#f97316', '#ef4444'],
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false }
          },
          scales: {
            x: { grid: { display: false }, ticks: { color: '#94a3b8' } },
            y: { grid: { color: 'rgba(255, 255, 255, 0.05)' }, ticks: { color: '#94a3b8', stepSize: 1 } }
          }
        }
      });
    }
  }
};
