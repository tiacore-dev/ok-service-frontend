# Аудит использования каталогов работ и материалов на фронте

Дата аудита: 14 декабря 2026 г.

Цель документа — перечислить экраны, хуки и запросы, которые загружают справочник работ или материалов, строят клиентские ID-мапы либо используют эти каталоги в полях выбора. Аудит нужен как реестр миграции на серверный поиск и пагинацию.

## Краткий вывод

- Проверены все route-компоненты, объявленные в `src/components/App/App.tsx`, и контрольным поиском — весь `src` (включая `pages`, `components`, `hooks`, `queries`, `api`, `utils`, `store`, `interfaces`) на catalog IDs, API, ID-мапы, поля `*_info` и статистические ссылки на работы/материалы.
- `GET /works/all` вызывается через `fetchWorks`: клиент последовательно загружает страницы по 1000 записей до конца, затем `useWorksMap` держит весь справочник и строит `work_id → work`.
- `GET /materials/all` вызывается через `fetchMaterials` без параметров. Ответ целиком используется как список; `total` и страницы фронт не обрабатывает. По текущему контракту бэка размер страницы по умолчанию — 1000, поэтому при большем справочнике варианты за первой страницей не появятся.
- Строки спецификации запрашиваются отдельно: проектные работы — без клиентской пагинации; проектные материалы — циклами по 1000, но в итоге также собираются целиком в памяти.
- Связанные записи смены, материалы смены, связи работа–материал и связи приёмки запрашиваются отдельными списками. В некоторых запросах нет параметров пагинации, в связях приёмки задан `limit=1000` только для первой страницы.
- Поля `work_info`, `material_info`, `project_work_info`, `project_material_info` уже описаны в типах и используются на нескольких экранах. Они заменяют мапы для отображения сохранённых ссылок, но не заменяют серверный поиск при выборе нового элемента.

## Контракт данных, используемый при миграции

Фронтовый тип `ICatalogReference` описывает каталоговую ссылку:

```ts
{
  id: string;
  name: string;
  measurement_unit: { id: string; name: string } | null;
  category_path: Array<{ id: string; name: string }>;
}
```

Ссылки спецификации:

- `IProjectWorkReference`: `project_work_id`, `project_work_name`, `work`, `work_info`.
- `IProjectMaterialReference`: `project_material_id`, `project_material_name`, `material`, `planned_quantity`, `project_work`, `material_info`.
- Список материалов смены содержит `project_material_info`; запись работы смены — `work_info`.
- Связь работы с материалом и связь работы с приёмкой содержат соответствующие `work_info` и/или `material_info`.

Вложенные ссылки достаточны для подписи сохранённой строки: название, единица измерения, путь категории. Они не содержат всех свойств каталога. Например, `work_info` не несёт `work_prices`, которые фронт использует для проверки доступности работы по разряду в смене.

## Источники и текущий способ загрузки

