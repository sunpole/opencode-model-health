# Model Health

[![npm](https://img.shields.io/npm/v/opencode-model-health.svg)](https://www.npmjs.com/package/opencode-model-health) [![license: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE) [![tests](https://img.shields.io/badge/tests-21%2F21-brightgreen)](PUBLISHING.md) [![Telegram](https://img.shields.io/badge/Telegram-@SunPole-26A5E4?logo=telegram&logoColor=white)](https://t.me/SunPole)

**An unofficial GUI plugin for the OpenCode Desktop shell** — model health, prices, and availability in a persistent side panel (GUI plugin contract `1.22`, developed against OpenCode Desktop 2.6.6). OpenCode Desktop itself is developed by the OpenCode team ([opencode.ai](https://opencode.ai)); this plugin is not affiliated with or endorsed by it.

**Status:** public repository, version 1.3.5, MIT License. npm publication: 1.3.5 is the current release (`latest`, 2026-12-25). Automated tests: 21/21 pass (`npm test`). The plugin is installed in the maintainer's OpenCode profile; live visual confirmation in OpenCode Desktop 2.6.7 passed on 2026-12-25 (CommandCode catalog chip/panel, prices and provider model switcher).

## Why use it

- See the live health, prices and availability of OpenCode models in a persistent side panel.
- Works with any connected provider: OpenCode Go and OpenCode use the live `status.opencode.ai` feed; CommandCode, OpenAI, Google and others show their active catalog models, prices and in-provider switching.
- Switch only to models that are actually available; unknown prices are shown as `—`, never as `$0`.
- Avoid false success: the selected reasoning variant and rapid switching races are verified; a malformed API response keeps the last known status.

![Model Health side panel in OpenCode Desktop 2.6.6](https://raw.githubusercontent.com/sunpole/opencode-model-health/main/docs/assets/model-health-panel-dark.png)

*Model Health side panel in OpenCode Desktop 2.6.6 (dark theme).*

## Quick start

### 1. Install from npm or GitHub

Requires OpenCode Desktop 2.6.6+ and its bundled CLI (`opencode` 2.6.6+):

```sh
opencode plugin add opencode-model-health@1.3.5     # from npm (latest 1.3.5)
opencode plugin add github:sunpole/opencode-model-health   # or directly from GitHub
```

Pin a GitHub release: `opencode plugin add github:sunpole/opencode-model-health#v1.3.5`.

OpenCode Desktop asks you to approve the plugin on first launch (it requests the `network` capability for `https://status.opencode.ai/api/status`). Manage or reload it in **Settings → Extensions → Plugins**.

> If `opencode plugin add` says “Plugin package has no server, GUI, or TUI entrypoint”, your `opencode` CLI is older than 2.6.6. Use the CLI bundled with OpenCode Desktop 2.6.6+ (on Windows: `%LOCALAPPDATA%\Programs\ai.opencode.desktop\opencode-cli.exe`) or option 2.

### 2. Local install (any OpenCode Desktop 2.6.x)

```powershell
git clone https://github.com/sunpole/opencode-model-health.git
cd opencode-model-health
./scripts/install.ps1        # Windows
```

```sh
git clone https://github.com/sunpole/opencode-model-health.git
cd opencode-model-health
sh scripts/install.sh        # macOS / Linux
```

The script copies the plugin to `~/.config/opencode/plugins/model-health` (`%USERPROFILE%\.config\opencode\plugins\model-health` on Windows), where OpenCode Desktop discovers it automatically. Remove it with `-Uninstall` (PowerShell) or `--uninstall` (sh).

### 3. Try without installing

```sh
opencode-desktop --plugin-dir ./gui
```

## Contributing, credits, license

- **Contributing:** see [CONTRIBUTING.md](CONTRIBUTING.md); bug reports and feature ideas are welcome via GitHub Issues. Please follow the [Code of Conduct](CODE_OF_CONDUCT.md).
- **AI-assisted development:** this plugin was developed with the help of **DeepSeek V4.1 Flash 1214 (Max)** (`deepseek-v4.1-flash`, reasoning effort `max`). See [CREDITS.md](CREDITS.md).
- **License:** [MIT](LICENSE). Maintainer: [@sunpole](https://github.com/sunpole).
- **Security:** see [SECURITY.md](SECURITY.md).

---

# Model Health (русский)

GUI-плагин для оболочки **OpenCode Desktop**: показывает здоровье, цены и активность моделей ИИ в **постоянной боковой панели** сессии (вкладка «Статус моделей») и дублирует статус текущей модели индикатором в правом верхнем углу заголовка чата (слот `session.header`, перед счётчиком контекста).

## Что показывает

- **Боковая панель «Статус моделей»** (`AddPanel`, правая боковая область сессии): открывается автоматически при запуске приложения и при переходе в новую сессию (один раз на сессию), сохраняется в сессии и восстанавливается после перезапуска. Плагин проверяет фактическую видимость панели и при необходимости повторяет открытие после того, как хост завершит восстановление раскладки. Если закрыть вкладку вручную, в текущем запуске она больше не открывается сама; при следующем запуске появится снова. В узком окне автооткрытие отключено — панель доступна из меню «Ещё».
- **Индикатор в заголовке чата**: точка + короткое имя модели + статус.
  - зелёная точка `DeepSeek 1214 · OK` — модель работает;
  - красная точка `DeepSeek 1214 · сбой` + кнопка `→ GLM-5.3-Flash` — модель деградировала, рядом сразу кнопка переключения на лучшую живую замену;
  - жёлтая точка `проверка` — OpenCode проверяет состояние модели;
  - серая точка без статуса — OpenCode не публикует статус этой модели (общий статус плана — в подсказке);
  - зелёная точка `в каталоге` — провайдер подключён (CommandCode, OpenAI, Google и другие), модель есть в активном каталоге OpenCode, публичного статуса у провайдера нет;
  - при `compact`-режиме заголовка остаётся только короткий статус (`OK` / `сбой` / `в каталоге`).
- **Содержимое панели** (клик по индикатору, команда `/modelstatus` или вкладка в боковой области; поповер и диалог — резервный вариант, если боковая панель недоступна):
  - статус плана (OpenCode Go / Pay-as-you-go / Бесплатные модели) и время обновления;
  - текущая модель, причина сбоя и скорость (`≈2.0 с до первого токена · 166 tok/s`);
  - при сбое — блок «Чем заменить» с 3 рекомендациями и кнопками «Переключить»;
  - список отслеживаемых моделей OpenCode со статусами, скоростью и кнопками переключения;
  - раскрывающийся список включённых моделей Go из текущего серверного каталога; для моделей без публичного статуса доступность не гарантируется;
  - у провайдеров без публичного статуса (CommandCode, OpenAI, Google и других) — шапка `Провайдер · в каталоге`, цена текущей модели и раскрываемый список остальных моделей провайдера из активного каталога с кнопками переключения;
  - кнопки «Обновить», «Открыть status.opencode.ai» и примечание, что переключение действует только в текущем чате.
- **Разница цен у каждой модели**: строка `запрос ±N% · ответ ±N% · кеш ±N%` относительно текущей модели (цена за 1M токенов, кеш — чтение из кэша). Дороже — красным, дешевле — зелёным, та же цена — приглушённым `0%`. В карточке текущей модели — её абсолютные цены и легенда. Цены берутся из каталога сервера `/api/model` (`cost[0].input`, `cost[0].output`, `cost[0].cache.read`). Неизвестные или некорректные значения показываются как `—` и не приравниваются к бесплатным (`$0`).
- **Уведомления**: при переходе текущей модели в сбой — тост с кнопками «→ <модель>» и «Подробнее» + системное уведомление (один раз на непрерывный сбой каждой модели). При восстановлении — тост «снова работает».
- **Бейджи в списке моделей** (`Models.SetBadges`): у деградировавших моделей OpenCode Go / PAYG / Free появляется бейдж «сбой».
- **Переключение** (`Composer.SetModel`): сохраняет вариант рассуждений (например, `max`), если он есть у целевой модели, иначе берёт её вариант по умолчанию. Результат проверяется через `Composer.Model()` — провайдер, модель и выбранный вариант; устаревшие проверки отменяются при новом переключении.

## Как проверить работоспособность

1. **Reload и разрешение.** Settings → Extensions → Plugins → `Model Health` → Reload (после изменения файлов приложение может попросить подтвердить плагин заново — одобрение привязано к хэшу файлов).
2. **Индикатор.** В заголовке открытого чата справа, перед счётчиком контекста: зелёная точка и `DeepSeek 1214 · OK` (или имя текущей модели). Наведение — подсказка с временем обновления.
3. **Панель.** Вкладка «Статус моделей» в правой боковой области: шапка `OpenCode Go · работает`, время `обновлено HH:MM`, кнопки обновления и перехода на сайт. Нажать «Обновить» — время должно измениться. Проверить цены (легенда + абсолютные цены текущей модели + строки `запрос ±% · ответ ±% · кеш ±%`), раскрыть «Остальные модели Go». После перезапуска приложения панель должна открыться снова; клик по индикатору в заголовке открывает/выбирает её.
4. **Переключение.** В списке нажать «Переключить» у `GLM-5.3-Flash`: тост «Модель переключена · GLM-5.3-Flash · max», модель под композером меняется, индикатор становится `GLM-5.3-Flash · OK`, цены в списке пересчитываются относительно неё. Вернуться на `DeepSeek V4.1 Flash 1214` той же кнопкой.
5. **Сбойный сценарий без ожидания инцидента.** Палитра команд → «Статус моделей: демо-сбой (проверка)»:
   - индикатор красный `DeepSeek 1214 · сбой` + кнопка `→ GLM-5.3-Flash`;
   - тост «Демо-сбой включён» и алерт «DeepSeek V4.1 Flash 1214: сбой у провайдера» с кнопками `→ GLM-5.3-Flash` / «Подробнее»;
   - в панели баннер «Демо-режим проверки», бейдж «демо», «Чем заменить» с тремя рекомендациями и ценами, у DeepSeek в списке красное «сбой» без кнопки;
   - кнопка `→ GLM-5.3-Flash` реально переключает модель; после переключения новая модель показывает реальный статус `OK`, а демо остаётся закреплённым за DeepSeek;
   - повторный запуск команды выключает демо (тост «Демо-сбой выключен»).
   Демо не меняет реальные данные, не ставит бейджи в списке моделей и не делает запросов.
6. **Команды.** `/modelstatus` — открыть панель; «Статус моделей: обновить»; «Статус моделей: скрыть / показать индикатор».
7. **Серверная сторона.** `opencode api get /api/plugin` должен показывать `model-health` со статусом `active` и `features.gui = true`; `opencode api get "/api/plugin/gui?id=model-health"` возвращает манифест и ревизию.

## Источник данных

`GET https://status.opencode.ai/api/status` (публичный, без авторизации), опрос:

- 60 с в активном окне;
- 30 с, если текущая модель в сбое;
- 300 с в скрытом окне;
- бэкофф 120 → 240 → 300 с при ошибках сети.

Для запроса используется сервис `Http` (`Http.FetchAsync`), поэтому в `plugin.toml` объявлена capability `network`. При первом запуске (и после изменения файлов) OpenCode Desktop просит подтвердить плагин.

## Команды

| Команда | Действие |
|---|---|
| `/modelstatus` | открыть панель статуса (поповер у индикатора или диалог) |
| «Статус моделей: открыть панель» | то же из палитры команд |
| «Статус моделей: обновить» | принудительно обновить статус |
| «Статус моделей: скрыть / показать индикатор» | скрыть или вернуть индикатор в заголовке (состояние хранится в `Store` → `visible`) |
| «Статус моделей: демо-сбой (проверка)» | включить/выключить искусственный сбой текущей модели для проверки красного индикатора, рекомендаций и переключения |

## Рекомендации и актуальность данных

Для некоторых моделей задан порядок рекомендаций вручную; это не автоматический рейтинг качества и не гарантия лучшей замены. Индикаторы здоровья берутся из публичного status API, доступность моделей — из текущего каталога OpenCode, а цены — из `/api/model`. Модели без опубликованного статуса отмечаются как непроверенные.

Плагин не показывает статические оценки лимитов, числа запросов или бенчмарков: такие значения меняются и не должны восприниматься как актуальные гарантии. Перед переключением проверьте доступность и цену в OpenCode.

Если весь план помечен как сбойный, непроверенные модели не предлагаются как «живые» альтернативы.

## Файлы

- `plugin.toml` — манифест (`contract = "1.22"`, `capabilities = ["network"]`, stores `visible`, `alerted`);
- `init.js` — окно-половина плагина (индикатор, боковая панель, поповер, диалог, команды);
- `locales/ru.json`, `locales/en.json` — тексты.

## Отключение

Добавить `"-model-health"` в `plugins` в `~/.config/opencode/opencode.jsonc` (или выключить тумблером в Settings → Extensions → Plugins).

## Установка

**Из npm (рекомендуется, нужен CLI OpenCode 2.6.6+):**

```sh
opencode plugin add opencode-model-health@1.3.5
```

> 1.3.5 опубликована в npm (`latest`, 25.12.2026). 1.3.4 — предыдущий релиз.

**Из GitHub (нужен CLI OpenCode 2.6.6+):**

```sh
opencode plugin add github:sunpole/opencode-model-health
```

Закрепить версию: `opencode plugin add github:sunpole/opencode-model-health#v1.3.5`.

**Локально (любой OpenCode Desktop 2.6.x):** склонируйте репозиторий и запустите `./scripts/install.ps1` (Windows) или `sh scripts/install.sh` (macOS/Linux). Скрипт копирует плагин в `~/.config/opencode/plugins/model-health`, откуда OpenCode Desktop подхватывает его автоматически. Удаление: `-Uninstall` / `--uninstall`.

**Разовый запуск без установки:** `opencode-desktop --plugin-dir ./gui`.

При первом запуске OpenCode запросит разрешение capability `network`; плагин обращается только к публичному `https://status.opencode.ai/api/status`.

## Статус и участие

- Репозиторий публичный: [github.com/sunpole/opencode-model-health](https://github.com/sunpole/opencode-model-health), в npm опубликована версия 1.3.5 (текущий `latest`, 25.12.2026), лицензия [MIT](LICENSE).
- Плагин подготовлен под GUI plugin contract `1.22` (OpenCode Desktop 2.6.6+); в пакете есть регрессионные тесты (`npm test`, 21/21) и ручной UI-чек-лист.
- Разработка велась с помощью ИИ: **DeepSeek V4.1 Flash 1214 (Max)** (`deepseek-v4.1-flash`, reasoning effort `max`) — см. [CREDITS.md](CREDITS.md).
- Как помочь проекту и что нужно для PR — [CONTRIBUTING.md](CONTRIBUTING.md); исторический аудит версии 1.2.1 — [AUDIT.md](AUDIT.md).
- Версии: единственный источник — `package.json`; `npm run version:sync` обновляет `gui/plugin.toml` и ссылки в README, `npm test` проверяет согласованность (подробнее — в [CONTRIBUTING.md](CONTRIBUTING.md)).

---

## OpenCode plugins by sunpole

| Plugin | What it does |
|---|---|
| [Model Health](https://github.com/sunpole/opencode-model-health) | Live model health, prices and availability in an OpenCode Desktop side panel |
| [Go Usage Pin](https://github.com/sunpole/opencode-go-usage-pin) | Pinned OpenCode Go limits (5h / weekly / monthly) with accurate alerts |
| [AB Lab](https://github.com/sunpole/opencode-ab-lab) | A/B test OpenCode optimization plugins on your real projects |
| [Prompt Fixer](https://github.com/sunpole/opencode-prompt-fixer) | Proofreads Russian prompts — typos, keyboard layout, punctuation — before sending |

**Contacts:** GitHub Issues in this repository · Telegram [@SunPole](https://t.me/SunPole) · Maintainer [@sunpole](https://github.com/sunpole) · [Plugin standard](docs/PLUGIN_STANDARD.md)
