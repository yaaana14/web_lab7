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

// Експортуємо маршрутизатор
module.exports = router;