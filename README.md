# PhoneRecord Importer

Отдельный статический сайт для импорта архива PhoneRecord в Supabase Storage.

## Публикация

- Репозиторий: https://github.com/oriant765/PhoneRecord-Importer
- Сайт: https://oriant765.github.io/PhoneRecord-Importer/

После первого push открой **Actions** и дождись успешного workflow `Deploy PhoneRecord Importer`. Если GitHub попросит выбрать источник публикации, в Settings → Pages выбери **GitHub Actions**.

## Безопасность

- `DEVICE_API_KEY` вводится в форме и передаётся только в заголовке HTTPS-запроса.
- Ключ не записывается в файлы репозитория, localStorage или cookies.
- Supabase service-role key никогда не отправляется в браузер.
- Серверная Edge Function `phonerecord-import` проверяет ключ, вычисляет SHA-256 повторно, сопоставляет контакты и записывает файл в приватный bucket `call-recordings`.
- Архив распаковывается в браузере. В Supabase отправляются отдельные AAC-файлы, а не ZIP целиком.

## Формат архива

Ожидается структура:

```
PhoneRecord/
  <phone-digits>/
    YYYYMMDD_HHMMSS.aac
```

Импортёр проверяет дубликаты по SHA-256 и дополнительно по паре номер телефона + время записи. Номера без строки в `call_contacts` сохраняются без привязки к Telegram-пользователю.

## Часовой пояс

Время из имени файла трактуется как местное время выбранного IANA timezone. По умолчанию используется часовой пояс браузера; его можно поменять на сайте перед проверкой архива.

## Supabase

Endpoint: `https://sgwryxdurvncrqkzlyqs.supabase.co/functions/v1/phonerecord-import`

Требуется secret `DEVICE_API_KEY` и серверные переменные Supabase, доступные Edge Functions. Bucket `call-recordings` должен оставаться приватным.
