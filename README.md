# agile-sprint-retro

Практическое занятие №1. Middleware и шаблонизаторы. Ветка `pz21`.

Тема — сервис планирования спринтов и ретроспектив. Список спринтов хранится в массиве в памяти (`data/pz1Sprints.js`). База данных не нужна.

## Запуск

```bash
npm install
npm start
```

Открыть http://localhost:3000/?auth=1

Без параметра `auth=1` сервер перенаправляет на `/login`.

| Адрес | Страница |
| --- | --- |
| http://localhost:3000/?auth=1 | список спринтов |
| http://localhost:3000/item/1?auth=1 | карточка спринта |
| http://localhost:3000/add?auth=1 | форма добавления |
| http://localhost:3000/login | подсказка по входу |
| http://localhost:3000/no-such-page | страница 404 |

## Структура

- `server.js` — Express, EJS, журнал, обработка 404/500
- `middleware/pz1Logger.js` — метод, URL и время в консоль
- `middleware/pz1Auth.js` — имитация входа по `?auth=1`
- `routes/pz1Views.js` — маршруты страниц
- `data/pz1Sprints.js` — массив спринтов
- `views/` — шаблоны EJS и partials
- `public/pz1.css` — стили
