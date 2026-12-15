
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

const validApplication = {
  project_role_id: 4,
  applicant_id: 1,
  message: 'Хочу участвовать в разработке проекта',
};

const mockUser = {
  user_id: 1,
};

const mockRole = {
  project_role_id: 4,
  project_id: 2,
  seats_total: 2,
  seats_filled: 0,
  owner_id: 2,
  title: 'EcoTrack',
  project_status: 'open',
  role_name: 'Mobile Developer',
};

describe('Тестирование отправки заявок TeamUp', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  // 1. Успешная отправка заявки
  it('Успешное создание заявки возвращает HTTP 201', async () => {
    vi.mocked(pool.execute)
      .mockResolvedValueOnce([[mockUser], []] as any)
      .mockResolvedValueOnce([[mockRole], []] as any)
      .mockResolvedValueOnce([[], []] as any)
      .mockResolvedValueOnce([[], []] as any)
      .mockResolvedValueOnce([{ insertId: 100 }, []] as any);

    const response = await request(app)
      .post('/api/applications')
      .send(validApplication);

    expect(response.status).toBe(201);
    expect(response.body.status).toBe('ok');
    expect(response.body.data.application_id).toBe(100);
    expect(response.body.data.status).toBe('pending');

    expect(pool.execute).toHaveBeenLastCalledWith(
      expect.stringContaining('INSERT INTO applications'),
      [
        validApplication.project_role_id,
        validApplication.applicant_id,
        validApplication.message,
      ],
    );
  });

  // 2. Отсутствие обязательных полей
  it('Пустая заявка возвращает HTTP 400', async () => {
    const response = await request(app)
      .post('/api/applications')
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.status).toBe('error');
    expect(pool.execute).not.toHaveBeenCalled();
  });

  // 3. Некорректный идентификатор пользователя
  it('Отрицательный ID пользователя запрещён', async () => {
    const response = await request(app)
      .post('/api/applications')
      .send({
        ...validApplication,
        applicant_id: -1,
      });

    expect(response.status).toBe(400);
    expect(pool.execute).not.toHaveBeenCalled();
  });

  // 4. Некорректный идентификатор роли
  it('Строковый идентификатор роли запрещён', async () => {
    const response = await request(app)
      .post('/api/applications')
      .send({
        ...validApplication,
        project_role_id: 'abc',
      });

    expect(response.status).toBe(400);
    expect(pool.execute).not.toHaveBeenCalled();
  });

  // 5. Слишком длинное сообщение
  it('Сообщение длиннее 2000 символов запрещено', async () => {
    const response = await request(app)
      .post('/api/applications')
      .send({
        ...validApplication,
        message: 'A'.repeat(2001),
      });

    expect(response.status).toBe(400);
    expect(pool.execute).not.toHaveBeenCalled();
  });

  // 6. Некорректный тип сообщения
  it('Числовое сообщение запрещено', async () => {
    const response = await request(app)
      .post('/api/applications')
      .send({
        ...validApplication,
        message: 12345,
      });

    expect(response.status).toBe(400);
    expect(pool.execute).not.toHaveBeenCalled();
  });

  // 7. Несуществующий пользователь
  it('Несуществующий пользователь возвращает HTTP 404', async () => {
    vi.mocked(pool.execute)
      .mockResolvedValueOnce([[], []] as any);

    const response = await request(app)
      .post('/api/applications')
      .send(validApplication);

    expect(response.status).toBe(404);
    expect(response.body.message).toBe('Пользователь не найден');
    expect(pool.execute).toHaveBeenCalledTimes(1);
  });

  // 8. Несуществующая роль
  it('Несуществующая проектная роль возвращает HTTP 404', async () => {
    vi.mocked(pool.execute)
      .mockResolvedValueOnce([[mockUser], []] as any)
      .mockResolvedValueOnce([[], []] as any);

    const response = await request(app)
      .post('/api/applications')
      .send(validApplication);

    expect(response.status).toBe(404);
    expect(response.body.message).toBe(
      'Проектная роль не найдена',
    );
    expect(pool.execute).toHaveBeenCalledTimes(2);
  });

  // 9. Закрытый проект
  it('Запрещена отправка заявки в закрытый проект', async () => {
    vi.mocked(pool.execute)
      .mockResolvedValueOnce([[mockUser], []] as any)
      .mockResolvedValueOnce(
        [[{ ...mockRole, project_status: 'closed' }], []] as any,
      );

    const response = await request(app)
      .post('/api/applications')
      .send(validApplication);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(
      'Проект не принимает заявки',
    );
    expect(pool.execute).toHaveBeenCalledTimes(2);
  });

  // 10. Собственный проект
  it('Запрещена отправка заявки на собственный проект', async () => {
    vi.mocked(pool.execute)
      .mockResolvedValueOnce([[mockUser], []] as any)
      .mockResolvedValueOnce(
        [[{ ...mockRole, owner_id: 1 }], []] as any,
      );

    const response = await request(app)
      .post('/api/applications')
      .send(validApplication);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(
      'Нельзя подать заявку на собственный проект',
    );
    expect(pool.execute).toHaveBeenCalledTimes(2);
  });

  // 11. Отсутствие свободных мест
  it('Запрещена отправка заявки при отсутствии мест', async () => {
    vi.mocked(pool.execute)
      .mockResolvedValueOnce([[mockUser], []] as any)
      .mockResolvedValueOnce(
        [[{ ...mockRole, seats_filled: 2 }], []] as any,
      );

    const response = await request(app)
      .post('/api/applications')
      .send(validApplication);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(
      'На выбранную роль нет свободных мест',
    );
    expect(pool.execute).toHaveBeenCalledTimes(2);
  });

  // 12. Повторная заявка
  it('Повторная заявка на ту же роль запрещена', async () => {
    vi.mocked(pool.execute)
      .mockResolvedValueOnce([[mockUser], []] as any)
      .mockResolvedValueOnce([[mockRole], []] as any)
      .mockResolvedValueOnce(
        [[{ application_id: 23, status: 'pending' }], []] as any,
      );

    const response = await request(app)
      .post('/api/applications')
      .send(validApplication);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(
      'Вы уже подавали заявку на эту роль',
    );
    expect(pool.execute).toHaveBeenCalledTimes(3);
  });

  // 13. Пользователь уже состоит в команде
  it('Участник проекта не может повторно вступить в команду', async () => {
    vi.mocked(pool.execute)
      .mockResolvedValueOnce([[mockUser], []] as any)
      .mockResolvedValueOnce([[mockRole], []] as any)
      .mockResolvedValueOnce([[], []] as any)
      .mockResolvedValueOnce(
        [[{ membership_id: 1 }], []] as any,
      );

    const response = await request(app)
      .post('/api/applications')
      .send(validApplication);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(
      'Вы уже являетесь участником этого проекта',
    );
    expect(pool.execute).toHaveBeenCalledTimes(4);
  });

  // 14. Заявка без сопроводительного сообщения
  it('Допускается заявка без сообщения', async () => {
    vi.mocked(pool.execute)
      .mockResolvedValueOnce([[mockUser], []] as any)
      .mockResolvedValueOnce([[mockRole], []] as any)
      .mockResolvedValueOnce([[], []] as any)
      .mockResolvedValueOnce([[], []] as any)
      .mockResolvedValueOnce([{ insertId: 101 }, []] as any);

    const response = await request(app)
      .post('/api/applications')
      .send({
        project_role_id: 4,
        applicant_id: 1,
      });

    expect(response.status).toBe(201);

    expect(pool.execute).toHaveBeenLastCalledWith(
      expect.stringContaining('INSERT INTO applications'),
      [4, 1, null],
    );
  });

  // 15. Ошибка базы данных
  it('Ошибка базы данных возвращает HTTP 500', async () => {
    vi.mocked(pool.execute).mockRejectedValueOnce(
      new Error('Database error'),
    );

    const response = await request(app)
      .post('/api/applications')
      .send(validApplication);

    expect(response.status).toBe(500);
    expect(response.body.status).toBe('error');
  });
});
