# Russian copy deck — zodiacs.org (`ru`, `/ru/`)

Author: Fable · 2026-07-22 · Final copy for the RU launch surfaces.
Key tables (§1–§11, §18) regenerated from `src/lib/i18n/ui/ru.ts` on
2026-10-05 after the localization audit; the catalog is the authority when
the two differ.
Source of truth for keys: `src/lib/i18n/ui/en.ts` (+ `growth.ts` spread),
`src/lib/i18n/astrology.ts`, `src/lib/signs.ts` overrides. Every
`{token}` is preserved byte-for-byte. `Zodiacs.org` is never translated.

Conventions: contemporary standard Russian; «ёлочки» for quotes; no em or
en dashes anywhere (the deck's earlier spaced em dash ( — ) is retired, see
§14.1; the tables below still show it where the catalog has since moved to
commas, colons and parentheses, and the catalog wins); «ё» is used everywhere it is
pronounced (ещё, её, всё, расчёт, надёжный) — in the catalog, the pages and
the sign guides alike; sentence case everywhere (no Latin-style Title Case); calm,
non-deterministic astrology voice — the sky «подсказывает», never
«гарантирует». Dates/times/degrees/UTC/coordinates/URLs/emails keep Latin
digits and existing formats. The reflective register: no promises of fate,
health, money, or relationships — describe patterns, invite reflection.

## 1. Navigation and site chrome

| Key | Русский |
| --- | --- |
| navPrimary | Основное |
| navSigns | Знаки |
| navTools | Инструменты |
| navLearn | Основы |
| navHoroscopes | Гороскопы |
| navCollect | Astrofolio |
| navSavedCharts | Сохранённые карты |
| navMenu | Меню |
| navSite | О сайте |
| navTwelve | Двенадцать знаков |
| skipContent | Перейти к содержимому |
| open | Открыть |
| openChart | Открыть |
| read | Читать |
| rightNow | Прямо сейчас |
| today | сегодня |
| or | или |

## 2. Footer

| Key | Русский |
| --- | --- |
| footerTag | Бесплатные астрологические инструменты и гиды по знакам. Карты считаются приватно, прямо в вашем браузере. |
| footerStartHere | С чего начать |
| footerPlanets | Планеты |
| footerHouses | Дома |
| footerZodiacDates | Даты знаков |
| footerGlossary | Глоссарий |
| footerCompute | Как мы считаем |
| footerRegistry | Registry |
| footerThesis | Манифест |
| footerArchive | Архив |
| footerSdk | SDK |
| footerCollectNote | Записи, поиск, страницы каталога и SDK Registry работают только на чтение. Необязательный инструмент покупки Astrofolio использует независимый сервис Jupiter и ваш кошелёк; Zodiacs.org не хранит ключи или средства. Ничто из этого не является финансовой рекомендацией. |
| footerMethodology | Методология |
| footerAbout | О проекте |
| footerPrivacy | Конфиденциальность |
| footerTerms | Условия |
| footerPlaceData | Данные о местах |
| footerFonts | Шрифты под лицензией |
| footerWidgets | Виджеты |
| footerDisclosure | Раскрытие информации |

Language selector self-name: **Русский** (rendered with `lang="ru"`,
linked with `hreflang="ru"`). It sits in the same «·»-separated row.

## 3. Tool names and common labels

| Key | Русский |
| --- | --- |
| birthChart | Натальная карта |
| compatibility | Совместимость |
| moonSign | Лунный знак |
| risingSign | Асцендент |
| moonPhase | Фаза Луны |
| saturnReturn | Возвращение Сатурна |
| transits | Транзиты |
| birthday | День рождения |
| retrogrades | Ретроградности |
| sun | Солнце |
| moon | Луна |
| rising | Асцендент |
| body | Объект |
| position | Положение |
| sign | Знак |
| house | Дом |
| chart | Карта |
| date | Дата |
| time | Время |
| place | Место |
| motion | Движение |
| optional | необязательно |
| speed | Скорость |
| day | сутки |
| dates | Даты |
| element | Стихия |
| ruler | Управитель |
| natal | Натальный |
| orb | орбис |
| first | Первое |
| second | Второе |
| third | Третье |
| fourth | Четвёртое |
| complete | Позади |
| underwayNow | Идёт сейчас |
| aheadOfYou | Впереди |

## 4. Birth-chart form, validation, lifecycle

| Key | Русский |
| --- | --- |
| birthDate | Дата рождения |
| birthTime | Время рождения |
| birthplace | Место рождения |
| houseSystem | Система домов |
| wholeSignDefault | Целые знаки (по умолчанию) |
| placidus | Плацидус |
| computing | Считаем… |
| checking | Проверяем… |
| comparing | Сравниваем… |
| save | Сохранить |
| rename | Переименовать |
| remove | Удалить |
| getBirthChart | Постройте бесплатную натальную карту |
| findMoonSign | Узнайте свой лунный знак |
| findRisingSign | Узнайте свой асцендент |
| enterBirthDetails | Введите данные рождения… |
| privacyDevice | Приватно по умолчанию. Данные рождения остаются в этом браузере. |
| placePlaceholder | Начните вводить город… |
| placeChange | Изменить место рождения |
| placeNoResults | Нет в списке? Выберите ближайший город — несколько километров редко меняют карту. |
| placeError | Не удалось загрузить справочник мест — проверьте соединение и попробуйте ещё раз. |
| searchGeo | Введите город, где вы родились. Данные: GeoNames (CC BY 4.0). |
| chartError | Не получилось рассчитать карту. Попробуйте ещё раз. |
| moonError | Не получилось рассчитать эту Луну. Попробуйте ещё раз. |
| returnError | Не получилось рассчитать возвращение. Попробуйте ещё раз. |
| transitError | Не получилось рассчитать транзиты. Попробуйте ещё раз. |
| compareError | Не получилось сравнить карты. Попробуйте ещё раз. |
| noBirthTime | Не знаю время |
| risingTimeHelp | Асцендент меняется каждые два часа — здесь важны именно часы. |
| chartTimeHelp | Можно продолжить без времени рождения. Асцендент и дома будут недоступны, а знак Луны может быть неопределённым. |
| chartSavedDevice | Сохранено · на этом устройстве |
| saveThisChart | Сохранить эту карту |
| chartSavedStatus | Карта сохранена на этом устройстве. |
| chartSaveFull | Можно хранить до 40 карт — сначала удалите одну. |
| chartSaveError | Не удалось сохранить — возможно, браузер блокирует локальное хранилище. |
| chartSavedMessage | Сохранено в ваши карты. Войдите здесь, если хотите видеть их на всех устройствах. |
| linkCopied | Ссылка скопирована |
| copyChartLink | Скопировать ссылку на эту карту |
| rendering | Рисуем… |
| cardSaved | Карточка сохранена |
| saveChartCard | Сохранить карточку карты |
| shareChart | Поделиться картой |
| linkToChart | Ссылка на эту карту |
| chartLinkCopied | Ссылка на карту скопирована в буфер обмена. |
| chartCardSaved | Карточка карты сохранена. |
| cardError | Не удалось нарисовать карточку в этом браузере — колесо выше отлично снимается и скриншотом. |
| shareNote | Ссылка содержит введённые данные рождения. Нам они не отправляются, но открыть ссылку может любой, у кого она есть, в том числе тот, кому её переслали. Карточка представляет собой изображение 1080×1350 и создаётся на вашем устройстве. |
| needsBirthTime | Нужно время рождения |
| chartName | Название карты |
| birthDateRequired | Укажите дату рождения. |
| birthDateRange | Выберите дату рождения с 1800 по 2199 год. |
| birthTimeRequired | Укажите время рождения. |
| houseSystemHelp | Как карта делится на двенадцать сфер жизни. В системе целых знаков каждый знак занимает один дом; в системе Плацидуса размер домов зависит от точного времени и места. Планеты остаются на месте: меняются только границы домов. |
| placePickHint | Выберите место рождения из списка. |
| placeSearching | Поиск мест… |
| localDateReferenceError | Не удалось определить время для расчёта в пределах этой местной даты. Проверьте дату и место. |
| calculationLoadError | Не удалось загрузить файлы расчёта. Проверьте подключение и попробуйте снова. |
| calculationReload | Перезагрузить страницу |
| calculationReloadWarning | При перезагрузке несохранённые данные будут удалены. |
| calculationRetry | Попробовать снова |

