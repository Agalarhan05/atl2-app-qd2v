/*
 * Atletica: данные клуба для приложения. Файл собран из публичных данных сайта клуба и базы знаний
 * (тексты дословно, без правок). Чего в источнике нет, там null. Подробно, откуда что: state/357-app/data-README.md
 *
 * Все пути картинок относительные от корня www (например "img/clubs/etazhi/et-m-hall-01.webp").
 * Дни недели: числа 1..7 (1 = понедельник, 7 = воскресенье). Время: "07:00". Закрытие "00:00" = полночь.
 * Цены: рубли, числом. Только базовые цены, без скидок и акций.
 * Мужские и женские кадры/залы/тренеры помечены side: 'men' | 'women'; в одной ленте их смешивать нельзя.
 *
 * CLUBS[]: {
 *   id, name, short, address, addressFull, howToGet: string[], phone, phoneE164, whatsapp,
 *   geo: [lat, lon] | null, parking, areaM2: number | null, about, scheduleKind: 'open' | 'gender_days',
 *   sharedHall: boolean   // true: один зал, мужчины и женщины ходят в разные дни (Этажи, Миркато)
 *   hoursAll: { "1".."7": {open, close} },
 *   halls[]: { id, name, kind: 'men' | 'women' | 'mixed', floor, tagline, description,
 *              hours: { "<weekday>": {open, close} },   // только те дни, когда зал работает
 *              genderDays: null | { weekdays: number[] }, amenities: string[] },
 *   zones: string[],
 *   photos[]: { src, hall, side, zone, zoneLabel, alt, w, h },
 *   hero: { men: src, women: src }, facade: null
 * }
 * TARIFFS[]: { id, clubId, hallId, title, kind: 'membership' | 'single', months: number | null, visits: 1 | null,
 *   price: number, priceNote: string | null, cocktails: number | null, guestVisits: number | null,
 *   freeze: string | null, freezeDays: number | null, bonusNote: string | null, conditions: string | null,
 *   validFrom: 'YYYY-MM-DD' | null }
 * SERVICES[]: { id, clubId: string | null, name, price: string | null, note: string | null }   // сетевой абонемент и пр.
 * INCLUDED: { bonuses: {cocktails, guestVisits, freeze}, byClub: { <clubId>: {
 *   inMembership: [{name, side: 'men' | 'women' | 'both'}], paidExtra: [{name, side, priceNote}] } } }
 * TRAINERS[]: { id, name, clubId, hallId, side, role, experience, titles, specializations: string[], education,
 *   photo: src | null, photoW, photoH, about: string | null, price: null }   // цен на персональные тренировки в источнике по тренерам нет
 * SCHEDULE[]: { id, clubId, hallId, weekday, time, durationMin, title, trainer, month }   // групповые, только женские залы
 * SCHEDULE_NOTE: string
 * NEWS[]: { id, kind: 'news' | 'event', title, lede, text, date: 'YYYY-MM-DD', eventDate, image: src | null, imageW, imageH,
 *   clubId: string | null (null = вся сеть), side: 'women' | null }   // null = общая новость, показывать всем; 'women' только в женской ленте
 * CONTACTS: { network, phones[], instagram, instagramHandle, instagramWoman, telegram, site, slogan }
 * MEDIA: { heroes: [{src, side, club, w, h}], video: src | null }
 */

