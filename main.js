"use strict";

const crypto = require("node:crypto");
const utils = require("@iobroker/adapter-core");
const axios = require("axios");
const { STATES, computeValues, invalidFields } = require("./lib/ess");
const { CounterEngine, PERIODS, QUANTITIES, counterObjects } = require("./lib/counters");
const { ExternalSources, normalizeSources, STALE_MS } = require("./lib/external");
const { t } = require("./lib/i18n");

/** Zählerstände spätestens alle x ms in die Datenpunkte schreiben */
const COUNTER_FLUSH_MS = 10 * 1000;

/** Größte zulässige Timer-Dauer in Node.js (ms), größere Werte lösen sofort aus */
const MAX_TIMER_MS = 2147483647;

/** Grenzen für die Wartezeit auf eine Antwort des ESS (ms) */
const MIN_REQUEST_TIMEOUT_MS = 5 * 1000;
const MAX_REQUEST_TIMEOUT_MS = 30 * 1000;

/**
 * Kurzer Fingerabdruck eines Objektnamens. Der Adapter merkt sich in
 * native.nameHash, welchen Namen er selbst gesetzt hat; weicht der Name
 * davon ab, hat ihn der Nutzer geändert.
 * @param {any} name
 */
function nameHash(name) {
  return crypto.createHash("sha1").update(JSON.stringify(name)).digest("hex").slice(0, 12);
}

class QHomeEssHybG2 extends utils.Adapter {
  /**
   * @param {Partial<utils.AdapterOptions>} [options]
   */
  constructor(options = {}) {
    super({
      ...options,
      name: "qhome-ess-hyb-g2",
    });

    this.pollTimer = null;
    this.stopped = false;
    this.lastPollFailed = false;
    this.counters = new CounterEngine();
    this.lastFlush = 0;
    this.external = new ExternalSources([]);
    /** zuletzt gemeldete ungültige Felder der ESS-Antwort */
    this.lastInvalidFields = "";
    this.clockBehindReported = false;

    this.on("ready", this.onReady.bind(this));
    this.on("stateChange", this.onStateChange.bind(this));
    this.on("unload", this.onUnload.bind(this));
  }

  /**
   * Fehler beim Start abfangen. Startet js-controller die Instanz währenddessen
   * neu (z. B. nach der Migration der Einstellungen), schlagen die restlichen
   * Datenbankzugriffe fehl; das ist dann kein Fehler.
   */
  async onReady() {
    try {
      await this.start();
    } catch (e) {
      if (this.stopped) return;
      this.log.error(`Start failed: ${e && e.message ? e.message : e}`);
    }
  }

  async start() {
    await this.setStateAsync("info.connection", false, true);
    await this.migrateConfig();
    if (this.stopped) return;

    const hostname = (this.config.hostname || "").toString().trim();
    const batCapacity = parseFloat(String(this.config.batCapacity));
    const interval = parseFloat(String(this.config.updateInterval));

    const intervalMs = Math.round(interval * 1000);
    if (!hostname || !(batCapacity > 0) || !(intervalMs >= 1000 && intervalMs <= MAX_TIMER_MS)) {
      this.log.error(
        `Invalid configuration (hostname: "${hostname}", batCapacity: ${this.config.batCapacity}, updateInterval: ${this.config.updateInterval}; the polling interval must be between 1 and ${Math.floor(MAX_TIMER_MS / 1000)} seconds). Adapter is not started.`
      );
      return;
    }

    this.hostname = hostname;
    this.batCapacity = batCapacity;
    this.intervalMs = intervalMs;
    this.requestTimeoutMs = Math.min(MAX_REQUEST_TIMEOUT_MS, Math.max(MIN_REQUEST_TIMEOUT_MS, intervalMs));
    this.url = `http://${hostname}/R3EMSAPP_REAL.ems?file=ESSRealtimeStatus.json`;
    this.counters = new CounterEngine({ intervalMs });

    await this.setupExternalSources();
    await this.createStates();
    await this.createCounterObjects();
    await this.restoreCounters();
    if (this.stopped) return;
    await this.poll();
  }

  /**
   * Einstellung "uptIntervall" (bis 0.5.x) in "updateInterval" umbenennen.
   * Das Ändern des Instanzobjekts lässt js-controller die Instanz kurz darauf
   * neu starten; bis dahin läuft der Start mit dem übernommenen Wert weiter.
   */
  async migrateConfig() {
    const id = `system.adapter.${this.namespace}`;
    const obj = await this.getForeignObjectAsync(id);
    if (!obj || !obj.native || !Object.prototype.hasOwnProperty.call(obj.native, "uptIntervall")) return;
    obj.native.updateInterval = obj.native.uptIntervall;
    delete obj.native.uptIntervall;
    this.config.updateInterval = obj.native.updateInterval;
    await this.setForeignObjectAsync(id, obj);
    this.log.info(`Setting "uptIntervall" renamed to "updateInterval" (${obj.native.updateInterval} s)`);
  }