## 5. Chart result and guided reading

| Key | Русский |
| --- | --- |
| yourMoonSign | Ваш лунный знак |
| yourRisingSign | Ваш асцендент |
| moonPhaseAtBirth | Фаза Луны при рождении |
| chartRuler | Управитель карты |
| planetSteering | планета, ведущая ваш асцендент. |
| aspectsFound | Аспекты |
| found | найдено |
| applying | сходящийся |
| separating | расходящийся |
| wholeSignHouses | Дома целых знаков |
| placidusHouses | Дома Плацидуса |
| engine | движок v |
| readInOrder | Читаем по порядку |
| readIntro | Сверху вниз, так карту читал бы астролог. Таблицы выше показывают данные, а здесь написано, что они значат. |
| readBigThree | Начните с большой тройки |
| readBigThreeBody | Солнце, Луна и асцендент: три карточки наверху. Личность, инстинкт, первое впечатление. Всё, что ниже, уточняет их; ничто их не заменяет. |
| readRooms | Планеты, комната за комнатой |
| readNoHouses | Без времени рождения нет домов, поэтому каждая планета читается только по знаку. Добавьте время — и раздел обретёт свои комнаты. |
| readAspects | Аспекты, которые задают тон |
| readWeather | Погода карты |
| readIn | в |
| dignityDomicile | обитель |
| dignityExaltation | экзальтация |
| dignityDetriment | изгнание |
| dignityFall | падение |
| dignity | Достоинство |
| inThisSign | В этом знаке |
| inThisHouse | В этом доме |
| cusp | Куспид |
| span | Протяжённость |
| emptyHouseNote | Планет здесь нет. Пустой дом не пробел: его темы идут через планету, которая им управляет. |
| angleAscNote | Асцендент: градус, восходящий над восточным горизонтом в момент рождения. Он держит всё колесо. |
| angleDscNote | Десцендент: градус, заходящий на западе, напротив асцендента. Традиционная дверь к партнёрам. |
| angleMcNote | Середина неба: градус, кульминирующий над головой при рождении. Карьера, репутация, видимая жизнь. |
| angleIcNote | IC: нижняя точка колеса, напротив Середины неба. Дом, корни, частная жизнь. |
| layersLabel | Слои карты |
| layerHouses | Дома |
| explorerHint | Коснитесь любой планеты, знака, дома или линии аспекта — или сфокусируйте колесо и листайте стрелками. |
| explorerLabel | Интерактивная натальная карта |
| selectionCleared | Выбор снят. |
| inspectorClose | Закрыть детали |
| tourStart | Пройти экскурсию |
| firstReadingLabel | Разберитесь в карте за 2 минуты |
| firstReadingTitle | Начните с Солнца, Луны и асцендента |
| firstReadingBody | Узнайте, что значат ваши положения, рассмотрите один паттерн и сохраните карту, чтобы читать её с сегодняшним небом. |
| firstReadingResumeTitle | Ваше чтение ждёт |
| firstReadingResumeBody | Продолжите с того места, где остановились на этом устройстве. |
| firstReadingStart | Прочитать мою карту |
| firstReadingExplore | Посмотрю самостоятельно |
| firstReadingResume | Продолжить чтение |
| firstReadingStep | Шаг |
| firstReadingFullTour | Как устроена карта — расширенная экскурсия |
| firstReadingReplay | Проиграть историю карты заново |
| chartActionsMore | Ещё способы использовать эту карту |
| seeTodaySky | Небо сегодня |
| contextHelpCue | Термины с точечным подчёркиванием открывают пояснение простым языком. |
| editorialHow | редакционные стандарты |
| howWeCompute | Как мы считаем |
| whyThisReading | Почему такое чтение |
| todayHoroscopeLink | {sign}: гороскоп |
| editedBy | Публикует |
| referenceChartName | Ориентир |
| chartDepthOpen | Показать в трёх измерениях — пока по-английски |
| chartDepthClose | Скрыть третье измерение — пока по-английски |
| chartWheelActions | Действия с картой |
| chartWheelGuide | Пройти экскурсию |
| chartWheelReplay | Повторить экскурсию |
| chartWheelAnother | Прочитать другую карту — пока по-английски |
| chartWheelSignatureSelf | Характерный рисунок вашей карты |
| chartWheelSignatureOther | Характерный рисунок этой карты |
| chartWheelCompareMine | Сравнить с моей — пока по-английски |
| chartWheelCompareAdd | Добавить мою карту для сравнения — пока по-английски |
| chartWheelShareOther | Поделиться этой картой |
| explorerSelectPart | Выберите часть карты |
| explorerNoSelection | Ничего не выбрано |
| explorerAngles | Углы |
| explorerControlsLoading | Загрузка интерпретаций и элементов управления картой… |
| explorerControlsError | Карта готова, но её интерпретации и элементы управления не загрузились. Проверьте подключение и попробуйте снова. |
| explorerKeyHint | Стрелки влево и вправо переключают положения; Enter открывает панель подробностей. |
| chartReceiptDownload | Скачать запись расчёта (.json) |
| chartReceiptPrivacy | Файл содержит личные данные о рождении и данные карты. Храните его в безопасном месте. |
| chartReceiptError | Не удалось скачать файл. Попробуйте ещё раз. |
| chartReceiptUnavailable | Запись расчёта для этой карты недоступна. |

