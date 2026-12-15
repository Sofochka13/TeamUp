
import { Router } from 'express';
import { pool } from '../config/database';

const router = Router();

// Получение списка проектов и поиск
router.get('/', async (req, res) => {
  try {
    const { search, status, role, tag } = req.query;

    let sql = `
      SELECT
        p.project_id,
        p.project_code,
        p.title,
        p.description,
        p.status,
        p.deadline,
        p.owner_id,
        CONCAT(u.first_name, ' ', u.last_name) AS owner_name,
        (
          SELECT COALESCE(SUM(pr.seats_total - pr.seats_filled), 0)
          FROM project_roles pr
          WHERE pr.project_id = p.project_id
        ) AS available_seats
      FROM projects p
      JOIN users u ON p.owner_id = u.user_id
      WHERE 1 = 1
    `;

    const params: string[] = [];

    // Поиск по названию и описанию
    if (typeof search === 'string' && search.trim()) {
      sql += ` AND (p.title LIKE ? OR p.description LIKE ?)`;
      params.push(`%${search.trim()}%`, `%${search.trim()}%`);
    }

    // Фильтрация по статусу
    if (typeof status === 'string' && status) {
      if (!['open', 'paused', 'closed'].includes(status)) {
        return res.status(400).json({
          status: 'error',
          message: 'Некорректный статус проекта'
        });
      }

      sql += ` AND p.status = ?`;
      params.push(status);
    }

    // Фильтрация по роли
    if (typeof role === 'string' && role.trim()) {
      sql += `
        AND EXISTS (
          SELECT 1
          FROM project_roles pr
          JOIN roles r ON pr.role_id = r.role_id
          WHERE pr.project_id = p.project_id
            AND r.role_name LIKE ?
            AND pr.seats_filled < pr.seats_total
        )
      `;
      params.push(`%${role.trim()}%`);
    }

    // Фильтрация по тегу
    if (typeof tag === 'string' && tag.trim()) {
      sql += `
        AND EXISTS (
          SELECT 1
          FROM project_tags pt
          JOIN tags t ON pt.tag_id = t.tag_id
          WHERE pt.project_id = p.project_id
            AND t.tag_name LIKE ?
        )
      `;
      params.push(`%${tag.trim()}%`);
    }

    sql += ` ORDER BY p.project_id`;

    const [rows] = await pool.query(sql, params);

    res.json({
      status: 'ok',
      count: Array.isArray(rows) ? rows.length : 0,
      data: rows
    });
  } catch (error) {
    console.error('Ошибка получения проектов:', error);

    res.status(500).json({
      status: 'error',
      message: 'Не удалось получить список проектов'
    });
  }
});

// Получение списка ролей
router.get('/roles', async (_req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT role_id, role_name, description
      FROM roles
      ORDER BY role_name
    `);

    res.json({
      status: 'ok',
      data: rows
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      status: 'error',
      message: 'Не удалось получить список ролей'
    });
  }
});

// Получение списка тегов
router.get('/tags', async (_req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT tag_id, tag_name
      FROM tags
      ORDER BY tag_name
    `);

    res.json({
      status: 'ok',
      data: rows
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      status: 'error',
      message: 'Не удалось получить список тегов'
    });
  }
});

// Получение подробной информации о проекте
router.get('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Некорректный идентификатор проекта'
      });
    }

    const [projects] = await pool.query(`
      SELECT
        p.project_id,
        p.project_code,
        p.title,
        p.description,
        p.status,
        p.deadline,
        p.owner_id,
        CONCAT(u.first_name, ' ', u.last_name) AS owner_name
      FROM projects p
      JOIN users u ON p.owner_id = u.user_id
      WHERE p.project_id = ?
    `, [id]);

    if (!Array.isArray(projects) || projects.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Проект не найден'
      });
    }

    const [roles] = await pool.query(`
      SELECT
        pr.project_role_id,
        r.role_id,
        r.role_name,
        pr.seats_total,
        pr.seats_filled,
        pr.seats_total - pr.seats_filled AS available_seats,
        pr.requirements
      FROM project_roles pr
      JOIN roles r ON pr.role_id = r.role_id
      WHERE pr.project_id = ?
      ORDER BY pr.project_role_id
    `, [id]);

    const [tags] = await pool.query(`
      SELECT t.tag_id, t.tag_name
      FROM project_tags pt
      JOIN tags t ON pt.tag_id = t.tag_id
      WHERE pt.project_id = ?
      ORDER BY t.tag_name
    `, [id]);

    res.json({
      status: 'ok',
      data: {
        project: projects[0],
        roles,
        tags
      }
    });
  } catch (error) {
    console.error('Ошибка получения проекта:', error);

    res.status(500).json({
      status: 'error',
      message: 'Не удалось получить информацию о проекте'
    });
  }
});

export default router;
