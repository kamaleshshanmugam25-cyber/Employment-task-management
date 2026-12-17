const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { authenticateToken, requireRole } = require('../middleware/auth');

// GET /api/users - List users with stats
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { department_id, role, search } = req.query;
    let sql = `
      SELECT u.id, u.name, u.email, u.role, u.department_id, u.phone, u.designation, u.profile_image, u.status, u.joining_date,
             d.name as department_name,
             (SELECT COUNT(*) FROM tasks WHERE assigned_to = u.id AND status != 'Completed' AND status != 'Cancelled') as active_tasks,
             (SELECT COUNT(*) FROM tasks WHERE assigned_to = u.id AND status = 'Completed') as completed_tasks,
             (SELECT COUNT(*) FROM tasks WHERE assigned_to = u.id AND status != 'Completed' AND status != 'Cancelled' AND due_date < date('now')) as overdue_tasks
      FROM users u
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE 1=1
    `;
    const params = [];

    if (department_id) {
      sql += ' AND u.department_id = ?';
      params.push(department_id);
    }
    if (role) {
      sql += ' AND u.role = ?';
      params.push(role);
    }
    if (search) {
      sql += ' AND (u.name LIKE ? OR u.email LIKE ? OR u.designation LIKE ?)';
      const term = `%${search}%`;
      params.push(term, term, term);
    }

    sql += ' ORDER BY u.role ASC, u.name ASC';

    const users = await db.allAsync(sql, params);
    res.json({ success: true, count: users.length, users });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to retrieve users.' });
  }
});

// GET /api/users/:id - User details & assigned tasks
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const user = await db.getAsync(
      `SELECT u.id, u.name, u.email, u.role, u.department_id, u.phone, u.designation, u.profile_image, u.status, u.joining_date,
              d.name as department_name
       FROM users u
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE u.id = ?`,
      [req.params.id]
    );

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const tasks = await db.allAsync(
      `SELECT t.*, p.title as project_title 
       FROM tasks t 
       LEFT JOIN projects p ON t.project_id = p.id 
       WHERE t.assigned_to = ? 
       ORDER BY t.due_date ASC`,
      [req.params.id]
    );

    const stats = {
      total: tasks.length,
      completed: tasks.filter(t => t.status === 'Completed').length,
      in_progress: tasks.filter(t => t.status === 'In Progress').length,
      pending: tasks.filter(t => t.status === 'Pending').length,
      overdue: tasks.filter(t => t.status !== 'Completed' && t.status !== 'Cancelled' && t.due_date && t.due_date < new Date().toISOString().split('T')[0]).length
    };
    stats.completion_rate = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;

    res.json({ success: true, user, tasks, stats });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to load user profile.' });
  }
});

// POST /api/users - Create User (Admin/Manager)
router.post('/', authenticateToken, requireRole('admin', 'manager'), async (req, res) => {
  try {
    const { name, email, password = 'Password@123', role = 'employee', department_id = 1, designation, phone } = req.body;
    if (!name || !email) {
      return res.status(400).json({ success: false, message: 'Name and email are required.' });
    }

    if (req.user.role === 'manager' && role === 'admin') {
      return res.status(403).json({ success: false, message: 'Managers cannot create Admin accounts.' });
    }

    const existing = await db.getAsync('SELECT id FROM users WHERE LOWER(email) = LOWER(?)', [email.trim()]);
    if (existing) {
      return res.status(400).json({ success: false, message: 'A user with this email already exists.' });
    }

    const hashed = await bcrypt.hash(password, 10);
    const result = await db.runAsync(
      `INSERT INTO users (name, email, password_hash, role, department_id, designation, phone, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'active')`,
      [name.trim(), email.trim().toLowerCase(), hashed, role, department_id, designation || 'Team Member', phone || '']
    );

    res.status(201).json({
      success: true,
      message: 'User created successfully',
      userId: result.lastID
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to create user.' });
  }
});

// PUT /api/users/:id - Update User
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const targetId = parseInt(req.params.id);
    const isSelf = req.user.id === targetId;
    const isAdmin = req.user.role === 'admin';
    const isManager = req.user.role === 'manager';

    if (!isSelf && !isAdmin && !isManager) {
      return res.status(403).json({ success: false, message: 'Unauthorized to update this user.' });
    }

    const { name, phone, designation, department_id, status, role, password } = req.body;
    const existing = await db.getAsync('SELECT * FROM users WHERE id = ?', [targetId]);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    let updatedRole = existing.role;
    if (isAdmin && role) {
      updatedRole = role;
    }

    let updatedDept = existing.department_id;
    if ((isAdmin || isManager) && department_id) {
      updatedDept = department_id;
    }

    let updatedStatus = existing.status;
    if ((isAdmin || isManager) && status) {
      updatedStatus = status;
    }

    let updatedPass = existing.password_hash;
    if (password && password.trim().length >= 6) {
      updatedPass = await bcrypt.hash(password.trim(), 10);
    }

    await db.runAsync(
      `UPDATE users 
       SET name = ?, phone = ?, designation = ?, department_id = ?, status = ?, role = ?, password_hash = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        name || existing.name,
        phone !== undefined ? phone : existing.phone,
        designation || existing.designation,
        updatedDept,
        updatedStatus,
        updatedRole,
        updatedPass,
        targetId
      ]
    );

    res.json({ success: true, message: 'User updated successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to update user.' });
  }
});

// DELETE /api/users/:id
router.delete('/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const targetId = parseInt(req.params.id);
    if (req.user.id === targetId) {
      return res.status(400).json({ success: false, message: 'Cannot deactivate your own admin account.' });
    }
    await db.runAsync('UPDATE users SET status = "inactive" WHERE id = ?', [targetId]);
    res.json({ success: true, message: 'User deactivated successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to delete user.' });
  }
});

module.exports = router;