| Источник фронта | Endpoint и параметры сейчас | Текущий способ загрузки | Данные, нужные UI | Риск при большом каталоге |
|---|---|---|---|---|
| `src/api/works.api.ts:fetchWorks`, `src/queries/works.ts:useWorksMap` | `GET /works/all?offset=N&limit=1000&sort_by=work_id&sort_order=asc` | Последовательный цикл по всем страницам; `total` не читается. `useWorksMap` строит `work_id → IWork` для всего результата. | Для списка: `work_id`, `name`, `category`, `measurement_unit`, `deleted`, `work_prices`. Для древовидного выбора — категория и единица измерения. | Все записи и страницы загружаются при каждом использовании общего хука; клиентские поиск, сортировка, дерево и мап занимают память пропорционально всему справочнику. |
| `src/api/materials.api.ts:fetchMaterials`, `src/queries/materials.ts:useMaterialsMap` | `GET /materials/all` без параметров | Один запрос; хук строит `material_id → material`. Ответ и `total` не обрабатываются. | `material_id`, `name`, `measurement_unit`, `category_id/category_path`, `deleted`. | При лимите API по умолчанию 1000 фронт не видит остаток каталога и не может его отфильтровать или выбрать. |
| `src/api/work-categories.api.ts:fetchWorkCategories` | `GET /work_categories/all?offset=N&limit=1000&sort_by=work_category_id&sort_order=asc` | Загружаются все страницы, затем дерево строится на клиенте. | `work_category_id`, `name`, `parent_id`, `deleted`. | Дерево категорий полностью хранится на клиенте; категории также не имеют серверной пагинации в UI. |
| `src/api/material-categories.api.ts:fetchMaterialCategories` | `GET /material_categories/all?offset=N&limit=1000&sort_by=material_category_id&sort_order=asc` | Загружаются все страницы, затем строятся дерево и пути. | `material_category_id`, `name`, `parent_id`, `deleted`. | Полное дерево категорий загружается целиком. При поиске материалов фронту также нужен путь категории или соответствующая ветка дерева. |
| `src/api/project-works.api.ts:fetchProjectWorks`, `src/queries/projectWorks.ts` | `GET /project_works/all?project=<id>&sort_by=created_at` | Без `offset/limit`; `useProjectWorksMap` строит `project_work_id → project work`. | `project_work_id`, `project`, `work`, `project_work_name`, `quantity`, `price/summ`, `signed`, `work_info`. | Фронт считает полученный массив полным. Большая спецификация может быть усечена ограничением endpoint; состояние страниц/общее число не моделируется. |
| `src/api/project-materials.api.ts:fetchAllProjectMaterials`, `src/queries/projectMaterials.ts` | `GET /project_materials/all?project=<id>&offset=N&limit=1000`; для работы добавляется `project_work=<id>` | Цикл по всем страницам, собранный массив кэшируется целиком. | `project_material_id`, `project`, `material`, `material_name`, `project_material_name`, `measurement_unit`, `quantity`, `price/summ`, `project_work`, `material_info`, `project_work_info`. | Пагинация API используется только для скачивания всего результата; таблица и селект всё равно держат все строки. |
| `src/api/work-material-relations.api.ts:fetchWorkMaterialRelations` | `GET /work_material_relations/all?work=<id>` или `?material=<id>` | Один список без `offset/limit`; React Query хранит весь ответ. | ID связи, `work`, `material`, `quantity`, `work_info`, `material_info`. | Много связей может быть не показано целиком; создание/редактирование дополнительно зависит от двух глобальных каталогов. |
| `src/api/shift-report-details.api.ts:fetchShiftReportDetails` | `GET /shift_report_details/all?shift_report=<id>&sort_by=created_at` | Один список без клиентской пагинации. | `shift_report_detail_id`, `project_work`, `work`, `quantity`, `summ`, `work_info`; для выбора в форме — строки спецификации. | Карточка смены загружает все строки смены; сейчас список работ дополнительно зависит от глобального `/works/all`. |
| `src/api/shift-report-materials.api.ts:fetchShiftReportMaterials` | `GET /shift_report_materials/all?shift_report=<id>&sort_by=created_at` | Один список без клиентской пагинации. | `shift_report_material_id`, `project_material`, `quantity`, `shift_report_detail`, `project_material_info`. | Карточка смены получает ссылки, но для селекта и части fallback-логики ещё загружает все проектные материалы. |
| `src/api/acceptances.api.ts:fetchAcceptanceRelations` | `GET /work-acceptance-relations/all?acceptance_id=<id>&limit=1000` | Один запрос; `offset`/дальнейшие страницы не запрашиваются. | `id`, `acceptance_id`, `work_id`, `quantity`, `work_info`. | Приёмка может получить не все связи, если их больше лимита; отображение сводится с работами спецификации. |
| `src/api/object-stats.api.ts`, `src/queries/objectStats.ts` | `GET /objects/get-stat?offset&limit&search`, `GET /objects/{id}/get-stat`, `GET /objects/{id}/get-stat-details` | Это не загрузка каталога. `stats` индексируется по ID работы; `material_stats` — по ID материала каталога (бэк агрегирует строки спецификации по `ProjectMaterials.material`). `getObjectProgressStats` перебирает материал-статистику для итогов. | Для вычислений: `project_work_quantity/summ`, выполненные и принятые объёмы/суммы; для материалов — `project_material_quantity/summ`, `shift_report_material_quantity/summ`; в ответе также есть `material_name`. В детальном ответе есть `project_work_name`; отдельные подписи из каталога UI здесь не запрашивает. | Ответы могут расти с количеством уникальных работ и материалов на объекте. Это не решается поиском в каталоге; при замере производительности проверить размер ответа и стоимость агрегации отдельно. |