  /** Zusätzliche PV-Erzeuger abonnieren und Startwerte einlesen */
  async setupExternalSources() {
    const maxAge = parseFloat(String(this.config.extPvMaxAge));
    const maxAgeMs = Number.isFinite(maxAge) && maxAge >= 0 ? Math.round(maxAge * 1000) : STALE_MS;
    this.external = new ExternalSources(normalizeSources(this.config.extPvSources), { maxAgeMs });
    for (const src of this.external.sources) {
      const obj = await this.getForeignObjectAsync(src.id);
      if (!obj) {
        this.log.warn(`Additional PV inverter "${src.name}": state ${src.id} does not exist`);
      }
      await this.subscribeForeignStatesAsync(src.id);
      this.external.update(src.id, await this.getForeignStateAsync(src.id));
      this.log.info(`Additional PV inverter "${src.name}": ${src.id} (${src.factor === 1 ? "kW" : "W"})`);
    }
  }

  /**
   * @param {string} id
   * @param {ioBroker.State | null | undefined} state
   */
  onStateChange(id, state) {
    this.external.update(id, state);
  }

  /** Summe der zusätzlichen Erzeuger in kW, mit Meldung veralteter Werte */
  externalPvKw() {
    if (!this.external.configured) return 0;
    const { kw, newlyStale, recovered } = this.external.sumKw(Date.now());
    for (const s of newlyStale) {
      const msg = `Additional PV inverter "${s.name}" provides no current values, counted as 0 kW`;
      // Nachts (letzter Wert 0) ist das normal, sonst ein Problem
      if (s.lastKw > 0) this.log.warn(msg);
      else this.log.debug(msg);
    }
    for (const name of recovered) {
      this.log.debug(`Additional PV inverter "${name}" provides values again`);
    }
    return kw;
  }

  /**
   * Objekt anlegen bzw. aktualisieren, ohne vom Nutzer geänderte Namen zu
   * überschreiben. Objekte ohne native.nameHash stammen aus Versionen, die den
   * Namen bei jedem Start gesetzt haben; sie bekommen einmalig den aktuellen
   * Namen.
   * @param {string} id
   * @param {any} obj
   */
  async ensureObject(id, obj) {
    const existing = await this.getObjectAsync(id);
    const stored = existing && existing.native && existing.native.nameHash;
    if (existing && existing.common && stored && stored !== nameHash(existing.common.name)) {
      // Vom Nutzer umbenannt: Namen und Fingerabdruck nicht anfassen
      const common = { ...obj.common };
      delete common.name;
      await this.extendObjectAsync(id, { ...obj, common, native: {} });
      return;
    }
    await this.extendObjectAsync(id, { ...obj, native: { ...obj.native, nameHash: nameHash(obj.common.name) } });
  }

  async createStates() {
    for (const [id, def] of Object.entries(STATES)) {
      const common = {
        name: def.name,
        type: def.type || "number",
        role: def.role || "value",
        unit: def.unit || "",
        read: true,
        write: false,
      };
      if (def.states) common.states = def.states;

      await this.ensureObject(id, {
        type: "state",
        common,
        native: {},
      });
    }
  }

  async createCounterObjects() {
    await this.ensureObject("counters", {
      type: "folder",
      common: { name: t("Energy counters") },
      native: {},
    });
    for (const [id, def] of Object.entries(counterObjects())) {
      const common =
        def.type === "state"
          ? { type: "number", read: true, write: false, unit: "", ...def.common }
          : def.common;
      await this.ensureObject(`counters.${id}`, {
        type: def.type,
        common,
        native: {},
      });
    }
  }

  /** Letzten Zählerstand nach einem Neustart wieder einlesen */
  async restoreCounters() {
    const prefix = `${this.namespace}.counters.`;
    const states = (await this.getStatesAsync("counters.*")) || {};
    const val = (id) => {
      const st = states[prefix + id];
      return st ? st.val : undefined;
    };
    for (const [period, def] of Object.entries(PERIODS)) {
      const values = {};
      const previous = {};
      for (const q of Object.keys(QUANTITIES)) {
        values[q] = Number(val(`${period}.${q}`));
        if (def.prevName) previous[q] = Number(val(`${period}.previous.${q}`));
      }
      this.counters.restore(period, val(`${period}.periodKey`), values, def.prevName ? previous : undefined);
    }
  }

  /** Zählerstände in die Datenpunkte schreiben */
  async flushCounters() {
    this.lastFlush = Date.now();
    for (const [id, val] of Object.entries(this.counters.snapshot())) {
      await this.setStateChangedAsync(`counters.${id}`, val, true);
    }
  }

