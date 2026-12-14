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
// Експортуємо маршрутизатор
module.exports = router;