Контракт `/works/all` и `/materials/all` уже поддерживает `offset`, `limit`, поиск `name`, фильтр категории, сортировку и `total`. Подробности — [документация бэка по пагинации каталогов](../../ok-service-backend/docs/catalog-pagination.md). Для остальных endpoint-ов перед миграцией следует проверить их актуальный контракт отдельно, а не предполагать, что у них тот же набор фильтров.

## Экранный реестр

### 1. Справочники и категории

| Экран / компонент | Источник и endpoint | Где используется каталог и нужные поля |
|---|---|---|
| `src/pages/works/works.page.tsx`, `WorksTreeTable`, фильтры и экспорт | `useWorksMap` → `GET /works/all`; `useWorkCategoriesQuery` → `GET /work_categories/all` | Справочник строится в таблицу/дерево; поиск, фильтр категории, сортировка, статусы удаления применяются локально ко всему массиву. Ячейки используют имя, категорию, единицу измерения и цены по разрядам. `WorksExport` создаёт CSV из переданного массива — при переходе на постраничную выдачу экспорт не должен ограничиться видимой страницей. `ImportWorks` строит `work_id → work` из полного массива, чтобы сопоставлять строки файла и текущие цены. |
| `src/pages/materials/materials.page.tsx` | `useMaterialsMap` → `GET /materials/all`; `useMaterialCategoriesQuery` → `GET /material_categories/all` | Клиентом фильтруются название и состояние удаления, затем материалы группируются в дерево по категориям. Нужны ID, название, единица, категория/путь и флаг удаления. Сейчас локальный поиск ищет только среди уже загруженной первой страницы материалов, если сервер вернул ограниченный ответ. |
| `src/pages/work-categories/work-categories.page.tsx` | `useWorkCategoriesQuery` → `GET /work_categories/all` | Построение дерева, выбор родительской категории, переименование/перенос/удаление. Нужны ID, название, `parent_id`, `deleted`. Удаление категории отдельно проверяется API на связанные работы. |
| `src/pages/material-categories/material-categories.page.tsx` | `useMaterialCategoriesQuery` → `GET /material_categories/all` | Построение дерева и выбор родителя, включая исключение потомков при переносе. Нужны ID, название, `parent_id`, `deleted`; занятость категории при удалении валидирует API. |
| `EditableWorkDialog`, `EditableMaterialDialog` | Категории: `GET /work_categories/all` / `GET /material_categories/all`; единицы: `GET /measurement_units/all` | Выбор категории и единицы измерения в формах записи каталога. Списки выбора категорий строятся из дерева; единицы измерения используются как небольшой вспомогательный справочник. Доступ к полному каталогу работ/материалов этим формам не требуется. |
| `src/pages/work/work.tsx` — карточка работы | Текущая запись: `GET /works/{work_id}/view`; расценки: `GET /work_prices/all?work=<work_id>`; связи через общий `WorkMaterialRelationsTable` | Собственная карточка загружается точечно и не требует полного каталога. Масштабная зависимость находится в таблице связей: там глобально загружаются работы и материалы для Select-ов и fallback-подписей. Расценки нужны для данной работы, поля — `work_price_id`, `work`, `category`, `price`, `deleted`. |
| `src/pages/material/material.tsx` — карточка материала | Текущая запись: `GET /materials/{material_id}/view`; связи через общий `WorkMaterialRelationsTable` | Собственная карточка загружается точечно. Риск полного каталога возникает в общем блоке связей; сама карточка использует поля материала и его категорию/путь. |

### 2. Создание и редактирование спецификации