export const CLUBS = [
 {
  "id": "beybulatova",
  "name": "Atletica на Бейбулатова",
  "short": "Бейбулатова",
  "address": "ул. Бейбулатова, 31",
  "addressFull": "Махачкала, Ленинский район, ул. Бейбулатова, 31",
  "howToGet": [
   "ул. Бейбулатова, 31",
   "В городе говорят: Редукторный («Редуха»)",
   "Вход у мужского и женского залов общий, есть лифт.",
   "Мужской зал находится на 2 этаже, женский на 3. У каждого зала свой отдел продаж на своём этаже."
  ],
  "landmarkKb": "Мужской и женский залы в одном здании: мужской — 2 этаж, женский — 3 этаж; вход общий, есть лифт. У каждого зала свой отдел продаж на своём этаже. У женского зала свой WhatsApp (в контактах сети) — женщине, которая пишет на номер мужского зала, его дают",
  "phone": "8 988 293-11-93",
  "phoneE164": "+79882931193",
  "whatsapp": "https://wa.me/79882931193",
  "geo": [
   42.967078,
   47.531158
  ],
  "parking": "бесплатная, городская (не клубная)",
  "areaM2": null,
  "about": "Атлетика на Бейбулатова — флагманский фитнес-клуб сети в Махачкале, в Редукторном.",
  "scheduleKind": "open",
  "sharedHall": false,
  "hoursAll": {
   "1": {
    "open": "07:00",
    "close": "00:00"
   },
   "2": {
    "open": "07:00",
    "close": "00:00"
   },
   "3": {
    "open": "07:00",
    "close": "00:00"
   },
   "4": {
    "open": "07:00",
    "close": "00:00"
   },
   "5": {
    "open": "07:00",
    "close": "00:00"
   },
   "6": {
    "open": "08:00",
    "close": "23:00"
   },
   "7": {
    "open": "08:00",
    "close": "23:00"
   }
  },
  "halls": [
   {
    "id": "beybulatova-men",
    "name": "Мужской зал",
    "kind": "men",
    "floor": 2,
    "tagline": "Флагман сети на Бейбулатова",
    "description": "В зале есть помост для становой тяги и зона тяжёлой атлетики, а после тренировки можно сходить в хаммам.",
    "hours": {
     "1": {
      "open": "07:00",
      "close": "00:00"
     },
     "2": {
      "open": "07:00",
      "close": "00:00"
     },
     "3": {
      "open": "07:00",
      "close": "00:00"
     },
     "4": {
      "open": "07:00",
      "close": "00:00"
     },
     "5": {
      "open": "07:00",
      "close": "00:00"
     },
     "6": {
      "open": "08:00",
      "close": "23:00"
     },
     "7": {
      "open": "08:00",
      "close": "23:00"
     }
    },
    "genderDays": null,
    "amenities": [
     "Тренажёрный зал",
     "Два полотенца",
     "Хаммам",
     "Финская парная",
     "Зона бокса",
     "Ледяная бочка"
    ]
   },
   {
    "id": "beybulatova-women",
    "name": "Женский зал",
    "kind": "women",
    "floor": 3,
    "tagline": "Целый этаж только для женщин",
    "description": "Женский зал находится на 3 этаже и работает каждый день. Здесь итальянские тренажёры, кардиозона, свободные веса и групповые.",
    "hours": {
     "1": {
      "open": "07:00",
      "close": "00:00"
     },
     "2": {
      "open": "07:00",
      "close": "00:00"
     },
     "3": {
      "open": "07:00",
      "close": "00:00"
     },
     "4": {
      "open": "07:00",
      "close": "00:00"
     },
     "5": {
      "open": "07:00",
      "close": "00:00"
     },
     "6": {
      "open": "08:00",
      "close": "23:00"
     },
     "7": {
      "open": "08:00",
      "close": "23:00"
     }
    },
    "genderDays": null,
    "amenities": [
     "Тренажёрный зал",
     "Два полотенца",
     "Хаммам",
     "Зона бокса",
     "Сквош",
     "Соляная сауна"
    ]
   }
  ],
  "zones": [
   "Тренажёрный зал",
   "Два полотенца",
   "Хаммам",
   "Финская парная",
   "Зона бокса",
   "Ледяная бочка"
  ],
  "photos": [
   {
    "src": "img/clubs/beybulatova/bey-m-hall-01.webp",
    "hall": "beybulatova-men",
    "side": "men",
    "zone": "hall",
    "zoneLabel": "Тренажёрный зал",
    "alt": "Длинный мужской зал на Бейбулатова: ряд силовых стоек со штангами, гири и полоса искусственной травы вдоль зала",
    "w": 1000,
    "h": 555
   },
   {
    "src": "img/clubs/beybulatova/bey-m-free-01.webp",
    "hall": "beybulatova-men",
    "side": "men",
    "zone": "free",
    "zoneLabel": "Свободные веса",
    "alt": "Двухъярусная стойка с гантелями у зеркальной стены",
    "w": 1000,
    "h": 667
   },
   {
    "src": "img/clubs/beybulatova/bey-m-cardio-01.webp",
    "hall": "beybulatova-men",
    "side": "men",
    "zone": "cardio",
    "zoneLabel": "Кардио",
    "alt": "Ряд беговых дорожек вдоль всего зала",
    "w": 1000,
    "h": 562
   },
   {
    "src": "img/clubs/beybulatova/bey-m-fight-01.webp",
    "hall": "beybulatova-men",
    "side": "men",
    "zone": "fight",
    "zoneLabel": "Единоборства",
    "alt": "Октагон для единоборств с баннерами «Бразильское джиу-джитсу», «Каратэ», «Ушу-саньда»",
    "w": 1000,
    "h": 470
   },
   {
    "src": "img/clubs/beybulatova/bey-m-spa-01.webp",
    "hall": "beybulatova-men",
    "side": "men",
    "zone": "spa",
    "zoneLabel": "Восстановление",
    "alt": "Купель из светлого дерева со ступенькой в серой нише (ледяная бочка)",
    "w": 1000,
    "h": 625
   },
   {
    "src": "img/clubs/beybulatova/bey-m-wet-01.webp",
    "hall": "beybulatova-men",
    "side": "men",
    "zone": "wet",
    "zoneLabel": "Душевые и раздевалки",
    "alt": "Ряд душевых кабин с матовыми дверями и серой плиткой",
    "w": 1000,
    "h": 625
   },
   {
    "src": "img/clubs/beybulatova/bey-w-hall-01.webp",
    "hall": "beybulatova-women",
    "side": "women",
    "zone": "free_weights",
    "zoneLabel": "Зона свободных весов",
    "alt": "Женский зал на Бейбулатова: жёлтая функциональная зона с рамой, кольцами, грушей и газоном",
    "w": 770,
    "h": 536
   },
   {
    "src": "img/clubs/beybulatova/bey-w-hall-02.webp",
    "hall": "beybulatova-women",
    "side": "women",
    "zone": "machines",
    "zoneLabel": "Тренажёры",
    "alt": "Женский зал на Бейбулатова: ряд силовых тренажёров вдоль зала",
    "w": 759,
    "h": 541
   },
   {
    "src": "img/clubs/beybulatova/bey-w-cardio-01.webp",
    "hall": "beybulatova-women",
    "side": "women",
    "zone": "cardio",
    "zoneLabel": "Кардиоряд",
    "alt": "Женский зал на Бейбулатова: ряд беговых дорожек перед зеркальной стеной",
    "w": 764,
    "h": 540
   },
   {
    "src": "img/clubs/beybulatova/bey-w-group-01.webp",
    "hall": "beybulatova-women",
    "side": "women",
    "zone": "group_room",
    "zoneLabel": "Зал групповых занятий",
    "alt": "Зал групповых занятий женского этажа на Бейбулатова с зеркалами и подсветкой",
    "w": 1000,
    "h": 750
   }
  ],
  "hero": {
   "men": "img/clubs/beybulatova/bey-m-hall-01.webp",
   "women": "img/clubs/beybulatova/bey-w-hall-01.webp"
  },
  "facade": null
 },
 {
  "id": "etazhi",
  "name": "Atletica в ТЦ «Этажи»",
  "short": "Этажи",
  "address": "проспект Гамидова, 61, ТЦ «Этажи»",
  "addressFull": "Махачкала, Ленинский район, проспект Гамидова, 61, ТЦ «Этажи»",
  "howToGet": [
   "проспект Гамидова, 61, ТЦ «Этажи»",
   "В городе говорят: Кирова — Калинина",
   "Клуб находится на 5 этаже ТЦ «Этажи». Отдел продаж в самом клубе, в стеклянном кабинете рядом с ресепшеном.",
   "Ребёнка можно оставить на присмотр в детском клубе-партнёре этажом ниже."
  ],
  "landmarkKb": "5 этаж ТЦ. Отдел продаж — в клубе, рядом с ресепшеном (стеклянный кабинет)",
  "phone": "8 988 293-11-94",
  "phoneE164": "+79882931194",
  "whatsapp": "https://wa.me/79882931194",
  "geo": [
   42.957465,
   47.509578
  ],
  "parking": "бесплатная, общая у ТЦ (не клубная)",
  "areaM2": 1700,
  "about": "Атлетика в ТЦ «Этажи» — фитнес-клуб на 5 этаже торгового центра на углу Гамидова и Имама Шамиля, в городе это место называют «Кирова — Калинина».",
  "scheduleKind": "gender_days",
  "sharedHall": true,
  "hoursAll": {
   "1": {
    "open": "07:00",
    "close": "00:00"
   },
   "2": {
    "open": "07:00",
    "close": "00:00"
   },
   "3": {
    "open": "07:00",
    "close": "00:00"
   },
   "4": {
    "open": "07:00",
    "close": "00:00"
   },
   "5": {
    "open": "07:00",
    "close": "00:00"
   },
   "6": {
    "open": "08:00",
    "close": "23:00"
   },
   "7": {
    "open": "08:00",
    "close": "23:00"
   }
  },
  "halls": [
   {
    "id": "etazhi-men",
    "name": "Мужские дни",
    "kind": "men",
    "floor": 5,
    "tagline": "Зал с видом на горы",
    "description": "Зал площадью 1 700 м² на 5 этаже ТЦ «Этажи», потолки 7 м. Мужские дни: пн, ср, пт, вс.",
    "hours": {
     "1": {
      "open": "07:00",
      "close": "00:00"
     },
     "3": {
      "open": "07:00",
      "close": "00:00"
     },
     "5": {
      "open": "07:00",
      "close": "00:00"
     },
     "7": {
      "open": "08:00",
      "close": "23:00"
     }
    },
    "genderDays": {
     "weekdays": [
      1,
      3,
      5,
      7
     ]
    },
    "amenities": [
     "Тренажёрный зал",
     "Зона настольного тенниса",
     "Финская парная",
     "Зона единоборств",
     "Душевые",
     "Молельная комната"
    ]
   },
   {
    "id": "etazhi-women",
    "name": "Женские дни",
    "kind": "women",
    "floor": 5,
    "tagline": "Женские дни с видом на горы",
    "description": "В женские дни (вт, чт, сб) мужчины в зал не заходят. Площадь зала 1 700 м², потолки 7 м.",
    "hours": {
     "2": {
      "open": "07:00",
      "close": "00:00"
     },
     "4": {
      "open": "07:00",
      "close": "00:00"
     },
     "6": {
      "open": "08:00",
      "close": "23:00"
     }
    },
    "genderDays": {
     "weekdays": [
      2,
      4,
      6
     ]
    },
    "amenities": [
     "Тренажёрный зал",
     "Зона настольного тенниса",
     "Зал для групповых занятий",
     "Финская парная",
     "Зона единоборств",
     "Душевые"
    ]
   }
  ],
  "zones": [
   "Тренажёрный зал",
   "Зона настольного тенниса",
   "Финская парная",
   "Зона единоборств",
   "Душевые",
   "Молельная комната"
  ],
  "photos": [
   {
    "src": "img/clubs/etazhi/et-m-hall-01.webp",
    "hall": "etazhi-men",
    "side": "men",
    "zone": "hall",
    "zoneLabel": "Тренажёрный зал",
    "alt": "Зал на 5 этаже: серые диваны для отдыха и длинный ряд беговых дорожек под высоким потолком",
    "w": 1000,
    "h": 667
   },
   {
    "src": "img/clubs/etazhi/et-m-spa-01.webp",
    "hall": "etazhi-men",
    "side": "men",
    "zone": "spa",
    "zoneLabel": "Восстановление",
    "alt": "Просторная сауна: деревянные полки в два яруса и тёплая подсветка",
    "w": 1000,
    "h": 667
   },
   {
    "src": "img/clubs/etazhi/et-m-lobby-01.webp",
    "hall": "etazhi-men",
    "side": "men",
    "zone": "lobby",
    "zoneLabel": "Ресепшен и лаунж",
    "alt": "Холл «Этажей»: большой логотип Atletica на тёмной стене и жёлтые диваны",
    "w": 1000,
    "h": 667
   },
   {
    "src": "img/clubs/etazhi/et-m-hall-02.webp",
    "hall": "etazhi-men",
    "side": "men",
    "zone": "hall",
    "zoneLabel": "Тренажёрный зал",
    "alt": "Силовая зона с блочными рамами и баннером Atletica под высоким потолком",
    "w": 1000,
    "h": 833
   },
   {
    "src": "img/clubs/etazhi/et-w-hall-01.webp",
    "hall": "etazhi-women",
    "side": "women",
    "zone": "hall",
    "zoneLabel": "Тренажёрный зал",
    "alt": "Зал на 5 этаже: диваны для отдыха и ряд беговых дорожек под высоким потолком",
    "w": 1000,
    "h": 667
   },
   {
    "src": "img/clubs/etazhi/et-w-lobby-01.webp",
    "hall": "etazhi-women",
    "side": "women",
    "zone": "lobby",
    "zoneLabel": "Ресепшен и лаунж",
    "alt": "Холл «Этажей»: логотип Atletica на стене и жёлтые диваны",
    "w": 1000,
    "h": 667
   },
   {
    "src": "img/clubs/etazhi/et-w-hall-02.webp",
    "hall": "etazhi-women",
    "side": "women",
    "zone": "hall",
    "zoneLabel": "Тренажёрный зал",
    "alt": "Силовая зона с блочными рамами под высоким потолком",
    "w": 1000,
    "h": 833
   }
  ],
  "hero": {
   "men": "img/clubs/etazhi/et-m-hall-02.webp",
   "women": "img/clubs/etazhi/et-w-hall-02.webp"
  },
  "facade": null
 },
 {
  "id": "mirkato",
  "name": "Atletica в ТЦ «Миркато»",
  "short": "Миркато",
  "address": "проспект Али-Гаджи Акушинского, 3, ТЦ «Миркато»",
  "addressFull": "Махачкала, Советский район, проспект Али-Гаджи Акушинского, 3, ТЦ «Миркато»",
  "howToGet": [
   "проспект Али‑Гаджи Акушинского, 3, ТЦ «Миркато»",
   "В городе говорят: Троллейбусное кольцо",
   "Зал находится на 3 этаже ТЦ. Подняться можно на лифте или по лестнице, стеклянная дверь на лестницу напротив лифта.",
   "Рано утром и поздно вечером, когда торговый центр закрыт, в клуб входят через левую дверь."
  ],
  "landmarkKb": "Зал — на 3 этаже ТЦ, где раньше были «Кари» и «М.Видео»: на лифте или по лестнице (дверь на лестницу — напротив лифта, стеклянная). Когда ТЦ закрыт — рано утром и после 9 вечера, — в клуб входят с левой двери. Отдел продаж — в самом клубе: от лифта налево, за стеклянной дверью; там же оформляют разовое посещение",
  "phone": "8 988 293-11-95",
  "phoneE164": "+79882931195",
  "whatsapp": "https://wa.me/79882931195",
  "geo": [
   42.982321,
   47.469396
  ],
  "parking": "бесплатная, общая у ТЦ (не клубная)",
  "areaM2": 1800,
  "about": "Атлетика в ТЦ «Миркато» — самый большой зал сети: 1 800 м² на 3 этаже, у троллейбусного кольца.",
  "scheduleKind": "gender_days",
  "sharedHall": true,
  "hoursAll": {
   "1": {
    "open": "07:00",
    "close": "00:00"
   },
   "2": {
    "open": "07:00",
    "close": "00:00"
   },
   "3": {
    "open": "07:00",
    "close": "00:00"
   },
   "4": {
    "open": "07:00",
    "close": "00:00"
   },
   "5": {
    "open": "07:00",
    "close": "00:00"
   },
   "6": {
    "open": "08:00",
    "close": "23:00"
   },
   "7": {
    "open": "08:00",
    "close": "23:00"
   }
  },
  "halls": [
   {
    "id": "mirkato-men",
    "name": "Мужские дни",
    "kind": "men",
    "floor": 3,
    "tagline": "Самый большой зал Atletica",
    "description": "Зал площадью 1 800 м², тренажёры на все группы мышц. Мужские дни: пн, ср, пт, вс.",
    "hours": {
     "1": {
      "open": "07:00",
      "close": "00:00"
     },
     "3": {
      "open": "07:00",
      "close": "00:00"
     },
     "5": {
      "open": "07:00",
      "close": "00:00"
     },
     "7": {
      "open": "08:00",
      "close": "23:00"
     }
    },
    "genderDays": {
     "weekdays": [
      1,
      3,
      5,
      7
     ]
    },
    "amenities": [
     "Тренажёрный зал",
     "Финская парная",
     "Два стола для настольного тенниса",
     "Зона блочных тренажёров",
     "Кардиозона",
     "Кроссфит-зона"
    ]
   },
   {
    "id": "mirkato-women",
    "name": "Женские дни",
    "kind": "women",
    "floor": 3,
    "tagline": "Женские дни в самом большом зале",
    "description": "В женские дни (вт, чт, сб) окна закрывают жалюзи, с улицы зал не видно. Есть групповые с тренером.",
    "hours": {
     "2": {
      "open": "07:00",
      "close": "00:00"
     },
     "4": {
      "open": "07:00",
      "close": "00:00"
     },
     "6": {
      "open": "08:00",
      "close": "23:00"
     }
    },
    "genderDays": {
     "weekdays": [
      2,
      4,
      6
     ]
    },
    "amenities": [
     "Тренажёрный зал",
     "Финская парная",
     "Два стола для настольного тенниса",
     "Зал для групповых тренировок",
     "Зона блочных тренажёров",
     "Кардиозона"
    ]
   }
  ],
  "zones": [
   "Тренажёрный зал",
   "Финская парная",
   "Два стола для настольного тенниса",
   "Зона блочных тренажёров",
   "Кардиозона",
   "Кроссфит-зона"
  ],
  "photos": [
   {
    "src": "img/clubs/mirkato/mk-m-hall-01.webp",
    "hall": "mirkato-men",
    "side": "men",
    "zone": "hall",
    "zoneLabel": "Тренажёрный зал",
    "alt": "Светлый зал Миркато: тренажёры вдоль окон, силовая рама и белые колонны",
    "w": 1000,
    "h": 666
   },
   {
    "src": "img/clubs/mirkato/mk-m-free-01.webp",
    "hall": "mirkato-men",
    "side": "men",
    "zone": "free",
    "zoneLabel": "Свободные веса",
    "alt": "Блины с логотипом Atletica на стойке и гриф у силовой рамы",
    "w": 1000,
    "h": 666
   },
   {
    "src": "img/clubs/mirkato/mk-m-cardio-01.webp",
    "hall": "mirkato-men",
    "side": "men",
    "zone": "cardio",
    "zoneLabel": "Кардио",
    "alt": "Беговые дорожки у окна с жалюзи",
    "w": 1000,
    "h": 667
   },
   {
    "src": "img/clubs/mirkato/mk-m-hall-02.webp",
    "hall": "mirkato-men",
    "side": "men",
    "zone": "hall",
    "zoneLabel": "Тренажёрный зал",
    "alt": "Зал Миркато: силовая рама, стойки с гантелями и тренажёр на фоне зеркал",
    "w": 1000,
    "h": 666
   },
   {
    "src": "img/clubs/mirkato/mk-m-cardio-02.webp",
    "hall": "mirkato-men",
    "side": "men",
    "zone": "cardio",
    "zoneLabel": "Кардио",
    "alt": "Ряд эллиптических тренажёров вдоль светлой стены",
    "w": 1000,
    "h": 667
   },
   {
    "src": "img/clubs/mirkato/mk-w-hall-01.webp",
    "hall": "mirkato-women",
    "side": "women",
    "zone": "hall",
    "zoneLabel": "Тренажёрный зал",
    "alt": "Светлый зал Миркато: тренажёры у окон с жалюзи и белые колонны",
    "w": 1000,
    "h": 666
   },
   {
    "src": "img/clubs/mirkato/mk-w-free-01.webp",
    "hall": "mirkato-women",
    "side": "women",
    "zone": "free",
    "zoneLabel": "Свободные веса",
    "alt": "Блины с логотипом Atletica на стойке",
    "w": 1000,
    "h": 666
   },
   {
    "src": "img/clubs/mirkato/mk-w-cardio-01.webp",
    "hall": "mirkato-women",
    "side": "women",
    "zone": "cardio",
    "zoneLabel": "Кардио",
    "alt": "Беговые дорожки у окна с жалюзи",
    "w": 1000,
    "h": 667
   },
   {
    "src": "img/clubs/mirkato/mk-w-hall-02.webp",
    "hall": "mirkato-women",
    "side": "women",
    "zone": "hall",
    "zoneLabel": "Тренажёрный зал",
    "alt": "Зал Миркато: силовая рама и стойки с гантелями на фоне зеркал",
    "w": 1000,
    "h": 666
   },
   {
    "src": "img/clubs/mirkato/mk-w-cardio-02.webp",
    "hall": "mirkato-women",
    "side": "women",
    "zone": "cardio",
    "zoneLabel": "Кардио",
    "alt": "Ряд эллиптических тренажёров вдоль светлой стены",
    "w": 1000,
    "h": 667
   }
  ],
  "hero": {
   "men": "img/clubs/mirkato/mk-m-hall-01.webp",
   "women": "img/clubs/mirkato/mk-w-hall-01.webp"
  },
  "facade": null
 }
];

