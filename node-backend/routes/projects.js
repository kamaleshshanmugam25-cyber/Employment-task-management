const express = require('express');
const router = express.Router();

const db = require('../config/db');
const { authenticateToken, requireRole } = require('../middleware/auth');


// ============================================================
// GET /api/projects
// Get all projects
// ============================================================
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { department_id, status } = req.query;

    let sql = `
      SELECT
        p.*,
        d.name AS department_name,
        u.name AS manager_name,

        (SELECT COUNT(*)
         FROM tasks
         WHERE project_id = p.id) AS total_tasks,

        (SELECT COUNT(*)
         FROM tasks
         WHERE project_id = p.id
         AND status = 'Completed') AS completed_tasks,
         (SELECT COUNT(*) 
 FROM project_members 
 WHERE project_id = p.id) as member_count,

(
  SELECT pm.status
  FROM project_members pm
  WHERE pm.project_id = p.id
    AND pm.user_id = ?
  LIMIT 1
) as member_status
      FROM projects p

      LEFT JOIN departments d
        ON p.department_id = d.id

      LEFT JOIN users u
        ON p.manager_id = u.id

      WHERE 1 = 1
    `;

    const params = [];

    if (department_id) {
      sql += ` AND p.department_id = ?`;
      params.push(department_id);
    }

    if (status) {
      sql += ` AND p.status = ?`;
      params.push(status);
    }

    sql += ` ORDER BY p.due_date ASC`;

    const projects = await db.allAsync(sql, params);

    res.json({
      success: true,
      projects
    });

  } catch (err) {
    console.error('Get projects error:', err);

    res.status(500).json({
      success: false,
      message: 'Failed to fetch projects.'
    });
  }
});


// ============================================================
// GET /api/projects/my-projects
// Employee gets projects assigned to them
// IMPORTANT: This must be BEFORE /:id
// ============================================================
// GET /api/projects
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { department_id, status } = req.query;

    let sql = `
      SELECT p.*, 
             d.name as department_name, 
             u.name as manager_name,
             (SELECT COUNT(*) FROM tasks WHERE project_id = p.id) as total_tasks,
             (SELECT COUNT(*) FROM tasks WHERE project_id = p.id AND status = 'Completed') as completed_tasks,
             (SELECT COUNT(*) FROM project_members WHERE project_id = p.id) as member_count
      FROM projects p
      LEFT JOIN departments d ON p.department_id = d.id
      LEFT JOIN users u ON p.manager_id = u.id
      WHERE 1=1
    `;

    const params = [];

    if (department_id) {
      sql += ' AND p.department_id = ?';
      params.push(department_id);
    }

    if (status) {
      sql += ' AND p.status = ?';
      params.push(status);
    }

    sql += ' ORDER BY p.due_date ASC';

    const projects = await db.allAsync(sql, params);

    res.json({
      success: true,
      projects
    });

  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch projects.'
    });
  }
});

// ============================================================
// PUT /api/projects/members/:projectId/accept
// Employee accepts project
// IMPORTANT: This must be BEFORE /:id
// ============================================================
router.put(
  '/members/:projectId/accept',
  authenticateToken,
  async (req, res) => {

    try {

      const projectId = req.params.projectId;
      const userId = req.user.id;

      const member = await db.getAsync(
        `
        SELECT *
        FROM project_members
        WHERE project_id = ?
        AND user_id = ?
        `,
        [projectId, userId]
      );

      if (!member) {
        return res.status(404).json({
          success: false,
          message: 'Project invitation not found.'
        });
      }

      if (member.status === 'accepted') {
        return res.json({
          success: true,
          message: 'Project is already accepted.'
        });
      }

      await db.runAsync(
        `
        UPDATE project_members
        SET status = 'accepted'
        WHERE project_id = ?
        AND user_id = ?
        `,
        [projectId, userId]
      );

      // Notify project manager
      const project = await db.getAsync(
        `
        SELECT title, manager_id
        FROM projects
        WHERE id = ?
        `,
        [projectId]
      );

      if (project && project.manager_id) {

        const employee = await db.getAsync(
          `
          SELECT name
          FROM users
          WHERE id = ?
          `,
          [userId]
        );

        await db.runAsync(
          `
          INSERT INTO notifications
          (user_id, project_id, message, type)
          VALUES (?, ?, ?, ?)
          `,
          [
            project.manager_id,
            projectId,
            `${employee ? employee.name : 'Employee'} accepted project: ${project.title}`,
            'project_accepted'
          ]
        );
      }

      res.json({
        success: true,
        message: 'Project accepted successfully.'
      });

    } catch (err) {

      console.error('Accept project error:', err);

      res.status(500).json({
        success: false,
        message: 'Failed to accept project.'
      });
    }
  }
);


