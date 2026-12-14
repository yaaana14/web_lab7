// Власний клас для помилок API
class ApiError extends Error {
    constructor(status, code, message) {
        super(message);
        this.status = status;
        this.code = code;
    }
}

// Створюємо обробник непідтримуваного HTTP-методу
function methodNotAllowed(methods) {
    return (req, res, next) => {
        // Повідомляємо клієнту, які методи дозволені
        res.set('Allow', methods);

        // Передаємо помилку загальному обробнику
        next(new ApiError(
            405,
            'METHOD_NOT_ALLOWED',
            'HTTP-метод не підтримується'
        ));
    };
}

// Обробник невідомих маршрутів
function notFound(req, res, next) {
    next(new ApiError(
        404,
        'NOT_FOUND',
        'Маршрут не знайдено'
    ));
}

// Централізований middleware для помилок
function errorHandler(err, req, res, next) {
    // Якщо відповідь уже почала надсилатися
    if (res.headersSent) {
        return next(err);
    }

    // Обробляємо власні помилки API
    if (err instanceof ApiError) {
        return res.status(err.status).json({
            code: err.code,
            message: err.message
        });
    }

    // Обробляємо некоректний JSON та інші помилки тіла
    if ([400, 413, 415].includes(err.status)) {
        return res.status(400).json({
            code: 'INVALID_BODY',
            message: 'Некоректне тіло запиту'
        });
    }

    // Записуємо інформацію про помилку в журнал сервера
    console.error(err.message);

    // Не показуємо клієнту технічні подробиці
    res.status(500).json({
        code: 'INTERNAL_ERROR',
        message: 'Внутрішня помилка сервера'
    });
}

// Експортуємо необхідні функції
module.exports = {
    ApiError,
    methodNotAllowed,
    notFound,
    errorHandler
};