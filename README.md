# Дневник мыслей — CBT Mini App

Мини-приложение для записей в духе когнитивно-поведенческой терапии.
Работает как **Telegram Mini App** и как обычный сайт на GitHub Pages.

## Что умеет

1. **Быстрый захват мысли**: мысль → эмоция → интенсивность 0–10.
   Опционально: ситуация/триггер и телесные ощущения.
2. **«Проработать мысль»** (раскрывается по желанию): когнитивное искажение (10 по Бёрнсу с примерами ⓘ),
   рациональный ответ, вера в мысль 0–100 %, переоценка интенсивности и веры после.
3. **AI-подсказки (опционально, BYOK)**: в настройках включается DeepSeek, вводится свой API-ключ.
   Кнопка «✨ Подсказать» предлагает 2–3 варианта-подсказки; ассистент не пишет ответ за вас.

## Стек

Vite + React + TypeScript, без тяжёлых UI-библиотек. Цвета берутся из темы Telegram (`--tg-theme-*`),
с fallback для светлой/тёмной темы браузера.

## Хранение данных

- **Внутри Telegram**: записи и настройки — в `Telegram.WebApp.CloudStorage` (облако, per-user),
  API-ключ — в `SecureStorage` (если доступен), иначе в облаке/устройстве.
- **В обычном браузере**: `localStorage` (демо-режим).
- Ключи: `cbt_entry_<id>`, `cbt_settings`, `cbt_apikey`.

## Локальный запуск

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # сборка в dist/
npm run preview  # предпросмотр сборки
```

> В PowerShell, если `npm` блокируется политикой запуска скриптов, используйте `npm.cmd`.

> ⚠️ **Не открывайте `dist/index.html` двойным кликом** (протокол `file://`): браузер заблокирует
> ES-модуль и CSS по CORS (`origin 'null'`) — страница будет пустой и белой. Для локальной
> проверки сборки используйте `npm run preview` (или `npm run dev`), а в проде — HTTPS-адрес сайта.

## Деплой на GitHub Pages

Workflow `.github/workflows/deploy.yml` собирает и публикует `dist/` при пуше в `main`.

1. Запушьте репозиторий на GitHub.
2. Settings → Pages → Source: **GitHub Actions**.
3. После пуша сайт будет доступен по адресу `https://<user>.github.io/CBT/`
   (relative `base: './'` в `vite.config.ts` делает сборку независимой от под-пути).

## Подключение как Telegram Mini App

1. Создайте бота в @BotFather.
2. `/newapp` (или Bot Settings → Mini Apps) → укажите URL `https://<user>.github.io/CBT/`.
3. Откройте Mini App из бота.

## AI-слой (DeepSeek)

- По умолчанию **выключен**. Включается в Настройках (⚙︎) → «Включить AI-подсказки».
- Нужен собственный API-ключ DeepSeek (BYOK). Ключ хранится только на устройстве пользователя.
- Запрос идёт напрямую из браузера на `https://api.deepseek.com/chat/completions`
  (модель `deepseek-chat`).

> **CORS проверен**: preflight-запрос `OPTIONS /chat/completions` возвращает
> `access-control-allow-origin` (эхо Origin), `allow-methods: POST` и
> `allow-headers: authorization, content-type` — браузерные вызовы DeepSeek работают
> напрямую, прокси не нужен. Если в будущем политика изменится, поднимите тонкий прокси
> (например, Cloudflare Worker) и замените `ENDPOINT` в `src/lib/ai.ts` — логика BYOK
> при этом не меняется.

## Структура

```
src/
  main.tsx, App.tsx, theme.css, types.ts, constants.ts
  lib/       telegram.ts, storage.ts, ai.ts
  components/EntryForm, EmotionPicker, IntensityScale,
             DistortionPicker, AiHintButton, EntryList, Settings
```