## 6. Notices (time, DST, poles)

| Key | Русский |
| --- | --- |
| dstGapNotice | Это время пропустили, когда часы перевели вперёд, и формально его не существовало — мы сдвинули его вперёд через разрыв, как принято. |
| dstFoldNotice | В месте рождения этот час прошёл дважды; мы взяли первый проход. Если вы знаете, что был второй, карта почти не изменится — Луна проходит около полуградуса в час. |
| lmtNotice | Рождение до введения часовых поясов — мы использовали местное среднее время той эпохи, ту же конвенцию, что и профессиональные программы. |
| polarNotice | Так близко к полюсу дома Плацидуса не определены, поэтому карта использует дома целых знаков. |
| noTimeNotice | Без времени рождения показываем опорные положения и не показываем асцендент, углы и дома. |
| moonAmbiguousNotice | В этот день Луна сменила знак — пока время не найдено, честно читать обоих соседей. |
| fromLinkNotice | Открыто по ссылке — данные рождения пришли в самой ссылке, и карта только что рассчитана на вашем устройстве. |
| noTransitTimeNotice | У этой карты нет времени рождения, так что её Луна оценена на полдень: она может отстоять до шести градусов, и транзит к Луне у края орбиса может появиться или исчезнуть с настоящим временем. |
| compareNoTimeNotice | Нет времени рождения у |
| moonMiddayEstimate | поэтому эта Луна оценена на полдень: она может отстоять до шести градусов, и лунный аспект у края орбиса может появиться или исчезнуть с настоящим временем. |
| unknownTimeSunReference | Время рождения неизвестно. Это положения на опорный момент; знак Солнца не проверен для всей даты рождения. |
| moonUnverifiedNotice | Возможные знаки Луны в течение этой даты рождения не проверены. Укажите время рождения, чтобы получить результат для конкретного момента. |

## 7. Sky strip, moon pages, dates

| Key | Русский |
| --- | --- |
| skyMercuryRetrograde | Ретроградный Меркурий |
| skyMercuryDirect | Меркурий директный |
| skyPlanetRetrograde | Ретроградность: {planet} |
| skyFullMoon | Полнолуние |
| skyNewMoon | Новолуние |
| skyMoonOn | {event} · {date} |
| skyAsOf | {date} · 12 UTC |
| skyTickerAria | Положения неба на {date}, 12:00 UTC |
| moonDiscAria | Луна, освещено {percent}% |
| moonReadingSky | Читаем небо… |
| illuminated | освещено |
| moonIn | Луна в |
| findThatMoon | Найти эту Луну |
| dateHelp | День рождения, годовщина — любая дата. |
| placeHelpMoon | Переводит местные дату и время во всемирное время. |
| utcTimeCaption | Время читается как всемирное — добавьте место рождения, чтобы пересчитать ваши часы. |
| birthChartForDate | Построить натальную карту на эту дату |
| referenceLocalCaption | Опорный результат для этой местной даты. В другие моменты дня знак и фаза Луны могут отличаться. Добавьте время рождения для расчёта на конкретный момент. |
| referenceUtcCaption | Опорный результат для этой даты по UTC. В другие моменты дня знак и фаза Луны могут отличаться. Добавьте время и место для расчёта на местный момент. |
| moonPhaseAtReference | Фаза Луны на опорный момент |
| todayBySignTitle | Небо сегодня — для каждого знака |
| todayBySignPrompt | Выберите свой солнечный знак, чтобы прочитать ясный прогноз на сегодня — время рождения не нужно. |
| todaySolarNote | читается по солнечным домам вашего знака |

Note (`moonIn`): Russian needs the prepositional case after «в»
(«Луна в Овне»). Call sites pair `moonIn` with `signPrepositional()` —
see §12; the key itself carries no colon.

## 8. Saturn return, transits, compatibility

| Key | Русский |
| --- | --- |
| natalSaturn | Ваш натальный Сатурн |
| addBirthDetails | Добавить время и место рождения (необязательно) |
| findSaturnReturn | Найти своё возвращение Сатурна |
| saturnDateHelp | Одна дата уже закрепляет годы возвращения. Время и место уточняют даты на несколько дней — но не год. |
| saturnReturnHeading | {ordinal} возвращение |
| returnApprox | Даты рассчитаны по полуденному чтению — со временем и местом рождения они могут сдвинуться на несколько дней в любую сторону. |
| aroundAge29 | около 29 лет |
| aroundAge58 | около 58 лет |
| aroundAge88 | около 88 лет |
| retrogradePass | ретроградный проход |
| threePasses | Три точных прохода: Сатурн пересекает ваш градус, возвращается по нему ретроградно и закрепляет на выходе. Возвращением называется весь этот отрезок. |
| seeSaturnChart | Сатурн в вашей натальной карте |
| whatSaturnMeans | Что значит Сатурн |
| planetReturn | Возвращение: {planet} |
| natalPlanet | {planet} в натальной карте |
| yourChart | Ваша карта |
| theSky | Небо |
| transitRingLede | Постройте карту, затем двигайте ползунок и смотрите, как планеты идут по ней — вперёд или назад, до года. |
| checkTransits | Проверить свои транзиты |
| savedChartHelp | Рассчитанные и сохранённые карты появляются здесь в один тап — следующая проверка обойдётся без ввода. |
| skyAt | Небо на |
| noTransitsWithin | Нет транзитов в пределах |
| activeTransitsWithin | активных транзитов в пределах |
| activeTransitWithin | активный транзит в пределах |
| ofExact | от точного |
| transitMoonOmitted | транзитная Луна не показана — она проходит всю карту за месяц |
| quietSky | Тихое небо по строгому орбису этой страницы. Ничего срочного — загляните через пару дней или расширьте чтение до событий месяца ниже. |
| forYourChart | Для вашей карты |
| allTransits | Все ваши транзиты |
| transitMiddayUtc | {date} · полдень UTC |
| personA | Человек A |
| personB | Человек B |
| sharedChart | Присланная карта |
| sharedWithYou | поделились с вами |
| removeSharedChart | Убрать присланную карту |
| sharedSideHelp | Эта сторона пришла в ссылке — очистите её, чтобы ввести другого человека. |
| name | Имя |
| compareCharts | Сравнить карты |
| sameChart | Это одна и та же карта дважды — выберите две разные. |
| compareSavedHelp | Рассчитанные и сохранённые карты появляются здесь в один тап — второе сравнение быстрее первого. |
| crossChartAspects | межкартных аспектов |
| easeful | лёгкие |
| charged | напряжённые |
| readPairing | Читать пару |
| inviteCompare | Пригласить на сравнение |
| inviteLink | Ссылка-приглашение |
| inviteNote | Ссылка содержит данные рождения этого человека и открывает страницу с заполненной стороной — нам ничего не отправляется. Если это не вы, стоит спросить его согласия. |
| inviteCopied | Ссылка-приглашение скопирована в буфер обмена. |
| inviteWith | Пригласить кого-то сравнить карту с «{name}» |
| inviteNamedNote | Ссылка содержит данные рождения «{name}» и открывает эту страницу с заполненной стороной — нам ничего не отправляется. Если это не вы, стоит спросить согласия. |
| pairingCta | Читать пару {a} и {b} |
| compareSavedHeading | Сравнить: {a} и {b} |
| compareSavedPitch | Две сохранённые карты уже дают готовое сравнение: все аспекты между ними считаются на этом устройстве. |
| compareThese | Сравнить эти две карты |
| addAnotherChart | Добавить ещё карту |
| openDailyBrief | Открыть полный выпуск на сегодня — пока по-английски |

