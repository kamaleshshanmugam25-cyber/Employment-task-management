const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authenticateToken } = require('../middleware/auth');

// GET /api/comments/task/:taskId OR GET /api/comments/:taskId
router.get('/:taskId', authenticateToken, async (req, res) => {
  try {
    const comments = await db.allAsync(
      `SELECT c.*, u.name as user_name, u.role as user_role, u.designation as user_designation, u.profile_image
       FROM comments c
       JOIN users u ON c.user_id = u.id
       WHERE c.task_id = ?
       ORDER BY c.created_at ASC`,
      [req.params.taskId]
    );
    res.json({ success: true, count: comments.length, comments });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch comments.' });
  }
});

// POST /api/comments/:taskId
router.post('/:taskId', authenticateToken, async (req, res) => {
  try {
    const { comment } = req.body;
    if (!comment || !comment.trim()) {
      return res.status(400).json({ success: false, message: 'Comment content cannot be empty.' });
    }

    const taskId = req.params.taskId;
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

    // Notify task assignee
    if (task.assigned_to && task.assigned_to !== req.user.id) {
      await db.runAsync(
        'INSERT INTO notifications (user_id, task_id, message, type) VALUES (?, ?, ?, "new_comment")',
        [task.assigned_to, taskId, `${req.user.name} commented on task "${task.title}": "${comment.trim().substring(0, 60)}..."`]
      );
    }
    // Notify task creator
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

// DELETE /api/comments/:id
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const comment = await db.getAsync('SELECT * FROM comments WHERE id = ?', [req.params.id]);
    if (!comment) {
      return res.status(404).json({ success: false, message: 'Comment not found.' });
    }

    if (comment.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Unauthorized to delete this comment.' });
    }

    await db.runAsync('DELETE FROM comments WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Comment deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to delete comment.' });
  }
});

module.exports = router;
