// Підключаємо необхідні модулі
const multer = require('multer');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { ApiError } = require('./errors');

// Налаштовуємо Multer для приймання одного файлу
const upload = multer({
    // Тимчасово зберігаємо отриманий файл у пам'яті
    storage: multer.memoryStorage(),

    // Обмежуємо розмір та кількість файлів
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1,
        fields: 2
    }
}).single('photo');

// Middleware завантаження фотографії
function uploadPhoto(req, res, next) {
    upload(req, res, error => {
        // Помилки завантаження повертаємо як 400
        if (error) {
            return next(new ApiError(
                400,
                'INVALID_UPLOAD',
                'Некоректний файл або перевищено ліміт 5 МБ'
            ));
        }

        next();
    });
}

// Зберігаємо фотографію на диску
async function savePhoto(file, directory) {
    // Фото може бути відсутнім при реєстрації
    if (!file) {
        return null;
    }

    // Підключаємо бібліотеку визначення типу файлу
    const { fileTypeFromBuffer } = await import('file-type');

    let type;

    try {
        // Визначаємо формат за вмістом файлу
        type = await fileTypeFromBuffer(file.buffer);
    } catch {
        throw new ApiError(
            400,
            'INVALID_PHOTO',
            'Некоректний файл фотографії'
        );
    }

    // Дозволяємо тільки JPEG та PNG
    if (!type ||
        !['image/jpeg', 'image/png'].includes(type.mime)) {

        throw new ApiError(
            400,
            'INVALID_PHOTO',
            'Дозволено лише JPEG та PNG'
        );
    }

    // Генеруємо унікальне ім'я файлу
    const fileName = `${randomUUID()}.${type.ext}`;

    // Формуємо шлях до файлу
    const filePath = path.join(directory, fileName);

    // Зберігаємо фотографію
    await fs.writeFile(filePath, file.buffer, { flag: 'wx' });

    // Повертаємо ім'я та тип файлу
    return {
        name: fileName,
        mime: type.mime
    };
}

// Видаляємо фотографію з диска
async function removePhoto(directory, fileName) {
    // Якщо фотографії не було, нічого не видаляємо
    if (!fileName) {
        return;
    }

    try {
        await fs.unlink(path.join(directory, fileName));
    } catch (error) {
        // Відсутній файл уже не потрібно видаляти
        if (error.code !== 'ENOENT') {
            console.error('Помилка видалення фото:', error.message);
        }
    }
}

// Експортуємо функції
module.exports = {
    uploadPhoto,
    savePhoto,
    removePhoto
};