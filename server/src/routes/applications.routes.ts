
import { Router } from 'express';
import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { pool } from '../config/database';

const router = Router();

// Получение списка пользователей
router.get('/users', async (_req, res) => {
  try {
    const [users] = await pool.query<RowDataPacket[]>(`
      SELECT
        user_id,
        first_name,
        last_name,
        university,
        specialization
      FROM users
      ORDER BY user_id
    `);

    return res.json({
      status: 'ok',
      count: users.length,
      data: users,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      status: 'error',
      message: 'Ошибка получения списка пользователей',
    });
  }
});

// Отправка заявки
router.post('/', async (req, res) => {
  try {
    const { project_role_id, applicant_id, message } = req.body ?? {};

    // Проверка входных данных
    if (
      !Number.isInteger(project_role_id) ||
      project_role_id <= 0 ||
      !Number.isInteger(applicant_id) ||
      applicant_id <= 0
    ) {
      return res.status(400).json({
        status: 'error',
        message: 'Некорректный идентификатор пользователя или роли',
      });
    }

    if (
      message !== undefined &&
      message !== null &&
      (typeof message !== 'string' || message.length > 2000)
    ) {
      return res.status(400).json({
        status: 'error',
        message: 'Сообщение должно содержать не более 2000 символов',
      });
    }

    // Проверка существования пользователя
    const [users] = await pool.execute<RowDataPacket[]>(
      `SELECT user_id
       FROM users
       WHERE user_id = ?`,
      [applicant_id]
    );

    if (users.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Пользователь не найден',
      });
    }

    // Проверка существования проектной роли
    const [roles] = await pool.execute<RowDataPacket[]>(
      `SELECT
         pr.project_role_id,
         pr.project_id,
         pr.seats_total,
         pr.seats_filled,
         p.owner_id,
         p.title,
         p.status AS project_status,
         r.role_name
       FROM project_roles pr
       JOIN projects p ON p.project_id = pr.project_id
       JOIN roles r ON r.role_id = pr.role_id
       WHERE pr.project_role_id = ?`,
      [project_role_id]
    );

    if (roles.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Проектная роль не найдена',
      });
    }

    const role = roles[0];

    // Проверка статуса проекта
    if (role.project_status !== 'open') {
      return res.status(409).json({
        status: 'error',
        message: 'Проект не принимает заявки',
      });
    }

    // Запрет подачи заявки на собственный проект
    if (Number(role.owner_id) === applicant_id) {
      return res.status(409).json({
        status: 'error',
        message: 'Нельзя подать заявку на собственный проект',
      });
    }

    // Проверка наличия свободных мест
    if (role.seats_filled >= role.seats_total) {
      return res.status(409).json({
        status: 'error',
        message: 'На выбранную роль нет свободных мест',
      });
    }

    // Проверка повторной заявки
    const [existingApplications] =
      await pool.execute<RowDataPacket[]>(
        `SELECT application_id, status
         FROM applications
         WHERE project_role_id = ?
           AND applicant_id = ?`,
        [project_role_id, applicant_id]
      );

    if (existingApplications.length > 0) {
      return res.status(409).json({
        status: 'error',
        message: 'Вы уже подавали заявку на эту роль',
      });
    }

    // Проверка участия пользователя в проекте
    const [memberships] = await pool.execute<RowDataPacket[]>(
      `SELECT m.membership_id
       FROM memberships m
       JOIN applications a
         ON a.application_id = m.application_id
       JOIN project_roles pr
         ON pr.project_role_id = a.project_role_id
       WHERE a.applicant_id = ?
         AND pr.project_id = ?
         AND m.membership_status = 'active'`,
      [applicant_id, role.project_id]
    );

    if (memberships.length > 0) {
      return res.status(409).json({
        status: 'error',
        message: 'Вы уже являетесь участником этого проекта',
      });
    }

    // Создание новой заявки
    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO applications (
         project_role_id,
         applicant_id,
         message,
         status
       )
       VALUES (?, ?, ?, 'pending')`,
      [
        project_role_id,
        applicant_id,
        message?.trim() || null,
      ]
    );

    return res.status(201).json({
      status: 'ok',
      message: 'Заявка успешно отправлена',
      data: {
        application_id: result.insertId,
        project_role_id,
        applicant_id,
        project_title: role.title,
        role_name: role.role_name,
        status: 'pending',
      },
    });
  } catch (error) {
    console.error(error);

    if (
      (error as { code?: string }).code === 'ER_DUP_ENTRY'
    ) {
      return res.status(409).json({
        status: 'error',
        message: 'Вы уже подавали заявку на эту роль',
      });
    }

    return res.status(500).json({
      status: 'error',
      message: 'Ошибка отправки заявки',
    });
  }
});

// Получение истории заявок пользователя
router.get('/user/:userId', async (req, res) => {
  try {
    const userId = Number(req.params.userId);

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Некорректный идентификатор пользователя',
      });
    }

    const [users] = await pool.execute<RowDataPacket[]>(
      `SELECT user_id FROM users WHERE user_id = ?`,
      [userId]
    );

    if (users.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Пользователь не найден',
      });
    }

    const [applications] =
      await pool.execute<RowDataPacket[]>(
        `SELECT
           a.application_id,
           a.project_role_id,
           a.applicant_id,
           a.message,
           a.status,
           a.created_at,
           a.reviewed_at,
           a.reviewed_by,
           p.project_id,
           p.project_code,
           p.title AS project_title,
           r.role_name
         FROM applications a
         JOIN project_roles pr
           ON pr.project_role_id = a.project_role_id
         JOIN projects p
           ON p.project_id = pr.project_id
         JOIN roles r
           ON r.role_id = pr.role_id
         WHERE a.applicant_id = ?
         ORDER BY a.created_at DESC, a.application_id DESC`,
        [userId]
      );

    return res.json({
      status: 'ok',
      count: applications.length,
      data: applications,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      status: 'error',
      message: 'Ошибка получения истории заявок',
    });
  }
});

export default router;
