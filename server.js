// Завантажуємо налаштування
require('dotenv').config();

// Підключаємо модулі
const express = require('express');
const { Command } = require('commander');
const fs = require('node:fs/promises');
const path = require('node:path');
const YAML = require('yaml');
const swaggerUi = require('swagger-ui-express');

// Налаштовуємо обов'язкові аргументи
const program = new Command();

program
    .requiredOption('-H, --host <address>', 'Адреса сервера')
    .requiredOption('-p, --port <number>', 'Порт сервера')
    .requiredOption('-d, --dir <path>', 'Директорія фотографій');

program.parse(process.argv);

// Отримуємо аргументи
const options = program.opts();
const port = Number(options.port);

// Перевіряємо номер порту
if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error('Некоректний порт сервера');
    process.exit(1);
}

// Підключаємо базу та маршрути
const db = require('./db');
const inventory = require('./routes/inventory');

// Підключаємо обробники помилок
const {
    notFound,
    errorHandler,
    methodNotAllowed
} = require('./errors');

// Створюємо Express-застосунок
const app = express();

// Вимикаємо автоматичні ETag для відповідей API
app.disable('etag');

// Зберігаємо шлях до директорії фотографій
app.locals.photoDir = path.resolve(options.dir);

// Middleware логування запитів
app.use((req, res, next) => {
    const start = Date.now();

    res.on('finish', () => {
        console.log(
            req.method,
            req.originalUrl,
            res.statusCode,
            `${Date.now() - start}ms`
        );
    });

    next();
});

// Підключаємо маршрути інвентаризації
app.use(inventory);

// Middleware невідомих шляхів і помилок
// будуть підключені після Swagger під час запуску

// Функція запуску
async function start() {
    // Створюємо директорію фотографій
    await fs.mkdir(app.locals.photoDir, { recursive: true });

    // Перевіряємо підключення до бази
    await db.one('SELECT 1 AS ok');
    console.log('Підключення до PostgreSQL успішне');

    // Зчитуємо специфікацію OpenAPI
    const yamlText = await fs.readFile(
        path.join(__dirname, 'openapi.yaml'),
        'utf8'
    );

    const spec = YAML.parse(yamlText);

    // Підключаємо Swagger UI
    app.use('/docs', (req, res, next) => {
        if (!['GET', 'HEAD'].includes(req.method)) {
            return methodNotAllowed('GET, HEAD')(req, res, next);
        }

        next();
    }, swaggerUi.serve, swaggerUi.setup(spec));

    // Обробляємо невідомі маршрути
    app.use(notFound);

    // Обробляємо помилки
    app.use(errorHandler);

    // Запускаємо HTTP-сервер
    app.listen(port, options.host, () => {
        console.log(`Сервер працює на ${options.host}:${port}`);
        console.log(`Директорія фото: ${app.locals.photoDir}`);
    });
}

// Запускаємо програму
start().catch(error => {
    console.error('Помилка запуску:', error.message);
    process.exit(1);
});