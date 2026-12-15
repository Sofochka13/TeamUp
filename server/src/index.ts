
import dotenv from 'dotenv';
import app from './app';
import { testDatabaseConnection } from './config/database';

dotenv.config();

const PORT = Number(process.env.PORT || 3001);

async function startServer() {
  try {
    await testDatabaseConnection();

    app.listen(PORT, () => {
      console.log(`Сервер TeamUp запущен на порту ${PORT}`);
    });
  } catch (error) {
    console.error('Ошибка запуска сервера:', error);
    process.exit(1);
  }
}

startServer();