// ============================================================
// PUT /api/projects/members/:projectId/reject
// Employee rejects project
// ============================================================
router.put(
  '/members/:projectId/reject',
  authenticateToken,
  async (req, res) => {

    try {

      const projectId = req.params.projectId;
      const userId = req.user.id;

      const member = await db.getAsync(
        `
        SELECT *
        FROM project_members
        WHERE project_id = ?
        AND user_id = ?
        `,
        [projectId, userId]
      );

      if (!member) {
        return res.status(404).json({
          success: false,
          message: 'Project invitation not found.'
        });
      }

      if (member.status === 'rejected') {
        return res.json({
          success: true,
          message: 'Project is already rejected.'
        });
      }

      await db.runAsync(
        `
        UPDATE project_members
        SET status = 'rejected'
        WHERE project_id = ?
        AND user_id = ?
        `,
        [projectId, userId]
      );

      // Notify manager
      const project = await db.getAsync(
        `
        SELECT title, manager_id
        FROM projects
        WHERE id = ?
        `,
        [projectId]
      );

      if (project && project.manager_id) {

        const employee = await db.getAsync(
          `
          SELECT name
          FROM users
          WHERE id = ?
          `,
          [userId]
        );

        await db.runAsync(
          `
          INSERT INTO notifications
          (user_id, project_id, message, type)
          VALUES (?, ?, ?, ?)
          `,
          [
            project.manager_id,
            projectId,
            `${employee ? employee.name : 'Employee'} rejected project: ${project.title}`,
            'project_rejected'
          ]
        );
      }

      res.json({
        success: true,
        message: 'Project rejected.'
      });

    } catch (err) {

      console.error('Reject project error:', err);

      res.status(500).json({
        success: false,
        message: 'Failed to reject project.'
      });
    }
  }
);

