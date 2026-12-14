// Завантажуємо налаштування з файлу .env
require('dotenv').config();

// Підключаємо бібліотеку pg-promise
const pgp = require('pg-promise')();

// Створюємо підключення до PostgreSQL
const db = pgp({
    host: process.env.DB_HOST,            // Адреса бази
    port: Number(process.env.DB_PORT),    // Порт бази
    database: process.env.DB_NAME,        // Назва бази
    user: process.env.DB_USER,            // Користувач
    password: process.env.DB_PASSWORD,
    connectionTimeoutMillis: 3000    
});

// Експортуємо підключення
module.exports = db;