# кесе: интернет-магазин чайной лавки

Учебный fullstack-проект: сайт чайной лавки из Алматы и REST API к нему. Каталог, страница товара и корзина получают данные с сервера, заказ сохраняется в базу данных.

- Сайт: https://mrlayncher.github.io/kese-shop/
- API: https://kese-tea-api.onrender.com/api/products

Сервер работает на бесплатном тарифе Render и засыпает после 15 минут без запросов. Первый запрос после простоя занимает до минуты, на это время сайт показывает индикатор загрузки.

## Структура

```
kese-shop/
├── index.html          главная, блок «Новая партия» грузится с сервера
├── catalog.html        каталог с фильтрами и сортировкой
├── product.html        страница товара, product.html?id=1
├── cart.html           корзина и оформление заказа
├── css/style.css       стили и адаптив
├── js/api.js           запросы к API через fetch
├── js/main.js          отрисовка страниц, корзина, загрузка и уведомления
├── images/             логотип и иллюстрации
├── api/                сервер на Node.js и Express
│   ├── src/server.js       настройка Express и CORS
│   ├── src/db.js           подключение к SQLite
│   ├── src/schema.sql      схема базы данных
│   ├── src/seed.js         начальные данные
│   ├── src/routes/         маршруты categories, products, orders
│   ├── .env.example        пример настроек
│   └── requests.http       примеры запросов для Visual Studio
└── render.yaml         настройки развертывания API на Render
```

## API

Базовый адрес: `https://kese-tea-api.onrender.com/api`

| Метод | Адрес | Что делает | Ключ |
|---|---|---|---|
| GET | `/categories` | список категорий с числом товаров | нет |
| GET | `/categories/:id` | одна категория | нет |
| GET | `/products` | список товаров, фильтр `?category=oolong` | нет |
| GET | `/products/:id` | один товар | нет |
| POST | `/products` | добавить товар | да |
| DELETE | `/products/:id` | удалить товар | да |
| GET | `/orders` | список заказов с суммой | нет |
| GET | `/orders/:id` | заказ с позициями | нет |
| POST | `/orders` | оформить заказ | нет |
| DELETE | `/orders/:id` | удалить заказ | да |

Ключ передается в заголовке `X-Api-Key`. Ответы приходят в JSON, ошибки в виде `{ "error": "..." }` с кодами 400, 401, 404 и 409.

Пример тела запроса `POST /orders`:

```json
{
  "customerName": "Айгерим",
  "phone": "+7 (701) 123-45-67",
  "delivery": "courier",
  "address": "Алматы, ул. Абая 10, кв. 5",
  "items": [{ "productId": 1, "quantity": 2 }]
}
```

## Локальный запуск

Нужен Node.js 22.13 или новее.

```
cd api
npm install
copy .env.example .env
npm run seed
npm start
```

Сервер запустится на `http://localhost:3000`. Сайт откройте через Live Server по адресу `http://127.0.0.1:5500`: с этого адреса API принимает запросы.

## Развертывание

- Сайт публикуется через GitHub Pages из ветки `master`, папка `/`.
- API разворачивается на Render по файлу `render.yaml`. Ключ `API_KEY` Render генерирует сам, в `CORS_ORIGINS` указан адрес сайта на GitHub Pages. При каждом запуске сервер заново заполняет базу начальными данными.

## Технологии

HTML, CSS, JavaScript (Fetch API, async/await), Node.js, Express 5, SQLite (`node:sqlite`).
