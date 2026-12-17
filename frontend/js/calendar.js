// Interactive Calendar View
const Calendar = {
  currentDate: new Date(),

  async render() {
    const container = document.getElementById('view-calendar');
    if (!container) return;

    try {
      const data = await API.get('/api/tasks');
      const tasks = data.tasks || [];

      const year = this.currentDate.getFullYear();
      const month = this.currentDate.getMonth();
      const monthName = this.currentDate.toLocaleString('default', { month: 'long' });

      // Build days in month
      const firstDayIndex = new Date(year, month, 1).getDay();
      const lastDate = new Date(year, month + 1, 0).getDate();

      const days = [];
      for (let i = 0; i < firstDayIndex; i++) {
        days.push({ day: null });
      }
      for (let d = 1; d <= lastDate; d++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const dayTasks = tasks.filter(t => t.due_date === dateStr);
        days.push({ day: d, dateStr, tasks: dayTasks });
      }

      container.innerHTML = `
        <div class="dashboard-hero">
          <div class="hero-left">
            <h1>Sprint & Deadline Calendar</h1>
            <p class="hero-subtitle">Visualize task deadlines across monthly milestones.</p>
          </div>
          <div class="hero-actions">
            <button class="btn btn-secondary" onclick="Calendar.changeMonth(-1)"><i class="fas fa-chevron-left"></i> Prev</button>
            <button class="btn btn-primary" onclick="Calendar.today()"><i class="fas fa-calendar-day"></i> Today</button>
            <button class="btn btn-secondary" onclick="Calendar.changeMonth(1)">Next <i class="fas fa-chevron-right"></i></button>
          </div>
        </div>

        <div class="glass-panel" style="padding: 24px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
            <h2 style="font-weight: 800; font-size: 1.4rem;">${monthName} ${year}</h2>
          </div>

          <div style="display: grid; grid-template-columns: repeat(7, 1fr); gap: 10px;">
            ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => `
              <div style="font-weight: 800; text-align: center; color: var(--text-dim); font-size: 0.82rem; text-transform: uppercase; padding: 6px;">${day}</div>
            `).join('')}

            ${days.map(d => {
              if (!d.day) {
                return '<div style="background: rgba(255, 255, 255, 0.02); min-height: 100px; border-radius: var(--radius-md);"></div>';
              }
              const isToday = d.dateStr === new Date().toISOString().split('T')[0];
              return `
                <div style="background: ${isToday ? 'rgba(79, 70, 229, 0.15)' : 'var(--bg-surface)'}; border: 1px solid ${isToday ? 'var(--primary)' : 'var(--border-color)'}; min-height: 110px; border-radius: var(--radius-md); padding: 8px; display: flex; flex-direction: column; gap: 4px; transition: transform var(--transition-fast);" onmouseover="this.style.transform='scale(1.02)'" onmouseout="this.style.transform='scale(1)'">
                  <div style="font-weight: 800; font-size: 0.85rem; color: ${isToday ? 'var(--secondary)' : 'var(--text-main)'}; display: flex; justify-content: space-between;">
                    <span>${d.day}</span>
                    ${isToday ? '<span style="font-size: 0.68rem; color: var(--secondary);">TODAY</span>' : ''}
                  </div>
                  <div style="display: flex; flex-direction: column; gap: 4px; overflow-y: auto; max-height: 80px;">
                    ${d.tasks.map(t => `
                      <div onclick="Tasks.openTaskDetails(${t.id})" style="font-size: 0.72rem; font-weight: 700; padding: 3px 6px; border-radius: 4px; background: var(--bg-card); border-left: 3px solid ${t.priority === 'Critical' ? '#ef4444' : t.priority === 'High' ? '#f97316' : '#3b82f6'}; color: var(--text-main); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: pointer;">
                        ${t.title}
                      </div>
                    `).join('')}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    } catch (e) {
      container.innerHTML = `<div class="glass-panel" style="padding: 24px; color: var(--danger);">Failed to load calendar: ${e.message}</div>`;
    }
  },

  changeMonth(delta) {
    this.currentDate.setMonth(this.currentDate.getMonth() + delta);
    this.render();
  },

  today() {
    this.currentDate = new Date();
    this.render();
  }
};