export const TARIFFS = [
 {
  "id": "beybulatova-women-12m",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "title": "12 месяцев",
  "kind": "membership",
  "months": 12,
  "visits": null,
  "price": 51600,
  "priceNote": null,
  "cocktails": 12,
  "guestVisits": 12,
  "freeze": "2 месяца заморозки",
  "freezeDays": 60,
  "bonusNote": null,
  "conditions": "Активация возможна в течение полугода со дня покупки.",
  "validFrom": null
 },
 {
  "id": "beybulatova-women-12m-day",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "title": "12 месяцев, дневной",
  "kind": "membership",
  "months": 12,
  "visits": null,
  "price": 38500,
  "priceNote": "посещение до 16:00",
  "cocktails": 12,
  "guestVisits": 12,
  "freeze": "1 месяц заморозки",
  "freezeDays": 30,
  "bonusNote": null,
  "conditions": "Активация возможна в течение полугода со дня покупки.",
  "validFrom": null
 },
 {
  "id": "beybulatova-women-6m",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "title": "6 месяцев",
  "kind": "membership",
  "months": 6,
  "visits": null,
  "price": 34700,
  "priceNote": null,
  "cocktails": 6,
  "guestVisits": 6,
  "freeze": "1 месяц заморозки",
  "freezeDays": 30,
  "bonusNote": null,
  "conditions": "Активация возможна в течение полугода со дня покупки.",
  "validFrom": null
 },
 {
  "id": "beybulatova-women-3m",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "title": "3 месяца",
  "kind": "membership",
  "months": 3,
  "visits": null,
  "price": 20000,
  "priceNote": null,
  "cocktails": 3,
  "guestVisits": 3,
  "freeze": "2 недели заморозки",
  "freezeDays": 14,
  "bonusNote": null,
  "conditions": "Активация возможна в течение полугода со дня покупки.",
  "validFrom": null
 },
 {
  "id": "beybulatova-women-1m",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "title": "1 месяц",
  "kind": "membership",
  "months": 1,
  "visits": null,
  "price": 8800,
  "priceNote": "посещение всё время работы зала",
  "cocktails": 0,
  "guestVisits": 0,
  "freeze": "1 неделя заморозки",
  "freezeDays": 7,
  "bonusNote": null,
  "conditions": "Активация возможна в течение полугода со дня покупки.",
  "validFrom": null
 },
 {
  "id": "beybulatova-women-1m-day",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "title": "1 месяц, дневной",
  "kind": "membership",
  "months": 1,
  "visits": null,
  "price": 8000,
  "priceNote": "посещение до 16:00",
  "cocktails": 0,
  "guestVisits": 0,
  "freeze": "1 неделя заморозки",
  "freezeDays": 7,
  "bonusNote": null,
  "conditions": "Активация возможна в течение полугода со дня покупки.",
  "validFrom": null
 },
 {
  "id": "beybulatova-women-single-weekday",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "title": "Разовое посещение",
  "kind": "single",
  "months": null,
  "visits": 1,
  "price": 1700,
  "priceNote": "в будни",
  "cocktails": null,
  "guestVisits": null,
  "freeze": null,
  "freezeDays": null,
  "bonusNote": null,
  "conditions": null,
  "validFrom": null
 },
 {
  "id": "beybulatova-women-single-weekend",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "title": "Разовое посещение",
  "kind": "single",
  "months": null,
  "visits": 1,
  "price": 800,
  "priceNote": "в выходные",
  "cocktails": null,
  "guestVisits": null,
  "freeze": null,
  "freezeDays": null,
  "bonusNote": null,
  "conditions": null,
  "validFrom": null
 },
 {
  "id": "beybulatova-men-12m",
  "clubId": "beybulatova",
  "hallId": "beybulatova-men",
  "title": "12 месяцев",
  "kind": "membership",
  "months": 12,
  "visits": null,
  "price": 54300,
  "priceNote": null,
  "cocktails": 12,
  "guestVisits": 12,
  "freeze": "2 месяца заморозки",
  "freezeDays": 60,
  "bonusNote": null,
  "conditions": "Активация возможна в течение 6 месяцев со дня покупки.",
  "validFrom": null
 },
 {
  "id": "beybulatova-men-6m",
  "clubId": "beybulatova",
  "hallId": "beybulatova-men",
  "title": "6 месяцев",
  "kind": "membership",
  "months": 6,
  "visits": null,
  "price": 36500,
  "priceNote": null,
  "cocktails": 6,
  "guestVisits": 6,
  "freeze": "1 месяц заморозки",
  "freezeDays": 30,
  "bonusNote": null,
  "conditions": "Активация возможна в течение 6 месяцев со дня покупки.",
  "validFrom": null
 },
 {
  "id": "beybulatova-men-3m",
  "clubId": "beybulatova",
  "hallId": "beybulatova-men",
  "title": "3 месяца",
  "kind": "membership",
  "months": 3,
  "visits": null,
  "price": 20800,
  "priceNote": null,
  "cocktails": 3,
  "guestVisits": 3,
  "freeze": "2 недели заморозки",
  "freezeDays": 14,
  "bonusNote": null,
  "conditions": "Активация возможна в течение 6 месяцев со дня покупки.",
  "validFrom": null
 },
 {
  "id": "beybulatova-men-1m",
  "clubId": "beybulatova",
  "hallId": "beybulatova-men",
  "title": "1 месяц",
  "kind": "membership",
  "months": 1,
  "visits": null,
  "price": 8800,
  "priceNote": null,
  "cocktails": 0,
  "guestVisits": 0,
  "freeze": null,
  "freezeDays": null,
  "bonusNote": null,
  "conditions": "Активация возможна в течение 6 месяцев со дня покупки.",
  "validFrom": null
 },
 {
  "id": "beybulatova-men-single",
  "clubId": "beybulatova",
  "hallId": "beybulatova-men",
  "title": "Разовое посещение",
  "kind": "single",
  "months": null,
  "visits": 1,
  "price": 1700,
  "priceNote": null,
  "cocktails": null,
  "guestVisits": null,
  "freeze": null,
  "freezeDays": null,
  "bonusNote": null,
  "conditions": null,
  "validFrom": null
 },
 {
  "id": "etazhi-women-12m",
  "clubId": "etazhi",
  "hallId": "etazhi-women",
  "title": "12 месяцев",
  "kind": "membership",
  "months": 12,
  "visits": null,
  "price": 43800,
  "priceNote": null,
  "cocktails": 12,
  "guestVisits": 12,
  "freeze": "2 месяца заморозки",
  "freezeDays": 60,
  "bonusNote": null,
  "conditions": "Активация возможна в течение полугода со дня покупки.",
  "validFrom": null
 },
 {
  "id": "etazhi-women-6m",
  "clubId": "etazhi",
  "hallId": "etazhi-women",
  "title": "6 месяцев",
  "kind": "membership",
  "months": 6,
  "visits": null,
  "price": 29700,
  "priceNote": null,
  "cocktails": 6,
  "guestVisits": 6,
  "freeze": "1 месяц заморозки",
  "freezeDays": 30,
  "bonusNote": null,
  "conditions": "Активация возможна в течение полугода со дня покупки.",
  "validFrom": null
 },
 {
  "id": "etazhi-women-3m",
  "clubId": "etazhi",
  "hallId": "etazhi-women",
  "title": "3 месяца",
  "kind": "membership",
  "months": 3,
  "visits": null,
  "price": 16600,
  "priceNote": null,
  "cocktails": 3,
  "guestVisits": 3,
  "freeze": "2 недели заморозки",
  "freezeDays": 14,
  "bonusNote": null,
  "conditions": "Активация возможна в течение полугода со дня покупки.",
  "validFrom": null
 },
 {
  "id": "etazhi-women-1m",
  "clubId": "etazhi",
  "hallId": "etazhi-women",
  "title": "1 месяц",
  "kind": "membership",
  "months": 1,
  "visits": null,
  "price": 6500,
  "priceNote": null,
  "cocktails": 0,
  "guestVisits": 0,
  "freeze": "1 неделя заморозки",
  "freezeDays": 7,
  "bonusNote": null,
  "conditions": "Активация возможна в течение полугода со дня покупки.",
  "validFrom": null
 },
 {
  "id": "etazhi-women-single",
  "clubId": "etazhi",
  "hallId": "etazhi-women",
  "title": "Разовое посещение",
  "kind": "single",
  "months": null,
  "visits": 1,
  "price": 1500,
  "priceNote": null,
  "cocktails": null,
  "guestVisits": null,
  "freeze": null,
  "freezeDays": null,
  "bonusNote": null,
  "conditions": null,
  "validFrom": null
 },
 {
  "id": "etazhi-men-12m",
  "clubId": "etazhi",
  "hallId": "etazhi-men",
  "title": "12 месяцев",
  "kind": "membership",
  "months": 12,
  "visits": null,
  "price": 46100,
  "priceNote": null,
  "cocktails": 12,
  "guestVisits": 12,
  "freeze": "2 месяца заморозки",
  "freezeDays": 60,
  "bonusNote": null,
  "conditions": "Активация возможна в течение полугода со дня покупки.",
  "validFrom": null
 },
 {
  "id": "etazhi-men-6m",
  "clubId": "etazhi",
  "hallId": "etazhi-men",
  "title": "6 месяцев",
  "kind": "membership",
  "months": 6,
  "visits": null,
  "price": 31500,
  "priceNote": null,
  "cocktails": 6,
  "guestVisits": 6,
  "freeze": "1 месяц заморозки",
  "freezeDays": 30,
  "bonusNote": null,
  "conditions": "Активация возможна в течение полугода со дня покупки.",
  "validFrom": null
 },
 {
  "id": "etazhi-men-3m",
  "clubId": "etazhi",
  "hallId": "etazhi-men",
  "title": "3 месяца",
  "kind": "membership",
  "months": 3,
  "visits": null,
  "price": 18800,
  "priceNote": null,
  "cocktails": 3,
  "guestVisits": 3,
  "freeze": "2 недели заморозки",
  "freezeDays": 14,
  "bonusNote": null,
  "conditions": "Активация возможна в течение полугода со дня покупки.",
  "validFrom": null
 },
 {
  "id": "etazhi-men-1m",
  "clubId": "etazhi",
  "hallId": "etazhi-men",
  "title": "1 месяц",
  "kind": "membership",
  "months": 1,
  "visits": null,
  "price": 7500,
  "priceNote": null,
  "cocktails": 0,
  "guestVisits": 0,
  "freeze": null,
  "freezeDays": null,
  "bonusNote": null,
  "conditions": "Активация возможна в течение полугода со дня покупки. Заморозка — 7 дней, по просьбе (в бонусах при покупке её не называют).",
  "validFrom": null
 },
 {
  "id": "etazhi-men-single",
  "clubId": "etazhi",
  "hallId": "etazhi-men",
  "title": "Разовое посещение",
  "kind": "single",
  "months": null,
  "visits": 1,
  "price": 1500,
  "priceNote": null,
  "cocktails": null,
  "guestVisits": null,
  "freeze": null,
  "freezeDays": null,
  "bonusNote": null,
  "conditions": null,
  "validFrom": null
 },
 {
  "id": "mirkato-women-12m",
  "clubId": "mirkato",
  "hallId": "mirkato-women",
  "title": "12 месяцев",
  "kind": "membership",
  "months": 12,
  "visits": null,
  "price": 43800,
  "priceNote": null,
  "cocktails": 12,
  "guestVisits": 12,
  "freeze": "2 месяца заморозки",
  "freezeDays": 60,
  "bonusNote": null,
  "conditions": "Активация возможна в течение полугода со дня покупки.",
  "validFrom": "2026-10-21"
 },
 {
  "id": "mirkato-women-6m",
  "clubId": "mirkato",
  "hallId": "mirkato-women",
  "title": "6 месяцев",
  "kind": "membership",
  "months": 6,
  "visits": null,
  "price": 29700,
  "priceNote": null,
  "cocktails": 6,
  "guestVisits": 6,
  "freeze": "1 месяц заморозки",
  "freezeDays": 30,
  "bonusNote": null,
  "conditions": "Активация возможна в течение полугода со дня покупки.",
  "validFrom": "2026-10-21"
 },
 {
  "id": "mirkato-women-3m",
  "clubId": "mirkato",
  "hallId": "mirkato-women",
  "title": "3 месяца",
  "kind": "membership",
  "months": 3,
  "visits": null,
  "price": 16600,
  "priceNote": null,
  "cocktails": 3,
  "guestVisits": 3,
  "freeze": "2 недели заморозки",
  "freezeDays": 14,
  "bonusNote": null,
  "conditions": "Активация возможна в течение полугода со дня покупки.",
  "validFrom": "2026-10-21"
 },
 {
  "id": "mirkato-women-1m",
  "clubId": "mirkato",
  "hallId": "mirkato-women",
  "title": "1 месяц",
  "kind": "membership",
  "months": 1,
  "visits": null,
  "price": 6500,
  "priceNote": null,
  "cocktails": 0,
  "guestVisits": 0,
  "freeze": null,
  "freezeDays": null,
  "bonusNote": null,
  "conditions": "Активация возможна в течение полугода со дня покупки.",
  "validFrom": "2026-10-21"
 },
 {
  "id": "mirkato-women-single",
  "clubId": "mirkato",
  "hallId": "mirkato-women",
  "title": "Разовое посещение",
  "kind": "single",
  "months": null,
  "visits": 1,
  "price": 1200,
  "priceNote": null,
  "cocktails": null,
  "guestVisits": null,
  "freeze": null,
  "freezeDays": null,
  "bonusNote": null,
  "conditions": null,
  "validFrom": "2026-10-21"
 },
 {
  "id": "mirkato-men-12m",
  "clubId": "mirkato",
  "hallId": "mirkato-men",
  "title": "12 месяцев",
  "kind": "membership",
  "months": 12,
  "visits": null,
  "price": 46100,
  "priceNote": null,
  "cocktails": 12,
  "guestVisits": 12,
  "freeze": "2 месяца заморозки",
  "freezeDays": 60,
  "bonusNote": null,
  "conditions": "Активация возможна в течение полугода со дня покупки.",
  "validFrom": "2026-10-21"
 },
 {
  "id": "mirkato-men-6m",
  "clubId": "mirkato",
  "hallId": "mirkato-men",
  "title": "6 месяцев",
  "kind": "membership",
  "months": 6,
  "visits": null,
  "price": 31500,
  "priceNote": null,
  "cocktails": 6,
  "guestVisits": 6,
  "freeze": "1 месяц заморозки",
  "freezeDays": 30,
  "bonusNote": null,
  "conditions": "Активация возможна в течение полугода со дня покупки.",
  "validFrom": "2026-10-21"
 },
 {
  "id": "mirkato-men-3m",
  "clubId": "mirkato",
  "hallId": "mirkato-men",
  "title": "3 месяца",
  "kind": "membership",
  "months": 3,
  "visits": null,
  "price": 18800,
  "priceNote": null,
  "cocktails": 3,
  "guestVisits": 3,
  "freeze": "2 недели заморозки",
  "freezeDays": 14,
  "bonusNote": null,
  "conditions": "Активация возможна в течение полугода со дня покупки.",
  "validFrom": "2026-10-21"
 },
 {
  "id": "mirkato-men-1m",
  "clubId": "mirkato",
  "hallId": "mirkato-men",
  "title": "1 месяц",
  "kind": "membership",
  "months": 1,
  "visits": null,
  "price": 7500,
  "priceNote": null,
  "cocktails": 0,
  "guestVisits": 0,
  "freeze": null,
  "freezeDays": null,
  "bonusNote": null,
  "conditions": "Активация возможна в течение полугода со дня покупки.",
  "validFrom": "2026-10-21"
 },
 {
  "id": "mirkato-men-single",
  "clubId": "mirkato",
  "hallId": "mirkato-men",
  "title": "Разовое посещение",
  "kind": "single",
  "months": null,
  "visits": 1,
  "price": 1500,
  "priceNote": null,
  "cocktails": null,
  "guestVisits": null,
  "freeze": null,
  "freezeDays": null,
  "bonusNote": null,
  "conditions": null,
  "validFrom": "2026-10-21"
 }
];

