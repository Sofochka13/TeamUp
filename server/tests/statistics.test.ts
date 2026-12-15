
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

const mockStats = {
  users: 15,
  projects: 12,
  project_roles: 25,
  applications: 22,
  memberships: 9,
  roles: 10,
};

describe('Тестирование статистики TeamUp', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  // 1. Успешное получение статистики
  it('Получение статистики возвращает HTTP 200', async () => {
    vi.mocked(pool.query).mockResolvedValueOnce(
      [[mockStats], []] as any,
    );

    const response = await request(app)
      .get('/api/db/stats');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(response.body.data).toEqual([mockStats]);
  });

  // 2. Проверка структуры статистики
  it('Статистика содержит все необходимые показатели', async () => {
    vi.mocked(pool.query).mockResolvedValueOnce(
      [[mockStats], []] as any,
    );

    const response = await request(app)
      .get('/api/db/stats');

    expect(response.status).toBe(200);

    const stats = response.body.data[0];

    expect(stats.users).toBe(15);
    expect(stats.projects).toBe(12);
    expect(stats.project_roles).toBe(25);
    expect(stats.applications).toBe(22);
    expect(stats.memberships).toBe(9);
    expect(stats.roles).toBe(10);
  });

  // 3. Проверка формирования SQL-запроса
  it('SQL-запрос подсчитывает записи во всех таблицах', async () => {
    vi.mocked(pool.query).mockResolvedValueOnce(
      [[mockStats], []] as any,
    );

    const response = await request(app)
      .get('/api/db/stats');

    expect(response.status).toBe(200);

    const tables = [
      'users',
      'projects',
      'project_roles',
      'applications',
      'memberships',
      'roles',
    ];

    for (const table of tables) {
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining(
          `SELECT COUNT(*) FROM ${table})`,
        ),
      );
    }

    expect(pool.query).toHaveBeenCalledTimes(1);
  });

  // 4. Статистика пустой базы данных
  it('Корректная обработка нулевых показателей', async () => {
    const emptyStats = {
      users: 0,
      projects: 0,
      project_roles: 0,
      applications: 0,
      memberships: 0,
      roles: 0,
    };

    vi.mocked(pool.query).mockResolvedValueOnce(
      [[emptyStats], []] as any,
    );

    const response = await request(app)
      .get('/api/db/stats');

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([emptyStats]);
  });

  // 5. Ошибка получения статистики
  it('Ошибка получения статистики возвращает HTTP 500', async () => {
    vi.mocked(pool.query).mockRejectedValueOnce(
      new Error('Statistics query failed'),
    );

    const response = await request(app)
      .get('/api/db/stats');

    expect(response.status).toBe(500);
    expect(response.body.status).toBe('error');
    expect(response.body.message).toBe(
      'Не удалось получить данные',
    );
  });
});
