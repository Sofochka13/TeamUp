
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

describe('Проверка работоспособности сервера TeamUp', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('Сервер доступен и возвращает HTTP 200', async () => {
    const response = await request(app)
      .get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(response.body.project).toBe('TeamUp');
  });

  it('Подключение к MySQL успешно', async () => {
    vi.mocked(pool.query).mockResolvedValueOnce(
      [[{ result: 1 }], []] as any,
    );

    const response = await request(app)
      .get('/api/db/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(pool.query).toHaveBeenCalledWith('SELECT 1');
  });

  it('Ошибка подключения к MySQL возвращает HTTP 503', async () => {
    vi.mocked(pool.query).mockRejectedValueOnce(
      new Error('Database connection failed'),
    );

    const response = await request(app)
      .get('/api/db/health');

    expect(response.status).toBe(503);
    expect(response.body.status).toBe('error');
  });

  it('Несуществующий маршрут возвращает HTTP 404', async () => {
    const response = await request(app)
      .get('/api/nonexistent');

    expect(response.status).toBe(404);
  });
});
