const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authenticateToken } = require('../middleware/auth');

// GET /api/attendance/today - Get current user's today status
router.get('/today', authenticateToken, async (req, res) => {
  try {
    const todayStr = new Date().toISOString().split('T')[0];
    const log = await db.getAsync(
      'SELECT * FROM attendance WHERE user_id = ? AND date = ?',
      [req.user.id, todayStr]
    );

    res.json({
      success: true,
      attendance: log || {
        date: todayStr,
        clock_in: null,
        clock_out: null,
        total_hours: 0,
        status: 'Not Clocked In',
        work_notes: ''
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch attendance status.' });
  }
});

// POST /api/attendance/clock-in
router.post('/clock-in', authenticateToken, async (req, res) => {
  try {
    const { work_notes = '' } = req.body;
    const todayStr = new Date().toISOString().split('T')[0];
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);

    const existing = await db.getAsync('SELECT * FROM attendance WHERE user_id = ? AND date = ?', [req.user.id, todayStr]);
    if (existing && existing.clock_in) {
      return res.status(400).json({ success: false, message: 'Already clocked in today.' });
    }

    if (existing) {
      await db.runAsync(
        'UPDATE attendance SET clock_in = ?, status = "Present", work_notes = ? WHERE id = ?',
        [now, work_notes, existing.id]
      );
    } else {
      await db.runAsync(
        'INSERT INTO attendance (user_id, date, clock_in, status, work_notes) VALUES (?, ?, ?, "Present", ?)',
        [req.user.id, todayStr, now, work_notes]
      );
    }

    res.json({
      success: true,
      message: `Clocked in at ${new Date().toLocaleTimeString()}`,
      clock_in: now,
      status: 'Present'
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to record clock-in.' });
  }
});

// POST /api/attendance/clock-out
router.post('/clock-out', authenticateToken, async (req, res) => {
  try {
    const todayStr = new Date().toISOString().split('T')[0];
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);

    const existing = await db.getAsync('SELECT * FROM attendance WHERE user_id = ? AND date = ?', [req.user.id, todayStr]);
    if (!existing || !existing.clock_in) {
      return res.status(400).json({ success: false, message: 'You have not clocked in today yet.' });
    }

    const clockInTime = new Date(existing.clock_in.replace(' ', 'T'));
    const clockOutTime = new Date();
    const diffHours = Math.max(0.1, (clockOutTime - clockInTime) / (1000 * 60 * 60));
    const roundedHours = Math.round(diffHours * 100) / 100;

    await db.runAsync(
      'UPDATE attendance SET clock_out = ?, total_hours = ? WHERE id = ?',
      [now, roundedHours, existing.id]
    );

    res.json({
      success: true,
      message: `Clocked out at ${new Date().toLocaleTimeString()}. Total worked: ${roundedHours} hrs.`,
      clock_out: now,
      total_hours: roundedHours
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to record clock-out.' });
  }
});

// GET /api/attendance/logs - Organization or personal logs
router.get('/logs', authenticateToken, async (req, res) => {
  try {
    let sql = `
      SELECT a.*, u.name as user_name, u.designation, d.name as department_name
      FROM attendance a
      JOIN users u ON a.user_id = u.id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE 1=1
    `;
    const params = [];

    if (req.user.role === 'employee') {
      sql += ' AND a.user_id = ?';
      params.push(req.user.id);
    } else if (req.query.user_id) {
      sql += ' AND a.user_id = ?';
      params.push(req.query.user_id);
    }

    sql += ' ORDER BY a.date DESC, a.clock_in DESC LIMIT 50';

    const logs = await db.allAsync(sql, params);
    res.json({ success: true, count: logs.length, logs });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch attendance records.' });
  }
});

module.exports = router;