## 9. Baby zodiac

| Key | Русский |
| --- | --- |
| babyDueDate | Предполагаемая дата родов |
| babyCompute | Прочитать небо на эту дату |
| babyNeedDate | Сначала введите дату. |
| babyError | Не получилось рассчитать небо. Попробуйте ещё раз. |
| babySunHead | Солнечный знак — почти наверняка |
| babySunSingle | Рождение в этот день даёт Солнце в знаке |
| babySunNearEdge | Дата стоит у самой границы знака, так что рождение на день-другой раньше или позже может сместить Солнце в знак |
| babySunNearEdgeTail | — решает дата рождения. |
| babySunSplitA | В этот день Солнце меняет знак: ребёнок родится под знаком |
| babySunSplitOr | или |
| babySunSplitTail | в зависимости от часа. Решает точный момент рождения. |
| babyNoonNote | знаки читаются на полдень всемирного времени |
| babyMoonHead | У лунного знака несколько вариантов |
| babyMoonBody | Луна меняет знак каждые два-три дня, так что неделя родов обычно охватывает два-три лунных знака. Дети, рождённые в одну неделю, могут нести разные — решают день и час рождения. |
| babyRetroHead | Ретроградные при рождении |
| babyRetroBody | эти планеты в своём ретроградном отрезке около даты родов. В натальной карте ретроградная планета читается как более обращённая внутрь — это обычное дело, чинить нечего. |
| babyRisingHead | Асцендент — не узнать до минуты |
| babyRisingBody | Асцендент меняется примерно каждые два часа, и никакая дата родов его не предскажет. Это единственная позиция, которая ждёт свидетельства о рождении. |
| babyDateLink | Разобрать этот день рождения подробно |
| babyChartLink | После рождения: полная карта |

## 10. Profile, saved charts, sync, digest

| Key | Русский |
| --- | --- |
| savedCharts | Сохранённые карты |
| profile | Ваш профиль |
| welcomeBack | С возвращением. |
| savedChartAria | Ваша сохранённая карта |
| todayAgainstChart | Сегодня на фоне вашей карты |
| yourCharts | Ваши карты |
| recommendedNext | Что дальше |
| todayForName | Сегодня для карты «{name}» |
| savedChartTodayBody | Прочитайте сегодняшнее небо рядом с сохранённой картой. Если что-то откликнулось, сохраните наблюдение и вернитесь к нему в своей ленте. |
| openSavedChart | Открыть сохранённую карту |
| pfdToday | Сегодня для этой карты |
| pfdComing | Что впереди у этой карты |
| pfdYearAhead | Год вперёд для этой карты |
| pfdYearBusy | Считаем год на вашем устройстве — несколько секунд… |
| pfdYearNote | Рассчитано по вашей сохранённой карте: точные даты на ближайшие двенадцать месяцев. |
| saveYearAheadNote | Сохраните карту, чтобы открывать её в «Сегодня» и возвращаться без повторного ввода данных рождения. |
| pfdChartPick | Карта |
| pfdQuietSky | Тихое небо для этой карты сегодня — ничего в пределах 3° от натальных точек. |
| pfdQuietAhead | На горизонте этой карты в рассчитанном окне нет крупного. |
| pfdSaturnBusy | Считаем окна Сатурна на вашем устройстве… |
| pfdEmptyTitle | Ваше небо — после первой сохранённой карты |
| pfdEmptyBody | Сохраните натальную карту, и эта страница будет каждый день открываться её транзитами, домами и тем, что для неё впереди. |
| pfdWindows | окна |
| nothingSaved | Пока ничего не сохранено. |
| emptyProfile | Сохранённые карты будут жить здесь, сначала на вашем устройстве. Рассчитайте карту и нажмите «Сохранить эту карту». |
| saved | сохранено |
| syncedWhenSignedIn | синхронизируются после входа |
| storedBrowser | хранятся в этом браузере |
| timeUnknown | время неизвестно |
| needsTime | нужно время |
| syncOn | Синхронизация включена |
| keepEveryDevice | Карты на всех устройствах |
| signedIn | Вход выполнен |
| signedInAs | Вы вошли как {email} |
| syncCopyOn | Сохранённые карты и удаления синхронизируются между устройствами. |
| syncCopyOff | Сохраняйте карты на этом устройстве. Войдите, когда захотите видеть их везде. |
| checkEmail | Проверьте почту — там ссылка для входа. Страница синхронизируется после возвращения. |
| syncFailed | Синхронизация не удалась. Попробуйте ещё раз. |
| syncing | Синхронизируем… |
| synced | Синхронизировано |
| syncNow | Синхронизировать |
| signOut | Выйти |
| emailSyncAria | Почта для синхронизации профиля |
| sending | Отправляем… |
| sendSignIn | Отправить ссылку для входа |
| removeChartConfirm | Удалить «{name}» с этого устройства? |
| chartSavedBeforeLink | Сохранено в ваши карты. Войдите |
| chartSavedLink | здесь |
| chartSavedAfterLink | для доступа к ним на всех устройствах. |
| weeklyDigestTitle | Еженедельное письмо о небе |
| weeklyDigestCopy | Одно письмо в неделю: небо на фоне ваших сохранённых карт. Отписаться можно в любой момент. |
| weeklyDigestAria | Подписка на еженедельный дайджест |
| digestSaved | Настройка дайджеста сохранена. |
| digestFailed | Не удалось обновить настройку дайджеста. Попробуйте ещё раз. |
| pfdYearError | Не удалось завершить разбор на год вперёд. Попробуйте снова. |
| chartSingular | карта |
| chartPlural | карты |
| savedChartSingular | сохранённая карта |
| savedChartPlural | сохранённые карты |

