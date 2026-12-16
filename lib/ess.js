"use strict";

const { t } = require("./i18n");

/**
 * Datenpunkt-Definitionen (Echtzeitwerte des ESS).
 * Namen englisch mit deutscher Übersetzung, Leistungen mit Rolle value.power.
 */
const POWER = "value.power";
const STATES = {
  AbsPcsPw: { name: t("Inverter power (absolute)"), unit: "kW", role: POWER },
  BtCap: { name: t("Battery energy stored"), unit: "kWh", role: "value.energy" },
  BtLast: { name: t("Battery remaining time (charge/discharge)"), unit: "min" },
  BtPw: { name: t("Battery power"), unit: "kW", role: POWER },
  BtSoc: { name: t("Battery state of charge"), unit: "%", role: "value.battery" },
  BtStusCd: {
    name: t("Battery status code"),
    states: { 0: "Discharging", 1: "Charging", 2: "Idle" },
  },
  ColecTm: { name: t("Collection time"), role: "date" },
  ConsPw: { name: t("Consumption power"), unit: "kW", role: POWER },
  EmsOpMode: { name: t("EMS operating mode") },
  ErrorCnt: { name: t("Error count") },
  GridPw: { name: t("Grid power"), unit: "kW", role: POWER },
  GridPwPurchase: { name: t("Grid purchase"), unit: "kW", role: POWER },
  GridPwFeedIn: { name: t("Grid feed-in"), unit: "kW", role: POWER },
  GridPwPurchaseWb: { name: t("Grid purchase (W)"), unit: "W", role: POWER },
  GridPwFeedInWb: { name: t("Grid feed-in (W)"), unit: "W", role: POWER },
  GridStusCd: {
    name: t("Grid status code"),
    states: { 0: "Purchase", 1: "Feed-in" },
  },
  OperStusCd: { name: t("Operating status code") },
  PcsPw: { name: t("Inverter power"), unit: "W", role: POWER },
  // Einheit vom Hersteller nicht dokumentiert
  PowerOutletPw: { name: t("Power outlet power"), role: POWER },
  PvPw: { name: t("PV power Q.HOME"), unit: "kW", role: POWER },
  PvPwExt: { name: t("PV power additional inverters"), unit: "kW", role: POWER },
  PvPwTotal: { name: t("PV power total"), unit: "kW", role: POWER },
  RankPer: { name: t("Rank percentage") },
  BtPwCharge: { name: t("Battery charging power"), unit: "W", role: POWER },
  BtPwDisCharge: { name: t("Battery discharging power"), unit: "W", role: POWER },
  BtChargeIndicator: { name: t("Battery charging indicator"), type: "boolean", role: "indicator" },
  BtDisChargeIndicator: {
    name: t("Battery discharging indicator"),
    type: "boolean",
    role: "indicator",
  },
};

/**
 * Wandelt einen Zahlenwert sicher um; ungültige Werte werden zu 0.
 * @param {any} v
 */
