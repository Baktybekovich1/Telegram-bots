require('dotenv').config();
const { Telegraf } = require('telegraf');
const axios = require('axios');
const cron = require('node-cron');

const BOT_TOKEN = process.env.BOT_TOKEN;
const USER_ID = process.env.USER_ID;
const MONITOR_URL = process.env.MONITOR_URL || 'https://finlogs.org/';
const CHECK_INTERVAL = process.env.CHECK_INTERVAL || '*/10 * * * *'; // Каждые 10 минут

if (!BOT_TOKEN) {
  console.error('Ошибка: BOT_TOKEN не указан в .env файле');
  process.exit(1);
}

const bot = new Telegraf(BOT_TOKEN);

// Команда /start поможет пользователю узнать свой ID
bot.start((ctx) => {
  const userId = ctx.from.id;
  ctx.reply(`Привет! Твой Telegram ID: ${userId}\nДобавь его в файл .env как USER_ID, чтобы получать уведомления.`);
});

// Функция для проверки сайта
async function checkWebsite() {
  console.log(`[${new Date().toLocaleString()}] Проверка ${MONITOR_URL}...`);
  try {
    const response = await axios.get(MONITOR_URL, { timeout: 10000 });
    
    if (response.status !== 200) {
      throw new Error(`Статус ответа: ${response.status}`);
    }
    
    console.log(`[${new Date().toLocaleString()}] Сайт доступен (200 OK)`);
  } catch (error) {
    const errorMessage = error.message || error.code || 'Неизвестная ошибка';
    console.error(`[${new Date().toLocaleString()}] ОШИБКА: ${errorMessage}`);
    
    if (USER_ID) {
      try {
        await bot.telegram.sendMessage(
          USER_ID, 
          `🚨 ВНИМАНИЕ! Сайт ${MONITOR_URL} может быть недоступен.\n Ошибка: ${errorMessage}`
        );
      } catch (tgError) {
        console.error('Ошибка отправки сообщения в Telegram:', tgError.message);
      }
    } else {
      console.warn('USER_ID не настроен. Оповещение не отправлено.');
    }
  }
}

// Настройка планировщика (cron)
cron.schedule(CHECK_INTERVAL, () => {
  checkWebsite();
});

// Запуск бота
bot.launch().then(() => {
  console.log('Бот запущен и ожидает сообщений...');
  console.log(`Мониторинг настроен на: ${MONITOR_URL}`);
  console.log(`Интервал проверки (cron): ${CHECK_INTERVAL}`);
}).catch((err) => {
  console.error('Ошибка при запуске бота:', err);
});

// Остановка бота при завершении процесса
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
