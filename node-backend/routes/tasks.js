const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authenticateToken, requireRole } = require('../middleware/auth');
const upload = require('../middleware/upload');

// GET /api/tasks - Filter, search, and list tasks
router.get('/', authenticateToken, async (req, res) => {
  try {
    const {
      status,
      priority,
      department_id,
      assigned_to,
      project_id,
      category,
      search,
      overdue_only,
      due_today,
      due_this_week,
      sort_by = 'due_date',
      sort_dir = 'ASC'
    } = req.query;

    let sql = `
      SELECT t.*,
             u.name as assigned_to_name,
             u.email as assigned_to_email,
             u.designation as assigned_to_designation,
             c.name as created_by_name,
             d.name as department_name,
             p.title as project_title,
             (SELECT COUNT(*) FROM comments WHERE task_id = t.id) as comments_count,
             (SELECT COUNT(*) FROM attachments WHERE task_id = t.id) as attachments_count
      FROM tasks t
      LEFT JOIN users u ON t.assigned_to = u.id
      LEFT JOIN users c ON t.created_by = c.id
      LEFT JOIN departments d ON t.department_id = d.id
      LEFT JOIN projects p ON t.project_id = p.id
      WHERE 1=1
    `;
    const params = [];

    if (req.user.role === 'employee' && !req.query.all_tasks) {
      sql += ' AND t.assigned_to = ?';
      params.push(req.user.id);
    } else if (assigned_to) {
      sql += ' AND t.assigned_to = ?';
      params.push(assigned_to);
    }

    if (status && status !== 'All') {
      sql += ' AND t.status = ?';
      params.push(status);
    }
    if (priority && priority !== 'All') {
      sql += ' AND t.priority = ?';
      params.push(priority);
    }
    if (department_id) {
      sql += ' AND t.department_id = ?';
      params.push(department_id);
    }
    if (project_id) {
      sql += ' AND t.project_id = ?';
      params.push(project_id);
    }
    if (category) {
      sql += ' AND t.category = ?';
      params.push(category);
    }

    const todayStr = new Date().toISOString().split('T')[0];

    if (overdue_only === 'true') {
      sql += ` AND t.status != 'Completed' AND t.status != 'Cancelled' AND t.due_date < '${todayStr}'`;
    }
    if (due_today === 'true') {
      sql += ` AND t.due_date = '${todayStr}'`;
    }
    if (due_this_week === 'true') {
      sql += ` AND t.due_date >= '${todayStr}' AND t.due_date <= date('${todayStr}', '+7 days')`;
    }

    if (search) {
      const term = `%${search}%`;
      const numericId = parseInt(search);
      if (!isNaN(numericId)) {
        sql += ' AND (t.id = ? OR t.title LIKE ? OR t.description LIKE ? OR u.name LIKE ?)';
        params.push(numericId, term, term, term);
      } else {
        sql += ' AND (t.title LIKE ? OR t.description LIKE ? OR u.name LIKE ? OR p.title LIKE ?)';
        params.push(term, term, term, term);
      }
    }

    const validSortCols = ['due_date', 'start_date', 'priority', 'status', 'progress', 'created_at', 'title'];
    const col = validSortCols.includes(sort_by) ? `t.${sort_by}` : 't.due_date';
    const dir = sort_dir.toUpperCase() === 'DESC' ? 'DESC' : 'ASC';
    sql += ` ORDER BY ${col} ${dir}`;

    const tasks = await db.allAsync(sql, params);
    res.json({ success: true, count: tasks.length, tasks });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch tasks.' });
  }
});

// GET /api/tasks/:id
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const task = await db.getAsync(
      `SELECT t.*,
              u.name as assigned_to_name,
              u.email as assigned_to_email,
              u.designation as assigned_to_designation,
              c.name as created_by_name,
              d.name as department_name,
              p.title as project_title,
              p.description as project_description
       FROM tasks t
       LEFT JOIN users u ON t.assigned_to = u.id
       LEFT JOIN users c ON t.created_by = c.id
       LEFT JOIN departments d ON t.department_id = d.id
       LEFT JOIN projects p ON t.project_id = p.id
       WHERE t.id = ?`,
      [req.params.id]
    );

    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    const comments = await db.allAsync(
      `SELECT c.*, u.name as user_name, u.role as user_role, u.designation as user_designation
       FROM comments c
       JOIN users u ON c.user_id = u.id
       WHERE c.task_id = ?
       ORDER BY c.created_at ASC`,
      [req.params.id]
    );

    const attachments = await db.allAsync(
      `SELECT a.*, u.name as uploader_name
       FROM attachments a
       JOIN users u ON a.uploaded_by = u.id
       WHERE a.task_id = ?
       ORDER BY a.created_at DESC`,
      [req.params.id]
    );

    res.json({ success: true, task, comments, attachments });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch task details.' });
  }
});