function toNumber(v) {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Restlaufzeit in Minuten; liefert 0 statt Infinity/NaN bei Leistung 0.
 * @param {number} energy kWh
 * @param {number} power kW
 */
function runtimeMinutes(energy, power) {
  if (!power || power <= 0) return 0;
  return Math.round((energy / power) * 60);
}

/**
 * Wandelt den ESS-Zeitstempel (YYYYMMDDhhmmss, Ortszeit) in Millisekunden
 * seit 1970 um (Rolle "date", type number). Unlesbare Werte ergeben null.
 * @param {any} input
 * @returns {number | null}
 */
function transformTimestamp(input) {
  if (input === undefined || input === null) return null;
  const m = input.toString().match(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)$/);
  if (!m) return null;
  const date = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  const ms = date.getTime();
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Berechnet alle Datenpunktwerte aus der ESS-Antwort.
 * @param {Record<string, any>} status Inhalt von ESSRealtimeStatus
 * @param {number} batCapacity Speicherkapazität in kWh
 * @param {{extPvKw?: number, hasExt?: boolean}} [ext] zusätzliche PV-Erzeuger
 *   (Summe in kW; hasExt = mindestens ein Erzeuger konfiguriert)
 */
function computeValues(status, batCapacity, ext = {}) {
  const BtSoc = toNumber(status.BtSoc);
  const BtStusCd = parseInt(status.BtStusCd, 10);
  const BtPw = toNumber(status.BtPw);
  const PvPw = toNumber(status.PvPw);
  const GridStusCd = parseInt(status.GridStusCd, 10);
  const GridPw = toNumber(status.GridPw);
  const PvPwExt = Math.max(0, toNumber(ext.extPvKw));
  const PvPwTotal = PvPw + PvPwExt;
  const BtCap = (batCapacity * BtSoc) / 100;

  // Netzstatus
  let GridPwPurchase = 0;
  let GridPwFeedIn = 0;
  let GridPwPurchaseWb = 0;
  let GridPwFeedInWb = 0;
  if (GridStusCd === 0) {
    GridPwPurchase = GridPw;
    GridPwPurchaseWb = GridPw * 1000;
  } else if (GridStusCd === 1) {
    GridPwFeedIn = GridPw;
    GridPwFeedInWb = GridPw * 1000;
  }

  // Batterie-Leistung
  let BtPwCharge = 0;
  let BtPwDisCharge = 0;
  let BtChargeIndicator = false;
  let BtDisChargeIndicator = false;
  if (BtStusCd === 0) {
    BtPwDisCharge = BtPw * 1000;
    BtDisChargeIndicator = true;
  } else if (BtStusCd === 1) {
    BtPwCharge = BtPw * 1000;
    BtChargeIndicator = true;
  }

  // Verbrauch: Der Q.HOME misst am Hausanschluss und kennt nur seine eigene
  // PV. Die Leistung zusätzlicher Erzeuger sieht er nur als geringeren
  // Netzbezug bzw. höhere Einspeisung, sein ConsPw ist dann zu niedrig.
  // Mit zusätzlichen Erzeugern daher aus der Energiebilanz berechnen.
  const ConsPw = ext.hasExt
    ? Math.max(
        0,
        PvPwTotal + GridPwPurchase - GridPwFeedIn + (BtPwDisCharge - BtPwCharge) / 1000
      )
    : toNumber(status.ConsPw);

  // Batterielaufzeit
  let BtLast = 0;
  switch (BtStusCd) {
    case 0:
      BtLast = runtimeMinutes(BtCap, BtPw);
      break;
    case 1:
      BtLast = runtimeMinutes(batCapacity - BtCap, BtPw);
      break;
    case 2:
      BtLast = runtimeMinutes(BtCap, ConsPw);
      break;
  }

  return {
    ColecTm: transformTimestamp(status.ColecTm),
    PowerOutletPw: toNumber(status.PowerOutletPw),
    GridPw,
    ConsPw,
    BtSoc,
    PcsPw: toNumber(status.PcsPw),
    AbsPcsPw: toNumber(status.AbsPcsPw),
    PvPw,
    PvPwExt,
    PvPwTotal,
    GridStusCd: Number.isFinite(GridStusCd) ? GridStusCd : 0,
    BtStusCd: Number.isFinite(BtStusCd) ? BtStusCd : 0,
    BtPw,
    OperStusCd: toNumber(status.OperStusCd),
    EmsOpMode: toNumber(status.EmsOpMode),
    RankPer: toNumber(status.RankPer),
    ErrorCnt: toNumber(status.ErrorCnt),
    BtCap,
    BtLast,
    BtPwCharge,
    BtPwDisCharge,
    GridPwFeedIn,
    GridPwFeedInWb,
    GridPwPurchase,
    GridPwPurchaseWb,
    BtChargeIndicator,
    BtDisChargeIndicator,
  };
}

/** Felder der ESS-Antwort, aus denen Zahlenwerte berechnet werden */
const NUMERIC_FIELDS = [
  "PowerOutletPw",
  "GridPw",
  "ConsPw",
  "BtSoc",
  "PcsPw",
  "AbsPcsPw",
  "PvPw",
  "GridStusCd",
  "BtStusCd",
  "BtPw",
  "OperStusCd",
  "EmsOpMode",
  "RankPer",
  "ErrorCnt",
];

/**
 * Felder, die in der Antwort fehlen oder keine Zahl enthalten
 * (sie werden in computeValues als 0 gewertet).
 * @param {Record<string, any>} status
 * @returns {string[]}
 */
function invalidFields(status) {
  return NUMERIC_FIELDS.filter((f) => !Number.isFinite(parseFloat(status[f])));
}

module.exports = { STATES, NUMERIC_FIELDS, computeValues, invalidFields, transformTimestamp, runtimeMinutes };