Counting forms (see §12): `chartSingular` карта · `chartPlural` карты/карт ·
`savedChartSingular` сохранённая карта · `savedChartPlural` сохранённые
карты/сохранённых карт — the current two-form system cannot pick
correctly; the plural helper decides (1 карта · 2 карты · 5 карт).

## 11. Email capture and confirmation (growth keys)

| Key | Русский |
| --- | --- |
| emailCaptureKicker | Бесплатный еженедельный прогноз |
| emailCaptureTitle | Неделя вперёд. |
| emailCapturePersonalTitle | {sign}: ваша неделя впереди. |
| emailCaptureCopy | Еженедельный прогноз для вашего знака. Бесплатно, отписка в любой момент. |
| emailCaptureEmailLabel | Адрес почты |
| emailCaptureEmailPlaceholder | you@example.com |
| emailCaptureSignLegend | Ваш солнечный знак (необязательно) |
| emailCaptureNoSign | Без знака |
| emailCaptureUsingSign | Ваш солнечный знак: {sign} |
| emailCaptureChangeSign | Изменить |
| emailCaptureSubmit | Прислать мне прогноз |
| emailCaptureSubmitting | Подключаем… |
| emailCaptureSuccess | Проверьте почту, чтобы подтвердить подписку. |
| emailCaptureErrorTitle | Подписка недоступна |
| emailCaptureError | Не удалось оформить подписку. Попробуйте ещё раз. |
| emailCapturePrivacy | Мы храним вашу почту только с выбранным знаком — и никогда данные рождения. |
| emailCaptureHoneypot | Оставьте это поле пустым |
| emailPendingTitle | Проверьте почту. |
| emailPendingBody | Перейдите по ссылке подтверждения из письма — подписка начнётся после этого. |
| emailConfirmSubject | Подтвердите подписку на Zodiacs.org |
| emailConfirmMessage | Подтвердите, что хотите получать письма Zodiacs.org: |
| emailConfirmIgnore | Ссылка действует 48 часов. Если вы ничего не запрашивали, просто проигнорируйте письмо — ничего подписано не будет. |
| emailConfirmTitle | Последняя проверка. |
| emailConfirmBody | Подтвердите подписку, чтобы она началась. До этого ничего не активно. |
| emailConfirmAction | Подтвердить подписку |
| emailConfirmedTitle | Подписка подтверждена. |
| emailConfirmedBody | Каждое письмо содержит ссылку для отписки. |
| emailConfirmInvalidTitle | Ссылка недействительна. |
| emailConfirmInvalidBody | Она могла истечь — ссылки действуют 48 часов — или уже быть использованной. Запросите новую в любой форме подписки на сайте. |
| emailReturnHome | Вернуться на Zodiacs.org |

Note: the RU weekly capture launches with the weekly product (current
committed state). If the Phase 3 daily flag is on at RU release time, the
daily variants are translated in a follow-up deck revision — the daily
capture module is EN-only by design today.

## 12. Grammar the simple system cannot express (required additions)

1. **Plural categories.** Russian: `one` (1, 21, 31…), `few` (2–4,
   22–24…), `many` (0, 5–20, 25–30…), fractional `other`. Affected keys:
   chart counts («{n} карта / {n} карты / {n} карт»), saved-chart counts,
   aspect counts («{n} аспект / аспекта / аспектов»), transit counts
   («{n} активный транзит / активных транзита / активных транзитов»),
   place counts, window counts, year/day spans. Contract: Sol adds an
   `Intl.PluralRules`-backed `tp(locale, key, n)` with per-category
   message keys (`key.one/.few/.many`); the deck supplies all three
   forms wherever a count renders.
2. **Case after prepositions.** «Луна в {sign}» needs prepositional
   case: Овне, Тельце, Близнецах, Раке, Льве, Деве, Весах, Скорпионе,
   Стрельце, Козероге, Водолее, Рыбах. Contract: a
   `signPrepositional` map beside `SIGN_NAME_OVERRIDES.ru` — never
   string-concatenate the nominative into «в …». Where a call site cannot
   inflect, the copy puts the sign after «в знаке» / «под знаком» /
   «в знак» so the nominative is correct (`babySunSingle`,
   `babySunSplitA`, `babySunNearEdge`). Automatic chart names read
   «Солнце в Раке · 1990-01-01» (`autoNameSunTemplate`).
4. **Names in templates.** A chart or person name arrives in the
   nominative and cannot be declined, so `{name}` is always set in
   «ёлочки» as a label («Сегодня для карты «{name}»», «Карта «{name}»: …»)
   instead of being placed in a governed case.
5. **Gendered planet names.** «Ретроградный {planet}» and «Натальный
   {planet}» break on Луна and Венера; the catalog uses the gender-neutral
   «Ретроградность: {planet}» and «{planet} в натальной карте».
3. **Ordinal returns.** `saturnReturnHeading` «{ordinal} возвращение»
   works with the provided Первое/Второе/Третье/Четвёртое (neuter
   agreement with «возвращение») — the EN First/Second keys map 1:1.

## 13. Sign names, dates, essences (signs.ts overrides)

Nominative names (SIGN_NAME_OVERRIDES.ru): Овен, Телец, Близнецы, Рак,
Лев, Дева, Весы, Скорпион, Стрелец, Козерог, Водолей, Рыбы.

Dates (SIGN_DATES_OVERRIDES.ru, Latin digits, RU month abbreviations):
с 21 мар по 19 апр · с 20 апр по 20 мая · с 21 мая по 20 июн · с 21 июн по
22 июл · с 23 июл по 22 авг · с 23 авг по 22 сен · с 23 сен по 22 окт · с
23 окт по 21 ноя · с 22 ноя по 21 дек · с 22 дек по 19 янв · с 20 янв по
18 фев · с 19 фев по 20 мар.

