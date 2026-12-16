"use strict";

const { expect } = require("chai");
const { STATES, computeValues, invalidFields, transformTimestamp } = require("../../lib/ess");

const base = {
  ColecTm: "20251110143005",
  PowerOutletPw: "0",
  GridPw: "0.5",
  ConsPw: "1.2",
  BtSoc: "50",
  PcsPw: "700",
  AbsPcsPw: "0.7",
  PvPw: "2.0",
  GridStusCd: "1",
  BtStusCd: "1",
  BtPw: "0.5",
  OperStusCd: "0",
  EmsOpMode: "0",
  RankPer: "0",
  ErrorCnt: "0",
};

describe("transformTimestamp", () => {
  it("wandelt YYYYMMDDhhmmss (Ortszeit) in Millisekunden um", () => {
    const expected = new Date(2025, 10, 10, 14, 30, 5).getTime();
    expect(transformTimestamp("20251110143005")).to.equal(expected);
    expect(transformTimestamp(20251110143005)).to.equal(expected);
  });
  it("liefert null für unbekannte oder fehlende Werte", () => {
    expect(transformTimestamp("abc")).to.equal(null);
    expect(transformTimestamp(undefined)).to.equal(null);
    expect(transformTimestamp("20251399999999")).to.be.a("number"); // Date rechnet über, bleibt eine Zahl
  });
});

describe("invalidFields", () => {
  it("meldet fehlende und nicht numerische Felder", () => {
    expect(invalidFields(base)).to.deep.equal([]);
    const rest = { ...base };
    delete rest.PvPw;
    expect(invalidFields({ ...rest, GridPw: "n/a" })).to.deep.equal(["GridPw", "PvPw"]);
  });
});

describe("computeValues", () => {
  it("Einspeisung + Laden", () => {
    const v = computeValues(base, 4);
    expect(v.GridPwFeedIn).to.equal(0.5);
    expect(v.GridPwFeedInWb).to.equal(500);
    expect(v.GridPwPurchase).to.equal(0);
    expect(v.BtCap).to.equal(2);
    expect(v.BtPwCharge).to.equal(500);
    expect(v.BtChargeIndicator).to.equal(true);
    expect(v.BtDisChargeIndicator).to.equal(false);
    // (4 - 2) kWh / 0.5 kW = 4 h = 240 min
    expect(v.BtLast).to.equal(240);
    expect(v.PvPw).to.equal(2);
    expect(v.PvPwExt).to.equal(0);
    expect(v.PvPwTotal).to.equal(2);
    expect(v.PcsPw).to.equal(700);
  });

  it("Bezug + Entladen", () => {
    const v = computeValues({ ...base, GridStusCd: "0", BtStusCd: "0", BtPw: "1" }, 4);
    expect(v.GridPwPurchase).to.equal(0.5);
    expect(v.GridPwPurchaseWb).to.equal(500);
    expect(v.GridPwFeedIn).to.equal(0);
    expect(v.BtPwDisCharge).to.equal(1000);
    expect(v.BtDisChargeIndicator).to.equal(true);
    expect(v.BtLast).to.equal(120);
  });

  it("Batterie bereit: Restlaufzeit über Verbrauch", () => {
    const v = computeValues({ ...base, BtStusCd: "2", ConsPw: "0.5" }, 4);
    expect(v.BtLast).to.equal(240);
  });

  it("liefert 0 statt Infinity bei Leistung 0", () => {
    const v = computeValues({ ...base, BtStusCd: "0", BtPw: "0" }, 4);
    expect(v.BtLast).to.equal(0);
  });
});

describe("computeValues mit echter Geräteantwort", () => {
  // Antwort eines Q.HOME+ ESS HYB-G2 vom 11.11.2026 (Zahlen teils als Zahl, teils als String)
  const real = {
    ColecTm: "20261111104056",
    PowerOutletPw: "0",
    GridPw: 0.7,
    UnitPrice: 0.0,
    ConsPw: 0.8,
    BtSoc: 7,
    PcsPw: 61.0,
    AbsPcsPw: 0.1,
    PvPw: 0.1,
    GridStusCd: "0",
    BtStusCd: "2",
    BtPw: 0.0,
    OperStusCd: "0",
    EmsOpMode: "0",
    RankPer: 0,
    ErrorCnt: 0,
  };

  it("verarbeitet gemischte Zahl-/String-Werte", () => {
    const v = computeValues(real, 4);
    expect(v.ColecTm).to.equal(new Date(2026, 10, 11, 10, 40, 56).getTime());
    expect(v.GridStusCd).to.equal(0);
    expect(v.BtStusCd).to.equal(2);
    expect(v.GridPwPurchase).to.equal(0.7);
    expect(v.GridPwPurchaseWb).to.be.closeTo(700, 1e-9);
    expect(v.GridPwFeedIn).to.equal(0);
    expect(v.PcsPw).to.equal(61); // W
    expect(v.AbsPcsPw).to.equal(0.1); // kW
    expect(v.BtCap).to.be.closeTo(0.28, 1e-12);
    expect(v.BtPwCharge).to.equal(0);
    expect(v.BtPwDisCharge).to.equal(0);
    // Status 2: Restlaufzeit = Batterieinhalt / Verbrauch = 0,28 kWh / 0,8 kW = 21 min
    expect(v.BtLast).to.equal(21);
  });

  it("Status 2 heißt \"Idle\" (Batterie ruht, z. B. bei 7 % SoC)", () => {
    expect(STATES.BtStusCd.states[2]).to.equal("Idle");
  });

  it("Energiebilanz: Verbrauch = Netzbezug + PV (Batterie ruht)", () => {
    const v = computeValues(real, 4);
    expect(v.GridPwPurchase + v.PvPw).to.be.closeTo(v.ConsPw, 1e-9);
  });
});

