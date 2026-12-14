# Свадебное приглашение с RSVP: план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Статическая страница-приглашение, где гость выбирает свою пару из списка и отвечает за каждого человека (придёт / не придёт, блюдо), а ответы пишутся в Google Таблицу.

**Architecture:** Статика (HTML/CSS/JS без сборки) на GitHub Pages. Бэкенд - Google Apps Script, опубликованный как веб-приложение, привязанный к Google Таблице с вкладками «Гости» и «Ответы». Страница при загрузке берёт список пар (GET), отправляет ответ (POST, `text/plain` с JSON, чтобы обойти CORS preflight). Скрипт под `LockService` повторно проверяет, что пара существует и ещё не отвечала.

**Tech Stack:** HTML, CSS, vanilla JS; Google Apps Script; Node.js (`node --test`) для тестов чистой логики скрипта; git + gh для публикации.

**Spec:** согласован в чате 2026-12-14 (отдельного файла нет). Ключевое: одна общая ссылка; список пар из таблицы; ответившие пары видны, но недоступны; ответ отдельно на каждого человека; блюда: мясо / курица / рыба; комментарий на пару; исправление ответа - только вручную в таблице; тексты, оформление и домен - позже.

## Global Constraints

- Папка проекта: `C:\!AllFiles\Wedding`.
- Без фреймворков, без сборки, без npm-зависимостей.
- Имена гостей не хранятся в репозитории (репозиторий публичный).
- Вкладки таблицы называются ровно `Гости` и `Ответы`.
- `Гости`: строка 1 - заголовок; колонки A `id`, B `Как показывать`, C `Имена` (через запятую).
- `Ответы`: колонки `Время`, `ID пары`, `Пара`, `Имя`, `Придёт`, `Блюдо`, `Комментарий`; одна строка на человека; `Придёт` = `да`/`нет`; `Блюдо` = `мясо`/`курица`/`рыба` или пусто.
- Блюда в API: `meat` / `chicken` / `fish`.
- Ошибки API: `unknown_pair`, `already_answered`, `invalid`.

## Review Focus

- Две вкладки отправляют ответ одной пары почти одновременно - второй получает `already_answered` (лок + повторная проверка). Тест: Task 1, `validateSubmission` с answered-сетом.
- Пара ответила в другом месте, пока страница открыта - сервер отклоняет, страница показывает сообщение и перезагружает список. Проверка: Task 3, шаг ручной проверки.
- Все в паре «не смогу» - блюдо не требуется, ответ принимается. Тест: Task 1.
- Скрипт Google недоступен (блокировка, нет сети) - страница показывает понятное сообщение, а не пустоту. Проверка: Task 3.
- Лишние пробелы и пустые элементы в колонке «Имена» (`"Аня,  Петя, "`) - обрезаются, пустые выкидываются. Тест: Task 1.

---

### Task 1: Чистая логика Apps Script + тесты

**Files:**
- Create: `apps-script/Code.gs`
- Create: `test/code.test.js`
- Create: `.gitignore`

**Interfaces:**
- Produces (глобальные функции в `Code.gs`, без обращений к `SpreadsheetApp` на верхнем уровне):
  - `parseGuests(rows: any[][]) -> {id, name, members: string[]}[]` - пропускает заголовок и строки без `id`.
  - `answeredIds(rows: any[][]) -> Set<string>` - из вкладки «Ответы», колонка B, без заголовка.
  - `validateSubmission(payload, guest|null, answered: Set) -> {ok: true} | {ok: false, error}`.
  - `buildAnswerRows(payload, guest, now: Date) -> any[][]` - по строке на человека в порядке `guest.members`.
  - `DISHES = {meat: 'мясо', chicken: 'курица', fish: 'рыба'}`.
- Payload: `{pairId: string, comment: string, people: [{name: string, attending: boolean, dish: 'meat'|'chicken'|'fish'|null}]}`.

