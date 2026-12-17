// Projects Controller: Projects + Employee Accept/Reject
const Projects = {
  projectsList: [],

  async render() {
    const container = document.getElementById('view-projects');
    if (!container) return;

    try {
      const [projectsRes, usersRes, deptsRes] = await Promise.all([
        API.get('/api/projects'),
        API.get('/api/users'),
        API.get('/api/departments')
      ]);

      this.projectsList = projectsRes.projects || [];
      const users = usersRes.users || [];
      const departments = deptsRes.departments || [];

      const isEmployee = Auth.isEmployee();
      const isManager = Auth.isManager();

      container.innerHTML = `
        <div class="dashboard-hero">
          <div class="hero-left">
            <h1>Company Projects & Team Allocation</h1>
            <p class="hero-subtitle">
              Explain company objectives, assign team members, and track deliverables.
            </p>
          </div>

          <div class="hero-actions">
            ${isManager ? `
              <button class="btn btn-primary" onclick="Projects.openCreateModal()">
                <i class="fas fa-plus"></i>
                Create & Assign Project
              </button>
            ` : ''}
          </div>
        </div>

        <div style="
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(380px, 1fr));
          gap: 24px;
        ">

          ${this.projectsList.length === 0 ? `
            <div class="glass-panel" style="padding: 30px; grid-column: 1 / -1;">
              <h3>No projects found</h3>
              <p style="color: var(--text-muted);">
                You currently have no projects assigned to you.
              </p>
            </div>
          ` : ''}

          ${this.projectsList.map(p => {

            const completionPercent =
              p.total_tasks > 0
                ? Math.round((p.completed_tasks / p.total_tasks) * 100)
                : (p.progress || 0);

            // Employee's membership status
            const memberStatus = p.member_status || null;

            let invitationHTML = '';

            if (isEmployee && memberStatus) {

              if (memberStatus === 'pending') {
                invitationHTML = `
                  <div style="
                    margin-top: 16px;
                    padding: 14px;
                    border-radius: 12px;
                    background: rgba(245, 158, 11, 0.10);
                    border: 1px solid rgba(245, 158, 11, 0.35);
                  ">

                    <div style="
                      font-weight: 800;
                      color: #f59e0b;
                      margin-bottom: 10px;
                    ">
                      <i class="fas fa-envelope"></i>
                      Project Invitation
                    </div>

                    <p style="
                      margin: 0 0 12px;
                      font-size: 0.85rem;
                      color: var(--text-muted);
                    ">
                      You have been invited to join this project.
                    </p>

                    <div style="
                      display: flex;
                      gap: 10px;
                    ">

                      <button
                        class="btn btn-primary"
                        onclick="event.stopPropagation(); Projects.acceptProject(${p.id})"
                      >
                        <i class="fas fa-check"></i>
                        Accept Project
                      </button>

                      <button
                        class="btn btn-secondary"
                        onclick="event.stopPropagation(); Projects.rejectProject(${p.id})"
                      >
                        <i class="fas fa-times"></i>
                        Reject
                      </button>

                    </div>
                  </div>
                `;
              }

              if (memberStatus === 'accepted') {
                invitationHTML = `
                  <div style="
                    margin-top: 16px;
                    padding: 12px 14px;
                    border-radius: 12px;
                    background: rgba(16, 185, 129, 0.10);
                    border: 1px solid rgba(16, 185, 129, 0.35);
                    color: #10b981;
                    font-weight: 800;
                  ">
                    <i class="fas fa-circle-check"></i>
                    Project Accepted
                  </div>
                `;
              }

              if (memberStatus === 'rejected') {
                invitationHTML = `
                  <div style="
                    margin-top: 16px;
                    padding: 12px 14px;
                    border-radius: 12px;
                    background: rgba(239, 68, 68, 0.10);
                    border: 1px solid rgba(239, 68, 68, 0.35);
                    color: #ef4444;
                    font-weight: 800;
                  ">
                    <i class="fas fa-circle-xmark"></i>
                    Project Rejected
                  </div>
                `;
              }
            }

            return `
              <div
                class="project-card"
                onclick="Projects.openProjectDetails(${p.id})"
              >

                <!-- Priority + Project Status -->
                <div style="
                  display: flex;
                  justify-content: space-between;
                  align-items: flex-start;
                ">

                  <span class="badge badge-${(p.priority || 'medium').toLowerCase()}">
                    ${p.priority || 'Medium'} Priority
                  </span>

                  <span class="badge badge-inprogress">
                    ${p.status || 'In Progress'}
                  </span>

                </div>

                <!-- Project Title -->
                <div style="margin-top: 14px;">

                  <h3 style="
                    font-size: 1.2rem;
                    font-weight: 800;
                    margin-bottom: 6px;
                  ">
                    ${p.title}
                  </h3>

                  <!-- FULL DESCRIPTION -->
                  <div style="
                    color: var(--text-muted);
                    font-size: 0.88rem;
                    line-height: 1.5;
                    background: var(--bg-surface);
                    border: 1px solid var(--border-color);
                    border-radius: 10px;
                    padding: 10px 12px;
                  ">
                    <strong style="color: var(--text-main);">
                      Project Description
                    </strong>

                    <div style="margin-top: 5px;">
                      ${p.description || 'No description provided.'}
                    </div>
                  </div>

                </div>

                <!-- Progress -->
                <div
                  class="task-progress-container"
                  style="margin-top: 16px;"
                >

                  <div class="progress-header">
                    <span>Overall Project Progress</span>
                    <span>${completionPercent}%</span>
                  </div>

                  <div class="progress-bar-track">
                    <div
                      class="progress-bar-fill ${completionPercent === 100 ? 'fill-100' : ''}"
                      style="width: ${completionPercent}%;"
                    ></div>
                  </div>

                </div>

                <!-- Manager + Tasks -->
                <div style="
                  display: flex;
                  align-items: center;
                  justify-content: space-between;
                  font-size: 0.84rem;
                  color: var(--text-dim);
                  padding-top: 10px;
                  border-top: 1px solid var(--border-color);
                  margin-top: 12px;
                ">

                  <div>
                    <i class="fas fa-user-tie"></i>
                    Lead:
                    <strong>
                      ${p.manager_name || 'Manager'}
                    </strong>
                  </div>

                  <div>
                    <i class="fas fa-list-check"></i>
                    ${p.completed_tasks || 0}/${p.total_tasks || 0}
                    Tasks
                  </div>

                </div>

                <!-- Members + Due Date -->
                <div style="
                  display: flex;
                  align-items: center;
                  justify-content: space-between;
                  margin-top: 12px;
                ">

                  <div class="project-members-avatars">

                    <div class="avatar-stacked">JD</div>
                    <div class="avatar-stacked">DS</div>
                    <div class="avatar-stacked">EW</div>

                    <div
                      class="avatar-stacked"
                      style="
                        background: var(--bg-surface);
                        color: var(--text-muted);
                        border-color: var(--border-color);
                      "
                    >
                      +${p.member_count || 0}
                    </div>

                  </div>

                  <span class="due-date-badge">
                    <i class="far fa-calendar-alt"></i>
                    Due: ${p.due_date || 'N/A'}
                  </span>

                </div>

                <!-- Employee Accept / Reject -->
                ${invitationHTML}

                <!-- View Details -->
                <button
                  class="btn btn-secondary"
                  style="
                    width: 100%;
                    margin-top: 14px;
                  "
                  onclick="event.stopPropagation(); Projects.openProjectDetails(${p.id})"
                >
                  <i class="fas fa-eye"></i>
                  View Project Details
                </button>

              </div>
            `;
          }).join('')}

        </div>

        <!-- Create Project Modal -->
        <div id="create-project-modal" class="modal-overlay">

          <div class="modal-card">

            <div class="modal-header">

              <h3>
                <i
                  class="fas fa-layer-group"
                  style="color: var(--primary);"
                ></i>
                Create & Assign New Project
              </h3>

              <button
                class="modal-close"
                onclick="App.closeModal('create-project-modal')"
              >
                &times;
              </button>

            </div>

            <form onsubmit="Projects.handleCreateSubmit(event)">

              <div class="modal-body">

                <div class="form-group">

                  <label class="form-label">
                    Project Title *
                  </label>

                  <input
                    type="text"
                    id="project-title"
                    class="form-control"
                    placeholder="e.g. AI-Powered Analytics Engine"
                    required
                  />

                </div>

                <div class="form-group">

                  <label class="form-label">
                    Project Goal & Description *
                  </label>

                  <textarea
                    id="project-desc"
                    class="form-control"
                    placeholder="Explain the project scope and key milestones clearly to the team..."
                    required
                  ></textarea>

                </div>

                <div style="
                  display: grid;
                  grid-template-columns: 1fr 1fr;
                  gap: 16px;
                ">

                  <div class="form-group">

                    <label class="form-label">
                      Department *
                    </label>

                    <select
                      id="project-dept"
                      class="form-control"
                      required
                    >
                      ${departments.map(d => `
                        <option value="${d.id}">
                          ${d.name}
                        </option>
                      `).join('')}
                    </select>

                  </div>

                  <div class="form-group">

                    <label class="form-label">
                      Priority
                    </label>

                    <select
                      id="project-priority"
                      class="form-control"
                    >
                      <option value="Low">Low</option>
                      <option value="Medium" selected>Medium</option>
                      <option value="High">High</option>
                      <option value="Critical">Critical</option>
                    </select>

                  </div>

                </div>

                <div style="
                  display: grid;
                  grid-template-columns: 1fr 1fr;
                  gap: 16px;
                ">

                  <div class="form-group">

                    <label class="form-label">
                      Start Date *
                    </label>

                    <input
                      type="date"
                      id="project-start"
                      class="form-control"
                      value="${new Date().toISOString().split('T')[0]}"
                      required
                    />

                  </div>

                  <div class="form-group">

                    <label class="form-label">
                      Due Date *
                    </label>

                    <input
                      type="date"
                      id="project-due"
                      class="form-control"
                      value="${new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]}"
                      required
                    />

                  </div>

                </div>

                <div class="form-group">

                  <label class="form-label">
                    Assign Team Members
                  </label>

                  <select
                    id="project-members"
                    class="form-control"
                    multiple
                    style="height: 100px;"
                  >

                    ${users.map(u => `
                      <option value="${u.id}">
                        ${u.name}
                        (${u.role} - ${u.designation || 'Team Member'})
                      </option>
                    `).join('')}

                  </select>

                </div>

              </div>

              <div class="modal-footer">

                <button
                  type="button"
                  class="btn btn-secondary"
                  onclick="App.closeModal('create-project-modal')"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  class="btn btn-primary"
                >
                  <i class="fas fa-check"></i>
                  Assign Project
                </button>

              </div>

            </form>

          </div>

        </div>

        <!-- Project Details Modal -->
        <div
          id="project-details-modal"
          class="modal-overlay"
        >
          <div
            class="modal-card"
            id="project-details-content"
          ></div>
        </div>
      `;

    } catch (e) {

      console.error('Projects render error:', e);

      container.innerHTML = `
        <div
          class="glass-panel"
          style="
            padding: 24px;
            color: var(--danger);
          "
        >
          Failed to load projects:
          ${e.message}
        </div>
      `;
    }
  },

  // ============================================
  // ACCEPT PROJECT
  // ============================================

  async acceptProject(projectId) {

    try {

      const result = await API.put(
        `/api/projects/members/${projectId}/accept`,
        {}
      );

      App.showToast(
        result.message || 'Project accepted successfully.',
        'success'
      );

      await this.render();

    } catch (err) {

      console.error('Accept project error:', err);

      App.showToast(
        err.message || 'Failed to accept project.',
        'danger'
      );
    }
  },

  // ============================================
  // REJECT PROJECT
  // ============================================

  async rejectProject(projectId) {

    const confirmed = confirm(
      'Are you sure you want to reject this project?'
    );

    if (!confirmed) return;

    try {

      const result = await API.put(
        `/api/projects/members/${projectId}/reject`,
        {}
      );

      App.showToast(
        result.message || 'Project rejected.',
        'success'
      );

      await this.render();

    } catch (err) {

      console.error('Reject project error:', err);

      App.showToast(
        err.message || 'Failed to reject project.',
        'danger'
      );
    }
  },

  // ============================================
  // PROJECT DETAILS
  // ============================================

  async openProjectDetails(projectId) {

    try {

      const data = await API.get(
        `/api/projects/${projectId}`
      );

      const p = data.project;
      const members = data.members || [];
      const tasks = data.tasks || [];

      const currentUser =
        Auth.user ||
        Auth.currentUser ||
        {};

      const currentMember = members.find(
        m => Number(m.user_id) === Number(currentUser.id)
      );

      const memberStatus =
        currentMember?.status || null;

      const modalContent =
        document.getElementById(
          'project-details-content'
        );

      let actionButtons = '';

      if (
        Auth.isEmployee() &&
        memberStatus === 'pending'
      ) {

        actionButtons = `
          <div style="
            margin-top: 20px;
            padding: 16px;
            border-radius: 12px;
            background: var(--bg-surface);
            border: 1px solid var(--border-color);
          ">

            <h4 style="
              margin-bottom: 10px;
              font-weight: 800;
            ">
              Project Invitation
            </h4>

            <p style="
              color: var(--text-muted);
              font-size: 0.88rem;
              margin-bottom: 12px;
            ">
              Please accept or reject this project invitation.
            </p>

            <div style="
              display: flex;
              gap: 10px;
            ">

              <button
                class="btn btn-primary"
                onclick="Projects.acceptProject(${p.id})"
              >
                <i class="fas fa-check"></i>
                Accept Project
              </button>

              <button
                class="btn btn-secondary"
                onclick="Projects.rejectProject(${p.id})"
              >
                <i class="fas fa-times"></i>
                Reject
              </button>

            </div>

          </div>
        `;
      }

      modalContent.innerHTML = `

        <div class="modal-header">

          <div>

            <div style="
              font-size: 0.8rem;
              color: var(--secondary);
              font-weight: 700;
            ">
              Project Details
            </div>

            <h3 style="margin-top: 2px;">
              ${p.title}
            </h3>

          </div>

          <button
            class="modal-close"
            onclick="App.closeModal('project-details-modal')"
          >
            &times;
          </button>

        </div>

        <div class="modal-body">

          <!-- DESCRIPTION -->

          <div style="
            background: var(--bg-card);
            padding: 16px;
            border-radius: var(--radius-md);
            border: 1px solid var(--border-color);
            margin-bottom: 20px;
          ">

            <h4 style="
              font-size: 0.92rem;
              font-weight: 800;
              margin-bottom: 8px;
              color: var(--secondary);
            ">
              Project Description
            </h4>

            <p style="
              color: var(--text-main);
              font-size: 0.9rem;
              line-height: 1.6;
            ">
              ${p.description || 'No detailed description.'}
            </p>

          </div>

          <!-- PROJECT INFORMATION -->

          <div style="
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 12px;
            margin-bottom: 20px;
          ">

            <div class="glass-panel" style="padding: 12px;">

              <span style="
                font-size: 0.72rem;
                color: var(--text-dim);
                text-transform: uppercase;
              ">
                Manager
              </span>

              <div style="
                font-weight: 700;
                font-size: 0.88rem;
              ">
                ${p.manager_name || 'Manager'}
              </div>

            </div>

            <div class="glass-panel" style="padding: 12px;">

              <span style="
                font-size: 0.72rem;
                color: var(--text-dim);
                text-transform: uppercase;
              ">
                Department
              </span>

              <div style="
                font-weight: 700;
                font-size: 0.88rem;
              ">
                ${p.department_name || 'Department'}
              </div>

            </div>

            <div class="glass-panel" style="padding: 12px;">

              <span style="
                font-size: 0.72rem;
                color: var(--text-dim);
                text-transform: uppercase;
              ">
                Timeline
              </span>

              <div style="
                font-weight: 700;
                font-size: 0.88rem;
              ">
                ${p.start_date || 'N/A'}
                to
                ${p.due_date || 'N/A'}
              </div>

            </div>

          </div>

          <!-- MEMBER STATUS -->

          ${currentMember ? `
            <div style="
              padding: 12px 14px;
              margin-bottom: 20px;
              border-radius: 10px;
              background: var(--bg-surface);
              border: 1px solid var(--border-color);
            ">

              <strong>Your Project Status:</strong>

              <span style="
                margin-left: 8px;
                font-weight: 800;
              ">
                ${(memberStatus || 'pending').toUpperCase()}
              </span>

            </div>
          ` : ''}

          <!-- TEAM -->

          <h4 style="
            font-weight: 800;
            font-size: 0.95rem;
            margin-bottom: 10px;
          ">
            <i class="fas fa-users"></i>
            Assigned Team Members (${members.length})
          </h4>

          <div style="
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
            margin-bottom: 20px;
          ">

            ${members.map(m => `
              <div style="
                display: flex;
                align-items: center;
                gap: 8px;
                background: var(--bg-surface);
                border: 1px solid var(--border-color);
                padding: 6px 12px;
                border-radius: var(--radius-full);
              ">

                <div class="assignee-avatar-sm">
                  ${m.name.substring(0, 2).toUpperCase()}
                </div>

                <span style="
                  font-size: 0.84rem;
                  font-weight: 700;
                ">
                  ${m.name}
                </span>

                <span style="
                  font-size: 0.75rem;
                  color: var(--text-dim);
                ">
                  (${m.designation || m.role_in_project})
                </span>

                ${m.status ? `
                  <span style="
                    font-size: 0.7rem;
                    font-weight: 800;
                  ">
                    ${m.status}
                  </span>
                ` : ''}

              </div>
            `).join('')}

          </div>

          <!-- TASKS -->

          <h4 style="
            font-weight: 800;
            font-size: 0.95rem;
            margin-bottom: 10px;
          ">
            <i class="fas fa-tasks"></i>
            Project Tasks & Deliverables (${tasks.length})
          </h4>

          <div style="
            display: flex;
            flex-direction: column;
            gap: 8px;
            max-height: 240px;
            overflow-y: auto;
          ">

            ${tasks.length === 0 ? `
              <div style="
                padding: 15px;
                color: var(--text-muted);
              ">
                No tasks assigned to this project yet.
              </div>
            ` : tasks.map(t => `
              <div style="
                display: flex;
                align-items: center;
                justify-content: space-between;
                background: var(--bg-card);
                border: 1px solid var(--border-color);
                padding: 10px 14px;
                border-radius: var(--radius-md);
              ">

                <div>

                  <div style="
                    font-weight: 700;
                    font-size: 0.88rem;
                  ">
                    ${t.title}
                  </div>

                  <div style="
                    font-size: 0.75rem;
                    color: var(--text-dim);
                  ">
                    Assigned:
                    ${t.assigned_to_name || 'Unassigned'}
                    • Due:
                    ${t.due_date || 'N/A'}
                  </div>

                </div>

                <div style="
                  display: flex;
                  align-items: center;
                  gap: 10px;
                ">

                  <span class="badge">
                    ${t.status}
                  </span>

                  <span style="
                    font-size: 0.8rem;
                    font-weight: 800;
                    color: var(--secondary);
                  ">
                    ${t.progress || 0}%
                  </span>

                </div>

              </div>
            `).join('')}

          </div>

          ${actionButtons}

        </div>

        <div class="modal-footer">

          <button
            class="btn btn-secondary"
            onclick="App.closeModal('project-details-modal')"
          >
            Close
          </button>

        </div>
      `;

      App.openModal('project-details-modal');

    } catch (e) {

      console.error(
        'Project details error:',
        e
      );

      App.showToast(
        e.message,
        'danger'
      );
    }
  },

  openCreateModal() {
    App.openModal('create-project-modal');
  },

  async handleCreateSubmit(e) {

    e.preventDefault();

    const title =
      document.getElementById('project-title').value.trim();

    const description =
      document.getElementById('project-desc').value.trim();

    const department_id =
      document.getElementById('project-dept').value;

    const priority =
      document.getElementById('project-priority').value;

    const start_date =
      document.getElementById('project-start').value;

    const due_date =
      document.getElementById('project-due').value;

    const select =
      document.getElementById('project-members');

    const member_ids =
      Array.from(select.selectedOptions)
        .map(opt => parseInt(opt.value));

    try {

      await API.post('/api/projects', {
        title,
        description,
        department_id: parseInt(department_id),
        priority,
        start_date,
        due_date,
        member_ids
      });

      App.showToast(
        'Project created and assigned to team!',
        'success'
      );

      App.closeModal(
        'create-project-modal'
      );

      await this.render();

    } catch (err) {

      App.showToast(
        err.message,
        'danger'
      );
    }
  },

  filterProjects(term) {

    if (!term) {
      this.render();
      return;
    }

    const t = term.toLowerCase();

    this.projectsList =
      this.projectsList.filter(p =>
        p.title.toLowerCase().includes(t) ||
        (
          p.description &&
          p.description.toLowerCase().includes(t)
        )
      );

    this.render();
  }
};