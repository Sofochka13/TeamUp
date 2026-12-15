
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

// Получение входящих заявок капитана
router.get('/captain/:captainId', async (req, res) => {
  try {
    const captainId = Number(req.params.captainId);

    // Проверка идентификатора капитана
    if (!Number.isInteger(captainId) || captainId <= 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Некорректный идентификатор капитана',
      });
    }

    // Проверка существования пользователя
    const [users] = await pool.execute<RowDataPacket[]>(
      `SELECT user_id
       FROM users
       WHERE user_id = ?`,
      [captainId]
    );

    if (users.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Пользователь не найден',
      });
    }

    // Получение заявок на проекты капитана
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
           u.first_name,
           u.last_name,
           u.university,
           u.specialization,
           p.project_id,
           p.project_code,
           p.title AS project_title,
           p.status AS project_status,
           r.role_name,
           pr.seats_total,
           pr.seats_filled,
           pr.seats_total - pr.seats_filled
             AS available_seats
         FROM applications a
         JOIN users u
           ON u.user_id = a.applicant_id
         JOIN project_roles pr
           ON pr.project_role_id = a.project_role_id
         JOIN projects p
           ON p.project_id = pr.project_id
         JOIN roles r
           ON r.role_id = pr.role_id
         WHERE p.owner_id = ?
         ORDER BY
           CASE WHEN a.status = 'pending'
             THEN 0 ELSE 1 END,
           a.created_at DESC,
           a.application_id DESC`,
        [captainId]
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
      message: 'Ошибка получения входящих заявок',
    });
  }
});

// Рассмотрение заявки капитаном
router.patch('/:applicationId/review', async (req, res) => {
  const applicationId = Number(req.params.applicationId);
  const { captain_id, decision } = req.body ?? {};

  // Проверка входных данных
  if (
    !Number.isInteger(applicationId) ||
    applicationId <= 0 ||
    !Number.isInteger(captain_id) ||
    captain_id <= 0
  ) {
    return res.status(400).json({
      status: 'error',
      message: 'Некорректный идентификатор заявки или капитана',
    });
  }

  if (decision !== 'accepted' && decision !== 'rejected') {
    return res.status(400).json({
      status: 'error',
      message: 'Допустимые решения: accepted или rejected',
    });
  }

  const connection = await pool.getConnection().catch((error) => {
    console.error(error);
    return null;
  });

  if (!connection) {
    return res.status(500).json({
      status: 'error',
      message: 'Ошибка подключения к базе данных',
    });
  }

  try {
    // Начало транзакции
    await connection.beginTransaction();

    // Получение заявки и блокировка связанных записей
    const [applications] =
      await connection.execute<RowDataPacket[]>(
        `SELECT
           a.application_id,
           a.applicant_id,
           a.project_role_id,
           a.status AS application_status,
           pr.project_id,
           pr.seats_total,
           pr.seats_filled,
           p.owner_id,
           p.title AS project_title,
           p.status AS project_status
         FROM applications a
         JOIN project_roles pr
           ON pr.project_role_id = a.project_role_id
         JOIN projects p
           ON p.project_id = pr.project_id
         WHERE a.application_id = ?
         FOR UPDATE`,
        [applicationId]
      );

    // Проверка существования заявки
    if (applications.length === 0) {
      await connection.rollback();

      return res.status(404).json({
        status: 'error',
        message: 'Заявка не найдена',
      });
    }

    const application = applications[0];

    // Проверка принадлежности проекта капитану
    if (Number(application.owner_id) !== captain_id) {
      await connection.rollback();

      return res.status(403).json({
        status: 'error',
        message: 'Вы не являетесь капитаном этого проекта',
      });
    }

    // Проверка текущего статуса заявки
    if (application.application_status !== 'pending') {
      await connection.rollback();

      return res.status(409).json({
        status: 'error',
        message: 'Заявка уже рассмотрена или отозвана',
      });
    }

    // Дополнительные проверки при принятии заявки
    if (decision === 'accepted') {

      // Проверка статуса проекта
      if (application.project_status !== 'open') {
        await connection.rollback();

        return res.status(409).json({
          status: 'error',
          message: 'Проект закрыт для набора участников',
        });
      }

      // Проверка наличия свободных мест
      if (
        application.seats_filled >=
        application.seats_total
      ) {
        await connection.rollback();

        return res.status(409).json({
          status: 'error',
          message: 'На выбранную роль нет свободных мест',
        });
      }

      // Проверка участия пользователя в проекте
      const [memberships] =
        await connection.execute<RowDataPacket[]>(
          `SELECT m.membership_id
           FROM memberships m
           JOIN applications a
             ON a.application_id = m.application_id
           JOIN project_roles pr
             ON pr.project_role_id = a.project_role_id
           WHERE a.applicant_id = ?
             AND pr.project_id = ?
             AND m.membership_status = 'active'
           FOR UPDATE`,
          [
            application.applicant_id,
            application.project_id,
          ]
        );

      if (memberships.length > 0) {
        await connection.rollback();

        return res.status(409).json({
          status: 'error',
          message: 'Пользователь уже является участником проекта',
        });
      }
    }

    // Обновление статуса заявки
    await connection.execute<ResultSetHeader>(
      `UPDATE applications
       SET status = ?,
           reviewed_at = CURRENT_TIMESTAMP,
           reviewed_by = ?
       WHERE application_id = ?`,
      [decision, captain_id, applicationId]
    );

    // Добавление участника при принятии заявки
    if (decision === 'accepted') {
      await connection.execute<ResultSetHeader>(
        `INSERT INTO memberships (
           application_id,
           joined_at,
           membership_status
         )
         VALUES (?, CURRENT_TIMESTAMP, 'active')`,
        [applicationId]
      );

      // Увеличение количества занятых мест
      await connection.execute<ResultSetHeader>(
        `UPDATE project_roles
         SET seats_filled = seats_filled + 1
         WHERE project_role_id = ?`,
        [application.project_role_id]
      );
    }

    // Сохранение изменений
    await connection.commit();

    return res.json({
      status: 'ok',
      message:
        decision === 'accepted'
          ? 'Заявка успешно принята'
          : 'Заявка успешно отклонена',
      data: {
        application_id: applicationId,
        applicant_id: application.applicant_id,
        project_id: application.project_id,
        project_title: application.project_title,
        status: decision,
        reviewed_by: captain_id,
      },
    });

  } catch (error) {
    // Отмена изменений при возникновении ошибки
    await connection.rollback();

    console.error(error);

    return res.status(500).json({
      status: 'error',
      message: 'Ошибка рассмотрения заявки',
    });

  } finally {
    connection.release();
  }
});

export default router;