| Экран / компонент | Источник и endpoint | Где используется каталог и нужные поля |
|---|---|---|
| `src/pages/project/EditableProjectWorkDialog.tsx` | `useWorkTreeSelectData` → `GET /works/all` + `GET /work_categories/all`; сохранение — `POST /project_works/add` / `PATCH /project_works/{id}/edit` | Древовидный выбор работы строится из полного справочника; скрываются удалённые записи. Нужны ID, имя, категория/путь и единица измерения. |
| `src/pages/project/ImportProjectWorks.tsx` | Тот же `useWorkTreeSelectData`; сохранение пачки — `POST /project_works/add/many` | Строки вставленного табличного текста сопоставляются с `availableWorks` локальным поиском по названию. Для ручного сопоставления используется дерево работ. Нужны ID, имя, категория/путь, `deleted`; при большом справочнике авто-сопоставление должно искать на сервере или иметь серверный preview. |
| `src/pages/project/project.tsx` (список работ спецификации) | `GET /project_works/all?project=<id>` | Локальные поиск и сортировка по `project_work_name`, связь/редактирование по `project_work_id`; показ исторической строки должен использовать `work_info` и имя спецификации. Нужны `project_work_id`, `work`, `project_work_name`, количество/цена/сумма, состояние подписи, `work_info`. |
| `src/pages/project/ProjectMaterialsTable.tsx` | Строки спецификации: `GET /project_materials/all?project=<id>`; весь каталог: `GET /materials/all`; работы спецификации: `GET /project_works/all?project=<id>` | Материалы спецификации выводятся из project endpoint. Добавление материала сейчас предлагает глобальный каталог; привязка «Работа» предлагает все строки работ этой спецификации. Для материала нужны `material_id`, имя, единица, категория/путь, `deleted`; для уже сохранённой строки — `material_info` и `project_work_info`. |
| `src/pages/project/ImportProjectSpecification.tsx` | Разбор файла — `POST /projects/parse-project-specification`; каталоги через `useWorkTreeSelectData` и `useMaterialsMap`; импорт — `POST /projects/{id}/import-works-and-materials` | Нераспознанные строки сопоставляются с полными списками. Работа выбирается в дереве; материалы — из глобального Select. Таблица сопоставлений использует ID → имя через `worksMap`. Нужны ID, имя, `deleted`; для работы дополнительно путь категории, для материала — единица и путь. После миграции нельзя отображать или предлагать только первую страницу. |

### 3. Связи работ с материалами

| Экран / компонент | Источник и endpoint | Где используется каталог и нужные поля |
|---|---|---|
| `src/pages/components/WorkMaterialRelationsTable.tsx`, используется карточками работы и материала | Связи: `GET /work_material_relations/all?work=<id>` либо `?material=<id>`; глобальные опции: `GET /works/all` + `GET /materials/all`; CRUD — `/work_material_relations/{...}` | Для просмотра уже сохранённых связей компонент сначала использует `work_info`/`material_info`, но сохраняет fallback на `worksMap`/`materialsMap`. При создании связи выбирает противоположный каталог целиком, удалённые записи исключаются из новых вариантов. Нужны ID, название, единица, категория/путь, `deleted`; в списке связей — ID участников и `quantity`. |

### 4. Смены и фактический расход материалов

