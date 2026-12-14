// Завантажуємо змінні середовища
require('dotenv').config();

// Підключаємо необхідні модулі
const express = require('express');
const { Command } = require('commander');
const fs = require('node:fs/promises');
const path = require('node:path');

// Створюємо об'єкт для аргументів командного рядка
const program = new Command();

// Визначаємо три обов'язкові аргументи
program
    .requiredOption('-h, --host <address>', 'Адреса сервера')
    .requiredOption('-p, --port <number>', 'Порт сервера')
    .requiredOption('-d, --dir <path>', 'Директорія фотографій');

// Зчитуємо передані аргументи
program.parse(process.argv);

// Отримуємо значення аргументів
const options = program.opts();

// Перетворюємо порт на число
const port = Number(options.port);

// Перевіряємо правильність порту
if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error('Некоректний порт сервера');
    process.exit(1);
}

// Підключаємо базу даних
const db = require('./db');

// Створюємо застосунок Express
const app = express();

// Визначаємо шлях до директорії фото
const photoDir = path.resolve(options.dir);

// Функція запуску сервера
async function start() {
    // Створюємо директорію, якщо її ще немає
    await fs.mkdir(photoDir, { recursive: true });

    // Перевіряємо підключення до PostgreSQL
    await db.one('SELECT 1 AS ok');

    console.log('Підключення до PostgreSQL успішне');

    // Запускаємо сервер
    app.listen(port, options.host, () => {
        console.log(`Сервер працює на ${options.host}:${port}`);
        console.log(`Директорія фото: ${photoDir}`);
    });
}

// Запускаємо програму та обробляємо помилки запуску
start().catch(error => {
    console.error('Помилка запуску:', error.message);
    process.exit(1);
});