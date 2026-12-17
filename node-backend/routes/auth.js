const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { generateToken, authenticateToken } = require('../middleware/auth');

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const user = await db.getAsync(
      `SELECT u.*, d.name as department_name 
       FROM users u 
       LEFT JOIN departments d ON u.department_id = d.id 
       WHERE LOWER(u.email) = LOWER(?)`,
      [email.trim()]
    );

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    if (user.status === 'inactive') {
      return res.status(403).json({ success: false, message: 'Account is deactivated. Contact administrator.' });
    }

    const token = generateToken(user);
    delete user.password_hash;

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, message: 'Server error during authentication.' });
  }
});

// POST /api/auth/quick-login (Demo Role Switcher)
router.post('/quick-login', async (req, res) => {
  try {
    const { role } = req.body;
    const validRoles = ['admin', 'manager', 'employee'];
    const targetRole = validRoles.includes(role) ? role : 'admin';

    const user = await db.getAsync(
      `SELECT u.*, d.name as department_name 
       FROM users u 
       LEFT JOIN departments d ON u.department_id = d.id 
       WHERE u.role = ? AND u.status = 'active'
       ORDER BY u.id ASC
       LIMIT 1`,
      [targetRole]
    );

    if (!user) {
      return res.status(404).json({ success: false, message: `No active ${targetRole} user found.` });
    }

    const token = generateToken(user);
    delete user.password_hash;

    res.json({
      success: true,
      message: `Logged in as ${user.name} (${user.role})`,
      token,
      user
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Quick login error.' });
  }
});

// GET /api/auth/me
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const user = await db.getAsync(
      `SELECT u.id, u.name, u.email, u.role, u.department_id, u.phone, u.designation, u.profile_image, u.status, u.joining_date,
              d.name as department_name
       FROM users u
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE u.id = ?`,
      [req.user.id]
    );

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    res.json({ success: true, user });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch user profile.' });
  }
});

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role = 'employee', department_id = 1, designation, phone } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required.' });
    }

    const existing = await db.getAsync('SELECT id FROM users WHERE LOWER(email) = LOWER(?)', [email.trim()]);
    if (existing) {
      return res.status(400).json({ success: false, message: 'Email is already registered.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await db.runAsync(
      `INSERT INTO users (name, email, password_hash, role, department_id, designation, phone, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'active')`,
      [name.trim(), email.trim().toLowerCase(), hashedPassword, role, department_id, designation || 'Team Member', phone || '']
    );

    const newUser = await db.getAsync(
      `SELECT u.id, u.name, u.email, u.role, u.department_id, u.designation, d.name as department_name
       FROM users u LEFT JOIN departments d ON u.department_id = d.id WHERE u.id = ?`,
      [result.lastID]
    );

    const token = generateToken(newUser);

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      token,
      user: newUser
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to create user account.' });
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  const { email } = req.body;
  const user = await db.getAsync('SELECT id FROM users WHERE email = ?', [email]);
  if (!user) {
    return res.status(404).json({ success: false, message: 'No account found with this email.' });
  }
  res.json({
    success: true,
    message: 'Password reset link dispatched to your email.'
  });
});

// POST /api/auth/reset-password
router.post('/reset-password', async (req, res) => {
  const { email, new_password } = req.body;
  if (!email || !new_password || new_password.length < 6) {
    return res.status(400).json({ success: false, message: 'Email and new password (min 6 chars) are required.' });
  }
  const hashed = await bcrypt.hash(new_password, 10);
  await db.runAsync('UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE email = ?', [hashed, email]);
  res.json({ success: true, message: 'Password updated successfully. You can now login.' });
});

module.exports = router;