| Экран / компонент | Источник и endpoint | Где используется каталог и нужные поля |
|---|---|---|
| `src/pages/shiftReport/shiftReport.tsx`, форма записи работы | Смены: `GET /shift_reports/{id}/view`; проектные работы: `GET /project_works/all?project=<id>`; каталог работ: `GET /works/all`; строки работы — `GET /shift_report_details/all?shift_report=<id>` | Select показывает работы текущей спецификации (`project_work_id`, `project_work_name`), а глобальная карта нужна для проверки доступности по разряду: `work_id`, `work_prices[].category`, `work_prices[].price`, `work_prices[].deleted`. Вложенный `work_info` достаточен для названия/единицы/пути, но пока недостаточен для проверки цены/доступности. |
| `src/pages/shiftReport/EditableShiftReportDetailDialog.tsx` (расход при добавлении работы) | `GET /project_materials/all?project=<id>&project_work=<project_work_id>` через `useProjectWorkMaterialsQuery`; сохранение пакетом — `POST /shift_reports/import` | Таблица показывает все материалы привязанной строки работы и принимает фактический расход. Нужны `project_material_id`, `material`, `material_info.name`, `material_info.measurement_unit`, `project_material_name`, плановое `quantity`, `project_work`. Поиск по каталогу материалов здесь не требуется: список ограничен выбранной работой и спецификацией. |
| `src/pages/shiftReport/ShiftReportMaterialsTable.tsx` | Фактический расход: `GET /shift_report_materials/all?shift_report=<id>`; варианты выбора — все project materials через `GET /project_materials/all?project=<id>`; детали работ — `GET /shift_report_details/all?shift_report=<id>` | Селект расхода собирается из всех материалов спецификации; таблица строит `project_material_id → project material` и связывает материал со строкой работы. Нужны `project_material_info` (включая вложенный `material_info`), `project_work_info`, `planned_quantity`, ID строки работы и поля фактического расхода. Глобальный `/materials/all` здесь не нужен, если ссылки project material полны. |
| `src/pages/shiftReport/shiftReport.table.tsx`, `downloadShiftReport.tsx` | `GET /shift_report_details/all?shift_report=<id>` | Используют `work_info`/данные строки спецификации для отображения или экспорта работ. Проверить и оставить fallback для старых/неполных ссылок; не подгружать полный каталог только ради подписи. |
| `src/queries/workPricesCache.ts` | Не делает запрос; обновляет кэш `worksKeys.list()` после `POST/PATCH/DELETE /work_prices/...` | Ищет работу в массивах кэша и обновляет `work_prices` по `work_id`/`work_price_id`. После внедрения страниц нельзя полагаться только на один полный cache-array: изменение должно обновлять совпавшие кэшированные страницы либо инвалидировать их. `useWorkPricesMap` объявлен, но текущих вызовов этого хука не найдено. |

### 5. Приёмки

| Экран / компонент | Источник и endpoint | Где используется каталог и нужные поля |
|---|---|---|
| `src/pages/acceptance/acceptance.page.tsx` | Проектные работы: `GET /project_works/all?project=<id>`; связи приёмки: `GET /work-acceptance-relations/all?acceptance_id=<id>&limit=1000`; объёмы — object/project stats API | Экран объединяет сохранённые количества по `work_id`, формирует набор работ из спецификации и показывает имена, количество по спецификации и доступное к приёмке. Использует `project_work.work_info` и fallback на `relation.work_info`/`project_work_name`. Нужны `project_work_id`, `work`, `project_work_name`, `quantity`, `work_info`, `work_id`, `relation.work_info`, количество приёмки. Связи сейчас не дочитываются следующей страницей. |
| `src/pages/acceptances/acceptances.page.tsx` (реестр) | `GET /acceptances/all?offset=N&limit=1000`; параллельные справочники объектов/спецификаций загружаются отдельными запросами | Не выбирает каталог работы/материала напрямую. Список спецификаций/объектов строится через project/object мапы; это зависимость от большого количества спецификаций, а не от глобального каталога. Оставить в общем аудите как связанный риск, но не мигрировать вместе с `/works/all` автоматически. |

### 6. Поиск, фильтры, импорт и экспорт