export const SERVICES = [
 {
  "id": "svc-4",
  "clubId": null,
  "name": "Сетевой абонемент (Бейбулатова и «Этажи»; с Миркато пока нет)",
  "price": "6 месяцев — 65 000 ₽, год — 85 000 ₽",
  "note": "Бывает на 6 месяцев и на год."
 },
 {
  "id": "svc-5",
  "clubId": null,
  "name": "Переоформление абонемента на другого человека",
  "price": "2 000 ₽ в «Этажах» и Миркато, 3 000 ₽ на Бейбулатова (в мужском и женском залах) — если по абонементу уже начали ходить",
  "note": "Один раз; пока по абонементу не начали ходить — бесплатно"
 },
 {
  "id": "svc-22",
  "clubId": null,
  "name": "Восстановление или дополнительная клубная карта",
  "price": "первая — бесплатно, вторая и следующие — 300 ₽",
  "note": null
 }
];

export const INCLUDED = {
 "bonuses": {
  "cocktails": "Бонусные коктейли из бара клуба: 12 на год, 6 на полгода, 3 на 3 месяца",
  "guestVisits": "Гостевые посещения: разовые визиты, которые можно отдать другу",
  "freeze": "Заморозка абонемента: 2 месяца на год, 1 месяц на полгода, 2 недели на 3 месяца"
 },
 "byClub": {
  "beybulatova": {
   "inMembership": [
    {
     "name": "Ежедневное безлимитное посещение",
     "side": "both"
    },
    {
     "name": "Тренажёрный зал",
     "side": "both"
    },
    {
     "name": "Два полотенца: большое — для душа, маленькое — для зала",
     "side": "both"
    },
    {
     "name": "Хаммам",
     "side": "men"
    },
    {
     "name": "Хаммам до 15 человек",
     "side": "women"
    },
    {
     "name": "Финская парная",
     "side": "men"
    },
    {
     "name": "Зона бокса",
     "side": "both"
    },
    {
     "name": "Ледяная бочка",
     "side": "men"
    },
    {
     "name": "Настольный теннис",
     "side": "men"
    },
    {
     "name": "Сквош",
     "side": "women"
    },
    {
     "name": "Соляная сауна (соляная комната) с гималайской солью",
     "side": "women"
    },
    {
     "name": "Молельная комната",
     "side": "both"
    },
    {
     "name": "Кроссфит-зона",
     "side": "men"
    },
    {
     "name": "Душевые",
     "side": "both"
    },
    {
     "name": "Зона тяжёлой атлетики и свободных весов",
     "side": "men"
    },
    {
     "name": "Шкафчик для вещей на время тренировки",
     "side": "men"
    },
    {
     "name": "Приточно-вытяжная вентиляция: в зал поступает свежий охлаждённый воздух",
     "side": "men"
    },
    {
     "name": "Душевая аллея с контрастным душем",
     "side": "women"
    }
   ],
   "paidExtra": [
    {
     "name": "Детская комната",
     "side": "both",
     "priceNote": "100 ₽ первый час, далее 50 ₽ в час; с няней; мальчики с 3 до 6,5 лет, девочки с 3 до 10 лет; в женском зале, мужчины тоже могут отправить туда ребёнка через администратора"
    },
    {
     "name": "Массажный кабинет",
     "side": "both",
     "priceNote": "цену подскажут в клубе"
    },
    {
     "name": "Солярий",
     "side": "both",
     "priceNote": "100 ₽ в минуту"
    },
    {
     "name": "Бар: готовые блюда (своей кухни нет), горячие и холодные напитки, коктейли, спортивное питание, десерты",
     "side": "both",
     "priceNote": "цену подскажут в клубе"
    },
    {
     "name": "Гели и шампуни — продаются на ресепшене",
     "side": "both",
     "priceNote": "цену подскажут в клубе"
    },
    {
     "name": "Аренда закреплённого локера со стиркой вещей",
     "side": "men",
     "priceNote": "вещи из локера стирают вместе с полотенцами; цену и срок подскажут в клубе"
    },
    {
     "name": "Аренда закреплённого шкафчика (локера) для личных вещей",
     "side": "women",
     "priceNote": "2 000 ₽ в месяц; оплата — по QR в чате или в клубе"
    }
   ]
  },
  "etazhi": {
   "inMembership": [
    {
     "name": "Тренажёрный зал",
     "side": "both"
    },
    {
     "name": "Зона настольного тенниса",
     "side": "both"
    },
    {
     "name": "Зал для групповых занятий (отдельное помещение, групповые только для женщин, в женские дни)",
     "side": "both"
    },
    {
     "name": "Финская парная",
     "side": "both"
    },
    {
     "name": "Зона единоборств в коллаборации с GORILLA (бокс), профессиональный октагон 8 м",
     "side": "both"
    },
    {
     "name": "Душевые",
     "side": "both"
    },
    {
     "name": "Молельная комната",
     "side": "both"
    },
    {
     "name": "Шкафчик в раздевалке на время тренировки: браслет выдают на ресепшене, на выходе его сдают",
     "side": "both"
    },
    {
     "name": "Кроссфит-зона",
     "side": "both"
    },
    {
     "name": "Кардиозона: беговые дорожки, лестница, велотренажёры",
     "side": "both"
    },
    {
     "name": "Зона свободных весов",
     "side": "both"
    },
    {
     "name": "Просторная двухуровневая раздевалка",
     "side": "both"
    },
    {
     "name": "Бесплатный Wi-Fi на территории клуба",
     "side": "both"
    }
   ],
   "paidExtra": [
    {
     "name": "Аренда закреплённого шкафчика (локера) для личных вещей",
     "side": "both",
     "priceNote": "2 000 ₽ в месяц"
    },
    {
     "name": "Массажный кабинет",
     "side": "both",
     "priceNote": "цену подскажут в клубе"
    },
    {
     "name": "Аренда полотенец",
     "side": "both",
     "priceNote": "200 ₽"
    },
    {
     "name": "Двухуровневый просторный бар: готовые блюда (своей кухни нет), горячие и холодные напитки, коктейли, спортивное питание, десерты",
     "side": "both",
     "priceNote": "цену подскажут в клубе; протеиновый коктейль без добавок на обычном молоке — 350 ₽"
    },
    {
     "name": "Солярий — в раздевалке на втором этаже",
     "side": "both",
     "priceNote": "100 ₽ в минуту"
    },
    {
     "name": "Гели, шампуни и тапочки — продаются на ресепшене",
     "side": "both",
     "priceNote": "цену подскажут в клубе"
    }
   ]
  },
  "mirkato": {
   "inMembership": [
    {
     "name": "Тренажёрный зал",
     "side": "both"
    },
    {
     "name": "Финская парная — включается с самого утра",
     "side": "both"
    },
    {
     "name": "Зона единоборств с сеткой, открытая с одной стороны (это не октагон)",
     "side": "both"
    },
    {
     "name": "Два стола для настольного тенниса",
     "side": "both"
    },
    {
     "name": "Зал для групповых тренировок (отдельное помещение, групповые только для женщин, в женские дни)",
     "side": "both"
    },
    {
     "name": "Зона блочных тренажёров",
     "side": "both"
    },
    {
     "name": "Кардиозона",
     "side": "both"
    },
    {
     "name": "Кроссфит-зона",
     "side": "both"
    },
    {
     "name": "Просторная раздевалка",
     "side": "both"
    },
    {
     "name": "Душевые (есть фен)",
     "side": "both"
    },
    {
     "name": "Молельная комната",
     "side": "both"
    },
    {
     "name": "Шкафчик в раздевалке на время тренировки",
     "side": "both"
    },
    {
     "name": "Каскадный душ с холодной водой",
     "side": "both"
    },
    {
     "name": "Wi-Fi — сеть «Атлетика Free» (при большом числе людей может работать нестабильно)",
     "side": "both"
    }
   ],
   "paidExtra": [
    {
     "name": "Бар: готовые блюда (своей кухни нет), горячие и холодные напитки, коктейли, спортивное питание, десерты",
     "side": "both",
     "priceNote": "цену подскажут в клубе"
    },
    {
     "name": "Массажный кабинет",
     "side": "both",
     "priceNote": "цену подскажут в клубе; в женские дни массаж пока не работает: массажистки ещё нет"
    },
    {
     "name": "Солярий",
     "side": "both",
     "priceNote": "100 ₽ в минуту"
    },
    {
     "name": "Аренда полотенец",
     "side": "both",
     "priceNote": "200 ₽"
    },
    {
     "name": "Аренда закреплённого шкафчика (локера) для личных вещей",
     "side": "both",
     "priceNote": "2 000 ₽ в месяц"
    },
    {
     "name": "Гели и шампуни — продаются на ресепшене",
     "side": "both",
     "priceNote": "цену подскажут в клубе"
    },
    {
     "name": "Одноразовые тапочки",
     "side": "both",
     "priceNote": "цену подскажут в клубе"
    }
   ]
  }
 }
};