// GET /api/tasks/:id/comments
router.get('/:id/comments', authenticateToken, async (req, res) => {
  try {
    const comments = await db.allAsync(
      `SELECT c.*, u.name as user_name, u.role as user_role, u.designation as user_designation
       FROM comments c JOIN users u ON c.user_id = u.id WHERE c.task_id = ? ORDER BY c.created_at ASC`,
      [req.params.id]
    );
    res.json({ success: true, count: comments.length, comments });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch comments.' });
  }
});

// POST /api/tasks/:id/comments
router.post('/:id/comments', authenticateToken, async (req, res) => {
  try {
    const { comment } = req.body;
    if (!comment || !comment.trim()) {
      return res.status(400).json({ success: false, message: 'Comment content cannot be empty.' });
    }

    const taskId = req.params.id;
    const task = await db.getAsync('SELECT * FROM tasks WHERE id = ?', [taskId]);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    const result = await db.runAsync(
      'INSERT INTO comments (task_id, user_id, comment) VALUES (?, ?, ?)',
      [taskId, req.user.id, comment.trim()]
    );

    const newComment = await db.getAsync(
      `SELECT c.*, u.name as user_name, u.role as user_role, u.designation as user_designation
       FROM comments c JOIN users u ON c.user_id = u.id WHERE c.id = ?`,
      [result.lastID]
    );

    if (task.assigned_to && task.assigned_to !== req.user.id) {
      await db.runAsync(
        'INSERT INTO notifications (user_id, task_id, message, type) VALUES (?, ?, ?, "new_comment")',
        [task.assigned_to, taskId, `${req.user.name} commented on task "${task.title}": "${comment.trim().substring(0, 60)}..."`]
      );
    }
    if (task.created_by && task.created_by !== req.user.id && task.created_by !== task.assigned_to) {
      await db.runAsync(
        'INSERT INTO notifications (user_id, task_id, message, type) VALUES (?, ?, ?, "new_comment")',
        [task.created_by, taskId, `${req.user.name} commented on task "${task.title}"`]
      );
    }

    res.status(201).json({
      success: true,
      message: 'Comment posted.',
      comment: newComment
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to post comment.' });
  }
});

// POST /api/tasks - Create Task
router.post('/', authenticateToken, requireRole('admin', 'manager'), async (req, res) => {
  try {
    const {
      project_id,
      title,
      description,
      assigned_to,
      department_id,
      priority = 'Medium',
      status = 'Pending',
      progress = 0,
      category = 'General',
      start_date,
      due_date
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Task title is required.' });
    }
    if (!assigned_to) {
      return res.status(400).json({ success: false, message: 'Assigned employee is required.' });
    }
    if (!start_date || !due_date) {
      return res.status(400).json({ success: false, message: 'Start date and Due date are required.' });
    }
    if (due_date < start_date) {
      return res.status(400).json({ success: false, message: 'Due date cannot be earlier than start date.' });
    }

    let deptId = department_id;
    if (!deptId) {
      const user = await db.getAsync('SELECT department_id FROM users WHERE id = ?', [assigned_to]);
      deptId = user ? user.department_id : 1;
    }

    const result = await db.runAsync(
      `INSERT INTO tasks (project_id, title, description, assigned_to, created_by, department_id, priority, status, progress, category, start_date, due_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        project_id || null,
        title.trim(),
        description || '',
        assigned_to,
        req.user.id,
        deptId,
        priority,
        status,
        progress || 0,
        category,
        start_date,
        due_date
      ]
    );

    const taskId = result.lastID;

    await db.runAsync(
      `INSERT INTO notifications (user_id, task_id, message, type)
       VALUES (?, ?, ?, 'task_assigned')`,
      [assigned_to, taskId, `${req.user.name} assigned you a new task: "${title.trim()}" (Priority: ${priority}, Due: ${due_date})`]
    );

    if (project_id) {
      await db.runAsync(
        'INSERT OR IGNORE INTO project_members (project_id, user_id, role_in_project) VALUES (?, ?, ?)',
        [project_id, assigned_to, 'Task Assignee']
      );
    }

    res.status(201).json({
      success: true,
      message: 'Task created successfully and assigned to employee.',
      taskId
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to create task.' });
  }
});

// PUT /api/tasks/:id
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const taskId = req.params.id;
    const task = await db.getAsync('SELECT * FROM tasks WHERE id = ?', [taskId]);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    const isOwner = req.user.id === task.assigned_to;
    const isManagerOrAdmin = req.user.role === 'admin' || req.user.role === 'manager';

    if (!isOwner && !isManagerOrAdmin) {
      return res.status(403).json({ success: false, message: 'Unauthorized to edit this task.' });
    }

    const {
      title = task.title,
      description = task.description,
      assigned_to = task.assigned_to,
      project_id = task.project_id,
      department_id = task.department_id,
      priority = task.priority,
      status = task.status,
      progress = task.progress,
      category = task.category,
      start_date = task.start_date,
      due_date = task.due_date
    } = req.body;

    let completedAt = task.completed_at;
    let finalProgress = parseInt(progress);
    if (isNaN(finalProgress)) finalProgress = task.progress;
    finalProgress = Math.max(0, Math.min(100, finalProgress));

    let finalStatus = status;
    if (finalProgress === 100 && finalStatus !== 'Completed') {
      finalStatus = 'Completed';
    }
    if (finalStatus === 'Completed' && !completedAt) {
      completedAt = new Date().toISOString().replace('T', ' ').substring(0, 19);
      finalProgress = 100;
    } else if (finalStatus !== 'Completed') {
      completedAt = null;
    }

    if (isManagerOrAdmin) {
      await db.runAsync(
        `UPDATE tasks 
         SET title = ?, description = ?, assigned_to = ?, project_id = ?, department_id = ?, priority = ?, status = ?, progress = ?, category = ?, start_date = ?, due_date = ?, completed_at = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [title, description, assigned_to, project_id || null, department_id, priority, finalStatus, finalProgress, category, start_date, due_date, completedAt, taskId]
      );
    } else {
      await db.runAsync(
        `UPDATE tasks 
         SET description = ?, status = ?, progress = ?, completed_at = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [description, finalStatus, finalProgress, completedAt, taskId]
      );
    }

    if (task.status !== finalStatus && task.created_by && task.created_by !== req.user.id) {
      await db.runAsync(
        `INSERT INTO notifications (user_id, task_id, message, type)
         VALUES (?, ?, ?, 'task_status_changed')`,
        [task.created_by, taskId, `${req.user.name} changed status of task "${task.title}" to ${finalStatus} (${finalProgress}%)`]
      );
    }

    res.json({ success: true, message: 'Task updated successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to update task.' });
  }
});

// PATCH /api/tasks/:id/status
router.patch('/:id/status', authenticateToken, async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['Pending', 'In Progress', 'On Hold', 'Completed', 'Cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
    }

    const task = await db.getAsync('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    let progress = task.progress;
    let completedAt = null;
    if (status === 'Completed') {
      progress = 100;
      completedAt = new Date().toISOString().replace('T', ' ').substring(0, 19);
    } else if (status === 'In Progress' && progress === 0) {
      progress = 25;
    }

    await db.runAsync(
      'UPDATE tasks SET status = ?, progress = ?, completed_at = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [status, progress, completedAt, req.params.id]
    );

    if (task.created_by && task.created_by !== req.user.id) {
      await db.runAsync(
        'INSERT INTO notifications (user_id, task_id, message, type) VALUES (?, ?, ?, "status_change")',
        [task.created_by, task.id, `${req.user.name} updated task "${task.title}" status to "${status}".`]
      );
    }

    res.json({ success: true, message: `Task status updated to ${status}.`, status, progress });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to update status.' });
  }
});

// PATCH /api/tasks/:id/progress
router.patch('/:id/progress', authenticateToken, async (req, res) => {
  try {
    let progress = parseInt(req.body.progress);
    if (isNaN(progress) || progress < 0 || progress > 100) {
      return res.status(400).json({ success: false, message: 'Progress must be a percentage between 0 and 100.' });
    }

    const task = await db.getAsync('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    let status = task.status;
    let completedAt = task.completed_at;

    if (progress === 100) {
      status = 'Completed';
      completedAt = new Date().toISOString().replace('T', ' ').substring(0, 19);
    } else if (progress > 0 && status === 'Pending') {
      status = 'In Progress';
      completedAt = null;
    } else if (progress < 100 && status === 'Completed') {
      status = 'In Progress';
      completedAt = null;
    }

    await db.runAsync(
      'UPDATE tasks SET progress = ?, status = ?, completed_at = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [progress, status, completedAt, req.params.id]
    );

    res.json({ success: true, message: `Progress updated to ${progress}%`, progress, status });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to update progress.' });
  }
});

// POST /api/tasks/:id/attachments
router.post('/:id/attachments', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded.' });
    }

    const taskId = req.params.id;
    const task = await db.getAsync('SELECT id, project_id FROM tasks WHERE id = ?', [taskId]);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    const result = await db.runAsync(
      `INSERT INTO attachments (task_id, project_id, uploaded_by, file_name, file_path, file_type, file_size)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        taskId,
        task.project_id,
        req.user.id,
        req.file.originalname,
        `/uploads/${req.file.filename}`,
        req.file.mimetype,
        req.file.size
      ]
    );

    res.status(201).json({
      success: true,
      message: 'File attached successfully.',
      attachment: {
        id: result.lastID,
        file_name: req.file.originalname,
        file_path: `/uploads/${req.file.filename}`,
        file_size: req.file.size,
        uploader_name: req.user.name
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to upload attachment.' });
  }
});

// DELETE /api/tasks/:id
router.delete('/:id', authenticateToken, requireRole('admin', 'manager'), async (req, res) => {
  try {
    await db.runAsync('DELETE FROM tasks WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Task deleted successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to delete task.' });
  }
});

module.exports = router;