| Место | Источник и endpoint | Текущее поведение / что потребуется |
|---|---|---|
| Поиск/категория работ | `works.page.tsx` → полный `useWorksMap` | Поиск по `name`, фильтр категории с учётом потомков, статусы и сортировка применяются на клиенте. Перенести текстовый поиск, категорию, deleted и сортировку на `/works/all`; страницу/размер страницы хранить в query state. |
| Поиск/дерево материалов | `materials.page.tsx` → `useMaterialsMap` + `useMaterialCategoriesQuery` | Поиск по названию и статусу локальный, затем строится дерево. Перенести поиск/статус/категорию на `/materials/all`; отображать полный путь категории из ответа, сохранив группировку дерева только для реально загруженной ветки/результата. |
| CSV-прайс-лист работ | `pages/works/components/import.tsx`, получает массив работ с `works.page.tsx`; затем изменяет `work_prices` через `/work_prices/...` | CSV сопоставляется с работой по данным `work_id`, имени и текущим ценам `work_prices`. Нельзя после пагинации передавать только текущую страницу. Нужны поиск/resolve по именам и загрузка цен только совпавших работ или отдельный preview endpoint. |
| Текстовый импорт работ в спецификацию | `ImportProjectWorks.tsx` → глобальный список работ и категории | Локально подбирает похожее имя, далее сохраняет `work` ID. Заменить локальный полный массив на серверный поиск; ручной выбор должен сохраняться независимо от выдачи текущего запроса. |
| Импорт файла спецификации | `ImportProjectSpecification.tsx`, `POST /projects/parse-project-specification`; клиентские GET `/works/all`, `/materials/all`; затем `POST /projects/{id}/import-works-and-materials` | Серверный parse возвращает распознанные/неразрешённые строки; UI локально выбирает существующую работу или материал. Для неразрешённых строк нужен поиск по всему справочнику, для разрешённых связей — подписи по ID без полной загрузки. |
| CSV-экспорт работ | `pages/works/components/export.tsx`, получает весь массив работ со страницы | Экспортирует все активные записи, категории, единицы и цены. После перехода на серверную пагинацию экспорт не должен случайно выгружать только текущую страницу. Подход: отдельный export endpoint/шаблон либо явная выгрузка всех страниц с теми же фильтрами. |
| Шаблонные отчёты смен | `useDownloadShiftReportsWithDetails.tsx`, `useDownloadObjectVolumeReport.tsx`; API смен и вложенные поля `work_info`/`project_material_info` | Экспорт использует ссылки в данных смены и спецификации вместо полной глобальной карты. Проверить, что списочные endpoint-ы отчёта читаются полностью и что для названий не осталось fallback к глобальной загрузке каталогов. |
| Выгрузка смен по деталям | `useDownloadShiftReportsWithDetails.tsx` вызывает `GET /shift_report_details/all?shift_report=<id>` для каждой смены; для смен запрашивает `/shift_reports/all` с `limit=10000` | Названия работ берёт из `detail.work_info` и `detail.project_work.name`; каталоговый справочник отдельно для имени не нужен. Сам запрос деталей не обходит страницы, поэтому при большом количестве строк одной смены полноту ответа нужно сверить с бэком. |
| Выгрузка объёмов объекта | `useDownloadObjectVolumeReport.tsx` вызывает `GET /shift_report_details/all` и `GET /shift_report_materials/all` с фильтрами периода/пользователя/спецификации и `limit=20000` | Имена берутся из `work_info`, `project_work.name`, `project_material_info.project_material_name` и вложенного `material_info.name`. Глобальные catalog maps не нужны. Сейчас используется один большой лимит без чтения `total`/следующих страниц; это отдельный риск полного экспорта строк, даже если master catalog refs работают. |

### 7. Полный проход по route-экранам

Проверены маршруты из `src/components/App/App.tsx`. Ниже указаны экраны, которые не загружают глобальные каталоги и потому не должны попадать в миграцию только из-за большого количества работ/материалов. Если экран использует агрегированную статистику, его риск относится к API статистики, а не к клиентскому каталогу.