// GET /api/projects/my-projects
router.get('/my-projects', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    const projects = await db.allAsync(`
      SELECT
        p.*,
        d.name AS department_name,
        u.name AS manager_name,
        pm.id AS assignment_id,
        pm.role_in_project,
        pm.assigned_at,
        pm.status AS member_status
      FROM project_members pm
      JOIN projects p ON pm.project_id = p.id
      LEFT JOIN departments d ON p.department_id = d.id
      LEFT JOIN users u ON p.manager_id = u.id
      WHERE pm.user_id = ?
      ORDER BY p.due_date ASC
    `, [userId]);

    res.json({
      success: true,
      projects
    });

  } catch (err) {
    console.error('My projects error:', err);

    res.status(500).json({
      success: false,
      message: 'Failed to fetch your projects.'
    });
  }
});
// ============================================================
// GET /api/projects/:id
// Get complete project details
// ============================================================
router.get('/:id', authenticateToken, async (req, res) => {

  try {

    const projectId = req.params.id;

    // Project
    const project = await db.getAsync(
      `
      SELECT
        p.*,

        d.name AS department_name,

        u.name AS manager_name,
        u.email AS manager_email

      FROM projects p

      LEFT JOIN departments d
        ON p.department_id = d.id

      LEFT JOIN users u
        ON p.manager_id = u.id

      WHERE p.id = ?
      `,
      [projectId]
    );

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found.'
      });
    }


    // Members
    const members = await db.allAsync(
      `
      SELECT

        pm.id AS assignment_id,

        pm.role_in_project,

        pm.status AS membership_status,

        pm.assigned_at,

        u.id AS user_id,
        u.name,
        u.email,
        u.designation,
        u.role

      FROM project_members pm

      INNER JOIN users u
        ON pm.user_id = u.id

      WHERE pm.project_id = ?

      ORDER BY u.name ASC
      `,
      [projectId]
    );


    // Tasks
    const tasks = await db.allAsync(
      `
      SELECT

        t.*,

        u.name AS assigned_to_name,

        u.designation AS assignee_designation

      FROM tasks t

      LEFT JOIN users u
        ON t.assigned_to = u.id

      WHERE t.project_id = ?

      ORDER BY t.due_date ASC
      `,
      [projectId]
    );


    // Attachments
    const attachments = await db.allAsync(
      `
      SELECT

        a.*,

        u.name AS uploader_name

      FROM attachments a

      LEFT JOIN users u
        ON a.uploaded_by = u.id

      WHERE a.project_id = ?

      ORDER BY a.created_at DESC
      `,
      [projectId]
    );


    res.json({
      success: true,
      project,
      members,
      tasks,
      attachments
    });

  } catch (err) {

    console.error('Get project details error:', err);

    res.status(500).json({
      success: false,
      message: 'Failed to load project details.'
    });
  }
});


// ============================================================
// POST /api/projects
// Create project
// Admin / Manager only
// ============================================================
router.post(
  '/',
  authenticateToken,
  requireRole('admin', 'manager'),
  async (req, res) => {

    try {

      const {
        title,
        description,
        department_id,
        manager_id,
        priority = 'Medium',
        status = 'In Progress',
        budget = 0,
        start_date,
        due_date,
        member_ids = []
      } = req.body;


      if (!title || !start_date || !due_date) {

        return res.status(400).json({
          success: false,
          message: 'Project title, start date, and due date are required.'
        });
      }


      const assignedManager =
        manager_id || req.user.id;


      const assignedDepartment =
        department_id ||
        req.user.department_id ||
        1;


      // Create project
      const result = await db.runAsync(
        `
        INSERT INTO projects
        (
          title,
          description,
          department_id,
          manager_id,
          priority,
          status,
          progress,
          budget,
          start_date,
          due_date
        )

        VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
        `,
        [
          title.trim(),
          description || '',
          assignedDepartment,
          assignedManager,
          priority,
          status,
          budget,
          start_date,
          due_date
        ]
      );


      const projectId = result.lastID;


      // Add employees
      if (Array.isArray(member_ids)) {

        for (const uid of member_ids) {

          // Add member as pending
          await db.runAsync(
            `
            INSERT OR IGNORE INTO project_members
            (
              project_id,
              user_id,
              role_in_project,
              status
            )

            VALUES (?, ?, ?, 'pending')
            `,
            [
              projectId,
              uid,
              'Team Member'
            ]
          );


          // Notification
          await db.runAsync(
            `
            INSERT INTO notifications
            (
              user_id,
              project_id,
              message,
              type
            )

            VALUES (?, ?, ?, ?)
            `,
            [
              uid,
              projectId,
              `You have been assigned to project: ${title}`,
              'project_assigned'
            ]
          );
        }
      }


      res.status(201).json({
        success: true,
        message: 'Project created successfully.',
        projectId
      });

    } catch (err) {

      console.error('Create project error:', err);

      res.status(500).json({
        success: false,
        message: 'Failed to create project.'
      });
    }
  }
);


