# ✒️ Actave's Fiction Advise — Сюжетная режиссура и трекеры для SillyTavern

**Actave's Fiction Advise** — расширение для SillyTavern, созданное в пару к пресету **Sunflower's Jumble** (и совместимое с любыми другими пресетами). Оно выносит трекеры истории (`Scene State`, `Character Web`, `Knowledge State`, `Chronicle`) за пределы текста сообщений и решает главную проблему ролевых с ИИ — **преждевременный выстрел из «чеховского ружья»**.

---

## ⚠️ Как правильно установить из ZIP (чтобы Таверна сразу увидела расширение!)

SillyTavern ищет файл `manifest.json` **строго на первом уровне внутри папки расширения** (без двойной вложенности папок!).

1. Открой папку твоей SillyTavern и перейди по пути:
   `SillyTavern/public/scripts/extensions/third-party/`
   *(этот путь самый надёжный — он работает для любого профиля пользователя в Таверне).*
2. Создай внутри папку **`actaves-fiction-advise`** и распакуй содержимое архива `actaves-fiction-advise.zip` прямо в неё.
3. Проверь путь к манифесту — он должен быть **ровно таким**:
   `SillyTavern/public/scripts/extensions/third-party/actaves-fiction-advise/manifest.json`
   *(а **НЕ** `.../actaves-fiction-advise/actaves-fiction-advise/manifest.json`!).*
4. Перезагрузи страницу SillyTavern в браузере (`Ctrl + F5`).

Где сразу появится **Actave's Fiction Advise**:
- ✒️ **Иконка пера** слева от поля ввода сообщения;
- 🪄 Пункт **«Actave's Fiction Advise — Сюжет и Трекеры»** в меню волшебной палочки;
- 🧩 Вкладка **Extensions** (три кубика вверху) → панель настроек **«✒️ Actave's Fiction Advise»** и список `Manage Extensions`.

---

## Макрос и Slash-команды

- `{{actave_advise}}` *(также работает алиас `{{actave_advice}}`)* — макрос для точечной вставки отфильтрованной памяти сцены, эпистемического фаервола и режиссёрского брифа внутри пресета.
- `/advise` *(или `/afa`)* — открыть/закрыть боковую панель Actave's Fiction Advise.
- `/afa-pulse` — вручную запустить обновление Архивариуса (`Pulse`).
- `/afa-director` — вручную вызвать Шоураннера (`Director`).
- `/afa-fog` — переключить «Туман войны» (`Spoiler Shield`).