describe("computeValues mit zusätzlichem PV-Erzeuger (Zähler am Hausanschluss)", () => {
  // Q.HOME-PV 0,5 kW, Sungrow 2 kW, Haus braucht 1 kW, Batterie lädt 0,5 kW.
  // Der Q.HOME sieht am Hausanschluss 1 kW Einspeisung und meldet ConsPw zu niedrig.
  const status = {
    ...base,
    PvPw: "0.5",
    GridStusCd: "1",
    GridPw: "1.0",
    BtStusCd: "1",
    BtPw: "0.5",
    ConsPw: "0",
  };

  it("summiert die PV-Leistung", () => {
    const v = computeValues(status, 4, { extPvKw: 2, hasExt: true });
    expect(v.PvPw).to.equal(0.5);
    expect(v.PvPwExt).to.equal(2);
    expect(v.PvPwTotal).to.equal(2.5);
  });

  it("berechnet den Verbrauch aus der Energiebilanz statt aus ConsPw", () => {
    const v = computeValues(status, 4, { extPvKw: 2, hasExt: true });
    // 2,5 kW PV − 1 kW Einspeisung − 0,5 kW Laden = 1 kW
    expect(v.ConsPw).to.be.closeTo(1, 1e-9);
  });

  it("Bilanz stimmt auch bei Erzeuger = 0 mit dem Gerätewert überein", () => {
    const real = { ...base, GridStusCd: "0", GridPw: 0.7, PvPw: 0.1, BtStusCd: "2", BtPw: 0, ConsPw: 0.8 };
    const v = computeValues(real, 4, { extPvKw: 0, hasExt: true });
    expect(v.ConsPw).to.be.closeTo(0.8, 1e-9);
  });

  it("ohne konfigurierte Erzeuger bleibt ConsPw der Gerätewert", () => {
    const v = computeValues(status, 4);
    expect(v.ConsPw).to.equal(0);
    expect(v.PvPwTotal).to.equal(0.5);
  });

  it("negative oder ungültige Erzeugerleistung zählt als 0", () => {
    expect(computeValues(status, 4, { extPvKw: -0.01, hasExt: true }).PvPwExt).to.equal(0);
    expect(computeValues(status, 4, { extPvKw: NaN, hasExt: true }).PvPwExt).to.equal(0);
  });
});

describe("Objektnamen", () => {
  const { counterObjects } = require("../../lib/counters");
  const nonAscii = /[^\x20-\x7e]/;

  it("jeder Datenpunkt hat einen Namen in allen 11 Sprachen (ioBroker-Objektprüfung E6001)", () => {
    const { LANGUAGES } = require("../../lib/i18n");
    const all = [
      ...Object.entries(STATES).map(([id, d]) => [id, d.name]),
      ...Object.entries(counterObjects()).map(([id, o]) => [`counters.${id}`, o.common.name]),
    ];
    for (const [id, name] of all) {
      expect(name, id).to.be.an("object");
      expect(Object.keys(name), id).to.have.members(LANGUAGES);
      expect(name.en, `${id}.en`).to.be.a("string").and.not.match(nonAscii);
      for (const lang of LANGUAGES) {
        expect(name[lang], `${id}.${lang}`).to.be.a("string").that.is.not.empty.and.not.include("undefined");
      }
    }
  });

  it("die Übersetzungstabelle ist vollständig", () => {
    const { LANGUAGES, TRANSLATIONS } = require("../../lib/i18n");
    for (const [en, tr] of Object.entries(TRANSLATIONS)) {
      expect(Object.keys(tr), en).to.have.members(LANGUAGES.slice(1));
    }
  });

  it("Statustexte sind englisch", () => {
    for (const d of Object.values(STATES)) {
      for (const t of Object.values(d.states || {})) expect(t).to.not.match(nonAscii);
    }
    expect(STATES.GridStusCd.states).to.deep.equal({ 0: "Purchase", 1: "Feed-in" });
  });
});

