# PhoneRecord Importer

Отдельный статический сайт для импорта архива PhoneRecord. Метаданные записей сохраняются в Production Neon, а аудиофайлы — в существующем приватном Supabase Storage.

## Публикация

- Репозиторий: https://github.com/oriant765/PhoneRecord-Importer
- Сайт: https://oriant765.github.io/PhoneRecord-Importer/

После push дождись успешного workflow `Deploy PhoneRecord Importer`. Источник GitHub Pages — **GitHub Actions**.

## Безопасность

- `PHONERECORD_IMPORT_API_KEY` вводится в форме и передаётся только в заголовке HTTPS-запроса `x-phonerecord-import-api-key`.
- Ключ не записывается в файлы репозитория, localStorage или cookies.
- Supabase service-role key и Neon connection string никогда не отправляются в браузер.
- Edge Function `phonerecord-import` проверяет API-ключ, вычисляет SHA-256 повторно, проверяет дубликаты и сопоставляет контакты.
- ZIP распаковывается в браузере. На сервер отправляются отдельные AAC-файлы, а не ZIP целиком.
- Bucket `call-recordings` остаётся приватным.

## Формат архива

Ожидается структура:

```
PhoneRecord/
  <phone-digits>/
    YYYYMMDD_HHMMSS.aac
```

Импортёр проверяет дубликаты по SHA-256 и дополнительно по паре номер телефона + время записи. Номера без строки в `call_contacts` сохраняются без привязки к Telegram-пользователю.

## Часовой пояс

Время из имени файла трактуется как местное время выбранного IANA timezone. По умолчанию используется часовой пояс браузера; его можно поменять на сайте перед проверкой.

## Production-конфигурация

- Edge Function: `https://sgwryxdurvncrqkzlyqs.supabase.co/functions/v1/phonerecord-import`
- API secret: `PHONERECORD_IMPORT_API_KEY`
- База данных: Production branch Neon `br-proud-mouse-bjaiq5ke`
- Переменная подключения: `NEON_DATABASE_URL`
- Storage: Production Supabase bucket `call-recordings`
- Storage credentials берутся из стандартных Edge Function env `SUPABASE_URL` и `SUPABASE_SERVICE_ROLE_KEY`; при необходимости поддерживаются переопределения `STORAGE_SUPABASE_URL` и `STORAGE_SUPABASE_SERVICE_ROLE_KEY`.

Не добавляй секреты в этот репозиторий или в клиентский JavaScript.
