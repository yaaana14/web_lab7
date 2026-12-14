// Підключаємо Express та модулі для роботи з файлами
const express = require('express');
const fs = require('node:fs/promises');
const path = require('node:path');

// Підключаємо базу даних
const db = require('../db');

// Підключаємо обробку помилок
const {
    ApiError,
    methodNotAllowed
} = require('../errors');

// Підключаємо перевірки вхідних даних
const {
    validateId,
    validateName,
    validateDescription,
    validateFields,
    requireType
} = require('../validation');

// Підключаємо функції роботи з фотографіями
const {
    uploadPhoto,
    savePhoto,
    removePhoto
} = require('../photos');

// Створюємо маршрутизатор Express
const router = express.Router();

// Формуємо об'єкт для JSON-відповіді
function toItem(row) {
    return {
        id: row.id,
        name: row.name,
        description: row.description,
        photoUrl: row.photo_name
            ? `/api/items/${row.id}/photo`
            : null
    };
}

// Екрануємо спеціальні символи для HTML
function escapeHtml(value) {
    const entities = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    };

    return String(value).replace(
        /[&<>"']/g,
        character => entities[character]
    );
}
// Реєстрація нової речі
router.post(
    '/api/items',

    // Перевіряємо формат запиту
    requireType('multipart/form-data'),

    // Приймаємо фотографію
    uploadPhoto,

    async (req, res) => {
        // Перевіряємо поля форми
        validateFields(
            req.body,
            ['inventory_name', 'description']
        );

        // Перевіряємо назву та опис
        const name = validateName(req.body.inventory_name);
        const description = validateDescription(
            req.body.description ?? ''
        );

        // Отримуємо директорію фотографій
        const directory = req.app.locals.photoDir;

        // Перевіряємо та зберігаємо фото
        const photo = await savePhoto(req.file, directory);

        let item;

        try {
            // Записуємо річ до PostgreSQL
            item = await db.one(
                `INSERT INTO items
                (name, description, photo_name, photo_mime)
                VALUES ($1, $2, $3, $4)
                RETURNING *`,
                [
                    name,
                    description,
                    photo?.name ?? null,
                    photo?.mime ?? null
                ]
            );
        } catch (error) {
            // При помилці БД видаляємо щойно збережене фото
            await removePhoto(directory, photo?.name);
            throw error;
        }

        // Повертаємо створену річ та її адресу
        res.status(201)
            .location(`/api/items/${item.id}`)
            .json(toItem(item));
    }
);
// Отримання переліку всіх речей
router.get('/api/items', async (req, res) => {
    // Отримуємо записи з бази
    const items = await db.any(
        'SELECT * FROM items ORDER BY id'
    );

    // Перетворюємо записи у формат API
    res.status(200).json(items.map(toItem));
});
// Отримання конкретної речі за ідентифікатором
router.get('/api/items/:id', async (req, res) => {
    // Отримуємо і перевіряємо id зі шляху
    const id = validateId(req.params.id);

    // Шукаємо річ у базі
    const item = await db.oneOrNone(
        'SELECT * FROM items WHERE id = $1',
        [id]
    );

    // Обробляємо ситуацію, коли речі немає
    if (!item) {
        throw new ApiError(
            404,
            'NOT_FOUND',
            'Річ не знайдено'
        );
    }

    // Повертаємо інформацію про річ
    res.status(200).json(toItem(item));
});
// Часткове редагування речі
router.patch(
    '/api/items/:id',

    // Перевіряємо формат JSON
    requireType('application/json'),

    // Перетворюємо JSON на JavaScript-об'єкт
    express.json(),

    async (req, res) => {
        // Перевіряємо ідентифікатор
        const id = validateId(req.params.id);

        // Дозволяємо змінювати лише назву та опис
        validateFields(req.body, ['name', 'description']);

        // Перевіряємо, чи передані дані для зміни
        if (Object.keys(req.body).length === 0) {
            throw new ApiError(
                400,
                'EMPTY_UPDATE',
                'Потрібно вказати назву або опис'
            );
        }

        // Перевіряємо передані поля
        const name = Object.hasOwn(req.body, 'name')
            ? validateName(req.body.name)
            : null;

        const description = Object.hasOwn(req.body, 'description')
            ? validateDescription(req.body.description)
            : null;

        // Оновлюємо тільки передані поля
        const item = await db.oneOrNone(
            `UPDATE items
            SET name = COALESCE($1, name),
                description = COALESCE($2, description)
            WHERE id = $3
            RETURNING *`,
            [name, description, id]
        );

        // Перевіряємо наявність речі
        if (!item) {
            throw new ApiError(
                404,
                'NOT_FOUND',
                'Річ не знайдено'
            );
        }

        res.status(200).json(toItem(item));
    }
);
// Отримання фотографії речі
router.get('/api/items/:id/photo', async (req, res) => {
    // Перевіряємо id
    const id = validateId(req.params.id);

    // Отримуємо інформацію та читаємо файл
    const result = await db.tx(async transaction => {
        // Блокуємо заміну запису на час читання
        const item = await transaction.oneOrNone(
            'SELECT * FROM items WHERE id = $1 FOR SHARE',
            [id]
        );

        // Перевіряємо наявність речі
        if (!item) {
            throw new ApiError(
                404,
                'NOT_FOUND',
                'Річ не знайдено'
            );
        }

        // Перевіряємо наявність фотографії
        if (!item.photo_name) {
            throw new ApiError(
                404,
                'PHOTO_NOT_FOUND',
                'Фото не завантажено'
            );
        }

        // Читаємо файл фотографії
        const buffer = await fs.readFile(
            path.join(
                req.app.locals.photoDir,
                item.photo_name
            )
        );

        return {
            buffer,
            mime: item.photo_mime
        };
    });

    // Вказуємо браузеру, що це зображення
    res.type(result.mime);

    // Вказуємо, що файл потрібно показати в браузері
    res.set('Content-Disposition', 'inline');

    // Не дозволяємо використовувати старе фото з кешу
    res.set('Cache-Control', 'no-store');

    // Забороняємо вгадування типу відповіді
    res.set('X-Content-Type-Options', 'nosniff');

    // Надсилаємо фотографію
    res.status(200).send(result.buffer);
});
// Заміна або додавання фотографії
router.put(
    '/api/items/:id/photo',

    // Перевіряємо формат запиту
    requireType('multipart/form-data'),

    // Приймаємо файл
    uploadPhoto,

    async (req, res) => {
        // Перевіряємо id
        const id = validateId(req.params.id);

        // У цьому запиті текстові поля не дозволені
        validateFields(req.body, []);

        // Фотографія обов'язкова
        if (!req.file) {
            throw new ApiError(
                400,
                'PHOTO_REQUIRED',
                'Потрібно передати фотографію'
            );
        }

        const directory = req.app.locals.photoDir;

        // Зберігаємо нове фото
        const photo = await savePhoto(req.file, directory);

        let result;

        try {
            // Виконуємо зміну в транзакції
            result = await db.tx(async transaction => {
                // Знаходимо і блокуємо запис
                const oldItem = await transaction.oneOrNone(
                    'SELECT * FROM items WHERE id = $1 FOR UPDATE',
                    [id]
                );

                if (!oldItem) {
                    throw new ApiError(
                        404,
                        'NOT_FOUND',
                        'Річ не знайдено'
                    );
                }

                // Записуємо дані нового файла
                const item = await transaction.one(
                    `UPDATE items
                    SET photo_name = $1, photo_mime = $2
                    WHERE id = $3
                    RETURNING *`,
                    [photo.name, photo.mime, id]
                );

                return {
                    item,
                    oldPhoto: oldItem.photo_name
                };
            });
        } catch (error) {
            // При невдалій зміні прибираємо новий файл
            await removePhoto(directory, photo.name);
            throw error;
        }

        // Після успішної заміни видаляємо старе фото
        await removePhoto(directory, result.oldPhoto);

        // Повертаємо оновлену річ
        res.status(200).json(toItem(result.item));
    }
);
// Видалення речі з обліку
router.delete('/api/items/:id', async (req, res) => {
    // Перевіряємо ідентифікатор
    const id = validateId(req.params.id);

    // Видаляємо запис і отримуємо видалені дані
    const item = await db.oneOrNone(
        'DELETE FROM items WHERE id = $1 RETURNING *',
        [id]
    );

    // Якщо запису немає
    if (!item) {
        throw new ApiError(
            404,
            'NOT_FOUND',
            'Річ не знайдено'
        );
    }

    // Видаляємо фотографію речі
    await removePhoto(
        req.app.locals.photoDir,
        item.photo_name
    );

    // Успішне видалення без тіла відповіді
    res.status(204).end();
});
// Відображення форми реєстрації речі
router.get('/register', async (req, res) => {
    // Зчитуємо HTML-файл форми
    const html = await require('node:fs/promises').readFile(
        require('node:path').join(__dirname, '..', 'forms', 'RegisterForm.html'),
        'utf8'
    );

    // Повертаємо HTML-сторінку браузеру
    res.type('html').send(html);
});
// Відображення HTML-форми пошуку
router.get('/search', async (req, res) => {
    // Читаємо файл форми
    const html = await fs.readFile(
        path.join(__dirname, '../forms/SearchForm.html'),
        'utf8'
    );

    // Надсилаємо HTML
    res.status(200).type('html').send(html);
});

