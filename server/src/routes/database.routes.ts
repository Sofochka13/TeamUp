import { Router } from 'express';
import { pool } from '../config/database';

const router = Router();

router.get('/stats', async (_req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM users) AS users,
        (SELECT COUNT(*) FROM projects) AS projects,
        (SELECT COUNT(*) FROM project_roles) AS project_roles,
        (SELECT COUNT(*) FROM applications) AS applications,
        (SELECT COUNT(*) FROM memberships) AS memberships,
        (SELECT COUNT(*) FROM roles) AS roles
    `);

    res.json({
      status: 'ok',
      data: rows,
    });
  } catch (error) {
    console.error('Ошибка получения статистики:', error);

    res.status(500).json({
      status: 'error',
      message: 'Не удалось получить данные',
    });
  }
});

export default router;