| Route / экран | Результат проверки |
|---|---|
| `/home` (главная, графики и сводки) | Использует данные смен, проектов, объектов и пользователей; глобальные каталоги работ/материалов не загружает. В сводках нет клиентского сопоставления `work_id`/`material_id` с полным справочником. |
| `/objects` (реестр объектов) | Использует список объектов и пользователей; фильтр прорабов передаёт IDs в `/objects/all`. Глобальные работы/материалы не загружает. |
| `/objects/:objectId` (карточка объекта и список спецификаций) | В списке спецификаций использует проекты и агрегаты статистики. Подробные строки работ/материалов загружаются уже в карточке конкретной спецификации. |
| `/projects/:projectId` (карточка спецификации) | Затрагивается: строки работ, материалы, привязки, импорты и связанные приёмки перечислены выше. |
| `/works`, `/works/categories`, `/works/measurement-units`, `/works/:workId` | Затрагиваются справочник, дерево категорий, импорты/экспорты и общий компонент связей. Детальная карточка работы сама по себе точечная; список связей требует миграции. Справочник единиц — отдельный небольшой каталог. |
| `/materials`, `/materials/categories`, `/materials/:materialId` | Затрагиваются справочник, дерево категорий, глобальный материал-селект в спецификации/связях и общий компонент связей. Детальная карточка материала точечная; список связей требует миграции. |
| `/acceptances` (реестр) | Не загружает глобальные работы/материалы; использует список приёмок, проектов и объектов. Риск — полные клиентские списки проектов/объектов, он не вызван каталогами работ/материалов. |
| `/acceptances/:acceptanceId` (карточка приёмки) | Затрагивается проектный список работ и связи приёмки; глобальный `/works/all` не используется. Список связей передаётся одним запросом с `limit=1000`. |
| `/shifts` (реестр смен) | Сам список смен не загружает каталоги работ/материалов. Экспортные сценарии отдельно перечислены выше. |
| `/shifts/assignment` (распределение смен) | Выбирает пользователей, проекты/спецификации, места и надбавки; глобальные каталоги работ/материалов не загружает. |
| `/shifts/:shiftId` (карточка смены) | Затрагивается: выбор работ спецификации, валидация доступности работы, расход материалов, строки деталей и их отображение/экспорт описаны в разделе смен. |
| `/objects-progress` (прогресс объектов) | Использует агрегированные object/project stats и не загружает имена работ/материалов из глобальных каталогов. Суммы/количества не нужно переименовывать через client map, но сами `material_stats` могут расти по числу строк спецификации. |
| `/work-plans` (планы) | Использует планы, статистику прорабов и пользователей; каталог работ/материалов не загружает. |
| `/users`, `/users/:userId`, `/leaves`, `/leaves/:leaveId`, `/cities`, `/positions` | Просмотр сотрудников, отсутствий и справочников пользователей/городов/должностей; вхождений рабочих или материальных каталогов не обнаружено. |
| `/notifications`, `/notifications/personal`, `/notifications/mailings/:mailingId`, `/manual`, `/login`, `/account` | Не используют списки или ссылки каталогов работ/материалов для UI-выбора или расшифровки. |
| `/allowances`, `/system-settings`, `/shift-standards`, `/templates`, `/templates/parameters`, `/api-keys` | Управление надбавками, настройками, нормами смен, шаблонами и ключами; прямой загрузки глобальных каталогов работ/материалов не обнаружено. Если шаблон генерируется сервером, его наполнение относится к серверному контракту/шаблону, а не к клиентской ID-мапе. |

### 8. Явные ID-мапы и fallback-подстановки