// Обробка даних форми пошуку
router.post(
    '/search',

    // Перевіряємо формат запиту
    requireType('application/x-www-form-urlencoded'),

    // Перетворюємо дані форми на об'єкт
    express.urlencoded({ extended: false }),

    async (req, res) => {
        // Перевіряємо дозволені поля
        validateFields(req.body, ['id', 'includePhoto']);

        // Отримуємо id із тіла форми
        const id = validateId(req.body.id);

        // Перевіряємо значення прапорця
        if (req.body.includePhoto !== undefined &&
            req.body.includePhoto !== 'on') {

            throw new ApiError(
                400,
                'INVALID_CHECKBOX',
                'Некоректне значення прапорця'
            );
        }

        // Визначаємо, чи увімкнений прапорець
        const includePhoto = req.body.includePhoto === 'on';

        // Знаходимо річ у базі
        const item = await db.oneOrNone(
            'SELECT * FROM items WHERE id = $1',
            [id]
        );

        // Якщо річ не знайдена
        if (!item) {
            throw new ApiError(
                404,
                'NOT_FOUND',
                'Річ не знайдено'
            );
        }

        // Початково посилання на фото відсутнє
        let photoHtml = '';

        // Додаємо посилання, якщо прапорець увімкнено
        if (includePhoto) {
            photoHtml = item.photo_name
                ? `<p><a href="/api/items/${item.id}/photo">
                    Переглянути фотографію</a></p>`
                : '<p>Фото не завантажено</p>';
        }

        // Формуємо HTML-сторінку результату
        const html = `
            <!DOCTYPE html>
            <html lang="uk">
            <head>
                <meta charset="UTF-8">
                <title>Результат пошуку</title>
            </head>
            <body>
                <h2>Річ знайдено</h2>
                <p>ID: ${item.id}</p>
                <p>Назва: ${escapeHtml(item.name)}</p>
                <p>Опис: ${escapeHtml(item.description)}</p>
                ${photoHtml}
                <p><a href="/search">Повернутися до пошуку</a></p>
            </body>
            </html>
        `;

        // Повертаємо результат
        res.status(200).type('html').send(html);
    }
);
// Непідтримувані методи для відомих шляхів
router.all(
    '/register',
    methodNotAllowed('GET, HEAD')
);

router.all(
    '/search',
    methodNotAllowed('GET, HEAD, POST')
);

router.all(
    '/api/items',
    methodNotAllowed('GET, HEAD, POST')
);

router.all(
    '/api/items/:id',
    methodNotAllowed('GET, HEAD, PATCH, DELETE')
);

router.all(
    '/api/items/:id/photo',
    methodNotAllowed('GET, HEAD, PUT')
);
// Експортуємо маршрутизатор
module.exports = router;