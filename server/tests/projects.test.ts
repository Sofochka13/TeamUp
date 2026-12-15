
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

const mockProject = {
  project_id: 2,
  project_code: 'TU-002',
  title: 'EcoTrack',
  description: 'Мобильное приложение',
  status: 'open',
  deadline: '2027-04-20',
  owner_id: 2,
  owner_name: 'Мария Петрова',
  available_seats: 3,
};

describe('Тестирование каталога проектов TeamUp', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('Получение списка проектов', async () => {
    vi.mocked(pool.query).mockResolvedValueOnce(
      [[mockProject], []] as any,
    );

    const response = await request(app)
      .get('/api/projects');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(response.body.count).toBe(1);
    expect(response.body.data[0].title).toBe('EcoTrack');
  });

  it('Поиск проекта по названию', async () => {
    vi.mocked(pool.query).mockResolvedValueOnce(
      [[mockProject], []] as any,
    );

    const response = await request(app)
      .get('/api/projects')
      .query({ search: 'EcoTrack' });

    expect(response.status).toBe(200);
    expect(response.body.count).toBe(1);

    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining('p.title LIKE ?'),
      ['%EcoTrack%', '%EcoTrack%'],
    );
  });

  it('Фильтрация проектов по статусу', async () => {
    vi.mocked(pool.query).mockResolvedValueOnce(
      [[mockProject], []] as any,
    );

    const response = await request(app)
      .get('/api/projects')
      .query({ status: 'open' });

    expect(response.status).toBe(200);
    expect(response.body.data[0].status).toBe('open');

    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining('p.status = ?'),
      ['open'],
    );
  });

  it('Фильтрация проектов по роли', async () => {
    vi.mocked(pool.query).mockResolvedValueOnce(
      [[mockProject], []] as any,
    );

    const response = await request(app)
      .get('/api/projects')
      .query({ role: 'Mobile Developer' });

    expect(response.status).toBe(200);

    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining('r.role_name LIKE ?'),
      ['%Mobile Developer%'],
    );

    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining(
        'pr.seats_filled < pr.seats_total',
      ),
      ['%Mobile Developer%'],
    );
  });

  it('Фильтрация проектов по тегу', async () => {
    vi.mocked(pool.query).mockResolvedValueOnce(
      [[mockProject], []] as any,
    );

    const response = await request(app)
      .get('/api/projects')
      .query({ tag: 'Mobile Apps' });

    expect(response.status).toBe(200);

    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining('t.tag_name LIKE ?'),
      ['%Mobile Apps%'],
    );
  });

  it('Некорректный статус проекта возвращает HTTP 400', async () => {
    const response = await request(app)
      .get('/api/projects')
      .query({ status: 'invalid' });

    expect(response.status).toBe(400);
    expect(response.body.status).toBe('error');
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('Отсутствие результатов поиска', async () => {
    vi.mocked(pool.query).mockResolvedValueOnce(
      [[], []] as any,
    );

    const response = await request(app)
      .get('/api/projects')
      .query({ search: 'UnknownProject' });

    expect(response.status).toBe(200);
    expect(response.body.count).toBe(0);
    expect(response.body.data).toEqual([]);
  });

  it('Получение подробной информации о проекте', async () => {
    const mockRoles = [
      {
        project_role_id: 4,
        role_id: 3,
        role_name: 'Mobile Developer',
        seats_total: 2,
        seats_filled: 0,
        available_seats: 2,
      },
    ];

    const mockTags = [
      {
        tag_id: 1,
        tag_name: 'Mobile Apps',
      },
    ];

    vi.mocked(pool.query)
      .mockResolvedValueOnce([[mockProject], []] as any)
      .mockResolvedValueOnce([mockRoles, []] as any)
      .mockResolvedValueOnce([mockTags, []] as any);

    const response = await request(app)
      .get('/api/projects/2');

    expect(response.status).toBe(200);
    expect(response.body.data.project.title).toBe('EcoTrack');
    expect(response.body.data.roles).toEqual(mockRoles);
    expect(response.body.data.tags).toEqual(mockTags);
    expect(pool.query).toHaveBeenCalledTimes(3);
  });

  it('Некорректный идентификатор проекта', async () => {
    const response = await request(app)
      .get('/api/projects/abc');

    expect(response.status).toBe(400);
    expect(response.body.status).toBe('error');
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('Отрицательный идентификатор проекта', async () => {
    const response = await request(app)
      .get('/api/projects/-1');

    expect(response.status).toBe(400);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('Несуществующий проект возвращает HTTP 404', async () => {
    vi.mocked(pool.query).mockResolvedValueOnce(
      [[], []] as any,
    );

    const response = await request(app)
      .get('/api/projects/99999');

    expect(response.status).toBe(404);
    expect(response.body.status).toBe('error');
  });

  it('Получение справочника ролей', async () => {
    const roles = [
      {
        role_id: 1,
        role_name: 'Backend Developer',
        description: 'Серверная разработка',
      },
    ];

    vi.mocked(pool.query).mockResolvedValueOnce(
      [roles, []] as any,
    );

    const response = await request(app)
      .get('/api/projects/roles');

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual(roles);
  });

  it('Получение справочника тегов', async () => {
    const tags = [
      {
        tag_id: 1,
        tag_name: 'Education',
      },
    ];

    vi.mocked(pool.query).mockResolvedValueOnce(
      [tags, []] as any,
    );

    const response = await request(app)
      .get('/api/projects/tags');

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual(tags);
  });
});