| Мапа / сопоставление | Где строится и используется | Источник и миграционное следствие |
|---|---|---|
| `work_id → IWork` (`useWorksMap`) | Создаётся в `src/queries/works.ts`; используется `works.page.tsx`, `shiftReport.tsx`, `WorkMaterialRelationsTable.tsx`; через `useWorkTreeSelectData` — в `EditableProjectWorkDialog`, `ImportProjectWorks`, `ImportProjectSpecification` | Основана на всём ответе `/works/all`. Для списка и селектов заменить на страницы/поиск. Для смены нужен не только label: `work_prices` используется в бизнес-валидации доступности. |
| `material_id → IMaterial` (`useMaterialsMap`) | Создаётся в `src/queries/materials.ts`; используется `materials.page.tsx`, `ProjectMaterialsTable.tsx`, `WorkMaterialRelationsTable.tsx`, `ImportProjectSpecification.tsx` | Основана на единственном ответе `/materials/all`. Селекты и поиск обязаны перейти на серверные результаты; отображение сохранённой ссылки брать из `material_info`. |
| `project_work_id → IProjectWorksList` (`useProjectWorksMap`) | Создаётся в `src/queries/projectWorks.ts`; используется в карточке спецификации, карточке смены и приёмке | Это map строк одной спецификации, не глобального каталога, но данные endpoint сейчас загружаются целиком. Для подписей важны `project_work_name` и `work_info`; id сохраняется как ключ формы/связи. |
| `project_material_id → IProjectMaterialsList` | Локальная map в `ShiftReportMaterialsTable.tsx`; lookup по ID в расходе смены | Основана на всех `/project_materials/all?project=...`. Для больших спецификаций нужна серверная пагинация/поиск, а сохранённые строки должны отображаться через `project_material_info`. |
| `work_id → количество/имя` | `acceptance.page.tsx` агрегирует связи приёмки и сводит их со строками работ спецификации | Не глобальный каталог: lookup ограничен одной приёмкой/спецификацией. Сохранять `work_info` как имя каталога и `project_work_name` как имя строки спецификации; список связей должен полностью дочитываться. |
| `work_id → work` для CSV и fuzzy matching | `works/components/import.tsx` строит `worksById`; `ImportProjectWorks.tsx` ищет совпадение по имени через `availableWorks`; `ImportProjectSpecification.tsx` отображает сопоставления через `worksMap` | Все три сценария используют полный каталог в клиенте. Перевести сопоставление на серверный поиск/resolve; обязательно сохранять выбранный ID отдельно от текущих результатов выдачи. |
| Fallback из ссылочных полей к глобальной мапе | `WorkMaterialRelationsTable` предпочитает `work_info`/`material_info`, затем обращается к глобальным `worksMap`/`materialsMap`; `project.tsx` использует `work_info` перед собственной подписью строки | `WorkMaterialRelationsTable` всё равно загружает оба полных каталога ради вариантов выбора. После перехода селектов на серверный поиск глобальные мапы следует убрать; fallback оставить только для реально неполных старых ответов. |

## Приоритет миграции

1. `GET /materials/all` и общий `useMaterialsMap`: сейчас явный риск неполного списка из-за одного запроса и отсутствия обработки `total`.
2. Общий выбор работ `useWorkTreeSelectData` и `WorkTreeSelect`: используется в добавлении работы в спецификацию и обоих импортах.
3. Выбор глобального материала в `ProjectMaterialsTable` и `WorkMaterialRelationsTable`.
4. Страницы справочников: серверные фильтры/поиск/страницы, включая сохранение поведения категорий и экспорта.
5. Списки строк спецификации, связей и сменных расходов: проверить/добавить серверную пагинацию для `project_works`, `work_material_relations`, `shift_report_details`, `shift_report_materials` и `work-acceptance-relations`, затем переводить UI с загрузки всех строк.
6. Импорты/экспорты: отдельный сценарий полного поиска/сопоставления/выгрузки, не зависящий от текущей страницы таблицы.
7. Карточки, отчёты и исторические данные: убрать ненужные fallback-мапы после подтверждения, что вложенные ссылки приходят во всех используемых ответах.

## Поля и критерии приёмки миграции

- Для каталожного результата: ID, имя, единица измерения, путь категории, deleted; для работ дополнительно цены по разрядам там, где фронт принимает бизнес-решение по доступности.
- Для сохранённых строк спецификации и истории: ID ссылки, исходный ID каталога, имя строки спецификации, имя каталога, единица/путь (если нужно отображать), количество и связь с работой.
- Серверный поиск должен находить запись, находящуюся за первой страницей; фильтрация применяется до пагинации, сортировка стабильна, `total` соответствует тем же фильтрам.
- Выбранный ID отображается с правильной подписью при повторном открытии формы, даже если его нет в текущей странице выдачи.
- После создания/редактирования строки корректно обновляются связанные запросы; переход на новую страницу или ввод нового поиска не очищает значение формы неожиданно.
- Импорт и экспорт сохраняют семантику «весь отфильтрованный набор», а не «загруженная сейчас страница».

## Сверенные документы бэка

- [Пагинация каталогов работ и материалов](../../ok-service-backend/docs/catalog-pagination.md)
- [Вложенные ссылки на каталог](../../ok-service-backend/docs/catalog-references.md)
- [Иерархия категорий работ](../../ok-service-backend/docs/work-category-hierarchy.md)
- [Иерархия категорий материалов](../../ok-service-backend/docs/material-category-hierarchy.md)
