const path = require("path");
const http = require("http");
const { tests } = require("@iobroker/testing");
const chai = require("chai");
const { t } = require("../lib/i18n");

const PORT = 18089;
const ESS_RESPONSE = {
  ESSRealtimeStatus: {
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
  },
};

tests.integration(path.join(__dirname, ".."), {
  // Stabile js-controller-Version statt der nächtlichen Entwicklungsversion ("dev"):
  // entspricht den echten Installationen und bricht nicht bei fehlerhaften Nightly-Builds
  controllerVersion: "latest",
  defineAdditionalTests({ suite }) {
    suite("Abruf vom (simulierten) ESS", (getHarness) => {
      let server;
      before(async () => {
        server = http.createServer((req, res) => {
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(ESS_RESPONSE));
        });
        await new Promise((r) => server.listen(PORT, "127.0.0.1", r));
      });
      after(() => server && server.close());

      it("schreibt die Datenpunkte und setzt info.connection", async function () {
        this.timeout(60000);
        const harness = getHarness();
        await harness.changeAdapterConfig("qhome-ess-hyb-g2", {
          native: { hostname: `127.0.0.1:${PORT}`, batCapacity: 4, uptIntervall: 2 }, // alter Name, wird umbenannt
        });
        await harness.startAdapterAndWait();
        await new Promise((r) => setTimeout(r, 3000));

        const get = (id) => harness.states.getStateAsync(`qhome-ess-hyb-g2.0.${id}`);
        const conn = await get("info.connection");
        chai.expect(conn && conn.val).to.equal(true);
        chai.expect((await get("BtCap")).val).to.equal(2);
        chai.expect((await get("GridPwFeedInWb")).val).to.equal(500);
        chai.expect((await get("BtLast")).val).to.equal(240);
        chai.expect((await get("BtStusCd")).ack).to.equal(true);
        chai.expect((await get("BtChargeIndicator")).val).to.equal(true);
        // Einstellung uptIntervall (bis 0.5.x) wurde in updateInterval umbenannt
        const inst = await harness.objects.getObjectAsync("system.adapter.qhome-ess-hyb-g2.0");
        chai.expect(inst.native.updateInterval).to.equal(2);
        chai.expect(inst.native).to.not.have.property("uptIntervall");
        // Abfragezeitpunkt als Zeitstempel (ms, Rolle date)
        chai.expect((await get("ColecTm")).val).to.equal(new Date(2025, 10, 10, 14, 30, 5).getTime());
        const colecObj = await harness.objects.getObjectAsync("qhome-ess-hyb-g2.0.ColecTm");
        chai.expect(colecObj.common.type).to.equal("number");
        chai.expect(colecObj.common.role).to.equal("date");

        // Zähler: Zeitraum gesetzt, Gesamt-Datenpunkt ohne Vorzeitraum
        chai.expect((await get("counters.year.periodKey")).val).to.equal(String(new Date().getFullYear()));
        const prevTotal = await harness.objects.getObjectAsync("qhome-ess-hyb-g2.0.counters.total.previous.PvGen");
        chai.expect(prevTotal).to.equal(null);

        // Beim Stoppen wird der Stand gesichert ...
        await harness.stopAdapter();
        const pvDay = (await get("counters.day.PvGen")).val;
        chai.expect(pvDay).to.be.greaterThan(0);
        chai.expect((await get("counters.total.PvGen")).val).to.equal(pvDay);

      });
    });

    suite("Zähler nach Neustart", (getHarness) => {
      let server;
      before(async () => {
        // Abrufe 3 und 4 schlagen fehl (Verbindungsabbruch simulieren)
        let requests = 0;
        server = http.createServer((req, res) => {
          requests++;
          if (requests === 3 || requests === 4) {
            res.statusCode = 500;
            return res.end();
          }
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(ESS_RESPONSE));
        });
        await new Promise((r) => server.listen(PORT + 1, "127.0.0.1", r));
      });
      after(() => server && server.close());

      it("übernimmt gespeicherte Stände, schreibt den Vortag und übersteht Verbindungsabbrüche", async function () {
        this.timeout(60000);
        const harness = getHarness();
        const ns = "qhome-ess-hyb-g2.0.counters";
        const pad = (n) => String(n).padStart(2, "0");
        const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        const now = new Date();
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const yesterday = dayKey(new Date(todayStart - 1));
        // Stand vor dem "Neustart": Adapter lief zuletzt gestern.
        // Gestern 5 kWh, vorgestern ebenfalls 5 kWh (gleicher Wert!), gesamt 1000 kWh
        await harness.states.setStateAsync(`${ns}.day.periodKey`, { val: yesterday, ack: true });
        await harness.states.setStateAsync(`${ns}.day.PvGen`, { val: 5, ack: true });
        await harness.states.setStateAsync(`${ns}.day.previous.PvGen`, { val: 5, ack: true, ts: todayStart - 86400000 });
        await harness.states.setStateAsync(`${ns}.total.periodKey`, { val: "total", ack: true });
        await harness.states.setStateAsync(`${ns}.total.PvGen`, { val: 1000, ack: true });

        // Vom Nutzer umbenanntes Objekt (der Adapter hatte einen anderen Namen gesetzt)
        await harness.objects.setObjectAsync("qhome-ess-hyb-g2.0.PvPwExt", {
          type: "state",
          common: { name: "Zweiter Wechselrichter", type: "number", role: "value.power", unit: "kW", read: true, write: false },
          native: { nameHash: "000000000000" },
        });

        // Objekt aus 0.4.0 mit SQL-Einstellungen (wie in einer echten Installation)
        const sqlCustom = { "sql.0": { enabled: true, changesOnly: true, retention: 604800 } };
        await harness.objects.setObjectAsync("qhome-ess-hyb-g2.0.PvPw", {
          type: "state",
          common: {
            name: "Photovoltaikleistung Q.HOME", type: "number", role: "value", unit: "kW", read: true, write: false,
            custom: sqlCustom,
          },
          native: {},
        });
        await harness.objects.setObjectAsync("qhome-ess-hyb-g2.0.ColecTm", {
          type: "state",
          common: { name: "Abfragezeitpunkt", type: "string", role: "text", unit: "", read: true, write: false },
          native: {},
        });
        await harness.states.setStateAsync("qhome-ess-hyb-g2.0.ColecTm", { val: "26.11.2026, 07:35:51", ack: true });

        // Objekt aus einer älteren Version mit alter Statusbezeichnung
        await harness.objects.setObjectAsync("qhome-ess-hyb-g2.0.BtStusCd", {
          type: "state",
          common: {
            name: "Batteriestatuscode", type: "number", role: "value", read: true, write: false,
            states: { 0: "Entladen", 1: "Laden", 2: "Geladen" },
          },
          native: {},
        });
        await harness.changeAdapterConfig("qhome-ess-hyb-g2", {
          native: { hostname: `127.0.0.1:${PORT + 1}`, batCapacity: 4, updateInterval: 1 },
        });
        await harness.startAdapterAndWait();
        await new Promise((r) => setTimeout(r, 6000));
        await harness.stopAdapter();

        const get = async (id) => (await harness.states.getStateAsync(`${ns}.${id}`)).val;
        // Vortag wurde trotz gleichem Wert neu geschrieben, mit Zeitstempel 23:59:59.999 gestern
        const prev = await harness.states.getStateAsync(`${ns}.day.previous.PvGen`);
        chai.expect(prev.val).to.equal(5);
        chai.expect(prev.ts).to.equal(todayStart - 1);
        // Heute neu begonnen, Gesamt läuft weiter, auch über den Verbindungsabbruch hinweg
        chai.expect(await get("day.PvGen")).to.be.greaterThan(0).and.lessThan(0.01);
        chai.expect(await get("total.PvGen")).to.be.greaterThan(1000).and.lessThan(1000.01);

        // Update von 0.4.0: SQL-Einstellungen bleiben, Name/Rolle werden aktualisiert
        const pvObj = await harness.objects.getObjectAsync("qhome-ess-hyb-g2.0.PvPw");
        chai.expect(pvObj.common.custom).to.deep.equal(sqlCustom);
        chai.expect(pvObj.common.role).to.equal("value.power");
        chai.expect(pvObj.common.name).to.deep.equal(t("PV power Q.HOME"));
        chai.expect(pvObj.native.nameHash).to.be.a("string");
        // Umbenanntes Objekt behält seinen Namen
        const extObj = await harness.objects.getObjectAsync("qhome-ess-hyb-g2.0.PvPwExt");
        chai.expect(extObj.common.name).to.equal("Zweiter Wechselrichter");
        // ColecTm: Typ wechselt von Text zu Zeitstempel, der Wert wird beim ersten Abruf ersetzt
        const colec = await harness.objects.getObjectAsync("qhome-ess-hyb-g2.0.ColecTm");
        chai.expect(colec.common.type).to.equal("number");
        chai.expect(colec.common.role).to.equal("date");
        chai.expect((await harness.states.getStateAsync("qhome-ess-hyb-g2.0.ColecTm")).val).to.be.a("number");

        // Bestehendes Objekt wurde auf die neue Bezeichnung aktualisiert
        const obj = await harness.objects.getObjectAsync("qhome-ess-hyb-g2.0.BtStusCd");
        chai.expect(obj.common.states).to.deep.equal({ 0: "Discharging", 1: "Charging", 2: "Idle" });

        // PvPwTotal ist wieder ein regulärer Datenpunkt (PV Q.HOME + zusätzliche Erzeuger)
        const total = await harness.objects.getObjectAsync("qhome-ess-hyb-g2.0.PvPwTotal");
        chai.expect(total.common.name).to.deep.equal(t("PV power total"));
        chai.expect((await harness.states.getStateAsync("qhome-ess-hyb-g2.0.PvPwTotal")).val).to.equal(2);
      });
    });

    suite("Zusätzlicher PV-Erzeuger", (getHarness) => {
      let server;
      before(async () => {
        server = http.createServer((req, res) => {
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(ESS_RESPONSE));
        });
        await new Promise((r) => server.listen(PORT + 2, "127.0.0.1", r));
      });
      after(() => server && server.close());

      it("liest den Fremd-Datenpunkt und berechnet PV-Summe und Verbrauch", async function () {
        this.timeout(60000);
        const harness = getHarness();
        const extId = "sungrow-local.0.inverter.activePower";
        await harness.objects.setObjectAsync(extId, {
          type: "state",
          common: { name: "AC-Wirkleistung", type: "number", role: "value.power", unit: "W", read: true, write: false },
          native: {},
        });
        await harness.states.setStateAsync(extId, { val: 1500, ack: true });

        await harness.changeAdapterConfig("qhome-ess-hyb-g2", {
          native: {
            hostname: `127.0.0.1:${PORT + 2}`,
            batCapacity: 4,
            updateInterval: 1,
            extPvSources: [{ enabled: true, name: "Sungrow", stateId: extId, unit: "W" }],
          },
        });
        await harness.startAdapterAndWait();
        await new Promise((r) => setTimeout(r, 2000));
        // Änderung während des Betriebs wird über das Abo übernommen
        await harness.states.setStateAsync(extId, { val: 2500, ack: true });
        await new Promise((r) => setTimeout(r, 2500));
        await harness.stopAdapter();

        const get = async (id) => (await harness.states.getStateAsync(`qhome-ess-hyb-g2.0.${id}`)).val;
        chai.expect(await get("PvPw")).to.equal(2);
        chai.expect(await get("PvPwExt")).to.equal(2.5);
        chai.expect(await get("PvPwTotal")).to.equal(4.5);
        // Bilanz: 4,5 kW PV − 0,5 kW Einspeisung − 0,5 kW Laden = 3,5 kW
        chai.expect(await get("ConsPw")).to.be.closeTo(3.5, 1e-9);
        chai.expect(await get("counters.day.PvGen")).to.be.greaterThan(0);
      });
    });
  },
});