  /**
   * Vorzeitraum-Werte nach einem Zeitraumwechsel schreiben.
   * Immer schreiben (auch bei gleichem Wert), damit ein History-Adapter
   * jeden abgeschlossenen Zeitraum aufzeichnet. Zeitstempel ist das Ende
   * des Vorzeitraums, damit der Wert im Diagramm beim richtigen Tag steht.
   * @param {string[]} periods
   */
  async writePreviousPeriods(periods) {
    for (const period of periods) {
      const ts = this.counters.periods[period].previousEnd || Date.now();
      for (const [id, val] of Object.entries(this.counters.previousSnapshot(period))) {
        await this.setStateAsync(`counters.${id}`, { val, ack: true, ts });
      }
    }
  }

  /**
   * Nach einer Prüfung auf Zeitraumwechsel: Vorzeitraum schreiben und
   * eine nachgehende Systemuhr melden.
   * @param {string[]} rolled
   */
  async afterRollover(rolled) {
    if (rolled.length > 0) {
      this.log.debug(`Period change: ${rolled.join(", ")}`);
      await this.writePreviousPeriods(rolled);
    }
    if (this.counters.clockBehind && !this.clockBehindReported) {
      this.log.warn("System time is earlier than the stored counter period; counters are kept until the time is correct");
    }
    this.clockBehindReported = this.counters.clockBehind;
  }

  /**
   * Fehlende oder ungültige Felder der ESS-Antwort melden (sie zählen als 0).
   * Nur bei einer Änderung warnen, nicht bei jedem Abruf.
   * @param {string[]} fields
   */
  reportInvalidFields(fields) {
    const key = fields.join(",");
    if (key === this.lastInvalidFields) return;
    if (fields.length > 0) {
      this.log.warn(`ESS response has missing or non-numeric fields (counted as 0): ${fields.join(", ")}`);
    } else {
      this.log.info("ESS response is complete again");
    }
    this.lastInvalidFields = key;
  }

  /** poll() aus dem Timer: Fehler abfangen statt unbehandelter Promise-Ablehnung */
  pollSafe() {
    this.poll().catch((e) => this.log.error(`Unexpected error while polling: ${e && e.message ? e.message : e}`));
  }

  async poll() {
    if (this.stopped) return;

    try {
      const response = await axios.get(this.url, {
        timeout: this.requestTimeoutMs,
      });
      // Während des Abrufs beendet: nichts mehr schreiben
      if (this.stopped) return;
      const status = response.data && response.data.ESSRealtimeStatus;
      if (!status) {
        throw new Error("Response contains no ESSRealtimeStatus");
      }
      this.reportInvalidFields(invalidFields(status));

      const values = computeValues(status, this.batCapacity, {
        extPvKw: this.externalPvKw(),
        hasExt: this.external.configured,
      });
      for (const [id, val] of Object.entries(values)) {
        await this.setStateAsync(id, val, true);
      }

      const now = Date.now();
      const rolled = this.counters.update(values, now);
      await this.afterRollover(rolled);
      if (rolled.length > 0 || now - this.lastFlush >= COUNTER_FLUSH_MS) {
        await this.flushCounters();
      }
      await this.setStateChangedAsync("info.connection", true, true);
      if (this.lastPollFailed) {
        this.log.info(`Connection to ${this.hostname} restored`);
        this.lastPollFailed = false;
      }
    } catch (ex) {
      if (this.stopped) return;
      this.counters.interrupt();
      // Zeitraumwechsel auch ohne Verbindung zum ESS vollziehen, damit der
      // Vorzeitraum pünktlich und vollständig in den Verlauf kommt
      try {
        const rolled = this.counters.rollover(new Date());
        await this.afterRollover(rolled);
        if (rolled.length > 0) await this.flushCounters();
        await this.setStateChangedAsync("info.connection", false, true);
      } catch (e) {
        this.log.error(`Updating states after a failed poll failed: ${e && e.message ? e.message : e}`);
      }
      const msg = `Polling ${this.hostname} failed: ${ex.message}`;
      // Nur beim ersten Fehler warnen, danach nicht jede Sekunde das Log fluten
      if (this.lastPollFailed) this.log.debug(msg);
      else this.log.warn(msg);
      this.lastPollFailed = true;
    }

    if (!this.stopped) {
      // Nächster Abruf erst nach Abschluss des vorherigen (keine Überlappung)
      this.pollTimer = this.setTimeout(() => this.pollSafe(), this.intervalMs);
    }
  }

  /**
   * @param {() => void} callback
   */
  onUnload(callback) {
    this.stopped = true;
    if (this.pollTimer) this.clearTimeout(this.pollTimer);
    // Letzten Stand sichern, erst danach Beenden bestätigen
    const writes = [];
    try {
      if (this.lastFlush > 0) {
        for (const [id, val] of Object.entries(this.counters.snapshot())) {
          writes.push(this.setStateAsync(`counters.${id}`, val, true));
        }
      }
      writes.push(this.setStateAsync("info.connection", false, true));
    } catch {
      // Beenden darf nicht scheitern
    }
    Promise.allSettled(writes).then(() => callback());
  }
}

if (require.main !== module) {
  module.exports = (options) => new QHomeEssHybG2(options);
} else {
  new QHomeEssHybG2();
}