Essences (SIGN_ESSENCE_OVERRIDES.ru):

| Знак | Суть |
| --- | --- |
| Овен | Первый со старта — прямой, быстрый, не боится начинать. |
| Телец | Твёрдые руки, хороший вкус и долгая память на уют. |
| Близнецы | Быстрые, любопытные, созданы для разговора. |
| Рак | Сначала чувствует, всё помнит, бережёт то, что любит. |
| Лев | Тёплое сердце, выразительность, рождён для света. |
| Дева | Точная, полезная, тихо ведёт всё хозяйство. |
| Весы | Взвешивают всё — ради красоты и ради справедливости. |
| Скорпион | Глубина, выдержка и взгляд, который не отвести. |
| Стрелец | Дальняя дорога, широкая мысль, честный смех. |
| Козерог | Долгий подъём, сухой юмор, результат по расписанию. |
| Водолей | Свой угол зрения — и дверь, открытая будущему. |
| Рыбы | Мягкая настройка на всех, море внутри. |

## 14. Astrology vocabulary and register (locked 2026-12-14, ZOD-518)

This section is the single glossary for every Russian Learn article, placement
page, guide and tool string. The 120 Russian placement articles (Sun, Moon and
the other planets in the twelve signs) and everything after them follow it
word for word. If a draft needs a term that is not here, add the term here in
the same pull request; do not invent a second spelling in an article. Where an
older table in this deck or a shipped string disagrees, this section wins and
the string is a leftover to fix.

### 14.1 Register

- **«вы», always.** Address the reader as «вы» (lowercase mid-sentence, never
  «Вы» as a courtesy capital), never «ты». Instructions use the polite
  imperative («Введите дату», «Посмотрите, где…»). Headings use a noun phrase
  or a question, not an imperative.
- **Mandatory «ё».** Write «ё» wherever it is pronounced, in body copy,
  headings, FAQ answers, alt text and metadata alike: ещё, её, всё, расчёт,
  надёжный, звёзды, тёплый, чётко, обострённый, учёт, твёрдый, полёт, берёт,
  ребёнок, чёрный. A «е» where «ё» belongs is a defect.
- **Zero em and en dashes.** No «—» and no «–» anywhere in Russian copy,
  including titles, descriptions, alt text, FAQ questions, numeric ranges and
  the «—» that Russian grammar usually puts between subject and predicate. The
  hyphen stays only inside words («два-три дня», «по-английски», «Нью-Мексико»).
  Replace a dash by the pattern that fits, never by a blind swap:
  - definition («Асцендент — это знак…»): «Асцендентом называют знак…», or a
    colon in a short note («Асцендент: знак, восходящий…»);
  - subject and predicate noun («Луна — как вы чувствуете»): repeat or supply
    the verb («Луна описывает, как вы чувствуете»);
  - comparative or gapped clause («Марс — за неделю, Плутон — годами»): drop
    the dash and keep the comma («Марс за неделю, Плутон годами»);
  - inserted phrase between two dashes: commas, or parentheses when the
    insert is a list or an aside;
  - introduction of a value or an example: a colon;
  - numeric range: «с 21 мар по 19 апр», «от 12 до 31 года», or the hyphen for
    a short pair of numbers («2-3 дня» is allowed, «2–3» is not);
  - the English-only suffix: «(пока по-английски)», as in `ru.ts`.
- **Quotes** are «ёлочки»; a chart or person name is a label inside them and
  is never declined.
- **Sign names after «в».** Use `signInRu()` (`src/lib/sign-ru.ts`) or the
  `signPrepositional` map: «в Овне, в Тельце, в Близнецах, в Раке, **во Льве**,
  в Деве, в Весах, в Скорпионе, в Стрельце, в Козероге, в Водолее, в Рыбах».
  Before «Льве» the preposition is «во», not «в»: «во Льве», «Солнце во Льве».
  Never write «в Льве», and never concatenate the nominative after «в».
- **Plain voice.** The house voice rules apply in Russian: calm, specific, no
  fate language, no «гарантирует»; the sky «подсказывает», a placement
  «описывает», «показывает», «часто связывают с». A reading is what astrology
  makes of a computed position and says so; it is not a verdict on the
  person.
- **Latin script and digits.** `Zodiacs.org`, `Astrofolio` and `Registry`
  stay in Latin script. Dates, times, degrees, UTC and coordinates keep Latin
  digits; a decimal uses the comma («29,5 суток»); a degree is «15° Овна».

### 14.2 Bodies

| English | Русский | Notes |
| --- | --- | --- |
| Sun, Moon | Солнце, Луна | Capitalised as bodies in running text; «солнечный знак», «лунный знак» are lowercase. |
| Mercury, Venus, Mars | Меркурий, Венера, Марс | |
| Jupiter, Saturn | Юпитер, Сатурн | |
| Uranus, Neptune, Pluto | Уран, Нептун, Плутон | |
| North Node, South Node | Северный узел, Южный узел | Both together: «лунные узлы». |
| ascendant, descendant | асцендент, десцендент | Not «восходящий знак» as a term; «восходящий знак» may gloss it once. |
| Midheaven, IC | Середина неба (MC), IC | |

**Personal and outer planets.** Two group names, used exactly like this.

| Group | Planets | Name in Russian |
| --- | --- | --- |
| Personal | Sun, Moon, Mercury, Venus, Mars | **личные планеты** (the Sun and Moon together are «светила», as in the daily copy) |
| Outer | Uranus, Neptune, Pluto | **внешние планеты**; the sign each one holds is shared by a generation, so say «поколенческий знак» for the sign, never «поколенческая планета» |

Jupiter and Saturn belong to neither group. Name them directly. When a
sentence needs the slow bodies together (Jupiter, Saturn and the outer
planets), say «медленные планеты», the phrase already used in the privacy
page and the sky calendar. Never «социальные», «высшие» or «дальние» planets,
and never «транссатурновые».

A sentence about Uranus, Neptune or Pluto in a sign says that the sign is
shared by everyone born over several years, and that it shows up in a chart
through the house it occupies and its aspects to the personal planets.

**Benefics and malefics.** The traditional pair stays as «бенефик» and
«малефик» (plural «бенефики», «малефики»), and only when the article is
reporting what the old texts said, never as a verdict on a person or a day.
Venus and Jupiter are the benefics; Saturn is the «большой малефик» and Mars
the «малый малефик». First use in an article carries a plain gloss:
«малефик (так старые тексты называли планету, с которой связывали трудности)».
Never «злая планета», «добрая планета», «вредная», and never a sentence that
says a malefic «приносит» or «несёт» anything.