- [ ] **Step 1: Тесты** (`node:test`, `Code.gs` грузится через `vm.runInNewContext`):
  - `parseGuests` - `[['id','Как показывать','Имена'],['anya-petya','Аня и Петя','Аня,  Петя, '],['','','']]` -> `[{id:'anya-petya', name:'Аня и Петя', members:['Аня','Петя']}]`.
  - `answeredIds` - заголовок пропущен, id собраны.
  - `validateSubmission`: `unknown_pair` при `guest == null`; `already_answered` если id в сете; `invalid` если имена в `people` не совпадают с `members` (по набору и количеству); `invalid` если `attending` и `dish` не из `DISHES`; ок при всех `attending:false` и `dish:null`.
  - `buildAnswerRows` - 2 человека -> 2 строки; не идущему блюдо `''`; `Придёт` `да`/`нет`; комментарий обрезан до 1000 символов.
- [ ] **Step 2:** `node --test` -> FAIL (функций нет).
- [ ] **Step 3:** Реализовать функции в `apps-script/Code.gs`.
- [ ] **Step 4:** `node --test` -> PASS.
- [ ] **Step 5:** `git init`, коммит.

### Task 2: Веб-приложение Apps Script

**Files:**
- Modify: `apps-script/Code.gs`

**Interfaces:**
- Consumes: функции Task 1.
- Produces:
  - `GET <SCRIPT_URL>` -> `{ok: true, guests: [{id, name, members, answered: boolean}]}`.
  - `POST <SCRIPT_URL>` с телом JSON (`Content-Type: text/plain`) -> `{ok: true}` или `{ok: false, error}`.
  - `setup()` - создаёт вкладки `Гости`/`Ответы` с заголовками и тестовую пару `test-pair` / `Тест Тестов и Проверка Проверкина` / `Тест, Проверка`, если вкладок нет.

- [ ] **Step 1:** `doGet`, `doPost` (под `LockService.getScriptLock().waitLock(10000)`; перечитать обе вкладки внутри лока), `setup`, `jsonOut(obj)` через `ContentService` с `MimeType.JSON`. Любое исключение -> `{ok:false, error:'server'}`.
- [ ] **Step 2:** `node --test` -> PASS (загрузка файла не ломается).
- [ ] **Step 3:** Пользователь: создаёт таблицу, Расширения -> Apps Script, вставляет `Code.gs`, запускает `setup`, Развернуть -> Веб-приложение (выполнять от моего имени, доступ: все), присылает URL `/exec`.
- [ ] **Step 4:** Проверка: `curl -L "<URL>"` -> `ok:true`, есть `test-pair` с `answered:false`.
- [ ] **Step 5:** Коммит.

### Task 3: Страница

**Files:**
- Create: `index.html`, `style.css`, `app.js`, `config.js`

**Interfaces:**
- Consumes: API Task 2.
- Produces: `config.js` задаёт `window.RSVP_CONFIG = {scriptUrl: '<URL>'}`.

- [ ] **Step 1:** Экраны в `index.html`: загрузка / ошибка загрузки (с кнопкой «Повторить») / список пар / форма / «Спасибо». Плейсхолдер-блоки для будущей информации (дата, место, ссылки).
- [ ] **Step 2:** `app.js`: загрузка списка; ответившие - `disabled` с пометкой «ответ получен»; форма - карточка на человека, выбор блюда виден и обязателен только при «Приду»; кнопка блокируется на время отправки; `already_answered` -> сообщение «Эта пара уже ответила» и перезагрузка списка; сетевая ошибка -> сообщение, введённые данные не теряются.
- [ ] **Step 3:** Простой нейтральный `style.css`, мобильный в первую очередь.
- [ ] **Step 4:** Ручная проверка через локальный сервер (`npx http-server` недоступен без зависимостей -> `python -m http.server 8000`): список грузится; ответ за `test-pair` появился в «Ответы» двумя строками; пара стала недоступна; повторная отправка из второй вкладки -> «уже ответила»; при неверном `scriptUrl` - сообщение об ошибке.
- [ ] **Step 5:** Коммит.

### Task 4: Публикация

- [ ] **Step 1:** `gh repo create wedding --public --source . --push`.
- [ ] **Step 2:** Включить Pages: `gh api -X POST repos/dimakill3/wedding/pages -f "source[branch]=main" -f "source[path]=/"`.
- [ ] **Step 3:** Проверка: `https://dimakill3.github.io/wedding/` открывается, список грузится.
- [ ] **Step 4:** Пользователь проверяет с телефона без VPN (мобильный интернет): страница и отправка ответа работают.
- [ ] **Step 5:** Пользователь удаляет тестовый ответ из «Ответы» (или оставляет до наполнения).
