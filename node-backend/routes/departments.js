const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authenticateToken, requireRole } = require('../middleware/auth');

// GET /api/departments
router.get('/', authenticateToken, async (req, res) => {
  try {
    const departments = await db.allAsync(`
      SELECT d.*,
             (SELECT COUNT(*) FROM users WHERE department_id = d.id AND status = 'active') as employee_count,
             (SELECT COUNT(*) FROM projects WHERE department_id = d.id) as project_count,
             (SELECT COUNT(*) FROM tasks WHERE department_id = d.id) as task_count
      FROM departments d
      ORDER BY d.name ASC
    `);
    res.json({ success: true, departments });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch departments.' });
  }
});

// POST /api/departments
router.post('/', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name) {
      return res.status(400).json({ success: false, message: 'Department name is required.' });
    }

    const result = await db.runAsync(
      'INSERT INTO departments (name, description) VALUES (?, ?)',
      [name.trim(), description || '']
    );

    res.status(201).json({ success: true, message: 'Department created.', departmentId: result.lastID });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to create department.' });
  }
});

// PUT /api/departments/:id
router.put('/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const { name, description } = req.body;
    await db.runAsync(
      'UPDATE departments SET name = ?, description = ? WHERE id = ?',
      [name, description, req.params.id]
    );
    res.json({ success: true, message: 'Department updated.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to update department.' });
  }
});

// DELETE /api/departments/:id
router.delete('/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    await db.runAsync('DELETE FROM departments WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Department deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to delete department.' });
  }
});

module.exports = router;