### 14.3 Aspects, signs and houses

| English | Русский | Notes |
| --- | --- | --- |
| aspect | аспект | |
| conjunction | соединение | Not «конъюнкция». |
| sextile | секстиль | |
| **square** | **квадратура** (plural «квадратуры») | **Never «квадрат».** «Квадрат» is the geometric shape; the catalog, the daily copy and the horoscope labels all write the 90° aspect as «квадратура». «Квадратура Сатурна к Луне», «в квадратуре к Солнцу». |
| trine | трин | Not «тригон». «Трины», «в трине к Венере». |
| opposition | оппозиция | Not «противостояние». |
| orb | орбис | |
| applying, separating | сходящийся, расходящийся | As in `ru.ts`: «сходящийся аспект», «расходящийся аспект». |
| retrograde, direct | ретроградный, директный | Planet names: use the gender-neutral frame «Ретроградность: {planet}» as in `ru.ts`. |
| station | станция | As shipped in the daily copy: «ретроградная станция», «директная станция». Not «стояние». |
| transit | транзит | The current position of a planet against a point of the chart. |
| return | возвращение | «Возвращение Сатурна», «солярное возвращение», «лунарное возвращение». |

Houses: «1-й дом» to «12-й дом», plural «дома»; «куспид», «пустой дом».
House systems keep their English-derived names («Плацидус», «равные дома»,
«целознаковые дома»).

**Elements.** огонь, земля, воздух, вода. The sign sentence reads «знак огня»,
«знак воды».

**Modalities (`модальность`).** The word for the three-way division is
«модальность», and the three values are «кардинальная», «фиксированная» and
«мутабельная» (agreeing with «модальность»; for a sign, «кардинальный знак»,
«фиксированный знак», «мутабельный знак»). **«Крест» is not the name of the
division.** «Кардинальный крест» and its siblings name a chart configuration
of four planets in one modality (the cardinal cross), and nothing else:
write «кардинальный крест» only when a placement article describes that
configuration, and never as a synonym for «кардинальная модальность». The
phrase to avoid is «знак креста». The sign guides keep their short form
«кардинальный знак огня».

### 14.4 Moon phases and the sky

Phases: Новолуние, Растущий серп, Первая четверть, Растущая Луна, Полнолуние,
Убывающая Луна, Последняя четверть, Убывающий серп (capitalised as names of
phases in headings, lowercase in the middle of a sentence). «Лунный знак»,
«солнечный знак», «асцендент» (the three together: «большая тройка»).

Eclipses: «солнечное затмение», «лунное затмение»; «новолуние» and
«полнолуние» in running text.

### 14.5 Copy of record

Before an article is merged, search it for the two dash characters, for
«квадрат» and «квадраты» as whole words, for «в Льве», for «Вы» in the middle
of a sentence, and for any «е» in a word on the «ё» list above. The glossary in this section outranks the shorter
vocabulary lines in earlier sections of the deck.

## 15. Route metadata (title · description)

This table is the Open Graph card copy, pinned in `src/strings/seo.ru.mjs`
(the committed cards in `public/assets/og/v2/ru/` are rendered from it, so a
change here means regenerating the cards). The spaced dashes in this
table are the card catalogue as committed: `verify-og-cards` pins a digest of
it, so they leave only when the Russian cards are redrawn
(`npm run data:og -- --only-ru`), in a pull request of their own. The page
titles and descriptions in the pages themselves already follow §14.1.

| Route | Title | Description |
| --- | --- | --- |
| /ru/ | Zodiacs.org — натальные карты и астрология без мистики | Бесплатные натальные карты, совместимость и гиды по знакам. Всё считается приватно в вашем браузере и объясняется простым языком. |
| /ru/tools/ | Астроинструменты — карта, совместимость, транзиты | Бесплатные инструменты: натальная карта, лунный знак, асцендент, фаза Луны, возвращение Сатурна, транзиты. Приватно, в браузере. |
| /ru/birth-chart/ | Бесплатная натальная карта — Солнце, Луна и асцендент | Рассчитайте натальную карту: Солнце, Луна, асцендент, планеты, дома и их значение. Приватно в браузере, объяснено простым языком. |
| /ru/compatibility/ | Совместимость по натальным картам | Сравните две карты: каждый межкартный аспект, рассчитанный честно и приватно на вашем устройстве. |
| /ru/moon-sign/ | Лунный знак — узнать по дате рождения | Найдите свой лунный знак по дате рождения. Считается в браузере, с честными оговорками, когда Луна меняла знак. |
| /ru/rising-sign/ | Асцендент — рассчитать по времени рождения | Асцендент меняется каждые два часа. Рассчитайте свой по дате, времени и месту — приватно в браузере. |
| /ru/moon-phase/ | Фаза Луны при рождении | Узнайте фазу Луны на любую дату — освещённость, знак и что это значит, без мистики. |
| /ru/saturn-return/ | Возвращение Сатурна — когда и что это | Годы и точные даты вашего возвращения Сатурна, рассчитанные по эфемеридам, с тремя проходами. |
| /ru/transits/ | Транзиты сегодня — небо на фоне вашей карты | Постройте карту и смотрите сегодняшние транзиты к ней — с орбисами, градусами и временем UTC. |
| /ru/baby-zodiac/ | Знак ребёнка по дате родов | Что можно знать о знаках ребёнка до рождения — честно: Солнце почти наверняка, Луна — один из нескольких, асцендент ждёт минуты. |
| /ru/profile/ | Ваши сохранённые карты | Карты, которые вы сохранили, — сначала на устройстве, при входе на всех устройствах. |
| /ru/methodology/ | Методология — как мы считаем | Эфемериды, системы домов, орбисы и правила публикаций: как устроены расчёты Zodiacs.org. |
| /ru/privacy/ | Конфиденциальность | Что мы храним, чего не храним и почему расчёты остаются в вашем браузере. |
| /ru/disclosure/ | Раскрытие информации | Открытые сведения о проекте, источниках данных и коллекционном крыле. |
| /ru/404/ | Страница не найдена | Такой страницы нет. Начните с главной или с инструментов. |
| /ru/{sign}/ | {Знак}: даты, характер, совместимость | Гид по знаку {Знак}: даты, стихия, управитель, сильные стороны и как знак ведёт себя в отношениях. |

Page `<title>` and meta description are set in `src/pages/ru/**` and, since
the 2026-10-05 audit, lead with the search phrase on the tool routes. Where
they differ from the card copy above:

| Route | Page title | Page description (if different) |
| --- | --- | --- |
| /ru/tools/ | Астрологические калькуляторы — натальная карта, транзиты | — |
| /ru/birth-chart/ | Натальная карта онлайн бесплатно — Солнце, Луна, асцендент | — |
| /ru/compatibility/ | Совместимость по натальным картам — синастрия онлайн | — |
| /ru/moon-sign/ | Лунный знак по дате рождения — рассчитать онлайн | — |
| /ru/rising-sign/ | Асцендент по времени и месту рождения — рассчитать | — |
| /ru/moon-phase/ | Фаза Луны сегодня и в день рождения — калькулятор | — |
| /ru/saturn-return/ | Возвращение Сатурна: калькулятор дат — когда и что это | Годы и точные даты вашего возвращения Сатурна по эфемеридам, с тремя проходами. Введите дату рождения — расчёт в браузере, без регистрации. |
| /ru/transits/ | Транзиты планет сегодня — к вашей натальной карте | — |
| /ru/baby-zodiac/ | Какой знак зодиака будет у ребёнка — по дате родов | — |

## 16. English-only destination labels (deferred seams)

Rule: an RU page never links an English destination silently. The link
keeps its RU label and carries one quiet suffix, comma-set, small:

- Inline suffix: «— пока по-английски» (e.g., «Сегодняшний гороскоп — пока
  по-английски»).
- Tooltip/aria: «Материал пока доступен по-английски».
- Section note (today/horoscope modules on RU pages):
  «Ежедневные выпуски пока выходят по-английски. Расчётные данные ниже —
  для любого языка.»
- Never «coming soon», no dates promised.

## 17. Legal and trust wording

| Context | Русский |
| --- | --- |
| Privacy anchor line | Расчёты выполняются в вашем браузере. Данные рождения не отправляются на сервер, если вы сами не включаете синхронизацию. |
| Sync consent line | Синхронизация хранит выбранные карты в вашем аккаунте, чтобы показывать их на других устройствах. Включается только вами и выключается в один клик. |
| Non-determinism line | Астрология здесь служит языком наблюдения, а не приговором. Мы описываем паттерны и даты; выводы остаются за вами. |
| No-advice line | Ничто на сайте не является медицинским, финансовым или юридическим советом. |
| Registry note | Коллекционное крыло — архив записей: только чтение, без кошельков, подписей и предложений что-либо купить. |
| Fonts line (footer) | Шрифты под лицензией OFL. |
| GeoNames credit | Данные о местах: GeoNames (CC BY 4.0). |

Never state or imply native-speaker/human review; never mention internal
tooling in consumer copy. The trust register is the work itself: receipts,
UTC times, degrees.

## 18. Trust lines and Registry cross-links (catalog keys)

These keys joined the catalog after the launch deck. The wing is named
«Реестр» in running Russian copy; the brand tokens `Astrofolio`
(`navCollect`) and `Registry` (`footerRegistry`) stay in Latin script.

| Key | Русский |
| --- | --- |
| trustIntro | Ваша карта может помочь вам задуматься о своих потребностях, сильных сторонах и отношениях. |
| trustOtherIntro | Эта карта может помочь вам задуматься о потребностях, сильных сторонах и отношениях этого человека. |
| trustPairIntro | Ваши различия могут стать отправной точкой для понимания друг друга. |
| trustReturnIntro | Карта возвращения даёт повод задуматься о том, что вы хотите развивать дальше. |
| trustSaturnIntro | Возвращение Сатурна даёт повод задуматься об обязательствах, которые вы хотите сохранить. |
| trustDueIntro | Предполагаемая дата родов даёт представление о небе около рождения ребёнка, но не определяет его натальную карту. |
| trustQuestions | Частые вопросы |
| trustFreeQuestion | Это бесплатно? |
| trustFreeAnswer | Наши астрологические инструменты и гиды бесплатны и не требуют регистрации. Zodiacs.org также управляет Astrofolio, коллекцией токенов Зодиака. |
| trustDisclosure | Читайте наше раскрытие информации |
| trustAccuracyQuestion | Насколько точны карты? |
| trustAccuracyAnswer | Мы сверяем расчёты положений планет с эталонными астрономическими данными. Точность карты также зависит от введённых данных рождения; астрология остаётся интерпретационной практикой, а не научно подтверждённым прогнозом. |
| trustMethodology | Как мы рассчитываем карты |
| trustMath | Проверьте наши расчёты |
| trustInstant | Рассчитанный момент UTC |
| trustReference | Опорный момент UTC — время рождения неизвестно; без асцендента и домов |
| trustSkyReference | Опорный момент UTC — время не указано |
| trustRecordInstant | Момент публичной записи в UTC |
| trustMissingInstant | Исходный момент UTC не был передан вместе с этими положениями. |
| trustReturnInstant | Момент возвращения в UTC |
| trustApproxReturn | Приблизительный момент возвращения в UTC — на основе опорного времени рождения |
| trustGuideNotice | Guide отправляет ваши вопросы, недавние сообщения Guide и включённый публичный контекст страницы или неба в наш облачный сервис. Он не прикрепляет автоматически вашу сохранённую натальную карту или личные положения планет. Не вводите в Guide личные данные рождения. |
| trustWalletNotice | Zodiacs.org не подключает кошельки, не запрашивает подписи и не отправляет транзакции. Для проверки публичного адреса используется адрес, который вы вставляете. Ссылки для покупки открывают независимые сервисы с собственными условиями и рисками. |
| trustGamesTitle | Игры Зодиака |
| trustGamesScore | Двенадцать команд знаков соревнуются за очки участия: 100 за первое вступление, затем 25 за одну отметку в неделю UTC. Репосты и покупки токенов не дают очков. |
| trustGamesLink | Смотреть таблицу |
| trustGamesIndependent | Участие бесплатно. Владение токенами и их цены не влияют на счёт. |
| trustAddressGuide | Как купить Zodiac |
| trustAddressIntro | Выберите знак, чтобы проверить его официальный публичный адрес. Покупка происходит в независимом сервисе. |
| buyWithFomo | Купить через Fomo |
| recordLabel | Реестр |
| recordOneOfTwelve | также есть среди Двенадцати — это каноническая запись в Реестре, пока по-английски. |
| recordViewLink | Посмотреть запись — пока по-английски → |
| recordChartSun | Ваш солнечный знак: {sign}. |
| recordChartBody | {sign} входит в число Двенадцати — со своим образом, историей и официальной записью в Реестре, пока по-английски. |
| recordChartLink | Открыть Реестр: {sign} — пока по-английски → |
