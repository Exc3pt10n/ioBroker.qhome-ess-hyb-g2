"use strict";

/**
 * Übersetzungen der Objektnamen in alle 11 ioBroker-Sprachen.
 * Schlüssel ist der englische Text; t("…") liefert das i18n-Objekt
 * { en, de, ru, pt, nl, fr, it, es, pl, uk, zh-cn } für common.name.
 * Der Objekt-Prüfer von ioBroker.repositories verlangt alle Sprachen (E6001).
 */

const LANGUAGES = ["en", "de", "ru", "pt", "nl", "fr", "it", "es", "pl", "uk", "zh-cn"];

const TRANSLATIONS = {
  // ── Echtzeitwerte ─────────────────────────────────────────────────────────
  "Inverter power (absolute)": {
    de: "Wechselrichterleistung absolut", ru: "Мощность инвертора (абсолютная)", pt: "Potência do inversor (absoluta)",
    nl: "Omvormervermogen (absoluut)", fr: "Puissance de l'onduleur (absolue)", it: "Potenza dell'inverter (assoluta)",
    es: "Potencia del inversor (absoluta)", pl: "Moc falownika (bezwzględna)", uk: "Потужність інвертора (абсолютна)", "zh-cn": "逆变器功率（绝对值）",
  },
  "Battery energy stored": {
    de: "Batterie Kapazität", ru: "Энергия в батарее", pt: "Energia armazenada na bateria", nl: "Opgeslagen batterij-energie",
    fr: "Énergie stockée dans la batterie", it: "Energia accumulata nella batteria", es: "Energía almacenada en la batería",
    pl: "Energia zgromadzona w baterii", uk: "Енергія в батареї", "zh-cn": "电池储存的电量",
  },
  "Battery remaining time (charge/discharge)": {
    de: "Restlaufzeit (laden/entladen)", ru: "Оставшееся время батареи (заряд/разряд)", pt: "Tempo restante da bateria (carga/descarga)",
    nl: "Resterende batterijtijd (laden/ontladen)", fr: "Temps restant de la batterie (charge/décharge)",
    it: "Tempo residuo della batteria (carica/scarica)", es: "Tiempo restante de la batería (carga/descarga)",
    pl: "Pozostały czas baterii (ładowanie/rozładowanie)", uk: "Залишковий час батареї (заряд/розряд)", "zh-cn": "电池剩余时间（充电/放电）",
  },
  "Battery power": {
    de: "Batterieleistung", ru: "Мощность батареи", pt: "Potência da bateria", nl: "Batterijvermogen", fr: "Puissance de la batterie",
    it: "Potenza della batteria", es: "Potencia de la batería", pl: "Moc baterii", uk: "Потужність батареї", "zh-cn": "电池功率",
  },
  "Battery state of charge": {
    de: "Batterie Ladezustand", ru: "Уровень заряда батареи", pt: "Estado de carga da bateria", nl: "Laadtoestand van de batterij",
    fr: "État de charge de la batterie", it: "Stato di carica della batteria", es: "Estado de carga de la batería",
    pl: "Stan naładowania baterii", uk: "Рівень заряду батареї", "zh-cn": "电池荷电状态",
  },
  "Battery status code": {
    de: "Batteriestatuscode", ru: "Код состояния батареи", pt: "Código de estado da bateria", nl: "Statuscode batterij",
    fr: "Code d'état de la batterie", it: "Codice di stato della batteria", es: "Código de estado de la batería",
    pl: "Kod stanu baterii", uk: "Код стану батареї", "zh-cn": "电池状态代码",
  },
  "Collection time": {
    de: "Abfragezeitpunkt", ru: "Время опроса", pt: "Hora da leitura", nl: "Tijdstip van uitlezen", fr: "Heure de relevé",
    it: "Ora della lettura", es: "Hora de lectura", pl: "Czas odczytu", uk: "Час опитування", "zh-cn": "采集时间",
  },
  "Consumption power": {
    de: "Bedarf Leistung", ru: "Мощность потребления", pt: "Potência de consumo", nl: "Verbruiksvermogen", fr: "Puissance consommée",
    it: "Potenza di consumo", es: "Potencia de consumo", pl: "Moc zużycia", uk: "Потужність споживання", "zh-cn": "用电功率",
  },
  "EMS operating mode": {
    de: "EMS-Betriebsart", ru: "Режим работы EMS", pt: "Modo de funcionamento do EMS", nl: "EMS-bedrijfsmodus",
    fr: "Mode de fonctionnement EMS", it: "Modalità operativa EMS", es: "Modo de funcionamiento del EMS", pl: "Tryb pracy EMS",
    uk: "Режим роботи EMS", "zh-cn": "EMS 运行模式",
  },
  "Error count": {
    de: "Anzahl Fehler", ru: "Количество ошибок", pt: "Número de erros", nl: "Aantal fouten", fr: "Nombre d'erreurs",
    it: "Numero di errori", es: "Número de errores", pl: "Liczba błędów", uk: "Кількість помилок", "zh-cn": "错误数量",
  },
  "Grid power": {
    de: "Netzleistung", ru: "Мощность сети", pt: "Potência da rede", nl: "Netvermogen", fr: "Puissance réseau",
    it: "Potenza di rete", es: "Potencia de red", pl: "Moc sieci", uk: "Потужність мережі", "zh-cn": "电网功率",
  },
  "Grid purchase": {
    de: "Netzbezug", ru: "Потребление из сети", pt: "Consumo da rede", nl: "Netafname", fr: "Soutirage du réseau",
    it: "Prelievo dalla rete", es: "Consumo de la red", pl: "Pobór z sieci", uk: "Споживання з мережі", "zh-cn": "电网购电",
  },
  "Grid feed-in": {
    de: "Netzeinspeisung", ru: "Отдача в сеть", pt: "Injeção na rede", nl: "Netlevering", fr: "Injection dans le réseau",
    it: "Immissione in rete", es: "Inyección a la red", pl: "Oddawanie do sieci", uk: "Віддача в мережу", "zh-cn": "并网馈电",
  },
  "Grid purchase (W)": {
    de: "Netzbezug (W)", ru: "Потребление из сети (Вт)", pt: "Consumo da rede (W)", nl: "Netafname (W)", fr: "Soutirage du réseau (W)",
    it: "Prelievo dalla rete (W)", es: "Consumo de la red (W)", pl: "Pobór z sieci (W)", uk: "Споживання з мережі (Вт)", "zh-cn": "电网购电 (W)",
  },
  "Grid feed-in (W)": {
    de: "Netzeinspeisung (W)", ru: "Отдача в сеть (Вт)", pt: "Injeção na rede (W)", nl: "Netlevering (W)", fr: "Injection dans le réseau (W)",
    it: "Immissione in rete (W)", es: "Inyección a la red (W)", pl: "Oddawanie do sieci (W)", uk: "Віддача в мережу (Вт)", "zh-cn": "并网馈电 (W)",
  },
  "Grid status code": {
    de: "Netzstatuscode", ru: "Код состояния сети", pt: "Código de estado da rede", nl: "Statuscode net", fr: "Code d'état du réseau",
    it: "Codice di stato della rete", es: "Código de estado de la red", pl: "Kod stanu sieci", uk: "Код стану мережі", "zh-cn": "电网状态代码",
  },
  "Operating status code": {
    de: "Betriebsstatuscode", ru: "Код рабочего состояния", pt: "Código de estado de funcionamento", nl: "Statuscode bedrijf",
    fr: "Code d'état de fonctionnement", it: "Codice di stato operativo", es: "Código de estado de funcionamiento",
    pl: "Kod stanu pracy", uk: "Код робочого стану", "zh-cn": "运行状态代码",
  },
  "Inverter power": {
    de: "Wechselrichterleistung", ru: "Мощность инвертора", pt: "Potência do inversor", nl: "Omvormervermogen", fr: "Puissance de l'onduleur",
    it: "Potenza dell'inverter", es: "Potencia del inversor", pl: "Moc falownika", uk: "Потужність інвертора", "zh-cn": "逆变器功率",
  },
  "Power outlet power": {
    de: "Leistung Steckdose", ru: "Мощность розетки", pt: "Potência da tomada", nl: "Vermogen stopcontact", fr: "Puissance de la prise",
    it: "Potenza della presa", es: "Potencia del enchufe", pl: "Moc gniazda", uk: "Потужність розетки", "zh-cn": "插座功率",
  },
  "PV power Q.HOME": {
    de: "Photovoltaikleistung Q.HOME", ru: "Мощность PV Q.HOME", pt: "Potência FV Q.HOME", nl: "PV-vermogen Q.HOME", fr: "Puissance PV Q.HOME",
    it: "Potenza FV Q.HOME", es: "Potencia FV Q.HOME", pl: "Moc PV Q.HOME", uk: "Потужність PV Q.HOME", "zh-cn": "Q.HOME 光伏功率",
  },
  "PV power additional inverters": {
    de: "Photovoltaikleistung zusätzliche Erzeuger", ru: "Мощность PV дополнительных инверторов",
    pt: "Potência FV de inversores adicionais", nl: "PV-vermogen extra omvormers", fr: "Puissance PV des onduleurs supplémentaires",
    it: "Potenza FV degli inverter aggiuntivi", es: "Potencia FV de inversores adicionales", pl: "Moc PV dodatkowych falowników",
    uk: "Потужність PV додаткових інверторів", "zh-cn": "附加逆变器光伏功率",
  },
  "PV power total": {
    de: "Photovoltaikleistung Gesamt", ru: "Общая мощность PV", pt: "Potência FV total", nl: "Totaal PV-vermogen", fr: "Puissance PV totale",
    it: "Potenza FV totale", es: "Potencia FV total", pl: "Całkowita moc PV", uk: "Загальна потужність PV", "zh-cn": "光伏总功率",
  },
  "Rank percentage": {
    de: "Rang in Prozent", ru: "Рейтинг в процентах", pt: "Classificação em percentagem", nl: "Rangschikking in procent",
    fr: "Classement en pourcentage", it: "Classifica in percentuale", es: "Clasificación en porcentaje", pl: "Ranking w procentach",
    uk: "Рейтинг у відсотках", "zh-cn": "排名百分比",
  },
  "Battery charging power": {
    de: "Ladeleistung Batterie", ru: "Мощность заряда батареи", pt: "Potência de carga da bateria", nl: "Laadvermogen batterij",
    fr: "Puissance de charge de la batterie", it: "Potenza di carica della batteria", es: "Potencia de carga de la batería",
    pl: "Moc ładowania baterii", uk: "Потужність заряду батареї", "zh-cn": "电池充电功率",
  },
  "Battery discharging power": {
    de: "Entladeleistung Batterie", ru: "Мощность разряда батареи", pt: "Potência de descarga da bateria", nl: "Ontlaadvermogen batterij",
    fr: "Puissance de décharge de la batterie", it: "Potenza di scarica della batteria", es: "Potencia de descarga de la batería",
    pl: "Moc rozładowania baterii", uk: "Потужність розряду батареї", "zh-cn": "电池放电功率",
  },
  "Battery charging indicator": {
    de: "Ladeindikator Batterie", ru: "Индикатор заряда батареи", pt: "Indicador de carga da bateria", nl: "Laadindicator batterij",
    fr: "Indicateur de charge de la batterie", it: "Indicatore di carica della batteria", es: "Indicador de carga de la batería",
    pl: "Wskaźnik ładowania baterii", uk: "Індикатор заряду батареї", "zh-cn": "电池充电指示",
  },
  "Battery discharging indicator": {
    de: "Entladeindikator Batterie", ru: "Индикатор разряда батареи", pt: "Indicador de descarga da bateria", nl: "Ontlaadindicator batterij",
    fr: "Indicateur de décharge de la batterie", it: "Indicatore di scarica della batteria", es: "Indicador de descarga de la batería",
    pl: "Wskaźnik rozładowania baterii", uk: "Індикатор розряду батареї", "zh-cn": "电池放电指示",
  },

  // ── Zähler: Ordner, Zeiträume, Größen ──────────────────────────────────────
  "Energy counters": {
    de: "Energiezähler", ru: "Счётчики энергии", pt: "Contadores de energia", nl: "Energietellers", fr: "Compteurs d'énergie",
    it: "Contatori di energia", es: "Contadores de energía", pl: "Liczniki energii", uk: "Лічильники енергії", "zh-cn": "能量计数器",
  },
  Period: {
    de: "Zeitraum", ru: "Период", pt: "Período", nl: "Periode", fr: "Période", it: "Periodo", es: "Período", pl: "Okres",
    uk: "Період", "zh-cn": "周期",
  },
  Today: { de: "Heute", ru: "Сегодня", pt: "Hoje", nl: "Vandaag", fr: "Aujourd'hui", it: "Oggi", es: "Hoy", pl: "Dzisiaj", uk: "Сьогодні", "zh-cn": "今天" },
  Yesterday: { de: "Gestern", ru: "Вчера", pt: "Ontem", nl: "Gisteren", fr: "Hier", it: "Ieri", es: "Ayer", pl: "Wczoraj", uk: "Вчора", "zh-cn": "昨天" },
  "Current week": {
    de: "Aktuelle Woche", ru: "Текущая неделя", pt: "Semana atual", nl: "Huidige week", fr: "Semaine en cours", it: "Settimana corrente",
    es: "Semana actual", pl: "Bieżący tydzień", uk: "Поточний тиждень", "zh-cn": "本周",
  },
  "Previous week": {
    de: "Vorwoche", ru: "Предыдущая неделя", pt: "Semana anterior", nl: "Vorige week", fr: "Semaine précédente", it: "Settimana precedente",
    es: "Semana anterior", pl: "Poprzedni tydzień", uk: "Попередній тиждень", "zh-cn": "上周",
  },
  "Current month": {
    de: "Aktueller Monat", ru: "Текущий месяц", pt: "Mês atual", nl: "Huidige maand", fr: "Mois en cours", it: "Mese corrente",
    es: "Mes actual", pl: "Bieżący miesiąc", uk: "Поточний місяць", "zh-cn": "本月",
  },
  "Previous month": {
    de: "Vormonat", ru: "Предыдущий месяц", pt: "Mês anterior", nl: "Vorige maand", fr: "Mois précédent", it: "Mese precedente",
    es: "Mes anterior", pl: "Poprzedni miesiąc", uk: "Попередній місяць", "zh-cn": "上月",
  },
  "Current quarter": {
    de: "Aktuelles Quartal", ru: "Текущий квартал", pt: "Trimestre atual", nl: "Huidig kwartaal", fr: "Trimestre en cours",
    it: "Trimestre corrente", es: "Trimestre actual", pl: "Bieżący kwartał", uk: "Поточний квартал", "zh-cn": "本季度",
  },
  "Previous quarter": {
    de: "Vorquartal", ru: "Предыдущий квартал", pt: "Trimestre anterior", nl: "Vorig kwartaal", fr: "Trimestre précédent",
    it: "Trimestre precedente", es: "Trimestre anterior", pl: "Poprzedni kwartał", uk: "Попередній квартал", "zh-cn": "上季度",
  },
  "Current half-year": {
    de: "Aktuelles Halbjahr", ru: "Текущее полугодие", pt: "Semestre atual", nl: "Huidig halfjaar", fr: "Semestre en cours",
    it: "Semestre corrente", es: "Semestre actual", pl: "Bieżące półrocze", uk: "Поточне півріччя", "zh-cn": "本半年",
  },
  "Previous half-year": {
    de: "Vorhalbjahr", ru: "Предыдущее полугодие", pt: "Semestre anterior", nl: "Vorig halfjaar", fr: "Semestre précédent",
    it: "Semestre precedente", es: "Semestre anterior", pl: "Poprzednie półrocze", uk: "Попереднє півріччя", "zh-cn": "上半年度",
  },
  "Current year": {
    de: "Aktuelles Jahr", ru: "Текущий год", pt: "Ano atual", nl: "Huidig jaar", fr: "Année en cours", it: "Anno corrente",
    es: "Año actual", pl: "Bieżący rok", uk: "Поточний рік", "zh-cn": "今年",
  },
  "Previous year": {
    de: "Vorjahr", ru: "Предыдущий год", pt: "Ano anterior", nl: "Vorig jaar", fr: "Année précédente", it: "Anno precedente",
    es: "Año anterior", pl: "Poprzedni rok", uk: "Попередній рік", "zh-cn": "去年",
  },
  Total: { de: "Gesamt", ru: "Всего", pt: "Total", nl: "Totaal", fr: "Total", it: "Totale", es: "Total", pl: "Łącznie", uk: "Усього", "zh-cn": "总计" },
  "PV generation": {
    de: "PV-Erzeugung", ru: "Выработка PV", pt: "Produção FV", nl: "PV-opwekking", fr: "Production PV", it: "Produzione FV",
    es: "Generación FV", pl: "Produkcja PV", uk: "Генерація PV", "zh-cn": "光伏发电量",
  },
  "Battery charged": {
    de: "Batterie geladen", ru: "Заряжено в батарею", pt: "Bateria carregada", nl: "Batterij geladen", fr: "Batterie chargée",
    it: "Batteria caricata", es: "Batería cargada", pl: "Bateria naładowana", uk: "Заряджено в батарею", "zh-cn": "电池充电量",
  },
  "Battery discharged": {
    de: "Batterie entladen", ru: "Разряжено из батареи", pt: "Bateria descarregada", nl: "Batterij ontladen", fr: "Batterie déchargée",
    it: "Batteria scaricata", es: "Batería descargada", pl: "Bateria rozładowana", uk: "Розряджено з батареї", "zh-cn": "电池放电量",
  },
  Consumption: {
    de: "Verbrauch", ru: "Потребление", pt: "Consumo", nl: "Verbruik", fr: "Consommation", it: "Consumo", es: "Consumo", pl: "Zużycie",
    uk: "Споживання", "zh-cn": "用电量",
  },
  "Self-supply (consumption without grid purchase)": {
    de: "Eigenversorgung (Verbrauch ohne Netzbezug)", ru: "Самообеспечение (потребление без сети)",
    pt: "Autoabastecimento (consumo sem rede)", nl: "Eigen voorziening (verbruik zonder netafname)",
    fr: "Autoapprovisionnement (consommation sans réseau)", it: "Autoapprovvigionamento (consumo senza rete)",
    es: "Autoabastecimiento (consumo sin red)", pl: "Samozaopatrzenie (zużycie bez poboru z sieci)",
    uk: "Самозабезпечення (споживання без мережі)", "zh-cn": "自给电量（不含电网购电的用电量）",
  },
  Autarky: {
    de: "Autarkie", ru: "Автономность", pt: "Autarquia", nl: "Autarkie", fr: "Autarcie", it: "Autarchia", es: "Autarquía", pl: "Autarkia",
    uk: "Автономність", "zh-cn": "自给率",
  },
  "Self-consumption rate": {
    de: "Eigenverbrauchsquote", ru: "Доля собственного потребления", pt: "Taxa de autoconsumo", nl: "Eigenverbruiksquote",
    fr: "Taux d'autoconsommation", it: "Quota di autoconsumo", es: "Tasa de autoconsumo", pl: "Wskaźnik autokonsumpcji",
    uk: "Частка власного споживання", "zh-cn": "自用率",
  },
};

/**
 * Mehrsprachiger Name für common.name.
 * @param {string} en englischer Text (Schlüssel in TRANSLATIONS)
 * @returns {Record<string, string>}
 */
function t(en) {
  const tr = TRANSLATIONS[en];
  if (!tr) throw new Error(`Missing translation for "${en}"`);
  const out = { en };
  for (const lang of LANGUAGES.slice(1)) out[lang] = tr[lang];
  return out;
}

/**
 * Zwei mehrsprachige Namen zu "<a>: <b>" verbinden (alle Sprachen).
 * @param {Record<string, string>} a
 * @param {Record<string, string>} b
 */
function joinName(a, b) {
  const out = {};
  for (const lang of LANGUAGES) out[lang] = `${a[lang]}: ${b[lang]}`;
  return out;
}

module.exports = { LANGUAGES, TRANSLATIONS, t, joinName };