// ============================================================
// PUT /api/projects/:id
// Update project
// Admin / Manager only
// ============================================================
router.put(
  '/:id',
  authenticateToken,
  requireRole('admin', 'manager'),
  async (req, res) => {

    try {

      const {
        title,
        description,
        department_id,
        manager_id,
        priority,
        status,
        progress,
        budget,
        start_date,
        due_date
      } = req.body;


      await db.runAsync(
        `
        UPDATE projects

        SET
          title = ?,
          description = ?,
          department_id = ?,
          manager_id = ?,
          priority = ?,
          status = ?,
          progress = ?,
          budget = ?,
          start_date = ?,
          due_date = ?,
          updated_at = CURRENT_TIMESTAMP

        WHERE id = ?
        `,
        [
          title,
          description,
          department_id,
          manager_id,
          priority,
          status,
          progress,
          budget,
          start_date,
          due_date,
          req.params.id
        ]
      );


      res.json({
        success: true,
        message: 'Project updated successfully.'
      });

    } catch (err) {

      console.error('Update project error:', err);

      res.status(500).json({
        success: false,
        message: 'Failed to update project.'
      });
    }
  }
);


// ============================================================
// POST /api/projects/:id/members
// Add employee to project
// ============================================================
router.post(
  '/:id/members',
  authenticateToken,
  requireRole('admin', 'manager'),
  async (req, res) => {

    try {

      const {
        user_id,
        role_in_project = 'Contributor'
      } = req.body;


      if (!user_id) {

        return res.status(400).json({
          success: false,
          message: 'User ID is required.'
        });
      }


      const project = await db.getAsync(
        `
        SELECT title
        FROM projects
        WHERE id = ?
        `,
        [req.params.id]
      );


      if (!project) {

        return res.status(404).json({
          success: false,
          message: 'Project not found.'
        });
      }


      // Add employee as pending
      await db.runAsync(
        `
        INSERT INTO project_members
        (
          project_id,
          user_id,
          role_in_project,
          status
        )

        VALUES (?, ?, ?, 'pending')

        ON CONFLICT(project_id, user_id)
        DO UPDATE SET
          role_in_project = excluded.role_in_project,
          status = 'pending'
        `,
        [
          req.params.id,
          user_id,
          role_in_project
        ]
      );


      // Notification
      await db.runAsync(
        `
        INSERT INTO notifications
        (
          user_id,
          project_id,
          message,
          type
        )

        VALUES (?, ?, ?, ?)
        `,
        [
          user_id,
          req.params.id,
          `You were added to project: ${project.title}`,
          'project_assigned'
        ]
      );


      res.json({
        success: true,
        message: 'Member added to project.'
      });

    } catch (err) {

      console.error('Add project member error:', err);

      res.status(500).json({
        success: false,
        message: 'Failed to add project member.'
      });
    }
  }
);


// ============================================================
// DELETE /api/projects/:id/members/:userId
// Remove employee from project
// ============================================================
router.delete(
  '/:id/members/:userId',
  authenticateToken,
  requireRole('admin', 'manager'),
  async (req, res) => {

    try {

      await db.runAsync(
        `
        DELETE FROM project_members
        WHERE project_id = ?
        AND user_id = ?
        `,
        [
          req.params.id,
          req.params.userId
        ]
      );


      res.json({
        success: true,
        message: 'Member removed from project.'
      });

    } catch (err) {

      console.error('Remove member error:', err);

      res.status(500).json({
        success: false,
        message: 'Failed to remove member.'
      });
    }
  }
);


// ============================================================
// DELETE /api/projects/:id
// Delete project
// Admin only
// ============================================================
router.delete(
  '/:id',
  authenticateToken,
  requireRole('admin'),
  async (req, res) => {

    try {

      await db.runAsync(
        `
        DELETE FROM projects
        WHERE id = ?
        `,
        [req.params.id]
      );


      res.json({
        success: true,
        message: 'Project deleted successfully.'
      });

    } catch (err) {

      console.error('Delete project error:', err);

      res.status(500).json({
        success: false,
        message: 'Failed to delete project.'
      });
    }
  }
);


module.exports = router;