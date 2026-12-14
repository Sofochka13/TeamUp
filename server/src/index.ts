import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors({
  origin: [
    'http://localhost:5173',
    'http://localhost:5174'
  ]
}));

app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    project: 'TeamUp',
    message: 'Сервер успешно работает'
  });
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(
    `TeamUp API: http://localhost:${PORT}`
  );
});