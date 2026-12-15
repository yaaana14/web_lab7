# Сервіс інвентаризації

Лабораторна робота №7.
Балабан Яна.

## Запуск

1. Встановити Docker Desktop і запустити його.
2. Клонувати репозиторій.
3. Створити .env на основі .env.sample:

```powershell
Copy-Item .env.sample .env
```

4. У файлі .env змінити DB_PASSWORD.
5. Запустити програму:

```powershell
docker compose up -d --build
```

## Вебсторінки

- Реєстрація: http://localhost:8080/register
- Пошук: http://localhost:8080/search
- Swagger UI: http://localhost:8080/docs/

## API

| Метод | Шлях | Формат запиту | Відповідь | Статуси |
|---|---|---|---|---|
| GET | /register | — | text/html | 200, 500 |
| GET | /search | — | text/html | 200, 500 |
| POST | /search | application/x-www-form-urlencoded | text/html | 200, 400, 404, 500 |
| POST | /api/items | multipart/form-data | application/json | 201, 400, 500 |
| GET | /api/items | — | application/json | 200, 500 |
| GET | /api/items/{id} | — | application/json | 200, 400, 404, 500 |
| PATCH | /api/items/{id} | application/json | application/json | 200, 400, 404, 500 |
| DELETE | /api/items/{id} | — | Без тіла | 204, 400, 404, 500 |
| GET | /api/items/{id}/photo | — | image/jpeg або image/png | 200, 400, 404, 500 |
| PUT | /api/items/{id}/photo | multipart/form-data | application/json | 200, 400, 404, 500 |

## Дані

id — додатне ціле число, створюється сервером.

name — обов'язковий рядок до 100 символів.

description — необов'язковий рядок до 2000 символів.

photoUrl — відносне посилання на фото або null.

Форма реєстрації передає inventory_name, description
та необов'язковий файл photo.

PATCH приймає name та/або description.

PUT фото приймає обов'язковий файл photo.

Форма пошуку передає id та необов'язковий
includePhoto=on.

Фото: JPEG або PNG до 5 МБ.

Успішне створення повертає 201 і заголовок Location.
Успішне видалення повертає 204 без тіла відповіді.

Усі помилки повертаються у JSON з полями code і message.
Непідтримуваний метод повертає 405 і заголовок Allow.
HEAD для GET-маршрутів обробляється Express автоматично,
без тіла відповіді.

## Збереження даних

PostgreSQL зберігає інформацію про речі.
Фотографії зберігаються в окремій директорії.

Використовуються томи db-data та photos-data.

Для зупинки:

```powershell
docker compose down
```

Не використовувати --volumes, якщо потрібно зберегти дані.

## Тестування

Імпортувати collection.json у Postman.
У налаштуваннях Postman вибрати папку проєкту
як Working directory.

Спочатку виконати запити створення речі
з фотографією та без фотографії, щоб отримати
значення itemId та noPhotoId.

Запити для перевірки 500 виконувати після
docker compose stop db, потім запускати базу
командою docker compose start db.

Тести видалення виконувати останніми.