export const TRAINERS = [
 {
  "id": "t13",
  "name": "Зарина",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "side": "women",
  "role": "Старший фитнес-тренер; реабилитационный фитнес — после травм и при индивидуальных особенностях",
  "experience": "Стаж 10 лет",
  "titles": "КМС по тяжелой атлетике и пауэрлифтингу",
  "specializations": [
   "Работа с биомеханикой",
   "Набор мышечной массы, сброс веса",
   "Подготовка к соревнованиям"
  ],
  "about": null,
  "education": "ДГУ социальный факультет; ДГПУ физкультурный факультет; Медицинский колледж; Обучение по кинезиотерапии и реабилитации; Колледж Бена Вейдера (инструктор тренажерного зала).",
  "photo": "img/trainers/13.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t14",
  "name": "Екатерина",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "side": "women",
  "role": "Персональный тренер по фитнесу",
  "experience": "Стаж 10 лет",
  "titles": "Старший тренер",
  "specializations": [
   "Набор мышечной массы",
   "Похудение",
   "Коррекция осанки",
   "Послеродовое восстановление",
   "Консультации по питанию",
   "Кинезиотейпирование",
   "Выносливость"
  ],
  "about": null,
  "education": "Диплом колледжа фитнеса и бодибилдинга им. Б.Вэйдера (г. Москва), Дополнительные семинары в школе фитнеса «VP Fitness consulting» (г. Москва/Санкт-Петербург): «Коррекция осанки»; «Функциональный тренинг»; «Физиология гормональной системы. Основы эндокринологии»; «Физиология беременности. Перинатальный тренинг и послеродовое восстановление».",
  "photo": "img/trainers/14.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t16",
  "name": "Анастасия",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "side": "women",
  "role": "Тренер по бачате",
  "experience": "Стаж 4 года",
  "titles": "Групповые танцы бачата",
  "specializations": [
   "Пластика тела",
   "Чувство ритма",
   "Тонус мышц",
   "Координация и работа тела в пространстве"
  ],
  "about": null,
  "education": "Московский государственный институт культуры «Хореограф».",
  "photo": "img/trainers/16.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t17",
  "name": "Аида",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "side": "women",
  "role": "Персональный тренер по фитнесу",
  "experience": "Стаж 10 лет",
  "titles": null,
  "specializations": [
   "Силовой тренинг",
   "Коррекция осанки",
   "Послеродовое восстановление",
   "Диагностика ОДА",
   "Кинезиотейпирование",
   "Стретчинг в персональном тренинге",
   "Миофасциальный релиз"
  ],
  "about": null,
  "education": "Астраханский государственный технический университет; Саратовская государственная юридическая академия по специальности; Диплом колледжа фитнеса и бодибилдинга им. Б.Вэйдера (г. Москва); Дополнительные семинары в школе фитнеса «VP Fitness consulting» (г. Москва/Санкт-Петербург); Дополнительные семинары в школе фитнеса «Fit Standart» (г. Краснодар); Дополнительные семинары в центре «Анатомия»; Фитнес школа «Тенсегрети»; «Миофасциальная коррекция и адаптивное тейпирование в практике тренера» (г. Санкт-Петербург); «Визуальная диагностика и коррекция осанки»; «Диагностика и коррекция стопы»; «Диагностика и коррекция тазового дна, ГБД и мышц кора»; «Активация ягодиц методом прикладной кинезиологии».",
  "photo": "img/trainers/17.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t18",
  "name": "Дана",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "side": "women",
  "role": "Тренер по тайскому боксу",
  "experience": "Стаж 5 лет",
  "titles": null,
  "specializations": [
   "Красивое тело + самооборона",
   "Самодисциплина + уверенность в себе",
   "Координация + гибкость",
   "Сила + выносливость",
   "Скорость + ловкость"
  ],
  "about": null,
  "education": "Нижневартовский государственный университет: менеджмент (2011–2015), педагог по физической культуре (2016–2021). IRON ACADEMY, фитнес-тренер.",
  "photo": "img/trainers/18.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t19",
  "name": "Наталья",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "side": "women",
  "role": "Персональный тренер по фитнесу",
  "experience": "Стаж 13 лет",
  "titles": "Чемпионка Архангельской области по бодибилдингу, участница чемпионата России по бодибилдингу г. Санкт-Петербург, судья, главный секретарь федерации по бодибилдингу Архангельской области",
  "specializations": [
   "Наращивание мышечной массы",
   "Снижение веса и улучшение качества тела",
   "Коррекция осанки",
   "Восстановление после травм",
   "Тренировки с беременными и восстановление после родов"
  ],
  "about": null,
  "education": "1) Федерация Фитнеса и Аэробики - персональный тренер 2) Академия Вэлнесс - персональный тренер, гибкость и методика проведения занятий по стретчингу 3) ООО «Индустрия Фитнеса» - «фитнес-тренер», «Подготовка к беременности, тренировки с беременными и восстановление после родов», 4) Колледж им. Бена Вэйдера - эргогеника питания (Базовый рацион и нутрицевтики) 5) Миофасциальный релиз, диетология в фитнесе, основы спортивной эндокринологии, реабилитационный фитнес при заболеваниях позвоночника и суставов, работа с поясничным отделом, динамическая анатомия, биомеханика таза и нижних конечностей в закрытой кинематической цепи, пилатес с эластичной лентой - баланс силы и гибкости, функциональный тренинг.",
  "photo": "img/trainers/19.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t20",
  "name": "Карина",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "side": "women",
  "role": "Персональный тренер по фитнесу",
  "experience": "Стаж 4 года",
  "titles": null,
  "specializations": [
   "Снижение веса",
   "Составление плана питания",
   "Набор мышечной массы",
   "Профилактика травм",
   "Функциональный тренинг",
   "Общая физическая подготовка",
   "Улучшение качества повседневной жизни"
  ],
  "about": null,
  "education": "ООО «Фитнес Академия» г. Астрахань Фитнес тренер.",
  "photo": "img/trainers/20.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t21",
  "name": "Амина",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "side": "women",
  "role": "Персональный тренер по фитнесу",
  "experience": "Стаж 1 год",
  "titles": null,
  "specializations": [
   "Силовой тренинг",
   "Постановка техники выполнения упражнений",
   "Набор мышечной массы",
   "Снижение веса"
  ],
  "about": null,
  "education": null,
  "photo": "img/trainers/21.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t22",
  "name": "Хадижат",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "side": "women",
  "role": "Персональный тренер по фитнесу",
  "experience": "Стаж 10 лет",
  "titles": null,
  "specializations": [
   "Безопасная и эффективная техника выполнения упражнений",
   "Коррекция питания и образа жизни",
   "Восстановление после родов",
   "Набор мышечной массы",
   "Снижение веса"
  ],
  "about": null,
  "education": null,
  "photo": "img/trainers/22.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t23",
  "name": "Саят",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "side": "women",
  "role": "Тренер группы Фитнес-интенсив",
  "experience": "Стаж 2,5 года",
  "titles": null,
  "specializations": [
   "Набор мышечной массы",
   "Интенсивная работа над силуэтом и коррекцией проблемных зон",
   "Программа для похудения, рельефа, подтянутости и тонуса мышц"
  ],
  "about": null,
  "education": "Колледж фитнеса и бодибилдинга им. Бена Вейдера.",
  "photo": "img/trainers/23.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t24",
  "name": "Амина",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "side": "women",
  "role": "Персональный тренер по фитнесу",
  "experience": "Стаж 9 лет",
  "titles": "КМС по Дзюдо; КМС по Вольной борьбе",
  "specializations": [
   "Инструктор фитнеса",
   "Бодибилдинг",
   "Оздоровительная физическая культура"
  ],
  "about": null,
  "education": "ДГУ ИЭУР, Колледж Фитнеса и Бодибилдинга им. Бена Вейдера.",
  "photo": "img/trainers/24.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t27",
  "name": "Варвара",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "side": "women",
  "role": "Тренер по сайклу и стретчингу",
  "experience": "Стаж 10 лет",
  "titles": "КМС по спортивно-бальным танцам, окончила школу танцев , тренер и судья Российского Танцевального Союза",
  "specializations": [
   "Исправление осанки",
   "Укрепление мышц",
   "Сброс лишнего веса"
  ],
  "about": null,
  "education": "Курганский государственный университет, Экономическая безопасность; Курсы Медведевой, Олимпия фитнес.",
  "photo": "img/trainers/27.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t36",
  "name": "Мурад",
  "clubId": "beybulatova",
  "hallId": "beybulatova-men",
  "side": "men",
  "role": "Персональный тренер по фитнесу",
  "experience": "Стаж 13 лет",
  "titles": "Фитнес-директор; Старший тренер",
  "specializations": [
   "Силовой тренинг",
   "Набор мышечной массы",
   "Снижение веса",
   "Постановка техники выполнения упражнений",
   "Тренировки с подростками и людьми старшей возрастной группы"
  ],
  "about": null,
  "education": "Педагог по физической культуре (ДГПУ).",
  "photo": "img/trainers/36.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t37",
  "name": "Шамиль",
  "clubId": "beybulatova",
  "hallId": "beybulatova-men",
  "side": "men",
  "role": "Персональный тренер по фитнесу",
  "experience": "Стаж 12 лет",
  "titles": "Старший тренер",
  "specializations": [
   "Функциональный и силовой тренинг",
   "Набор мышечной массы",
   "Увеличение выносливости",
   "Улучшение общей физической подготовки",
   "Рекомендации по питанию"
  ],
  "about": null,
  "education": "Мастер спорта по плаванию. Тренер-преподаватель по плаванию (ДГПУ).",
  "photo": "img/trainers/37.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t38",
  "name": "Газимагомед",
  "clubId": "beybulatova",
  "hallId": "beybulatova-men",
  "side": "men",
  "role": "Персональный тренер по бодибилдингу",
  "experience": "Стаж 12 лет",
  "titles": "Чемпион по бодибилдингу. Эксперт в наборе мышечной массы и сушке",
  "specializations": [
   "Бодибилдинг и набор мышечной массы",
   "Сушка и рельеф",
   "Подготовка к соревнованиям",
   "Спортивное питание",
   "Индивидуальные программы тренировок"
  ],
  "about": null,
  "education": "Мастер спорта по бодибилдингу. Чемпион Дагестана по бодибилдингу 2018, 2019 гг.",
  "photo": "img/trainers/38.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t39",
  "name": "Шамиль",
  "clubId": "beybulatova",
  "hallId": "beybulatova-men",
  "side": "men",
  "role": "Персональный тренер по кроссфиту",
  "experience": "Стаж 12 лет",
  "titles": "Опытный тренер с фокусом на здоровый образ жизни и правильное питание",
  "specializations": [
   "Функциональный и силовой тренинг",
   "Увеличение выносливости",
   "Повышение работоспособности и устойчивой мотивации к занятиям",
   "Восстановление после операций (коленный сустав, позвоночник)",
   "Снижение веса",
   "Консультации по питанию"
  ],
  "about": null,
  "education": "Педагог по физической культуре и спорту (ДГУ). Сертифицированный фитнес-тренер.",
  "photo": "img/trainers/39.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t40",
  "name": "Джамал",
  "clubId": "beybulatova",
  "hallId": "beybulatova-men",
  "side": "men",
  "role": "Персональный тренер по фитнесу",
  "experience": "Стаж 9 лет",
  "titles": "Прошел обучение в колледже фитнеса и бодибилдинга им. Бена Вейдера, г. Санкт-Петербург, 2016 г",
  "specializations": [
   "Функциональный тренинг",
   "Увеличение силовых показателей",
   "Увеличение выносливости",
   "Улучшение общей физической подготовки",
   "Снижение веса",
   "Стретчинг (растяжка)"
  ],
  "about": null,
  "education": "Колледж фитнеса и бодибилдинга им. Бена Вейдера, г. Санкт-Петербург, 2016 г.",
  "photo": "img/trainers/40.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t41",
  "name": "Ибрагим",
  "clubId": "beybulatova",
  "hallId": "beybulatova-men",
  "side": "men",
  "role": "Тренер по боксу",
  "experience": "Стаж 5 лет",
  "titles": "Мастер спорта по боксу. Чемпион кубка России. Чемпион кубка Европы",
  "specializations": [
   "Постановка нокаутирующего удара",
   "Развитие скорости и функциональности",
   "Индивидуальный подбор упражнений исходя из уровня подготовки",
   "Самооборона",
   "Работа с детьми и взрослыми"
  ],
  "about": null,
  "education": null,
  "photo": "img/trainers/41.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t42",
  "name": "Али",
  "clubId": "beybulatova",
  "hallId": "beybulatova-men",
  "side": "men",
  "role": "Персональный тренер по кикбоксингу",
  "experience": "Стаж 8 лет",
  "titles": "Мастер спорта по кикбоксингу и тайскому боксу",
  "specializations": [
   "Бокс",
   "Кикбоксинг",
   "Развитие гибкости, ловкости и координации",
   "Тренировки с детьми и взрослыми"
  ],
  "about": null,
  "education": null,
  "photo": "img/trainers/42.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t43",
  "name": "Гаджиатта",
  "clubId": "beybulatova",
  "hallId": "beybulatova-men",
  "side": "men",
  "role": "Тренер по кикбоксингу и ушу-саньда",
  "experience": "Стаж 5 лет",
  "titles": "Мастер спорта международного класса; Двухкратный чемпион России; Двухкратный чемпион мира; Неоднократный победитель Всероссийских и международных турниров",
  "specializations": [
   "Постановка техники с нуля и исправление ошибок",
   "Развитие ударной мощности и скорости",
   "Специальная физическая подготовка",
   "Разработка индивидуальной тактики и работа над слабыми сторонами",
   "Развитие бойцовского IQ и тактического мышления",
   "Постановка нокаутирующего удара"
  ],
  "about": null,
  "education": "Педагог по физической культуре и спорту (ДГУ).",
  "photo": "img/trainers/43.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t44",
  "name": "Мухаммад",
  "clubId": "beybulatova",
  "hallId": "beybulatova-men",
  "side": "men",
  "role": "Персональный тренер по фитнесу",
  "experience": "Стаж 8 лет",
  "titles": "Профессиональный тренер с 8-летним опытом",
  "specializations": [
   "Функциональный и силовой тренинг",
   "Набор мышечной массы",
   "Увеличение выносливости",
   "Улучшение общей физической подготовки",
   "Рекомендации по питанию"
  ],
  "about": null,
  "education": null,
  "photo": "img/trainers/44.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t45",
  "name": "Рамазан",
  "clubId": "beybulatova",
  "hallId": "beybulatova-men",
  "side": "men",
  "role": "Тренер по кроссфиту и функциональному тренингу",
  "experience": "Стаж 4 года",
  "titles": "Профессиональный тренер по кроссфиту и функциональному тренингу",
  "specializations": [
   "Функциональный и силовой тренинг",
   "Увеличение выносливости",
   "Повышение работоспособности и устойчивой мотивации к занятиям",
   "Восстановление после операций (коленный сустав, позвоночник)",
   "Снижение веса",
   "Консультации по питанию"
  ],
  "about": null,
  "education": null,
  "photo": "img/trainers/45.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t46",
  "name": "Руслан",
  "clubId": "beybulatova",
  "hallId": "beybulatova-men",
  "side": "men",
  "role": "Персональный тренер по фитнесу",
  "experience": "Стаж 3 года",
  "titles": "Профессиональный тренер по фитнесу",
  "specializations": [
   "Функциональный и силовой тренинг",
   "Набор мышечной массы",
   "Увеличение выносливости",
   "Увеличение силовых показателей",
   "Подбор программы под любую комплектацию (тела)",
   "Советы по питанию"
  ],
  "about": null,
  "education": null,
  "photo": "img/trainers/46.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t47",
  "name": "Гусен",
  "clubId": "beybulatova",
  "hallId": "beybulatova-men",
  "side": "men",
  "role": "Тренер по боксу",
  "experience": "Стаж 7 лет",
  "titles": "Профессиональный боксер. Рекорд 3–0, два нокаута",
  "specializations": [
   "Постановка правильного нокаутирующего удара",
   "Развитие скорости, выносливости и силовых показателей",
   "Индивидуальный подход, с разбором различных школ бокса",
   "Детализировано проработанные тренировки",
   "Работа ног и защита разных стилей",
   "Работа с детьми и взрослыми"
  ],
  "about": null,
  "education": null,
  "photo": "img/trainers/47.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t48",
  "name": "Амир",
  "clubId": "etazhi",
  "hallId": "etazhi-men",
  "side": "men",
  "role": "Персональный тренер по фитнесу",
  "experience": "Стаж 15 лет",
  "titles": "Старший тренер. Мастер спорта по пауэрлифтингу",
  "specializations": [
   "Набор мышечной массы",
   "Снижение веса",
   "Силовой тренинг",
   "Постановка техники упражнений"
  ],
  "about": null,
  "education": "ДГТУ (Дагестанский государственный технический университет).",
  "photo": "img/trainers/48.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t49",
  "name": "Магомед",
  "clubId": "etazhi",
  "hallId": "etazhi-men",
  "side": "men",
  "role": "Персональный тренер по фитнесу",
  "experience": "Стаж 15 лет",
  "titles": "Специалист по эндокринологии и питанию",
  "specializations": [
   "Набор мышечной массы",
   "Похудение",
   "Рекомпозиция тела",
   "Разбор анализов",
   "Рекомендации по питанию"
  ],
  "about": null,
  "education": "ДГТУ Факультет Информационных систем. Курсы по эндокринологии.",
  "photo": "img/trainers/49.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t50",
  "name": "Ислам",
  "clubId": "etazhi",
  "hallId": "etazhi-men",
  "side": "men",
  "role": "Тренер по кикбоксингу",
  "experience": "Стаж 7 лет",
  "titles": "Мастер спорта, чемпион мира по кикбоксингу, 3-х кратный чемпион России",
  "specializations": [
   "Постановка удара (скорость, сила, техника)",
   "Выносливость",
   "Функционал",
   "Работоспособность мышц",
   "Общая физическая подготовка",
   "Готовность к физическим трудностям в жизни"
  ],
  "about": null,
  "education": null,
  "photo": "img/trainers/50.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t51",
  "name": "Гамид",
  "clubId": "etazhi",
  "hallId": "etazhi-men",
  "side": "men",
  "role": "Тренер по кроссфиту",
  "experience": "Стаж 6 лет",
  "titles": "Призер российских соревнований по функциональному многоборью",
  "specializations": [
   "Улучшение физических качеств",
   "Выносливость",
   "Набор мышечной массы",
   "Снижение веса"
  ],
  "about": null,
  "education": "Crossfit L1.",
  "photo": "img/trainers/51.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t52",
  "name": "Тагир",
  "clubId": "etazhi",
  "hallId": "etazhi-men",
  "side": "men",
  "role": "Персональный тренер по фитнесу и пауэрлифтингу",
  "experience": "Стаж 15 лет",
  "titles": "3-х кратный чемпион Дагестана IPF. Нутрициолог FPA",
  "specializations": [
   "Набор мышечной массы",
   "Снижение веса",
   "Anti-age fitness"
  ],
  "about": null,
  "education": "Weider College; FPA нутрициолог.",
  "photo": "img/trainers/52.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t54",
  "name": "Карим",
  "clubId": "etazhi",
  "hallId": "etazhi-men",
  "side": "men",
  "role": "Персональный тренер по фитнесу",
  "experience": "Стаж 10 лет",
  "titles": "КМС по кикбоксингу",
  "specializations": [
   "Питание",
   "Снижение веса",
   "Набор мышечной массы",
   "Постановка техники"
  ],
  "about": null,
  "education": "РГУТИС менеджмент.",
  "photo": "img/trainers/54.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t55",
  "name": "Курбан",
  "clubId": "etazhi",
  "hallId": "etazhi-men",
  "side": "men",
  "role": "Тренер по боксу",
  "experience": "Стаж 3 года",
  "titles": "Профессиональный тренер по боксу",
  "specializations": [
   "Обучение ударам",
   "Техника и тактика боя",
   "Физическая подготовка",
   "Координация"
  ],
  "about": null,
  "education": "Колледж Бена Вейдера.",
  "photo": "img/trainers/55.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t56",
  "name": "Руслан",
  "clubId": "etazhi",
  "hallId": "etazhi-men",
  "side": "men",
  "role": "Персональный тренер по фитнесу",
  "experience": "Стаж 10 лет",
  "titles": "Призер Кубка мира МСК",
  "specializations": [
   "Анатомия",
   "Биомеханика",
   "Методики тренировок"
  ],
  "about": null,
  "education": null,
  "photo": "img/trainers/56.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t57",
  "name": "Амир",
  "clubId": "etazhi",
  "hallId": "etazhi-men",
  "side": "men",
  "role": "Персональный тренер по фитнесу",
  "experience": "Стаж 4 года",
  "titles": "Чемпион мира по ММА 2019 (Баку)",
  "specializations": [
   "Набор мышечной массы",
   "Постановка техники",
   "Снижение веса"
  ],
  "about": null,
  "education": "ДГТУ, ДГУ. Колледж Бена Вейдера.",
  "photo": "img/trainers/57.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t58",
  "name": "Рахман",
  "clubId": "etazhi",
  "hallId": "etazhi-men",
  "side": "men",
  "role": "Тренер по фитнесу и тяжелой атлетике",
  "experience": "Стаж 5 лет",
  "titles": "Мастер спорта по тяжелой атлетике. Чемпион Республики Дагестан, СКФО",
  "specializations": [
   "Силовые тренировки",
   "Тяжелая атлетика (рывок, толчок)",
   "Техника упражнений"
  ],
  "about": null,
  "education": null,
  "photo": "img/trainers/58.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t61",
  "name": "Мавлет",
  "clubId": "etazhi",
  "hallId": "etazhi-men",
  "side": "men",
  "role": "Тренер по фитнесу",
  "experience": "Стаж 3 года",
  "titles": "КМС по пауэрлифтингу, КМС по народному жиму",
  "specializations": [
   "Силовой тренинг",
   "Функциональный тренинг",
   "Постановка техники выполнения упражнений",
   "Общая физ подготовка",
   "Набор мышечной массы",
   "Снижение веса"
  ],
  "about": null,
  "education": null,
  "photo": "img/trainers/61.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t63",
  "name": "Ислам",
  "clubId": "mirkato",
  "hallId": "mirkato-men",
  "side": "men",
  "role": "Тренер по кикбоксингу и ММА",
  "experience": "Стаж 1–3 года",
  "titles": "Мастер спорта по ММА; чемпион России по муай-тай",
  "specializations": [
   "Техника удара",
   "Сила и точность удара",
   "Тренировки для взрослых и детей",
   "Новички и опытные",
   "О себе"
  ],
  "about": "Тренирую взрослых и детей. Работаю как с новичками, так и с опытными спортсменами. Приведём в форму тех, кто давно не занимался. Пришедшим с нулевой базой поставим технику, силу удара и точность. В первую очередь мы тренируемся для здоровья, а не во вред. Несмотря на молодой возраст, умею находить подход.",
  "education": null,
  "photo": "img/trainers/63.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t64",
  "name": "Гаджи",
  "clubId": "mirkato",
  "hallId": "mirkato-men",
  "side": "men",
  "role": "Персональный тренер, функциональный тренинг и реабилитация",
  "experience": "Стаж 5–10 лет",
  "titles": null,
  "specializations": [
   "Набор мышечной массы",
   "Похудение",
   "Физическая подготовка",
   "Реабилитация после травм",
   "Персональные, функциональные и групповые тренировки",
   "Начинает с вопросов о травмах и целях",
   "О себе"
  ],
  "about": "В первую очередь интересуюсь наличием травм и показаниями врачей, целью прихода в зал, прошу сдать анализы и на основании полученных данных составляю план тренировок и питания на три месяца; начинаю с лёгкой Full-body тренировки, постепенно переходя к более прогрессивным нагрузкам. Под моим руководством клиенты избавлялись от болей в спине (грыжи и протрузии), исправляли осанку (кифоз), набирали и сбрасывали массу, восстанавливали ноги после операций, готовились к соревнованиям и выигрывали их. С вас желание, с меня результат.",
  "education": "ЮФУ; Школа Бена Вейдера.",
  "photo": "img/trainers/64.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t66",
  "name": "Салих",
  "clubId": "mirkato",
  "hallId": "mirkato-men",
  "side": "men",
  "role": "Тренер по пауэрлифтингу, персональный тренер",
  "experience": "Стаж 3–5 лет",
  "titles": "Мастер спорта по жиму лёжа и по троеборью; чемпион Дагестана по жиму лёжа и троеборью",
  "specializations": [
   "Набор массы",
   "Снижение веса",
   "Силовые показатели",
   "Индивидуальный подход с учётом травм (грыжи, мениск)",
   "О себе",
   "К каждому индивидуальный подход, с учётом травм, грыжи, мениск, возрастные тренировки."
  ],
  "about": null,
  "education": "ДГУНХ.",
  "photo": "img/trainers/66.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t67",
  "name": "Муса",
  "clubId": "mirkato",
  "hallId": "mirkato-men",
  "side": "men",
  "role": "Персональный тренер, функциональный тренинг и реабилитация",
  "experience": "Стаж 5–10 лет",
  "titles": null,
  "specializations": [
   "Рекомпозиция тела",
   "Силовая подготовка",
   "Питание",
   "Персональные, функциональные и групповые тренировки",
   "Реабилитация",
   "О себе"
  ],
  "about": "Помогаю обрести атлетичный внешний вид вместе с улучшением здоровья. Приучаю подопечных к здоровому образу жизни без фанатизма, крайностей и неоправданных рисков для здоровья",
  "education": "ДГУ, физический факультет (медицинская физика); J3University Level 1.",
  "photo": "img/trainers/67.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t68",
  "name": "Мухтар",
  "clubId": "mirkato",
  "hallId": "mirkato-men",
  "side": "men",
  "role": "Персональный тренер, функциональный тренинг и реабилитация",
  "experience": "Стаж 1–3 года",
  "titles": null,
  "specializations": [
   "Восстановление после травм",
   "Набор мышечной массы",
   "Техника упражнений",
   "Фитнес для здоровья",
   "Персональные, функциональные и групповые тренировки",
   "О себе"
  ],
  "about": "Узнаю, есть ли у человека заболевания или травмы, оцениваю физическое состояние, формулирую цели; советы по питанию (баланс белков, жиров и углеводов), контроль техники упражнений; составляю план питания и план тренировок. Мой клиент сбросил 25 кг и достиг желаемого результата.",
  "education": "Школа Бена Вейдера.",
  "photo": "img/trainers/68.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t69",
  "name": "Казбек",
  "clubId": "mirkato",
  "hallId": "mirkato-men",
  "side": "men",
  "role": "Персональный тренер, функциональный и групповой тренинг",
  "experience": "Стаж 3–5 лет",
  "titles": "КМС по кикбоксингу",
  "specializations": [
   "Набор массы",
   "Похудение",
   "Рекомпозиция",
   "Восстановление после травм",
   "План питания"
  ],
  "about": null,
  "education": "Аграрный университет имени Джамбулатова.",
  "photo": "img/trainers/69.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t70",
  "name": "Абдулкадыр",
  "clubId": "mirkato",
  "hallId": "mirkato-men",
  "side": "men",
  "role": "Тренер по боксу, кикбоксингу и ММА",
  "experience": "Стаж 5–10 лет",
  "titles": "Чемпион мира",
  "specializations": [
   "Постановка и техника удара",
   "Выносливость",
   "Координация",
   "Работа с профессиональными бойцами ММА",
   "О себе",
   "Работаю с профессиональными бойцами ММА. Ученик — чемпион России."
  ],
  "about": null,
  "education": "колледж Бена Вейдера.",
  "photo": "img/trainers/70.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t71",
  "name": "Абдусамад",
  "clubId": "mirkato",
  "hallId": "mirkato-men",
  "side": "men",
  "role": "Персональный тренер, кроссфит и функциональный тренинг",
  "experience": "Стаж больше 10 лет",
  "titles": "Сертифицированный тренер CrossFit Level 1; сертификаты школы SNA",
  "specializations": [
   "Набор мышечной массы",
   "Снижение веса",
   "Питание",
   "Кроссфит, функциональные, групповые и детские тренировки",
   "Реабилитация"
  ],
  "about": null,
  "education": "ДГСХА.",
  "photo": "img/trainers/71.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t72",
  "name": "Арсен",
  "clubId": "mirkato",
  "hallId": "mirkato-men",
  "side": "men",
  "role": "Тренер по боксу, персональный тренер",
  "experience": "Стаж больше 10 лет",
  "titles": null,
  "specializations": [
   "Постановка удара",
   "Индивидуальный план",
   "Специальная физическая подготовка",
   "Скоростно-силовые качества",
   "Функциональная работа",
   "Групповые и детские тренировки"
  ],
  "about": null,
  "education": "ДГТУ; ДГПУ (тренер-преподаватель).",
  "photo": "img/trainers/72.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t73",
  "name": "Магомедрасул",
  "clubId": "mirkato",
  "hallId": "mirkato-men",
  "side": "men",
  "role": "Персональный тренер",
  "experience": "Стаж 1–3 года",
  "titles": null,
  "specializations": [
   "Похудение",
   "Набор мышечной массы",
   "Персональные тренировки в зале",
   "Детские группы"
  ],
  "about": null,
  "education": null,
  "photo": "img/trainers/73.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t74",
  "name": "Мухаммад",
  "clubId": "mirkato",
  "hallId": "mirkato-men",
  "side": "men",
  "role": "Тренер по боксу и кроссфиту",
  "experience": "Стаж 1–3 года",
  "titles": "Мастер спорта; чемпион России среди студентов; финалист первенства России среди молодёжи; чемпион международного турнира имени М. С. Умаханова; трёхкратный чемпион СКФО",
  "specializations": [
   "Постановка удара",
   "Учит именно боксировать",
   "Функциональная подготовка",
   "Физическая форма",
   "Групповые тренировки",
   "О себе"
  ],
  "about": "К каждому ученику стараюсь найти подход. Обучаю боксу — именно учу боксировать, а не просто бить по лапам; работаю и с теми, кто только пробует этот вид спорта, и с теми, кто занимается давно. В прошлом работал с бойцами Гаджи Рабадановым, Тагиром Уланбековым, Икрамом Алискеровым, Мурадом Рамазановым. Главное достижение учеников — стать лучше, чем были до прихода на тренировки",
  "education": "высшее.",
  "photo": "img/trainers/74.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 },
 {
  "id": "t86",
  "name": "Газимагомед",
  "clubId": "mirkato",
  "hallId": "mirkato-men",
  "side": "men",
  "role": "Старший тренер, персональный тренер по бодибилдингу",
  "experience": "Стаж 12 лет",
  "titles": "Чемпион по бодибилдингу. Эксперт в наборе мышечной массы и сушке",
  "specializations": [
   "Бодибилдинг и набор мышечной массы",
   "Сушка и рельеф",
   "Подготовка к соревнованиям",
   "Спортивное питание",
   "Индивидуальные программы тренировок"
  ],
  "about": null,
  "education": "Мастер спорта по бодибилдингу. Чемпион Дагестана по бодибилдингу 2018, 2019 гг.",
  "photo": "img/trainers/86.webp",
  "price": null,
  "photoW": 576,
  "photoH": 720
 }
];

export const SCHEDULE = [
 {
  "id": "beybulatova-1-01",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 1,
  "time": "10:00",
  "durationMin": 60,
  "title": "Восточные танцы",
  "trainer": "Ханна",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-1-02",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 1,
  "time": "12:00",
  "durationMin": 60,
  "title": "Восточные танцы",
  "trainer": "Сапият",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-1-03",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 1,
  "time": "18:00",
  "durationMin": 60,
  "title": "Сайкл",
  "trainer": "Варвара",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-1-04",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 1,
  "time": "19:00",
  "durationMin": 60,
  "title": "Стретчинг",
  "trainer": "Варвара",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-2-05",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 2,
  "time": "09:00",
  "durationMin": 60,
  "title": "Пилатес",
  "trainer": "Марина",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-2-06",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 2,
  "time": "10:00",
  "durationMin": 60,
  "title": "Стретчинг",
  "trainer": "Варвара",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-2-07",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 2,
  "time": "13:00",
  "durationMin": 60,
  "title": "Фитнес-интенсив",
  "trainer": "Саят",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-2-08",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 2,
  "time": "14:00",
  "durationMin": 60,
  "title": "Пилатес",
  "trainer": "Марина",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-2-09",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 2,
  "time": "19:00",
  "durationMin": 60,
  "title": "Стретчинг",
  "trainer": "Нелли",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-3-10",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 3,
  "time": "10:00",
  "durationMin": 60,
  "title": "Восточные танцы",
  "trainer": "Ханна",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-3-11",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 3,
  "time": "12:00",
  "durationMin": 60,
  "title": "Восточные танцы",
  "trainer": "Сапият",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-3-12",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 3,
  "time": "13:00",
  "durationMin": 60,
  "title": "Сайкл",
  "trainer": "Варвара",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-3-13",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 3,
  "time": "18:00",
  "durationMin": 60,
  "title": "Сайкл",
  "trainer": "Варвара",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-3-14",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 3,
  "time": "19:00",
  "durationMin": 60,
  "title": "Стретчинг",
  "trainer": "Варвара",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-4-15",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 4,
  "time": "09:00",
  "durationMin": 60,
  "title": "Пилатес",
  "trainer": "Марина",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-4-16",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 4,
  "time": "10:00",
  "durationMin": 60,
  "title": "Стретчинг",
  "trainer": "Варвара",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-4-17",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 4,
  "time": "13:00",
  "durationMin": 60,
  "title": "Фитнес-интенсив",
  "trainer": "Саят",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-4-18",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 4,
  "time": "14:00",
  "durationMin": 60,
  "title": "Пилатес",
  "trainer": "Марина",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-4-19",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 4,
  "time": "19:00",
  "durationMin": 60,
  "title": "Стретчинг",
  "trainer": "Нелли",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-4-20",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 4,
  "time": "20:00",
  "durationMin": 60,
  "title": "Body balance",
  "trainer": "Хабсат",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-5-21",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 5,
  "time": "10:00",
  "durationMin": 60,
  "title": "Зумба",
  "trainer": "Алина",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-5-22",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 5,
  "time": "12:00",
  "durationMin": 60,
  "title": "Восточные танцы",
  "trainer": "Сапият",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-5-23",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 5,
  "time": "13:00",
  "durationMin": 60,
  "title": "Сайкл",
  "trainer": "Варвара",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-5-24",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 5,
  "time": "18:00",
  "durationMin": 60,
  "title": "Сайкл",
  "trainer": "Варвара",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-5-25",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 5,
  "time": "19:00",
  "durationMin": 60,
  "title": "Стретчинг",
  "trainer": "Варвара",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-6-26",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 6,
  "time": "10:00",
  "durationMin": 60,
  "title": "Аэростретчинг",
  "trainer": "Нелли",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-6-27",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 6,
  "time": "13:00",
  "durationMin": 60,
  "title": "Фитнес-интенсив",
  "trainer": "Саят",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-6-28",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 6,
  "time": "14:00",
  "durationMin": 60,
  "title": "Стретчинг",
  "trainer": "Нелли",
  "month": "Декабрь 2026"
 },
 {
  "id": "beybulatova-6-29",
  "clubId": "beybulatova",
  "hallId": "beybulatova-women",
  "weekday": 6,
  "time": "20:00",
  "durationMin": 60,
  "title": "Body balance",
  "trainer": "Хабсат",
  "month": "Декабрь 2026"
 },
 {
  "id": "etazhi-2-01",
  "clubId": "etazhi",
  "hallId": "etazhi-women",
  "weekday": 2,
  "time": "09:00",
  "durationMin": 60,
  "title": "Стретчинг",
  "trainer": "Зухра",
  "month": "Декабрь 2026"
 },
 {
  "id": "etazhi-2-02",
  "clubId": "etazhi",
  "hallId": "etazhi-women",
  "weekday": 2,
  "time": "10:00",
  "durationMin": 60,
  "title": "Пилатес",
  "trainer": "Тамам",
  "month": "Декабрь 2026"
 },
 {
  "id": "etazhi-2-03",
  "clubId": "etazhi",
  "hallId": "etazhi-women",
  "weekday": 2,
  "time": "11:00",
  "durationMin": 60,
  "title": "Здоровая спина",
  "trainer": "Зайнап",
  "month": "Декабрь 2026"
 },
 {
  "id": "etazhi-2-04",
  "clubId": "etazhi",
  "hallId": "etazhi-women",
  "weekday": 2,
  "time": "16:00",
  "durationMin": 60,
  "title": "Фитнес-интенсив",
  "trainer": "Марьям",
  "month": "Декабрь 2026"
 },
 {
  "id": "etazhi-2-05",
  "clubId": "etazhi",
  "hallId": "etazhi-women",
  "weekday": 2,
  "time": "19:00",
  "durationMin": 60,
  "title": "Стретчинг",
  "trainer": "Лера",
  "month": "Декабрь 2026"
 },
 {
  "id": "etazhi-2-06",
  "clubId": "etazhi",
  "hallId": "etazhi-women",
  "weekday": 2,
  "time": "20:00",
  "durationMin": 60,
  "title": "Body balance",
  "trainer": "Фатима",
  "month": "Декабрь 2026"
 },
 {
  "id": "etazhi-4-07",
  "clubId": "etazhi",
  "hallId": "etazhi-women",
  "weekday": 4,
  "time": "09:00",
  "durationMin": 60,
  "title": "Стретчинг",
  "trainer": "Зухра",
  "month": "Декабрь 2026"
 },
 {
  "id": "etazhi-4-08",
  "clubId": "etazhi",
  "hallId": "etazhi-women",
  "weekday": 4,
  "time": "10:00",
  "durationMin": 60,
  "title": "Пилатес",
  "trainer": "Тамам",
  "month": "Декабрь 2026"
 },
 {
  "id": "etazhi-4-09",
  "clubId": "etazhi",
  "hallId": "etazhi-women",
  "weekday": 4,
  "time": "11:00",
  "durationMin": 60,
  "title": "Здоровая спина",
  "trainer": "Зайнап",
  "month": "Декабрь 2026"
 },
 {
  "id": "etazhi-4-10",
  "clubId": "etazhi",
  "hallId": "etazhi-women",
  "weekday": 4,
  "time": "16:00",
  "durationMin": 60,
  "title": "Фитнес-интенсив",
  "trainer": "Марьям",
  "month": "Декабрь 2026"
 },
 {
  "id": "etazhi-4-11",
  "clubId": "etazhi",
  "hallId": "etazhi-women",
  "weekday": 4,
  "time": "19:00",
  "durationMin": 60,
  "title": "Стретчинг",
  "trainer": "Лера",
  "month": "Декабрь 2026"
 },
 {
  "id": "etazhi-4-12",
  "clubId": "etazhi",
  "hallId": "etazhi-women",
  "weekday": 4,
  "time": "20:00",
  "durationMin": 60,
  "title": "Body balance",
  "trainer": "Фатима",
  "month": "Декабрь 2026"
 },
 {
  "id": "etazhi-6-13",
  "clubId": "etazhi",
  "hallId": "etazhi-women",
  "weekday": 6,
  "time": "09:00",
  "durationMin": 60,
  "title": "Стретчинг",
  "trainer": "Зухра",
  "month": "Декабрь 2026"
 },
 {
  "id": "etazhi-6-14",
  "clubId": "etazhi",
  "hallId": "etazhi-women",
  "weekday": 6,
  "time": "10:00",
  "durationMin": 60,
  "title": "Пилатес",
  "trainer": "Тамам",
  "month": "Декабрь 2026"
 },
 {
  "id": "etazhi-6-15",
  "clubId": "etazhi",
  "hallId": "etazhi-women",
  "weekday": 6,
  "time": "16:00",
  "durationMin": 60,
  "title": "Фитнес-интенсив",
  "trainer": "Марьям",
  "month": "Декабрь 2026"
 },
 {
  "id": "etazhi-6-16",
  "clubId": "etazhi",
  "hallId": "etazhi-women",
  "weekday": 6,
  "time": "19:00",
  "durationMin": 60,
  "title": "Стретчинг",
  "trainer": "Лера",
  "month": "Декабрь 2026"
 },
 {
  "id": "etazhi-6-17",
  "clubId": "etazhi",
  "hallId": "etazhi-women",
  "weekday": 6,
  "time": "20:00",
  "durationMin": 60,
  "title": "Body balance",
  "trainer": "Фатима",
  "month": "Декабрь 2026"
 },
 {
  "id": "mirkato-2-01",
  "clubId": "mirkato",
  "hallId": "mirkato-women",
  "weekday": 2,
  "time": "09:00",
  "durationMin": 60,
  "title": "Фитнес-интенсив",
  "trainer": "Лейли",
  "month": "Декабрь 2026"
 },
 {
  "id": "mirkato-2-02",
  "clubId": "mirkato",
  "hallId": "mirkato-women",
  "weekday": 2,
  "time": "11:00",
  "durationMin": 60,
  "title": "Стретчинг",
  "trainer": "Камилла",
  "month": "Декабрь 2026"
 },
 {
  "id": "mirkato-2-03",
  "clubId": "mirkato",
  "hallId": "mirkato-women",
  "weekday": 2,
  "time": "15:00",
  "durationMin": 60,
  "title": "Фитнес-интенсив",
  "trainer": "Лейли",
  "month": "Декабрь 2026"
 },
 {
  "id": "mirkato-2-04",
  "clubId": "mirkato",
  "hallId": "mirkato-women",
  "weekday": 2,
  "time": "18:00",
  "durationMin": 60,
  "title": "Стретчинг",
  "trainer": "Зухра",
  "month": "Декабрь 2026"
 },
 {
  "id": "mirkato-2-05",
  "clubId": "mirkato",
  "hallId": "mirkato-women",
  "weekday": 2,
  "time": "19:00",
  "durationMin": 60,
  "title": "Пилатес",
  "trainer": "Марьям",
  "month": "Декабрь 2026"
 },
 {
  "id": "mirkato-4-06",
  "clubId": "mirkato",
  "hallId": "mirkato-women",
  "weekday": 4,
  "time": "09:00",
  "durationMin": 60,
  "title": "Фитнес-интенсив",
  "trainer": "Лейли",
  "month": "Декабрь 2026"
 },
 {
  "id": "mirkato-4-07",
  "clubId": "mirkato",
  "hallId": "mirkato-women",
  "weekday": 4,
  "time": "11:00",
  "durationMin": 60,
  "title": "Стретчинг",
  "trainer": "Камилла",
  "month": "Декабрь 2026"
 },
 {
  "id": "mirkato-4-08",
  "clubId": "mirkato",
  "hallId": "mirkato-women",
  "weekday": 4,
  "time": "15:00",
  "durationMin": 60,
  "title": "Фитнес-интенсив",
  "trainer": "Лейли",
  "month": "Декабрь 2026"
 },
 {
  "id": "mirkato-4-09",
  "clubId": "mirkato",
  "hallId": "mirkato-women",
  "weekday": 4,
  "time": "18:00",
  "durationMin": 60,
  "title": "Стретчинг",
  "trainer": "Зухра",
  "month": "Декабрь 2026"
 },
 {
  "id": "mirkato-4-10",
  "clubId": "mirkato",
  "hallId": "mirkato-women",
  "weekday": 4,
  "time": "19:00",
  "durationMin": 60,
  "title": "Пилатес",
  "trainer": "Марьям",
  "month": "Декабрь 2026"
 },
 {
  "id": "mirkato-6-11",
  "clubId": "mirkato",
  "hallId": "mirkato-women",
  "weekday": 6,
  "time": "09:00",
  "durationMin": 60,
  "title": "Фитнес-интенсив",
  "trainer": "Лейли",
  "month": "Декабрь 2026"
 },
 {
  "id": "mirkato-6-12",
  "clubId": "mirkato",
  "hallId": "mirkato-women",
  "weekday": 6,
  "time": "11:00",
  "durationMin": 60,
  "title": "Стретчинг",
  "trainer": "Камилла",
  "month": "Декабрь 2026"
 },
 {
  "id": "mirkato-6-13",
  "clubId": "mirkato",
  "hallId": "mirkato-women",
  "weekday": 6,
  "time": "12:00",
  "durationMin": 60,
  "title": "Женское здоровье",
  "trainer": "Зайнаб",
  "month": "Декабрь 2026"
 },
 {
  "id": "mirkato-6-14",
  "clubId": "mirkato",
  "hallId": "mirkato-women",
  "weekday": 6,
  "time": "15:00",
  "durationMin": 60,
  "title": "Фитнес-интенсив",
  "trainer": "Лейли",
  "month": "Декабрь 2026"
 },
 {
  "id": "mirkato-6-15",
  "clubId": "mirkato",
  "hallId": "mirkato-women",
  "weekday": 6,
  "time": "18:00",
  "durationMin": 60,
  "title": "Стретчинг",
  "trainer": "Зухра",
  "month": "Декабрь 2026"
 },
 {
  "id": "mirkato-6-16",
  "clubId": "mirkato",
  "hallId": "mirkato-women",
  "weekday": 6,
  "time": "19:00",
  "durationMin": 60,
  "title": "Пилатес",
  "trainer": "Марьям",
  "month": "Декабрь 2026"
 }
];

export const SCHEDULE_NOTE = "Занятие длится час и проходит в отдельном зале. Расписание составляют на месяц, внутри месяца время не переносят. Бесплатно в абонементах от трёх месяцев.";

export const NEWS = [
 {
  "id": "mirkato-otkryt",
  "kind": "news",
  "title": "«Миркато» открыт",
  "lede": "21 октября третий клуб Atletica открыл двери. Приходите знакомиться.",
  "text": "Закрытая презентация позади, последние штрихи — тоже. 21 октября «Миркато» встретил первых гостей.\n\nСейчас собираем обратную связь и дооснащаем зал. Чего-то не хватает — скажите администратору или напишите в WhatsApp клуба.\n\n## Как добраться\nАдрес, часы, мужские и женские дни — на странице клуба: [Atletica «Миркато»](/mirkato).",
  "date": "2026-10-21",
  "eventDate": null,
  "image": "img/news/mirkato.webp",
  "clubId": "mirkato",
  "side": null,
  "imageW": 1000,
  "imageH": 562
 },
 {
  "id": "rozygrysh-10-let-itogi",
  "kind": "event",
  "title": "Розыгрыш к 10-летию Atletica: итоги",
  "lede": "31 октября разыграли автомобиль Changan X5 Plus и ещё 18 призов. Спасибо каждому, кто был с нами.",
  "text": "Сети Atletica — 10 лет. В честь этого — розыгрыш: автомобиль Changan X5 Plus и ещё 18 призовых мест.\n\nРозыгрыш прошёл 31 октября в прямом эфире. Кто хотел — приехал на площадку и смотрел вживую. Запись со второй камеры, от начала и до конца, выложили, как обещали.\n\nКаждый участник уже сделал шаг к спорту. Будут и новые конкурсы — следите за этим разделом.",
  "date": "2026-11-04",
  "eventDate": "2026-10-31",
  "image": null,
  "clubId": null,
  "side": null
 },
 {
  "id": "peach-builder-v-zalakh",
  "kind": "news",
  "title": "Peach Builder уже в зале",
  "lede": "Новые тренажёры женской серии Peach Builder установлены. Кто ещё не пробовал — самое время.",
  "text": "Обещали в октябре — поставили. Женская серия Peach Builder теперь в залах:\n- женский зал на Бейбулатова — 8 новых тренажёров;\n- «Этажи» — 8 новых тренажёров.\n\nКто ещё не пробовал — приходите пробовать.",
  "date": "2026-10-23",
  "eventDate": null,
  "image": null,
  "clubId": null,
  "side": "women"
 },
 {
  "id": "beybulatova-muzhskoy-zal-obnovlenie",
  "kind": "news",
  "title": "Мужской зал на Бейбулатова: обновление на финише",
  "lede": "Ремонт мужского зала выходит на финальную стадию. Пришли ещё три новых тренажёра.",
  "text": "В октябре в обновлённый мужской зал на Бейбулатова пришли три новых тренажёра SHUA, в ноябре — ещё три. Параллельно доделываем зону отдела продаж, ресепшен и раздевалку.\n\nЗакончим с мужским этажом — возьмёмся за женский.",
  "date": "2026-11-10",
  "eventDate": null,
  "image": "img/news/beybulatova-men.webp",
  "clubId": "beybulatova",
  "side": "men",
  "imageW": 600,
  "imageH": 800
 },
 {
  "id": "beybulatova-zhenskiy-zal-solyariy-saykly",
  "kind": "news",
  "title": "Женский зал на Бейбулатова: солярий и сайклы",
  "lede": "Новый солярий, новая линейка женских тренажёров и пять сайклов — уже в зале.",
  "text": "Что нового в женском зале на Бейбулатова:\n- новый мощный солярий;\n- новая линейка женских тренажёров;\n- пять сайклов.\n\nКогда закончим обновление мужского этажа, возьмёмся за обновление женского.",
  "date": "2026-11-10",
  "eventDate": null,
  "image": null,
  "clubId": "beybulatova",
  "side": "women"
 },
 {
  "id": "padel-korty-na-beybulatova",
  "kind": "news",
  "title": "На Бейбулатова строим падел-корты",
  "lede": "Стройка идёт полным ходом. Как откроем — расскажем здесь.",
  "text": "Падел-корты на Бейбулатова строятся полным ходом. Дату открытия назовём, когда будем в ней уверены, — новость появится в этом разделе.",
  "date": "2026-11-10",
  "eventDate": null,
  "image": null,
  "clubId": "beybulatova",
  "side": null
 },
 {
  "id": "etazhi-novye-trenazhery-i-bar",
  "kind": "news",
  "title": "«Этажи»: новые тренажёры и бар больше",
  "lede": "В зале — новая линейка тренажёров, в пути — два гребных. Бар расширяем и делаем уютнее.",
  "text": "Что нового в «Этажах»:\n- установили новую линейку женских тренажёров;\n- купили два гребных тренажёра YOUSTEEL — они уже в пути;\n- начали расширять и обновлять зону бара: сделаем её больше и уютнее.",
  "date": "2026-11-10",
  "eventDate": null,
  "image": "img/news/etazhi.webp",
  "clubId": "etazhi",
  "side": null,
  "imageW": 1000,
  "imageH": 562
 }
];

export const CONTACTS = {
 "network": "Atletica — сеть фитнес-клубов в Махачкале.",
 "phones": [
  {
   "clubId": "beybulatova",
   "phone": "8 988 293-11-93",
   "e164": "+79882931193",
   "whatsapp": "https://wa.me/79882931193"
  },
  {
   "clubId": "etazhi",
   "phone": "8 988 293-11-94",
   "e164": "+79882931194",
   "whatsapp": "https://wa.me/79882931194"
  },
  {
   "clubId": "mirkato",
   "phone": "8 988 293-11-95",
   "e164": "+79882931195",
   "whatsapp": "https://wa.me/79882931195"
  }
 ],
 "instagram": "https://instagram.com/atletica.fit",
 "instagramHandle": "@atletica.fit",
 "instagramWoman": "@atletica.woman",
 "telegram": "https://t.me/atleticafit",
 "site": "https://atletica.anaida.online/atleticasite",
 "slogan": "Atletica — правильный выбор."
};

export const MEDIA = {
 "heroes": [
  {
   "lowRes": false,
   "src": "img/hero/bey-m-hall-04.webp",
   "side": "men",
   "club": "beybulatova",
   "w": 1400,
   "h": 875
  },
  {
   "lowRes": false,
   "src": "img/hero/bey-m-hall-01.webp",
   "side": "men",
   "club": "beybulatova",
   "w": 1400,
   "h": 777
  },
  {
   "lowRes": false,
   "src": "img/hero/mk-m-hall-01.webp",
   "side": "men",
   "club": "mirkato",
   "w": 1400,
   "h": 933
  },
  {
   "lowRes": false,
   "src": "img/hero/et-m-lobby-01.webp",
   "side": "men",
   "club": "etazhi",
   "w": 1400,
   "h": 933
  },
  {
   "lowRes": false,
   "src": "img/hero/mk-w-hall-01.webp",
   "side": "women",
   "club": "mirkato",
   "w": 1400,
   "h": 933
  },
  {
   "lowRes": true,
   "src": "img/hero/bey-w-hall-01.webp",
   "side": "women",
   "club": "beybulatova",
   "w": 770,
   "h": 536
  }
 ],
 "video": null
};
