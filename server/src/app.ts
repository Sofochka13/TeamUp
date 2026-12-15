
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

import { pool } from './config/database';
import databaseRoutes from './routes/database.routes';
import projectsRouter from './routes/projects.routes';
import applicationsRoutes from './routes/applications.routes';

dotenv.config();

const app = express();

app.use(cors({
  origin: [
    'http://localhost:5173',
    'http://localhost:5174',
  ],
}));

app.use(express.json());

app.use('/api/db', databaseRoutes);
app.use('/api/projects', projectsRouter);
app.use('/api/applications', applicationsRoutes);

// Проверка доступности сервера
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    project: 'TeamUp',
    message: 'Сервер успешно работает',
  });
});

// Проверка подключения к базе данных
app.get('/api/db/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');

    res.json({
      status: 'ok',
      database: process.env.DB_NAME || 'teamup_db',
      message: 'Подключение к базе данных успешно',
    });
  } catch (error) {
    console.error('Ошибка MySQL:', error);

    res.status(503).json({
      status: 'error',
      message: 'Не удалось подключиться к базе данных',
    });
  }
});

export default app;
