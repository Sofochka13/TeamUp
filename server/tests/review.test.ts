
import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../src/config/database', () => ({
  pool: {
    query: vi.fn(),
    execute: vi.fn(),
    getConnection: vi.fn(),
  },
  testDatabaseConnection: vi.fn(),
}));

import app from '../src/app';
import { pool } from '../src/config/database';

const connection = {
  beginTransaction: vi.fn(),
  execute: vi.fn(),
  commit: vi.fn(),
  rollback: vi.fn(),
  release: vi.fn(),
};

const mockApplication = {
  application_id: 22,
  applicant_id: 13,
  project_role_id: 1,
  application_status: 'pending',
  project_id: 1,
  seats_total: 3,
  seats_filled: 1,
  owner_id: 1,
  project_title: 'Campus Connect',
  project_status: 'open',
};

const validReview = {
  captain_id: 1,
  decision: 'accepted',
};

describe('Тестирование рассмотрения заявок капитаном', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    vi.mocked(pool.getConnection)
      .mockResolvedValue(connection as any);

    connection.beginTransaction.mockResolvedValue(undefined);
    connection.commit.mockResolvedValue(undefined);
    connection.rollback.mockResolvedValue(undefined);
  });

  // 1. Успешное принятие заявки
  it('Принятие заявки возвращает HTTP 200', async () => {
    connection.execute
      .mockResolvedValueOnce([[mockApplication], []])
      .mockResolvedValueOnce([[], []])
      .mockResolvedValueOnce([{ affectedRows: 1 }, []])
      .mockResolvedValueOnce([{ insertId: 10 }, []])
      .mockResolvedValueOnce([{ affectedRows: 1 }, []]);

    const response = await request(app)
      .patch('/api/applications/22/review')
      .send(validReview);

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('accepted');

    expect(connection.beginTransaction)
      .toHaveBeenCalledTimes(1);

    expect(connection.execute).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE applications'),
      ['accepted', 1, 22],
    );

    expect(connection.execute).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO memberships'),
      [22],
    );

    expect(connection.execute).toHaveBeenCalledWith(
      expect.stringContaining('seats_filled = seats_filled + 1'),
      [1],
    );

    expect(connection.commit).toHaveBeenCalledTimes(1);
    expect(connection.rollback).not.toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalledTimes(1);
  });

  // 2. Успешное отклонение заявки
  it('Отклонение заявки возвращает HTTP 200', async () => {
    connection.execute
      .mockResolvedValueOnce([[mockApplication], []])
      .mockResolvedValueOnce([{ affectedRows: 1 }, []]);

    const response = await request(app)
      .patch('/api/applications/22/review')
      .send({
        captain_id: 1,
        decision: 'rejected',
      });

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('rejected');

    expect(connection.execute).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE applications'),
      ['rejected', 1, 22],
    );

    expect(connection.execute).not.toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO memberships'),
      expect.anything(),
    );

    expect(connection.execute).toHaveBeenCalledTimes(2);
    expect(connection.commit).toHaveBeenCalledTimes(1);
    expect(connection.rollback).not.toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalledTimes(1);
  });

  // 3. Некорректный ID заявки
  it('Некорректный ID заявки возвращает HTTP 400', async () => {
    const response = await request(app)
      .patch('/api/applications/abc/review')
      .send(validReview);

    expect(response.status).toBe(400);
    expect(pool.getConnection).not.toHaveBeenCalled();
  });

  // 4. Некорректный ID капитана
  it('Отрицательный ID капитана запрещён', async () => {
    const response = await request(app)
      .patch('/api/applications/22/review')
      .send({
        captain_id: -1,
        decision: 'accepted',
      });

    expect(response.status).toBe(400);
    expect(pool.getConnection).not.toHaveBeenCalled();
  });

  // 5. Недопустимое решение
  it('Недопустимый статус решения возвращает HTTP 400', async () => {
    const response = await request(app)
      .patch('/api/applications/22/review')
      .send({
        captain_id: 1,
        decision: 'approved',
      });

    expect(response.status).toBe(400);
    expect(pool.getConnection).not.toHaveBeenCalled();
  });

  // 6. Несуществующая заявка
  it('Несуществующая заявка возвращает HTTP 404', async () => {
    connection.execute.mockResolvedValueOnce([[], []]);

    const response = await request(app)
      .patch('/api/applications/99999/review')
      .send(validReview);

    expect(response.status).toBe(404);
    expect(response.body.message).toBe('Заявка не найдена');

    expect(connection.rollback).toHaveBeenCalledTimes(1);
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalledTimes(1);
  });

  // 7. Попытка рассмотрения чужой заявки
  it('Чужой капитан получает HTTP 403', async () => {
    connection.execute.mockResolvedValueOnce([
      [mockApplication],
      [],
    ]);

    const response = await request(app)
      .patch('/api/applications/22/review')
      .send({
        captain_id: 3,
        decision: 'accepted',
      });

    expect(response.status).toBe(403);
    expect(response.body.message).toBe(
      'Вы не являетесь капитаном этого проекта',
    );

    expect(connection.rollback).toHaveBeenCalledTimes(1);
    expect(connection.commit).not.toHaveBeenCalled();
  });

  // 8. Повторное рассмотрение
  it('Повторное рассмотрение заявки запрещено', async () => {
    connection.execute.mockResolvedValueOnce([
      [{
        ...mockApplication,
        application_status: 'accepted',
      }],
      [],
    ]);

    const response = await request(app)
      .patch('/api/applications/22/review')
      .send(validReview);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(
      'Заявка уже рассмотрена или отозвана',
    );

    expect(connection.rollback).toHaveBeenCalledTimes(1);
    expect(connection.commit).not.toHaveBeenCalled();
  });

  // 9. Закрытый проект
  it('Нельзя принять заявку в закрытый проект', async () => {
    connection.execute.mockResolvedValueOnce([
      [{
        ...mockApplication,
        project_status: 'closed',
      }],
      [],
    ]);

    const response = await request(app)
      .patch('/api/applications/22/review')
      .send(validReview);

    expect(response.status).toBe(409);
    expect(connection.rollback).toHaveBeenCalledTimes(1);
    expect(connection.commit).not.toHaveBeenCalled();
  });

  // 10. Отсутствие свободных мест
  it('Нельзя принять заявку при отсутствии мест', async () => {
    connection.execute.mockResolvedValueOnce([
      [{
        ...mockApplication,
        seats_filled: 3,
      }],
      [],
    ]);

    const response = await request(app)
      .patch('/api/applications/22/review')
      .send(validReview);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(
      'На выбранную роль нет свободных мест',
    );

    expect(connection.rollback).toHaveBeenCalledTimes(1);
    expect(connection.commit).not.toHaveBeenCalled();
  });

  // 11. Повторное членство
  it('Нельзя повторно добавить участника проекта', async () => {
    connection.execute
      .mockResolvedValueOnce([[mockApplication], []])
      .mockResolvedValueOnce([
        [{ membership_id: 9 }],
        [],
      ]);

    const response = await request(app)
      .patch('/api/applications/22/review')
      .send(validReview);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(
      'Пользователь уже является участником проекта',
    );

    expect(connection.rollback).toHaveBeenCalledTimes(1);
    expect(connection.commit).not.toHaveBeenCalled();
  });

  // 12. Ошибка получения соединения
  it('Ошибка соединения с MySQL возвращает HTTP 500', async () => {
    vi.mocked(pool.getConnection).mockRejectedValueOnce(
      new Error('Connection failed'),
    );

    const response = await request(app)
      .patch('/api/applications/22/review')
      .send(validReview);

    expect(response.status).toBe(500);
    expect(connection.beginTransaction)
      .not.toHaveBeenCalled();
  });

  // 13. Откат транзакции при ошибке
  it('При ошибке добавления участника выполняется rollback', async () => {
    connection.execute
      .mockResolvedValueOnce([[mockApplication], []])
      .mockResolvedValueOnce([[], []])
      .mockResolvedValueOnce([{ affectedRows: 1 }, []])
      .mockRejectedValueOnce(
        new Error('Membership insert failed'),
      );

    const response = await request(app)
      .patch('/api/applications/22/review')
      .send(validReview);

    expect(response.status).toBe(500);
    expect(response.body.message).toBe(
      'Ошибка рассмотрения заявки',
    );

    expect(connection.beginTransaction)
      .toHaveBeenCalledTimes(1);

    expect(connection.rollback).toHaveBeenCalledTimes(1);
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalledTimes(1);
  });
});
