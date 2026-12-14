// Підключаємо власний клас помилки
const { ApiError } = require('./errors');

// Перевіряємо ідентифікатор речі
function validateId(value) {
    // Ідентифікатор повинен містити лише цифри
    if (typeof value !== 'string' ||
        !/^[1-9]\d*$/.test(value) ||
        Number(value) > 2147483647) {

        throw new ApiError(
            400,
            'INVALID_ID',
            'Некоректний ідентифікатор'
        );
    }

    // Перетворюємо рядок на число
    return Number(value);
}

// Перевіряємо назву
function validateName(value) {
    if (typeof value !== 'string' ||
        value.trim().length === 0 ||
        value.length > 100) {

        throw new ApiError(
            400,
            'INVALID_NAME',
            'Назва обов’язкова і має містити до 100 символів'
        );
    }

    // Видаляємо зайві пробіли
    return value.trim();
}

// Перевіряємо опис
function validateDescription(value) {
    if (typeof value !== 'string' ||
        value.length > 2000) {

        throw new ApiError(
            400,
            'INVALID_DESCRIPTION',
            'Опис має містити до 2000 символів'
        );
    }

    return value;
}

// Перевіряємо дозволені поля запиту
function validateFields(body, allowed) {
    if (!body ||
        typeof body !== 'object' ||
        Array.isArray(body)) {

        throw new ApiError(
            400,
            'INVALID_BODY',
            'Очікується об’єкт з даними'
        );
    }

    // Перебираємо назви переданих полів
    for (const field of Object.keys(body)) {
        if (!allowed.includes(field)) {
            throw new ApiError(
                400,
                'INVALID_FIELD',
                `Поле ${field} не підтримується`
            );
        }
    }
}

// Middleware для перевірки Content-Type
function requireType(type) {
    return (req, res, next) => {
        // Перевіряємо формат тіла запиту
        if (!req.is(type)) {
            return next(new ApiError(
                400,
                'INVALID_CONTENT_TYPE',
                `Очікується ${type}`
            ));
        }

        next();
    };
}

// Експортуємо функції
module.exports = {
    validateId,
    validateName,
    validateDescription,
    validateFields,
    requireType
};