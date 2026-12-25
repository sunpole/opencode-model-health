// Model Health: live per-model status from status.opencode.ai in the session
// header. When the current model is degraded it offers one-click switching to
// a healthy peer (keeping the same reasoning variant when the target has it).

const plugin = require("@opencode/plugin");
const ui = require("@opencode/ui");

const STATUS_URL = "https://status.opencode.ai/api/status";
const STATUS_PAGE = "https://status.opencode.ai/";
const REFRESH_SECONDS = 60;
const FAST_REFRESH_SECONDS = 30;
const HIDDEN_REFRESH_SECONDS = 300;
const REQUEST_TIMEOUT_S = 15;
const CHIP_KEY = "model-health:chip";
const POPOVER_ID = "panel";
const DIALOG_ID = "details";
const SIDE_PANEL_ID = "status";
const SIDE_PANEL_WIDTH = 460;
const CATALOG_SERVICE_PREFIX = "provider:";
const PROVIDER_LABELS = {
  commandcode: "CommandCode",
  openai: "OpenAI",
  google: "Google",
};

// Display order for the "other Go models" list.
const GO_ORDER = [
  "deepseek-v4.1-flash",
  "deepseek-v4.1-flash-fast",
  "glm-5.3-flash",
  "minimax-m3.1-flash",
  "glm-5.3",
  "glm-5.3-fast",
  "glm-5.4",
  "kimi-k3.1-pro",
  "kimi-k3.1-pro-fast",
  "deepseek-v4-pro",
  "minimax-m4",
  "qwen4-max",
  "gpt-6-luna",
  "gpt-5.6-luna",
  "hy4-flash",
  "hy4",
  "muse-ember-1.1",
  "qwen3.8-flash",
  "claude-haiku-5-5",
  "minimax-m3",
  "mimo-v2.6-flash",
  "mimo-v2.6-pro",
  "longcat-2.5",
  "step-5",
  "qwen3.7-plus",
  "qwen3.8-max",
  "grok-4.7",
  "kimi-k3",
  "gemini-4-argon",
];

// Recommended replacements per model, closest first.
const PEERS = {
  "deepseek-v4.1-flash": ["glm-5.3-flash", "minimax-m3.1-flash", "kimi-k3.1-pro", "glm-5.4", "deepseek-v4-pro", "gpt-6-luna", "hy4-flash", "muse-ember-1.1"],
  "deepseek-v4.1-flash-fast": ["deepseek-v4.1-flash", "glm-5.3-flash", "minimax-m3.1-flash", "glm-5.4", "kimi-k3.1-pro"],
  "glm-5.3-flash": ["deepseek-v4.1-flash", "minimax-m3.1-flash", "gpt-6-luna", "qwen3.8-flash", "glm-5.3", "glm-5.4"],
  "glm-5.3": ["glm-5.4", "deepseek-v4-pro", "kimi-k3.1-pro", "minimax-m4", "qwen4-max", "glm-5.3-flash", "deepseek-v4.1-flash"],
  "glm-5.3-fast": ["glm-5.3", "glm-5.4", "deepseek-v4.1-flash-fast", "deepseek-v4.1-flash", "deepseek-v4-pro"],
  "gpt-6-luna": ["glm-5.3-flash", "deepseek-v4.1-flash", "minimax-m3.1-flash", "hy4-flash", "muse-ember-1.1"],
  "hy4-flash": ["deepseek-v4.1-flash", "glm-5.3-flash", "muse-ember-1.1", "gpt-6-luna", "hy4"],
  "muse-ember-1.1": ["gpt-6-luna", "glm-5.3-flash", "deepseek-v4.1-flash", "hy4-flash", "minimax-m3.1-flash"],
  "minimax-m3.1-flash": ["deepseek-v4.1-flash", "glm-5.3-flash", "minimax-m4", "gpt-6-luna"],
  "kimi-k3.1-pro": ["deepseek-v4-pro", "glm-5.4", "minimax-m4", "deepseek-v4.1-flash", "glm-5.3"],
  "glm-5.4": ["glm-5.3", "deepseek-v4-pro", "kimi-k3.1-pro", "deepseek-v4.1-flash"],
  "deepseek-v4-pro": ["deepseek-v4.1-flash", "glm-5.4", "kimi-k3.1-pro", "minimax-m4"],
};

const DEFAULT_PEERS = ["glm-5.3-flash", "deepseek-v4.1-flash", "glm-5.3", "minimax-m3.1-flash", "glm-5.4", "kimi-k3.1-pro", "gpt-6-luna"];

module.exports = plugin.defineWindow((ctx) => {
  const I18n = ctx.GetService("I18n");
  const Server = ctx.GetService("Server");
  const Composer = ctx.GetService("Composer");
  const Store = ctx.GetService("Store");
  const Toast = ctx.GetService("Toast");
  const Notifications = ctx.GetService("Notifications");
  const Dialog = ctx.GetService("Dialog");
  const Popover = ctx.GetService("Popover");
  const Commands = ctx.GetService("Commands");
  const Theme = ctx.GetService("Theme");
  const App = ctx.GetService("App");
  const System = ctx.GetService("System");
  const Http = ctx.GetService("Http");
  const Models = ctx.GetService("Models");
  const Sessions = ctx.GetService("Sessions");
  const Layout = ctx.GetService("Layout");

  const visible = Store.Value("visible", true);
  const alerted = Store.Value("alerted", "");
  const changed = ctx.CreateSignal();

  const state = {
    data: null,
    error: "",
    loading: false,
    fetchedOnce: false,
    updatedAt: 0,
    catalogAt: 0,
    models: [],
    showAll: false,
    demo: false,
    demoStamp: 0,
    demoTarget: null,
  };

  let inFlight = false;
  let pendingManual = false;
  let pollHandle = null;
  let modelPollHandle = null;
  let disposed = false;
  let consecutiveErrors = 0;
  let windowShown = true;
  let lastModelKey = "";
  let catalogPromise = null;
  let switchSeq = 0;

  // ---------- small helpers ----------

  function now() {
    return System.Now();
  }

  function triggerChange() {
    if (!disposed) changed.Fire();
  }

  function isCatalogService(service) {
    return typeof service === "string" && service.indexOf(CATALOG_SERVICE_PREFIX) === 0;
  }

  function catalogProviderId(service) {
    return isCatalogService(service) ? service.slice(CATALOG_SERVICE_PREFIX.length) : "";
  }

  function providerNameFor(providerId, modelId) {
    const e = findCatalog(providerId, modelId);
    if (e && e.providerName) return e.providerName;
    try {
      const info = Models.Get(providerId, modelId);
      if (info && typeof info.providerName === "string" && info.providerName) return info.providerName;
    } catch {
      // provider name is optional
    }
    if (PROVIDER_LABELS[providerId]) return PROVIDER_LABELS[providerId];
    if (!providerId) return I18n.T("plan.other");
    return String(providerId).replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  }

  function isDown(stateName) {
    return stateName === "degraded" || stateName === "outage";
  }

  function dot(color, size) {
    const s = size || 8;
    return ui.box({ w: s, h: s, radius: s / 2, fill: color });
  }

  function reasonText(reason) {
    switch (reason) {
      case "upstream":
        return I18n.T("reason.upstream");
      case "errors":
        return I18n.T("reason.errors");
      case "latency":
        return I18n.T("reason.latency");
      case "availability":
        return I18n.T("reason.availability");
      case "monitoring":
        return I18n.T("reason.monitoring");
      default:
        return "";
    }
  }

  function toneFor(stateName) {
    switch (stateName) {
      case "operational":
        return { dot: "status-success", ink: "text-chrome", word: I18n.T("status.operational"), short: I18n.T("status.operational.short") };
      case "degraded":
        return { dot: "status-danger", ink: "status-danger", word: I18n.T("status.degraded"), short: I18n.T("status.shortDown") };
      case "outage":
        return { dot: "status-danger", ink: "status-danger", word: I18n.T("status.outage"), short: I18n.T("status.shortDown") };
      case "catalog":
        return { dot: "status-success", ink: "text-chrome", word: I18n.T("status.catalog"), short: I18n.T("status.catalog.short") };
      case "unknown":
        return { dot: "status-warning", ink: "text-muted", word: I18n.T("status.unknown"), short: I18n.T("status.unknown") };
      case "loading":
        return { dot: "text-faint", ink: "text-muted", word: I18n.T("status.loading"), short: "…" };
      default:
        return { dot: "text-faint", ink: "text-muted", word: I18n.T("status.nodata"), short: "—" };
    }
  }

  function badgeTone(stateName) {
    if (stateName === "operational" || stateName === "catalog") return "success";
    if (stateName === "degraded" || stateName === "outage") return "danger";
    if (stateName === "unknown") return "warning";
    return "neutral";
  }

  function pickDirectory() {
    try {
      const dir = Composer.Directory();
      return typeof dir === "string" && dir ? dir : null;
    } catch {
      return null;
    }
  }

  // ---------- status payload ----------

  function parseStatus(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    if (typeof raw.status !== "string" || !raw.status.trim()) return null;
    if (!Array.isArray(raw.components)) return null;
    if (raw.incidents !== undefined && !Array.isArray(raw.incidents)) return null;
    const comps = raw.components;
    const components = Object.create(null);
    for (const c of comps) {
      if (!c || typeof c.service !== "string") continue;
      const breakdown = Object.create(null);
      if (Array.isArray(c.breakdown)) {
        for (const b of c.breakdown) {
          if (!b || typeof b.id !== "string") continue;
          const speed = b.speed && typeof b.speed === "object" ? b.speed : {};
          breakdown[b.id] = {
            id: b.id,
            base: typeof b.base === "string" ? b.base : "",
            status: typeof b.status === "string" ? b.status : "unknown",
            reason: typeof b.reason === "string" ? b.reason : "none",
            ttft: typeof speed.ttft === "number" && isFinite(speed.ttft) ? speed.ttft : null,
            tps: typeof speed.tps === "number" && isFinite(speed.tps) ? speed.tps : null,
          };
        }
      }
      components[c.service] = {
        service: c.service,
        status: typeof c.status === "string" ? c.status : "unknown",
        reason: typeof c.reason === "string" ? c.reason : "none",
        breakdown,
      };
    }
    const incidents = [];
    if (Array.isArray(raw.incidents)) {
      for (const inc of raw.incidents) {
        if (!inc || typeof inc.service !== "string" || inc.resolvedAt) continue;
        incidents.push({
          id: String(inc.id || ""),
          service: inc.service,
          status: typeof inc.status === "string" ? inc.status : "degraded",
          reason: typeof inc.reason === "string" ? inc.reason : "",
          startedAt: Number(inc.startedAt) || 0,
          models: Array.isArray(inc.models)
            ? inc.models
                .filter((m) => m && typeof m.id === "string")
                .map((m) => ({ id: m.id, reason: typeof m.reason === "string" ? m.reason : "" }))
            : [],
        });
      }
    }
    return {
      status: typeof raw.status === "string" ? raw.status : "unknown",
      updatedAt: Number(raw.updatedAt) || 0,
      stale: raw.stale === true,
      components,
      incidents,
    };
  }

  function activeIncident(data, service, modelId) {
    if (!data) return null;
    for (const inc of data.incidents) {
      if (inc.service !== service) continue;
      if (!inc.models || inc.models.length === 0) return inc;
      for (const m of inc.models) {
        if (m.id === modelId) return inc;
      }
    }
    return null;
  }

  function catalogHealth(providerId, modelId) {
    const e = findCatalog(providerId, modelId);
    if (e) {
      if (e.enabled === false) return { state: "outage", reason: "availability", tracked: true, ttft: null, tps: null };
      return { state: "catalog", reason: "none", tracked: true, ttft: null, tps: null };
    }
    try {
      const info = Models.Get(providerId, modelId);
      const known = info && ((typeof info.modelName === "string" && info.modelName) || (typeof info.providerName === "string" && info.providerName));
      if (known) return { state: "catalog", reason: "none", tracked: true, ttft: null, tps: null };
    } catch {
      // catalog may be unavailable
    }
    if (state.models.length === 0 && catalogPromise) {
      return { state: "loading", reason: "", tracked: false, ttft: null, tps: null };
    }
    return { state: "nodata", reason: "", tracked: false, ttft: null, tps: null };
  }

  function modelHealth(data, service, modelId) {
    const comp = data && data.components ? data.components[service] : null;
    const entry = comp && comp.breakdown ? comp.breakdown[modelId] : null;
    const inc = activeIncident(data, service, modelId);
    if (entry) {
      let st = entry.status || "unknown";
      let rs = entry.reason || "none";
      if (inc && st === "operational") {
        st = inc.status || "degraded";
        rs = inc.reason || rs;
      }
      return { state: st, reason: rs, tracked: true, ttft: entry.ttft, tps: entry.tps };
    }
    if (inc) return { state: inc.status || "degraded", reason: inc.reason || "", tracked: false, ttft: null, tps: null };
    if (isCatalogService(service)) return catalogHealth(catalogProviderId(service), modelId);
    if (!data || !comp) return { state: "nodata", reason: "", tracked: false, ttft: null, tps: null };
    return { state: "unknown", reason: "", tracked: false, ttft: null, tps: null };
  }

  function findCatalog(providerId, modelId) {
    for (const e of state.models) {
      if (e.providerId === providerId && e.modelId === modelId) return e;
    }
    return null;
  }

  function catalogHas(providerId, modelId) {
    const e = findCatalog(providerId, modelId);
    return !!(e && e.enabled !== false);
  }

  function serviceFor(providerId, modelId, data) {
    if (providerId === "opencode-go") return "go";
    if (providerId === "opencode") {
      const comps = data && data.components;
      if (comps) {
        if (comps.free && comps.free.breakdown[modelId]) return "free";
        if (comps.payg && comps.payg.breakdown[modelId]) return "payg";
      }
      const e = findCatalog("opencode", modelId);
      if (e) return e.paid ? "payg" : "free";
      if (typeof modelId === "string" && /-free$/.test(modelId)) return "free";
      return "free";
    }
    if (typeof providerId === "string" && providerId) return CATALOG_SERVICE_PREFIX + providerId;
    return null;
  }

  function displayName(providerId, modelId, fallback) {
    const e = findCatalog(providerId, modelId);
    if (e && e.name) return e.name;
    if (fallback) return fallback;
    try {
      const info = Models.Get(providerId, modelId);
      if (info && typeof info.modelName === "string" && info.modelName) return info.modelName;
    } catch {
      // not in catalog
    }
    return modelId;
  }

  function shortNameFor(m) {
    if (!m) return "";
    const full = displayName(m.providerId, m.modelId, m.name);
    return full.length > 24 ? full.slice(0, 23) + "…" : full;
  }

  // ---------- prices relative to the current model ----------

  function priceOf(providerId, modelId) {
    const e = findCatalog(providerId, modelId);
    return e && e.price ? e.price : null;
  }

  function priceNumber(value) {
    if (typeof value === "number") return isFinite(value) && value >= 0 ? value : null;
    if (typeof value === "string" && value.trim()) {
      const n = Number(value);
      return isFinite(n) && n >= 0 ? n : null;
    }
    return null;
  }

  function parsePrice(cost) {
    if (!cost || typeof cost !== "object" || Array.isArray(cost)) return null;
    const cache = cost.cache && typeof cost.cache === "object" ? cost.cache : null;
    return {
      input: priceNumber(cost.input),
      output: priceNumber(cost.output),
      cacheRead: cache ? priceNumber(cache.read) : null,
    };
  }

  function pricePaid(price) {
    if (!price) return null;
    if ((price.input != null && price.input > 0) || (price.output != null && price.output > 0)) return true;
    if (price.input === 0 && price.output === 0) return false;
    return null;
  }

  function formatPrice(n) {
    if (n === null || n === undefined || n === "") return "—";
    const v = Number(n);
    if (!isFinite(v) || v < 0) return "—";
    if (v === 0) return "$0";
    let s;
    if (v >= 1) s = String(Math.round(v * 100) / 100);
    else if (v >= 0.1) s = v.toFixed(2);
    else if (v >= 0.01) s = v.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
    else s = v.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
    return "$" + s;
  }

  function formatDelta(target, base) {
    if (target === null || target === undefined || target === "" || base === null || base === undefined || base === "") {
      return { text: "—", dir: 0 };
    }
    const t = Number(target);
    const b = Number(base);
    if (!isFinite(t) || !isFinite(b) || t < 0 || b < 0) return { text: "—", dir: 0 };
    if (b === 0) {
      if (t === 0) return { text: "0%", dir: 0 };
      return { text: "+inf", dir: 1 };
    }
    const pct = ((t - b) / b) * 100;
    const abs = Math.abs(pct);
    const rounded = abs < 1 && abs > 0.05 ? Math.round(pct * 10) / 10 : Math.round(pct);
    if (rounded === 0) return { text: "0%", dir: 0 };
    return {
      text: (rounded > 0 ? "+" : "-") + Math.abs(rounded) + "%",
      dir: rounded > 0 ? 1 : -1,
    };
  }

  function deltaColor(dir) {
    if (dir > 0) return "status-danger";
    if (dir < 0) return "status-success";
    return "text-faint";
  }

  function priceText(providerId, modelId) {
    const p = priceOf(providerId, modelId);
    if (!p) return "";
    return I18n.T("price.absolute", {
      input: formatPrice(p.input),
      output: formatPrice(p.output),
      cache: formatPrice(p.cacheRead),
    });
  }

  // Segments for ui.rich: "запрос +100% · ответ -17% · кеш +900%".
  // More expensive chunks are red, cheaper ones green, equal ones faint.
  // Without a usable base price it falls back to absolute prices.
  function priceSegments(providerId, modelId, base) {
    const p = priceOf(providerId, modelId);
    if (!p) return null;
    const hasBase = !!(base && ((base.input != null && base.input > 0) || (base.output != null && base.output > 0) || (base.cacheRead != null && base.cacheRead > 0)));
    if (!hasBase) return [{ text: priceText(providerId, modelId), color: "text-faint" }];
    const parts = [
      ["price.input", p.input, base.input],
      ["price.output", p.output, base.output],
      ["price.cache", p.cacheRead, base.cacheRead],
    ];
    const segs = [];
    for (let i = 0; i < parts.length; i++) {
      if (i > 0) segs.push({ text: " · ", color: "text-faint" });
      const d = formatDelta(parts[i][1], parts[i][2]);
      segs.push({ text: I18n.T(parts[i][0]) + " " + d.text, color: deltaColor(d.dir) });
    }
    return segs;
  }

  function priceRich(providerId, modelId, base, extraText, size) {
    const segs = priceSegments(providerId, modelId, base);
    const out = [];
    if (segs) {
      for (const s of segs) out.push(s);
    }
    if (extraText) {
      if (out.length) out.push({ text: " · ", color: "text-faint" });
      out.push({ text: extraText, color: "text-faint" });
    }
    if (out.length === 0) return null;
    return ui.rich(out, { size: size || 10, color: "text-faint", wrap: true });
  }

  function currentModel(sessionId) {
    try {
      const m = Composer.Model();
      if (m && typeof m.providerId === "string" && typeof m.modelId === "string") return m;
    } catch {
      // fall through to the session model
    }
    try {
      let s = null;
      if (sessionId && Sessions && typeof Sessions.Get === "function") s = Sessions.Get(sessionId);
      if (!s && Sessions && typeof Sessions.Routed === "function") s = Sessions.Routed();
      if (s && typeof s.providerId === "string" && typeof s.modelId === "string") {
        return {
          providerId: s.providerId,
          modelId: s.modelId,
          name: displayName(s.providerId, s.modelId),
          variant: s.variant || undefined,
        };
      }
    } catch {
      // no routed session
    }
    return null;
  }

  // Real status data, or a copy with the pinned demo model artificially marked
  // as degraded while the demo command is on. Network data is never mutated.
  function viewData() {
    const base = state.data;
    if (!state.demo || !state.demoTarget) return base;
    const target = state.demoTarget;
    const src = base || { status: "operational", updatedAt: 0, stale: false, components: {}, incidents: [] };
    const copy = {
      status: "degraded",
      updatedAt: src.updatedAt,
      stale: src.stale,
      components: Object.create(null),
      incidents: (src.incidents || []).slice(),
    };
    for (const key of Object.keys(src.components || {})) {
      const c = src.components[key];
      const breakdown = Object.create(null);
      for (const id of Object.keys(c.breakdown || {})) breakdown[id] = Object.assign({}, c.breakdown[id]);
      copy.components[key] = { service: c.service, status: c.status, reason: c.reason, breakdown };
    }
    const service = serviceFor(target.providerId, target.modelId, src);
    if (service) {
      if (!copy.components[service]) {
        copy.components[service] = { service, status: "degraded", reason: "errors", breakdown: {} };
      }
      const comp = copy.components[service];
      comp.status = "degraded";
      comp.reason = "errors";
      const existing = comp.breakdown[target.modelId];
      comp.breakdown[target.modelId] = {
        id: target.modelId,
        base: existing ? existing.base : "",
        status: "degraded",
        reason: "errors",
        ttft: existing ? existing.ttft : 2000,
        tps: existing ? existing.tps : 160,
      };
      copy.incidents = [
        {
          id: "demo:" + service + ":" + target.modelId + ":" + state.demoStamp,
          service,
          status: "degraded",
          reason: "errors",
          startedAt: state.demoStamp,
          models: [{ id: target.modelId, reason: "errors" }],
        },
      ].concat(copy.incidents);
    }
    return copy;
  }

  function currentHealth(sessionId) {
    const model = currentModel(sessionId);
    if (!model) return { model: null, service: null, health: null };
    const data = viewData();
    const service = serviceFor(model.providerId, model.modelId, data);
    const health = service ? modelHealth(data, service, model.modelId) : null;
    return { model, service, health };
  }

  // ---------- status fetching ----------

  function fetchStatus(manual) {
    if (disposed) return;
    if (manual || !state.fetchedOnce) {
      state.loading = true;
      if (manual) triggerChange();
    }
    if (inFlight) {
      if (manual) pendingManual = true;
      return;
    }
    inFlight = true;
    task.spawn(async () => {
      let next = null;
      let nextError = "";
      let ok = false;

      try {
        if (!Http || typeof Http.FetchAsync !== "function") {
          nextError = I18n.T("error.noHttp");
        } else {
          const res = await Http.FetchAsync({
            url: STATUS_URL,
            method: "GET",
            headers: { Accept: "application/json" },
            timeout: REQUEST_TIMEOUT_S,
          });
          if (res && res.ok) {
            let raw = res.json;
            if (raw == null && typeof res.text === "string" && res.text) {
              try {
                raw = JSON.parse(res.text);
              } catch {
                raw = null;
              }
            }
            const parsed = parseStatus(raw);
            if (parsed) {
              next = parsed;
              ok = true;
            } else {
              nextError = I18n.T("error.parse");
            }
          } else {
            nextError = res && res.error ? String(res.error) : I18n.T("error.status", { status: res && res.status ? res.status : 0 });
          }
        }
      } catch (e) {
        nextError = e && e.message ? String(e.message) : I18n.T("error.network");
      }

      inFlight = false;
      if (disposed) return;

      state.loading = false;
      if (ok) {
        consecutiveErrors = 0;
        state.data = next;
        state.error = "";
        state.updatedAt = now();
        state.fetchedOnce = true;
        processTransitionAlerts();
        applyBadges();
      } else {
        consecutiveErrors = Math.min(consecutiveErrors + 1, 8);
        state.error = nextError || I18n.T("error.network");
        state.fetchedOnce = true;
      }

      if (disposed) return;
      syncModel();

      if (pendingManual) {
        pendingManual = false;
        fetchStatus(true);
        return;
      }
      triggerChange();
      schedulePoll();
    });
  }

  function pollDelaySeconds() {
    if (!windowShown) return HIDDEN_REFRESH_SECONDS;
    if (consecutiveErrors > 0) {
      return Math.min(HIDDEN_REFRESH_SECONDS, REFRESH_SECONDS * Math.pow(2, Math.min(consecutiveErrors, 3)));
    }
    const cur = currentHealth();
    if (cur.health && isDown(cur.health.state)) return FAST_REFRESH_SECONDS;
    return REFRESH_SECONDS;
  }

  function schedulePoll() {
    if (disposed) return;
    if (pollHandle != null) {
      try {
        task.cancel(pollHandle);
      } catch {
        // already settled
      }
      pollHandle = null;
    }
    pollHandle = task.delay(pollDelaySeconds(), () => {
      pollHandle = null;
      if (disposed) return;
      fetchStatus(false);
    });
  }

  // ---------- model catalog (variants for switching) ----------

  function catalogPath() {
    const dir = pickDirectory();
    return dir ? "/api/model?location%5Bdirectory%5D=" + Server.EncodeUri(dir) : "/api/model";
  }

  function hostCatalogFallback() {
    try {
      if (!Models || typeof Models.List !== "function") return null;
      const rows = Models.List();
      if (!Array.isArray(rows)) return null;
      const out = [];
      for (const m of rows) {
        if (!m || typeof m.providerId !== "string" || typeof m.modelId !== "string") continue;
        out.push({
          providerId: m.providerId,
          modelId: m.modelId,
          name: typeof m.name === "string" && m.name ? m.name : m.modelId,
          providerName: typeof m.providerName === "string" ? m.providerName : "",
          paid: typeof m.paid === "boolean" ? m.paid : m.free === true ? false : null,
          price: null,
          enabled: true,
          variants: [],
          defaultVariant: "",
          family: "",
        });
      }
      return out;
    } catch {
      return null;
    }
  }

  function loadCatalog() {
    if (disposed || !Server.IsLive()) return Promise.resolve();
    if (catalogPromise) return catalogPromise;
    catalogPromise = new Promise((resolve) => {
      task.spawn(async () => {
        let list = null;
        try {
          const res = await Server.RequestAsync("GET", catalogPath(), null, { timeout: REQUEST_TIMEOUT_S });
          if (res && res.ok && res.json && Array.isArray(res.json.data)) {
            list = [];
            for (const m of res.json.data) {
              if (!m || typeof m.providerID !== "string") continue;
              const modelId = typeof m.id === "string" && m.id ? m.id : typeof m.modelID === "string" ? m.modelID : "";
              if (!modelId) continue;
              const cost = Array.isArray(m.cost) && m.cost[0] ? m.cost[0] : null;
              const price = parsePrice(cost);
              const paid = pricePaid(price);
              const variants = Array.isArray(m.variants)
                ? m.variants.map((v) => (v && typeof v.id === "string" ? v.id : "")).filter(Boolean)
                : [];
              const dv = m.experimental && typeof m.experimental.defaultVariant === "string" ? m.experimental.defaultVariant : "";
              list.push({
                providerId: m.providerID,
                modelId,
                name: typeof m.name === "string" && m.name ? m.name : modelId,
                providerName: typeof m.providerName === "string" ? m.providerName : "",
                paid,
                price,
                enabled: m.enabled !== false,
                variants,
                defaultVariant: dv,
                family: typeof m.family === "string" ? m.family : "",
              });
            }
          }
        } catch {
          // fall back to the host catalog below
        }
        if (list === null) list = hostCatalogFallback();
        if (!disposed && list !== null) {
          state.models = list;
          state.catalogAt = now();
          triggerChange();
        }
        catalogPromise = null;
        resolve();
      });
    });
    return catalogPromise;
  }

  function pickVariant(providerId, modelId, wanted) {
    const e = findCatalog(providerId, modelId);
    if (!e || !e.variants || e.variants.length === 0) return undefined;
    if (wanted && e.variants.indexOf(wanted) >= 0) return wanted;
    if (e.defaultVariant && e.variants.indexOf(e.defaultVariant) >= 0) return e.defaultVariant;
    return undefined;
  }

  // ---------- recommendations ----------

  // True when the whole plan is degraded and every tracked model is down too:
  // untracked models are then not offered as replacements.
  function planWideOutage(data, service) {
    const comp = data && data.components[service];
    if (!comp || !isDown(comp.status)) return false;
    const ids = Object.keys(comp.breakdown || {});
    if (ids.length === 0) return true;
    let down = 0;
    for (const id of ids) {
      if (isDown(comp.breakdown[id].status)) down++;
    }
    return down === ids.length;
  }

  function recommendations(cur, limit) {
    if (!cur || !cur.model || !cur.service || !(limit > 0)) return [];
    const curId = cur.model.modelId;
    const curProvider = cur.model.providerId;
    const data = viewData();
    const out = [];

    if (cur.service === "go") {
      const preferred = PEERS[curId] || DEFAULT_PEERS;
      const ordered = [];
      const seen = new Set();
      const add = (id) => {
        if (!id || id === curId || seen.has(id)) return;
        if (!catalogHas("opencode-go", id)) return;
        seen.add(id);
        ordered.push(id);
      };
      for (const id of preferred) add(id);
      for (const id of DEFAULT_PEERS) add(id);
      for (const id of GO_ORDER) add(id);
      for (const e of state.models) {
        if (e.providerId === "opencode-go" && e.enabled !== false) add(e.modelId);
      }

      const wide = planWideOutage(data, "go");
      for (const id of ordered) {
        const h = modelHealth(data, "go", id);
        if (isDown(h.state)) continue;
        // An untracked model cannot be verified while the whole plan is degraded.
        if (wide && !(h.state === "operational")) continue;
        const note = h.state === "operational" ? "" : I18n.T("note.untracked");
        out.push({
          providerId: "opencode-go",
          modelId: id,
          name: displayName("opencode-go", id),
          short: shortNameFor({ providerId: "opencode-go", modelId: id }),
          health: h,
          note,
        });
        if (out.length >= limit) break;
      }
      return out;
    }

    const catalogOnly = isCatalogService(cur.service);
    const curEntry = findCatalog(curProvider, curId);
    const curFamily = curEntry && curEntry.family ? curEntry.family : "";
    const seen = new Set([curId]);
    const candidates = [];
    for (const e of state.models) {
      if (!e || e.providerId !== curProvider || e.enabled === false) continue;
      if (seen.has(e.modelId)) continue;
      seen.add(e.modelId);
      candidates.push(e);
    }
    if (curFamily) {
      const same = candidates.filter((e) => e.family === curFamily);
      const rest = candidates.filter((e) => e.family !== curFamily);
      candidates.length = 0;
      for (const e of same) candidates.push(e);
      for (const e of rest) candidates.push(e);
    }
    for (const e of candidates) {
      const svc = serviceFor(curProvider, e.modelId, data);
      if (!svc) continue;
      if (!catalogOnly && svc !== cur.service) continue;
      const h = modelHealth(data, svc, e.modelId);
      if (isDown(h.state)) continue;
      if (!catalogOnly && !isCatalogService(svc) && planWideOutage(data, svc) && h.state !== "operational") continue;
      const stateName = h.state || "nodata";
      const note = stateName === "operational" ? "" : I18n.T(catalogOnly ? "note.catalog" : "note.untracked");
      out.push({
        providerId: curProvider,
        modelId: e.modelId,
        name: displayName(curProvider, e.modelId, e.name),
        short: shortNameFor({ providerId: curProvider, modelId: e.modelId, name: e.name }),
        health: h,
        note,
      });
      if (out.length >= limit) break;
    }
    return out;
  }

  function otherGoModels(tracked) {
    const out = [];
    const seen = new Set();
    for (const id of GO_ORDER) {
      if (tracked[id] || seen.has(id)) continue;
      if (!catalogHas("opencode-go", id)) continue;
      seen.add(id);
      out.push(id);
    }
    for (const e of state.models) {
      if (e.providerId !== "opencode-go" || e.enabled === false) continue;
      if (tracked[e.modelId] || seen.has(e.modelId)) continue;
      seen.add(e.modelId);
      out.push(e.modelId);
    }
    return out;
  }

  function providerModels(providerId, currentId) {
    const out = [];
    const seen = new Set();
    for (const e of state.models) {
      if (!e || e.providerId !== providerId || e.enabled === false) continue;
      if (e.modelId === currentId || seen.has(e.modelId)) continue;
      seen.add(e.modelId);
      out.push(e.modelId);
    }
    return out;
  }

  // ---------- switching ----------

  function verifySwitch(providerId, modelId, name, variant, attempt, op) {
    task.delay(0.15, () => {
      if (disposed || op !== switchSeq) return;
      let m = null;
      try {
        m = Composer.Model();
      } catch {
        m = null;
      }
      const variantMatches = !variant || String(m.variant || "") === String(variant);
      if (m && m.providerId === providerId && m.modelId === modelId && variantMatches) {
        syncModel();
        try {
          Popover.Close();
        } catch {
          // popover may not be open
        }
        try {
          Toast.Show({
            title: I18n.T("toast.switchedTitle"),
            description: I18n.T("toast.switchedBody", { model: name, variant: variant || I18n.T("toast.defaultVariant") }),
            variant: "success",
            duration: 6,
          });
        } catch {
          // toast is best-effort
        }
        changed.Fire();
        return;
      }
      if (attempt < 4) {
        verifySwitch(providerId, modelId, name, variant, attempt + 1, op);
        return;
      }
      try {
        Toast.Show({
          title: I18n.T("toast.switchFailedTitle"),
          description: I18n.T("toast.switchFailedBody", { model: name }),
          variant: "error",
        });
      } catch {
        // toast is best-effort
      }
    });
  }

  function switchModel(providerId, modelId) {
    if (disposed) return;
    const op = ++switchSeq;
    task.spawn(async () => {
      if (disposed || op !== switchSeq) return;
      let active = false;
      try {
        active = Composer.Active() === true;
      } catch {
        active = false;
      }
      if (!active) {
        try {
          Toast.Show({ title: I18n.T("toast.noComposerTitle"), description: I18n.T("toast.noComposerBody"), variant: "default", icon: "info" });
        } catch {
          // ignore
        }
        return;
      }
      if (state.models.length === 0) await loadCatalog();
      if (disposed || op !== switchSeq) return;

      let cur = null;
      try {
        cur = Composer.Model();
      } catch {
        cur = null;
      }
      const wanted = cur && cur.variant ? cur.variant : undefined;
      const variant = pickVariant(providerId, modelId, wanted);
      const name = displayName(providerId, modelId);
      try {
        Composer.SetModel(providerId, modelId, variant);
      } catch (e) {
        try {
          Toast.Show({
            title: I18n.T("toast.switchFailedTitle"),
            description: e && e.message ? String(e.message) : I18n.T("toast.switchFailedBody", { model: name }),
            variant: "error",
          });
        } catch {
          // ignore
        }
        return;
      }
      verifySwitch(providerId, modelId, name, variant, 0, op);
    });
  }

  function syncModel() {
    if (disposed) return;
    const cur = currentHealth();
    const m = cur.model;
    const key = m ? m.providerId + "/" + m.modelId + "#" + (m.variant || "") : "";
    if (key !== lastModelKey) {
      lastModelKey = key;
      triggerChange();
    }
  }

  function startTicker() {
    if (disposed) return;
    const delay = windowShown ? 1.5 : 5;
    modelPollHandle = task.delay(delay, () => {
      modelPollHandle = null;
      if (disposed) return;
      syncModel();
      startTicker();
    });
  }

  // ---------- alerts and badge ----------

  function readAlertedMap() {
    const raw = alerted.Get();
    const map = Object.create(null);
    if (typeof raw !== "string" || !raw) return map;
    if (raw.charAt(0) === "{") {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          for (const key of Object.keys(parsed)) if (parsed[key] === true) map[key] = true;
          return map;
        }
      } catch {
        // fall through to the legacy single-key format
      }
    }
    // Legacy values held one "service:model:incident" key.
    const parts = raw.split(":");
    if (parts.length >= 2 && parts[0] && parts[1]) map[parts[0] + ":" + parts[1]] = true;
    return map;
  }

  function writeAlertedMap(map) {
    alerted.Set(Object.keys(map).length ? JSON.stringify(map) : "");
  }

  function processTransitionAlerts() {
    const cur = currentHealth();
    if (!cur.model || !cur.service || !cur.health) return;
    const keyBase = cur.service + ":" + cur.model.modelId;
    const tracked = readAlertedMap();
    const name = displayName(cur.model.providerId, cur.model.modelId, cur.model.name);

    if (isDown(cur.health.state)) {
      // Alert once per continuous degraded state of each model, independent of
      // incident IDs and of other models' alert state.
      if (tracked[keyBase]) return;
      tracked[keyBase] = true;
      writeAlertedMap(tracked);

      const data = viewData();
      const peers = recommendations(cur, 1);
      const peer = peers[0] || null;
      const reason = reasonText(cur.health.reason) || I18n.T("reason.unknown");
      const body = peer ? I18n.T("alert.bodyPeers", { reason, peer: peer.name }) : I18n.T("alert.bodyNoPeers", { reason });
      const actions = [];
      if (peer) {
        actions.push({
          label: I18n.T("alert.switchTo", { model: peer.short }),
          run: () => {
            switchModel(peer.providerId, peer.modelId);
          },
        });
      }
      actions.push({
        label: I18n.T("action.details"),
        run: () => openPanel(),
      });
      const inc = activeIncident(data, cur.service, cur.model.modelId);
      const alertKey = keyBase + ":" + (inc && inc.id ? inc.id : "unidentified");
      try {
        Toast.Show({
          title: I18n.T("alert.title", { model: name }),
          description: body,
          variant: "default",
          icon: "warning",
          duration: 15,
          actions,
        });
      } catch {
        // toast is best-effort
      }
      try {
        Notifications.Notify({
          id: "model-health:" + alertKey,
          title: I18n.T("alert.title", { model: name }),
          body,
          sound: true,
          onClick: () => openPanel(),
        });
      } catch {
        // system notifications follow user settings and may be unavailable
      }
      return;
    }

    if (tracked[keyBase]) {
      delete tracked[keyBase];
      writeAlertedMap(tracked);
      if (cur.health.state === "operational" || cur.health.state === "catalog") {
        try {
          Toast.Show({
            title: I18n.T("alert.recoveredTitle", { model: name }),
            description: I18n.T("alert.recoveredBody"),
            variant: "success",
            duration: 6,
          });
        } catch {
          // toast is best-effort
        }
      }
    }
  }

  function applyBadges() {
    try {
      if (!Models || typeof Models.SetBadges !== "function") return;
      const data = state.data;
      if (!data) return;
      const badges = [];
      const map = [
        ["go", "opencode-go"],
        ["payg", "opencode"],
        ["free", "opencode"],
      ];
      for (const pair of map) {
        const comp = data.components[pair[0]];
        if (!comp) continue;
        for (const id of Object.keys(comp.breakdown)) {
          const b = comp.breakdown[id];
          if (isDown(b.status)) {
            badges.push({ providerId: pair[1], modelId: id, label: I18n.T("badge.degraded"), critical: true });
          }
        }
      }
      Models.SetBadges(badges);
    } catch {
      // badges are optional
    }
  }

  // ---------- panel opening ----------

  const autoOpenedSessions = new Set();
  const autoOpenRetries = new Map();
  const manuallyClosedSessions = new Set();
  // Immediate attempt, then a few checks after the route/layout has settled:
  // the host can restore saved panel state a moment after the route changes
  // and hide a panel that was opened too early.
  const AUTO_OPEN_RETRY_SECONDS = [0.15, 0.45, 1, 2, 4];

  function routedSessionId() {
    try {
      const routed = Sessions.Routed();
      return routed && routed.id ? String(routed.id) : "";
    } catch {
      return "";
    }
  }

  function sessionIdFrom(session) {
    return session && session.id ? String(session.id) : "";
  }

  function regionOpen(sid) {
    try {
      if (typeof Layout.RegionOpen !== "function") return null;
      return !!Layout.RegionOpen(sid);
    } catch {
      return null;
    }
  }

  function panelShown(sid) {
    if (!sid) return false;
    let state = null;
    try {
      if (typeof Layout.PanelState === "function") state = Layout.PanelState(SIDE_PANEL_ID, sid);
    } catch {
      state = null;
    }
    if (state === "visible") return true;
    if (state === "selected") {
      const open = regionOpen(sid);
      return open !== false;
    }
    if (state === "closed" || state === "listed") return false;
    // Older host without PanelState: fall back to the region flag if present.
    return regionOpen(sid) === true;
  }

  function cancelAutoOpenRetry(sid) {
    const pending = autoOpenRetries.get(sid);
    if (!pending) return;
    autoOpenRetries.delete(sid);
    if (pending.handle != null) {
      try {
        task.cancel(pending.handle);
      } catch {
        // already settled
      }
    }
  }

  function openSidePanel() {
    if (!Layout || typeof Layout.OpenPanel !== "function") return false;
    const sid = routedSessionId();
    try {
      Layout.OpenPanel(SIDE_PANEL_ID, sid ? { sessionId: sid } : undefined);
      if (sid) {
        manuallyClosedSessions.delete(sid);
        autoOpenedSessions.add(sid);
        cancelAutoOpenRetry(sid);
      }
      return true;
    } catch {
      return false;
    }
  }

  function toggleSidePanel() {
    if (!Layout || typeof Layout.TogglePanel !== "function") return openSidePanel();
    const sid = routedSessionId();
    try {
      const wasShown = sid ? panelShown(sid) : false;
      Layout.TogglePanel(SIDE_PANEL_ID, sid ? { sessionId: sid } : undefined);
      if (sid && wasShown && !panelShown(sid)) {
        manuallyClosedSessions.add(sid);
        autoOpenedSessions.add(sid);
        cancelAutoOpenRetry(sid);
      }
      return true;
    } catch {
      return openSidePanel();
    }
  }

  function fitSidePanelWidth() {
    try {
      if (typeof Layout.ResizeSide !== "function") return;
      const current = typeof Layout.SideWidth === "function" ? Layout.SideWidth() : 0;
      if (!current || current > SIDE_PANEL_WIDTH) Layout.ResizeSide(SIDE_PANEL_WIDTH);
    } catch {
      // keep the host's width
    }
  }

  function applyAutoOpen(sid, attempt) {
    if (disposed) return;
    if (!sid || manuallyClosedSessions.has(sid) || autoOpenedSessions.has(sid)) return;
    if (!Layout || typeof Layout.OpenPanel !== "function") return;
    if (attempt > 0 && routedSessionId() && routedSessionId() !== sid) return;
    try {
      if (typeof Layout.Narrow === "function" && Layout.Narrow()) return;
    } catch {
      // treat as a normal window
    }
    if (panelShown(sid)) {
      autoOpenedSessions.add(sid);
      cancelAutoOpenRetry(sid);
      return;
    }
    try {
      Layout.OpenPanel(SIDE_PANEL_ID, { sessionId: sid, transition: "none" });
      fitSidePanelWidth();
    } catch {
      // retry below
    }
    const next = attempt + 1;
    if (next > AUTO_OPEN_RETRY_SECONDS.length) return;
    const existing = autoOpenRetries.get(sid);
    if (existing && existing.handle != null) {
      try {
        task.cancel(existing.handle);
      } catch {
        // already settled
      }
    }
    const entry = { handle: null };
    autoOpenRetries.set(sid, entry);
    entry.handle = task.delay(AUTO_OPEN_RETRY_SECONDS[next - 1], () => {
      if (autoOpenRetries.get(sid) === entry) autoOpenRetries.delete(sid);
      if (disposed || manuallyClosedSessions.has(sid) || autoOpenedSessions.has(sid)) return;
      applyAutoOpen(sid, next);
    });
  }

  // Open the side panel once per session and app run, so it is there after a
  // restart or when a new session is opened. The host may restore saved panel
  // state shortly after the route changes, so the result is verified and
  // retried until the panel is really visible. A tab the user closed stays
  // closed for the rest of the run; on the next launch it opens again.
  function autoOpenPanel(session) {
    if (disposed) return;
    const sid = sessionIdFrom(session) || routedSessionId();
    if (!sid) return;
    if (manuallyClosedSessions.has(sid) || autoOpenedSessions.has(sid)) return;
    applyAutoOpen(sid, 0);
  }

  function togglePanel() {
    if (disposed) return;
    fetchStatus(true);
    if (state.models.length === 0) loadCatalog();
    if (toggleSidePanel()) return;
    try {
      Popover.Toggle({ id: POPOVER_ID, anchorKey: CHIP_KEY, triggerKey: CHIP_KEY, side: "bottom", align: "end", gap: 6 });
    } catch {
      // host without popovers falls back to the dialog
      Dialog.Open(DIALOG_ID);
    }
  }

  function openPanel() {
    if (disposed) return;
    fetchStatus(true);
    if (state.models.length === 0) loadCatalog();
    if (openSidePanel()) return;
    let routed = null;
    try {
      routed = Sessions.Routed();
    } catch {
      routed = null;
    }
    if (visible.Get() && routed) {
      try {
        Popover.Open({ id: POPOVER_ID, anchorKey: CHIP_KEY, triggerKey: CHIP_KEY, side: "bottom", align: "end", gap: 6 });
        return;
      } catch {
        // fall through to the dialog
      }
    }
    Dialog.Open(DIALOG_ID);
  }

  // Diagnostic demo: artificially marks the current model as degraded so the
  // failure UI (red chip, quick switch, recommendations, alert) can be checked
  // on demand while the real status is operational. Real data is untouched.
  function toggleDemo() {
    if (disposed) return;
    if (!state.demo) {
      const cur = currentModel();
      if (!cur) {
        try {
          Toast.Show({ title: I18n.T("demo.onTitle"), description: I18n.T("panel.noModel"), variant: "default", icon: "info", duration: 5 });
        } catch {
          // ignore
        }
        return;
      }
      state.demo = true;
      state.demoStamp = now();
      state.demoTarget = { providerId: cur.providerId, modelId: cur.modelId };
      alerted.Set("");
      try {
        Toast.Show({ title: I18n.T("demo.onTitle"), description: I18n.T("demo.onBody"), variant: "default", icon: "info", duration: 7 });
      } catch {
        // ignore
      }
      processTransitionAlerts();
    } else {
      state.demo = false;
      state.demoTarget = null;
      alerted.Set("");
      try {
        Toast.Show({ title: I18n.T("demo.offTitle"), description: I18n.T("demo.offBody"), variant: "success", duration: 5 });
      } catch {
        // ignore
      }
    }
    triggerChange();
  }

  // ---------- rendering helpers ----------

  function speedParts(h) {
    if (!h) return null;
    const hasT = typeof h.ttft === "number" && isFinite(h.ttft) && h.ttft > 0;
    const hasP = typeof h.tps === "number" && isFinite(h.tps) && h.tps > 0;
    if (!hasT && !hasP) return null;
    return {
      sec: hasT ? (h.ttft / 1000).toFixed(1) : "",
      rate: hasP ? String(Math.round(h.tps)) : "",
      hasT,
      hasP,
    };
  }

  function speedLine(h) {
    const p = speedParts(h);
    if (!p) return "";
    if (p.hasT && p.hasP) return I18n.T("speed.line", { ttft: p.sec, tps: p.rate });
    if (p.hasT) return I18n.T("speed.ttftOnly", { ttft: p.sec });
    return I18n.T("speed.tpsOnly", { tps: p.rate });
  }

  function speedShort(h) {
    const p = speedParts(h);
    if (!p) return "";
    if (p.hasT && p.hasP) return I18n.T("speed.short", { ttft: p.sec, tps: p.rate });
    if (p.hasT) return I18n.T("speed.ttftShort", { ttft: p.sec });
    return I18n.T("speed.tpsShort", { tps: p.rate });
  }

  function refreshAll() {
    loadCatalog();
    fetchStatus(true);
  }

  function healthDetail(cur, h) {
    if (!cur.service) return I18n.T("panel.noService", { provider: cur.model.providerId });
    if (isCatalogService(cur.service)) {
      const provider = providerNameFor(cur.model.providerId, cur.model.modelId);
      if (isDown(h.state)) {
        const r = reasonText(h.reason) || I18n.T("reason.unknown");
        const speed = speedShort(h);
        return I18n.T("panel.reason", { reason: r }) + (speed ? " · " + speed : "");
      }
      if (h.state === "catalog") return I18n.T("panel.catalogDetail", { provider });
      if (h.state === "loading") return I18n.T("status.loading");
      return I18n.T("panel.catalogMissing", { provider });
    }
    const data = viewData();
    if (!data) return "";
    if (isDown(h.state)) {
      const r = reasonText(h.reason) || I18n.T("reason.unknown");
      const speed = speedShort(h);
      return I18n.T("panel.reason", { reason: r }) + (speed ? " · " + speed : "");
    }
    if (h.state === "operational") {
      const speed = speedLine(h);
      return speed ? I18n.T("panel.workingSpeed", { speed }) : I18n.T("panel.working");
    }
    if (h.state === "unknown" && h.tracked) {
      return reasonText(h.reason) || I18n.T("status.unknown");
    }
    const comp = data.components[cur.service];
    return I18n.T("panel.unknownModel", {
      plan: I18n.T("plan." + cur.service),
      status: toneFor(comp ? comp.status : "nodata").word,
    });
  }

  function chipInfo(cur) {
    const data = viewData();
    const demoSuffix = state.demo ? I18n.T("demo.suffix") : "";
    if (!cur || !cur.model) {
      if (!state.fetchedOnce) {
        return {
          dot: "text-faint",
          modelShort: "",
          word: I18n.T("chip.loading"),
          compactWord: I18n.T("chip.loading"),
          ink: "text-muted",
          wordInk: "text-muted",
          strong: false,
          peer: null,
          tip: I18n.T("chip.tipLoading"),
          label: I18n.T("panel.title"),
        };
      }
      return null;
    }
    const modelShort = shortNameFor(cur.model);
    const fullName = displayName(cur.model.providerId, cur.model.modelId, cur.model.name);
    const base = { modelShort, ink: "text-chrome", wordInk: "text-muted", strong: false, peer: null };
    const catalogOnly = !!(cur.service && isCatalogService(cur.service));

    if (!data && !catalogOnly) {
      if (state.loading || !state.fetchedOnce) {
        return {
          dot: "text-faint",
          modelShort,
          word: I18n.T("chip.loading"),
          compactWord: I18n.T("chip.loading"),
          ink: "text-muted",
          wordInk: "text-muted",
          strong: false,
          peer: null,
          tip: I18n.T("chip.tipLoading"),
          label: I18n.T("panel.title"),
        };
      }
      return {
        dot: "status-warning",
        modelShort,
        word: I18n.T("chip.unavailable"),
        compactWord: "—",
        ink: "text-muted",
        wordInk: "status-warning",
        strong: false,
        peer: null,
        tip: I18n.T("chip.tipNoData", { error: state.error || I18n.T("error.network") }),
        label: I18n.T("panel.title"),
      };
    }

    if (!cur.service || !cur.health) return null;
    const h = cur.health;

    if (catalogOnly) {
      const provider = providerNameFor(cur.model.providerId, cur.model.modelId);
      if (h.state === "catalog") {
        const word = I18n.T("status.catalog.short");
        return Object.assign({}, base, {
          dot: "status-success",
          word,
          compactWord: word,
          tip: I18n.T("chip.tipCatalog", { model: fullName, provider }) + demoSuffix,
          label: I18n.T("chip.label", { model: fullName, status: word }),
        });
      }
      if (h.state === "loading") {
        return {
          dot: "text-faint",
          modelShort,
          word: I18n.T("chip.loading"),
          compactWord: I18n.T("chip.loading"),
          ink: "text-muted",
          wordInk: "text-muted",
          strong: false,
          peer: null,
          tip: I18n.T("chip.tipLoading"),
          label: I18n.T("panel.title"),
        };
      }
      if (isDown(h.state)) {
        const peer = recommendations(cur, 1)[0] || null;
        const reason = reasonText(h.reason) || I18n.T("reason.unknown");
        const word = I18n.T("status.shortDown");
        return Object.assign({}, base, {
          dot: "status-danger",
          word,
          compactWord: word,
          wordInk: "status-danger",
          strong: true,
          peer,
          tip: I18n.T("chip.tipDown", { model: fullName, reason }) + demoSuffix,
          label: I18n.T("chip.label", { model: fullName, status: word }),
        });
      }
      return Object.assign({}, base, {
        dot: "text-faint",
        word: "",
        compactWord: "",
        ink: "text-muted",
        tip: I18n.T("chip.tipCatalogMissing", { model: fullName, provider }) + demoSuffix,
        label: I18n.T("chip.label", { model: fullName, status: I18n.T("status.nodata") }),
      });
    }

    const time = I18n.Date(state.updatedAt, "time");

    if (h.state === "operational") {
      const word = I18n.T("status.operational.short");
      return Object.assign({}, base, {
        dot: "status-success",
        word,
        compactWord: word,
        tip: I18n.T("chip.tipOk", { model: fullName, time }) + demoSuffix,
        label: I18n.T("chip.label", { model: fullName, status: word }),
      });
    }
    if (isDown(h.state)) {
      const peer = recommendations(cur, 1)[0] || null;
      const reason = reasonText(h.reason) || I18n.T("reason.unknown");
      const word = I18n.T("status.shortDown");
      return Object.assign({}, base, {
        dot: "status-danger",
        word,
        compactWord: word,
        wordInk: "status-danger",
        strong: true,
        peer,
        tip: I18n.T("chip.tipDown", { model: fullName, reason }) + demoSuffix,
        label: I18n.T("chip.label", { model: fullName, status: word }),
      });
    }
    if (h.state === "unknown" && h.tracked) {
      const word = I18n.T("status.unknown");
      return Object.assign({}, base, {
        dot: "status-warning",
        word,
        compactWord: word,
        tip: I18n.T("chip.tipMonitoring", { model: fullName }) + demoSuffix,
        label: I18n.T("chip.label", { model: fullName, status: word }),
      });
    }

    const comp = data.components[cur.service];
    const planWord = toneFor(comp ? comp.status : "nodata").word;
    return Object.assign({}, base, {
      dot: "text-faint",
      word: "",
      compactWord: "",
      ink: "text-muted",
      tip: I18n.T("chip.tipUnknown", { plan: I18n.T("plan." + cur.service), status: planWord }) + demoSuffix,
      label: I18n.T("chip.label", { model: fullName, status: I18n.T("status.nodata") }),
    });
  }

  function uiVersion(sessionId) {
    const theme = Theme.Current();
    const cur = currentHealth(sessionId);
    const m = cur.model;
    return [
      changed.Version(),
      visible.Version(),
      theme.id,
      theme.scheme,
      I18n.Locale().id,
      m ? m.providerId + "/" + m.modelId + "#" + (m.variant || "") : "-",
      state.loading ? "1" : "0",
      state.showAll ? "1" : "0",
      state.demo ? "d" : "n",
      state.updatedAt,
      state.catalogAt,
      state.error,
      state.models.length ? "c" : "n",
    ].join("|");
  }

  // ---------- chip (session.header slot) ----------

  function renderChip(view, props) {
    if (!visible.Get()) return null;
    const sessionId = props && props.sessionId;
    const compact = !!(props && props.compact);
    const version = uiVersion(sessionId) + ":chip:" + (compact ? "c" : "f");
    return view.Memo("model-health:chip-root", version, () => {
      const cur = currentHealth(sessionId);
      const info = chipInfo(cur);
      if (!info) return null;

      const chipChildren = [dot(info.dot, 8)];
      if (!compact) {
        if (info.modelShort) {
          chipChildren.push(
            ui.text(info.word ? info.modelShort + " ·" : info.modelShort, {
              size: 12,
              weight: "semibold",
              color: info.ink,
              noWrap: true,
            }),
          );
        }
        if (info.word) {
          chipChildren.push(
            ui.text(info.word, {
              size: 12,
              weight: info.strong ? "semibold" : "medium",
              color: info.wordInk,
              noWrap: true,
            }),
          );
        }
      } else if (info.compactWord) {
        chipChildren.push(
          ui.text(info.compactWord, {
            size: 12,
            weight: info.strong ? "semibold" : "medium",
            color: info.wordInk,
            noWrap: true,
          }),
        );
      }

      const chip = ui.row(
        {
          key: CHIP_KEY,
          h: 24,
          px: 6,
          gap: 6,
          align: "center",
          radius: 4,
          hover: "surface-hover",
          hoverTransition: "instant",
          cursor: "pointer",
          role: "button",
          focusable: true,
          label: info.label,
          help: info.tip,
          helpSide: "bottom",
          onPress: view.Handler(() => togglePanel()),
        },
        chipChildren,
      );

      const out = [chip];
      if (!compact && info.peer) {
        const p = info.peer;
        out.push(
          ui.button({
            key: "model-health:quick",
            text: I18n.T("chip.switchText", { model: p.short }),
            label: I18n.T("chip.switchLabel", { model: p.name }),
            variant: "primary",
            size: "small",
            onPress: view.Handler(() => switchModel(p.providerId, p.modelId)),
          }),
        );
      }
      return ui.row({ gap: 6, align: "center" }, out);
    });
  }

  // ---------- popover / dialog panel ----------

  function recommendRow(view, p, base) {
    const t = toneFor(p.health ? p.health.state : "unknown");
    const colKids = [
      ui.text(p.name, { size: 12, weight: "semibold", color: "text-chrome", noWrap: true, truncate: true }),
      ui.text(p.note, { size: 11, color: "text-weak", wrap: true }),
    ];
    const price = priceRich(p.providerId, p.modelId, base, "", 11);
    if (price) colKids.push(price);
    return ui.row(
      {
        w: "full",
        gap: 8,
        align: "center",
        pad: 8,
        radius: 6,
        fill: "surface-1",
        border: "border-weak",
        borderWidth: 1,
      },
      [
        dot(t.dot, 8),
        ui.col({ gap: 1, grow: 1, shrink: true, minW: 0 }, colKids),
        ui.button({
          key: "mh-rec-" + p.modelId,
          text: I18n.T("action.switch"),
          variant: "primary",
          size: "small",
          onPress: view.Handler(() => switchModel(p.providerId, p.modelId)),
        }),
      ],
    );
  }

  function trackedRow(view, providerId, id, b, isCurrent, base) {
    const t = toneFor(b.status);
    const name = displayName(providerId, id);
    const colKids = [
      ui.text(name, {
        size: 12,
        weight: isCurrent ? "semibold" : "medium",
        color: "text-chrome",
        noWrap: true,
        truncate: true,
      }),
    ];
    // The current row shows absolute prices; the others show the delta to it.
    const line = priceRich(providerId, id, isCurrent ? null : base, speedShort(b), 10);
    if (line) colKids.push(line);

    const kids = [dot(t.dot, 8), ui.col({ gap: 1, grow: 1, shrink: true, minW: 0 }, colKids)];
    if (isCurrent) {
      kids.push(ui.text(I18n.T("panel.currentTag"), { size: 11, color: "text-muted", noWrap: true }));
    } else if (isDown(b.status)) {
      kids.push(ui.text(t.word, { size: 11, color: "status-danger", noWrap: true }));
    } else {
      kids.push(
        ui.button({
          key: "mh-sw-" + providerId + "-" + id,
          text: I18n.T("action.switch"),
          variant: "outline",
          size: "small",
          onPress: view.Handler(() => switchModel(providerId, id)),
        }),
      );
    }
    const style = {
      w: "full",
      gap: 8,
      align: "center",
      px: 8,
      py: 5,
      radius: 6,
      selected: isCurrent,
      hoverTransition: "instant",
    };
    if (!isCurrent) style.hover = "surface-hover";
    return ui.row(style, kids);
  }

  function untrackedRow(view, providerId, id, isCurrent, base, toneState) {
    const t = toneFor(toneState || "nodata");
    const name = displayName(providerId, id);
    const colKids = [
      ui.text(name, {
        size: 12,
        weight: isCurrent ? "semibold" : "medium",
        color: "text-chrome",
        noWrap: true,
        truncate: true,
      }),
    ];
    const price = priceRich(providerId, id, isCurrent ? null : base, "", 10);
    if (price) colKids.push(price);

    const kids = [dot(t.dot, 8), ui.col({ gap: 1, grow: 1, shrink: true, minW: 0 }, colKids)];
    if (isCurrent) {
      kids.push(ui.text(I18n.T("panel.currentTag"), { size: 11, color: "text-muted", noWrap: true }));
    } else {
      const key = providerId === "opencode-go" ? "mh-sw-other-" + id : "mh-sw-" + providerId + "-" + id;
      kids.push(
        ui.button({
          key,
          text: I18n.T("action.switch"),
          variant: "outline",
          size: "small",
          onPress: view.Handler(() => switchModel(providerId, id)),
        }),
      );
    }
    const style = {
      w: "full",
      gap: 8,
      align: "center",
      px: 8,
      py: 6,
      radius: 6,
      selected: isCurrent,
      hoverTransition: "instant",
    };
    if (!isCurrent) style.hover = "surface-hover";
    return ui.row(style, kids);
  }

  function renderPanel(view, mode, sessionId) {
    const inDialog = mode === "dialog";
    const inSidePanel = mode === "panel";
    const sid = sessionId || undefined;
    const version = uiVersion(sid) + ":panel:" + mode;
    return view.Memo("model-health:panel-" + mode, version, () => {
      const cur = currentHealth(sid);
      const data = viewData();
      const body = [];
      // Prices of the current model: every other row shows its delta to these.
      const basePrice = cur.model ? priceOf(cur.model.providerId, cur.model.modelId) : null;
      const hasBasePrice = !!(basePrice && ((basePrice.input != null && basePrice.input > 0) || (basePrice.output != null && basePrice.output > 0) || (basePrice.cacheRead != null && basePrice.cacheRead > 0)));

      // demo-mode banner
      if (state.demo && state.demoTarget) {
        const demoName = displayName(state.demoTarget.providerId, state.demoTarget.modelId);
        body.push(
          ui.col({ w: "full", gap: 4, pad: 8, radius: 8, fill: "status-warning-bg" }, [
            ui.text(I18n.T("demo.banner", { model: demoName }), { size: 11, color: "status-warning", wrap: true }),
          ]),
        );
      }

      // fetch error / stale banner (the public status feed is irrelevant to catalog-only providers)
      if (state.error && !(cur.service && isCatalogService(cur.service))) {
        const bannerKids = [];
        if (data) {
          bannerKids.push(
            ui.text(I18n.T("panel.updatedStale", { time: I18n.Date(state.updatedAt, "time"), error: state.error }), {
              size: 11,
              color: "status-warning",
              wrap: true,
            }),
          );
        } else {
          bannerKids.push(ui.text(I18n.T("panel.errorTitle"), { size: 12, weight: "semibold", color: "status-danger" }));
          bannerKids.push(ui.text(state.error, { size: 12, color: "text-weak", wrap: true }));
          bannerKids.push(
            ui.button({
              key: "mh-retry",
              text: I18n.T("action.retry"),
              icon: "refresh",
              variant: "outline",
              size: "small",
              onPress: view.Handler(() => refreshAll()),
            }),
          );
        }
        body.push(
          ui.col(
            { w: "full", gap: 6, pad: 8, radius: 8, fill: data ? "status-warning-bg" : "status-danger-bg" },
            bannerKids,
          ),
        );
      }

      // header row: service + status + refresh + link
      const svc = cur.service || null;
      const catalogOnly = isCatalogService(svc);
      const providerLabel = cur.model ? providerNameFor(cur.model.providerId, cur.model.modelId) : I18n.T("plan.other");
      const comp = !catalogOnly && data && svc && data.components ? data.components[svc] : null;
      let planTone;
      let planLabel;
      let planWord;
      if (catalogOnly) {
        const ch = cur.health || { state: "nodata" };
        const stateName = isDown(ch.state) ? ch.state : ch.state === "catalog" ? "catalog" : ch.state === "loading" ? "loading" : "nodata";
        planTone = toneFor(stateName);
        planLabel = providerLabel;
        planWord = stateName === "catalog" ? I18n.T("status.catalog") : planTone.word;
      } else {
        planTone = toneFor(comp ? comp.status : "loading");
        planLabel = svc ? I18n.T("plan." + svc) : I18n.T("plan.other");
        planWord = comp ? planTone.word : state.loading || !state.fetchedOnce ? I18n.T("status.loading") : I18n.T("status.nodata");
      }
      const top = [
        dot(planTone.dot, 8),
        ui.text(planLabel + " · " + planWord, { size: 13, weight: "semibold", color: "text-strong", noWrap: true }),
      ];
      if (state.demo) {
        top.push(ui.badge({ text: I18n.T("demo.badge"), variant: "warning" }));
      }
      top.push(ui.spacer({ grow: 1 }));
      const shownUpdatedAt = catalogOnly ? state.catalogAt : state.updatedAt;
      if (shownUpdatedAt > 0) {
        top.push(
          ui.text(I18n.T("panel.updated", { time: I18n.Date(shownUpdatedAt, "time") }), {
            size: 11,
            color: "text-faint",
            noWrap: true,
          }),
        );
      }
      top.push(
        ui.iconButton({
          key: "mh-refresh",
          icon: "refresh",
          label: I18n.T("action.refresh"),
          size: "small",
          variant: "ghost",
          onPress: view.Handler(() => refreshAll()),
        }),
      );
      top.push(
        ui.iconButton({
          key: "mh-site",
          icon: "globe",
          label: I18n.T("action.openStatus"),
          size: "small",
          variant: "ghost",
          onPress: view.Handler(() => System.OpenExternal(STATUS_PAGE)),
        }),
      );
      body.push(ui.row({ w: "full", gap: 6, align: "center" }, top));

      // current model block
      if (cur.model) {
        const name = displayName(cur.model.providerId, cur.model.modelId, cur.model.name);
        const variantText = cur.model.variant ? " · " + cur.model.variant : "";
        const h = cur.health || { state: "nodata", reason: "", tracked: false, ttft: null, tps: null };
        // An untracked model has state "unknown" too, but it is not being
        // verified: it simply has no published status.
        const shownState = h.state === "unknown" && !h.tracked ? "nodata" : h.state;
        const t = toneFor(shownState);
        const block = [];
        block.push(
          ui.row({ w: "full", gap: 8, align: "center" }, [
            dot(t.dot, 8),
            ui.col({ gap: 1, grow: 1, shrink: true, minW: 0 }, [
              ui.text(name + variantText, { size: 13, weight: "semibold", color: "text-strong", noWrap: true, truncate: true }),
              ui.text(I18n.T("panel.current"), { size: 11, color: "text-faint", noWrap: true }),
            ]),
            ui.badge({
              text: cur.service ? t.word : I18n.T("status.nodata"),
              variant: badgeTone(shownState),
            }),
          ]),
        );
        const line = healthDetail(cur, h);
        if (line) {
          block.push(
            ui.text(line, {
              size: 12,
              color: isDown(h.state) ? "status-danger" : "text-weak",
              wrap: true,
            }),
          );
        }
        if (isDown(h.state)) {
          block.push(ui.text(I18n.T("panel.downHint"), { size: 12, color: "text-base", wrap: true }));
        }
        const absPrice = priceText(cur.model.providerId, cur.model.modelId);
        if (absPrice) {
          block.push(ui.text(absPrice, { size: 11, color: "text-faint", wrap: true }));
        }
        body.push(
          ui.col(
            { w: "full", gap: 6, pad: 10, radius: 8, fill: "surface-1", border: "border-weak", borderWidth: 1 },
            block,
          ),
        );
        if (hasBasePrice) {
          body.push(ui.text(I18n.T("panel.priceLegend"), { size: 10, color: "text-faint", wrap: true }));
        }
      } else {
        body.push(ui.text(I18n.T("panel.noModel"), { size: 12, color: "text-weak" }));
      }

      // recommendations when the current model is down
      if (cur.model && cur.service && cur.health && isDown(cur.health.state)) {
        const peers = recommendations(cur, 3);
        body.push(ui.text(I18n.T("panel.recommended"), { size: 11, weight: "semibold", color: "text-muted" }));
        if (peers.length) {
          for (const p of peers) body.push(recommendRow(view, p, basePrice));
        } else {
          body.push(ui.text(I18n.T("panel.noPeers"), { size: 12, color: "status-warning", wrap: true }));
        }
      }

      // tracked models of the active service
      if (data && svc && comp) {
        const ids = Object.keys(comp.breakdown || {});
        if (ids.length) {
          body.push(ui.divider({ key: "mh-div-1" }));
          body.push(ui.text(I18n.T("panel.tracked"), { size: 11, weight: "semibold", color: "text-muted" }));
          const providerId = cur.model ? cur.model.providerId : svc === "go" ? "opencode-go" : "opencode";
          const curId = cur.model && cur.service === svc ? cur.model.modelId : "";
          const rows = [];
          for (const id of ids) rows.push(trackedRow(view, providerId, id, comp.breakdown[id], id === curId, basePrice));
          body.push(ui.col({ w: "full", gap: 2 }, rows));
        }
      }

      // other Go models that OpenCode does not publish a per-model status for
      if (svc === "go" && data && comp) {
        const others = otherGoModels(comp.breakdown || {});
        if (others.length) {
          const toggleKids = [
            ui.text(I18n.T("panel.others", { count: others.length }), {
              size: 11,
              weight: "semibold",
              color: "text-muted",
              noWrap: true,
            }),
            ui.spacer({ grow: 1 }),
            ui.text(state.showAll ? "▾" : "▸", { size: 11, color: "text-faint", noWrap: true }),
          ];
          body.push(
            ui.row(
              {
                key: "model-health:others-toggle",
                w: "full",
                h: 26,
                px: 4,
                gap: 6,
                align: "center",
                radius: 4,
                hover: "surface-hover",
                hoverTransition: "instant",
                cursor: "pointer",
                role: "button",
                focusable: true,
                onPress: view.Handler(() => {
                  state.showAll = !state.showAll;
                  triggerChange();
                }),
              },
              toggleKids,
            ),
          );
          if (state.showAll) {
            body.push(ui.text(I18n.T("panel.untrackedNote"), { size: 11, color: "text-faint", wrap: true }));
            const curId = cur.model && cur.service === "go" ? cur.model.modelId : "";
            const rows = [];
            for (const id of others) rows.push(untrackedRow(view, "opencode-go", id, id === curId, basePrice));
            body.push(ui.col({ w: "full", gap: 2 }, rows));
          }
        }
      }

      // providers without a public status feed: list enabled models from the active catalog
      if (catalogOnly && cur.model) {
        const others = providerModels(cur.model.providerId, cur.model.modelId);
        if (others.length) {
          body.push(ui.divider({ key: "mh-div-provider" }));
          const toggleKids = [
            ui.text(I18n.T("panel.providerModels", { provider: providerLabel, count: others.length }), {
              size: 11,
              weight: "semibold",
              color: "text-muted",
              noWrap: true,
            }),
            ui.spacer({ grow: 1 }),
            ui.text(state.showAll ? "▾" : "▸", { size: 11, color: "text-faint", noWrap: true }),
          ];
          body.push(
            ui.row(
              {
                key: "model-health:provider-models-toggle",
                w: "full",
                h: 26,
                px: 4,
                gap: 6,
                align: "center",
                radius: 4,
                hover: "surface-hover",
                hoverTransition: "instant",
                cursor: "pointer",
                role: "button",
                focusable: true,
                onPress: view.Handler(() => {
                  state.showAll = !state.showAll;
                  triggerChange();
                }),
              },
              toggleKids,
            ),
          );
          if (state.showAll) {
            body.push(ui.text(I18n.T("panel.catalogNote"), { size: 11, color: "text-faint", wrap: true }));
            const rows = [];
            for (const id of others) rows.push(untrackedRow(view, cur.model.providerId, id, false, basePrice, "catalog"));
            body.push(ui.col({ w: "full", gap: 2 }, rows));
          }
        }
      }

      body.push(ui.text(I18n.T("panel.note"), { size: 11, color: "text-faint", wrap: true }));

      if (inSidePanel) {
        return ui.col({ w: "full", h: "full", fill: "bg-base", scrollY: true }, [
          ui.col({ w: "full", gap: 10, pad: 12 }, body),
        ]);
      }

      let bodyNode;
      if (inDialog) {
        bodyNode = ui.col({ w: "full", gap: 10, px: 16, pb: 12 }, body);
      } else {
        // The host popover frame has no backdrop of its own, so paint an opaque
        // surface here: the outer box holds the border and shadow, the inner
        // one scrolls the content within the remaining window height.
        bodyNode = ui.col(
          {
            w: "full",
            fill: "bg-base",
            border: "border-base",
            borderWidth: 1,
            radius: 10,
            clip: 10,
            shadow: "floating",
          },
          [ui.col({ w: "full", gap: 10, pad: 12, maxH: 376, scrollY: true }, body)],
        );
      }
      if (!inDialog) return bodyNode;

      const header = ui.dialogHeader({
        title: I18n.T("panel.title"),
        closeLabel: I18n.T("action.close"),
        wrapTitle: false,
      });
      const actions = [
        ui.button({
          key: "mh-d-refresh",
          text: I18n.T("action.refresh"),
          icon: "refresh",
          variant: "outline",
          size: "small",
          loading: state.loading,
          onPress: view.Handler(() => refreshAll()),
        }),
        ui.button({
          key: "mh-d-site",
          text: I18n.T("action.openStatus"),
          icon: "globe",
          variant: "ghost",
          size: "small",
          onPress: view.Handler(() => System.OpenExternal(STATUS_PAGE)),
        }),
        ui.spacer({ grow: 1 }),
        ui.button({
          key: "mh-d-close",
          text: I18n.T("action.close"),
          variant: "primary",
          size: "small",
          onPress: view.Handler(() => Dialog.Close()),
        }),
      ];
      return ui.col({ w: "full" }, [header, bodyNode, ui.row({ w: "full", gap: 8, align: "center", wrap: true, pad: 16 }, actions)]);
    });
  }

  // ---------- contributions ----------

  ctx.AddSlot({ id: "chip", at: "session.header", order: 0, render: (view, props) => renderChip(view, props) });

  ctx.AddPanel({
    id: SIDE_PANEL_ID,
    title: I18n.T("panel.tab"),
    description: I18n.T("panel.description"),
    width: SIDE_PANEL_WIDTH,
    first: true,
    fallback: true,
    mobile: { title: I18n.T("panel.tab"), order: 0, kind: "drawer" },
    render: (view, props) => renderPanel(view, "panel", props && props.sessionId),
    onClose: (props) => {
      const sid = props && props.sessionId ? String(props.sessionId) : "";
      if (!sid) return;
      manuallyClosedSessions.add(sid);
      autoOpenedSessions.add(sid);
      cancelAutoOpenRetry(sid);
    },
  });

  ctx.AddPopover({
    id: POPOVER_ID,
    title: I18n.T("panel.title"),
    width: 460,
    render: (view) => renderPanel(view, "popover"),
  });

  ctx.AddDialog({
    id: DIALOG_ID,
    title: I18n.T("panel.title"),
    size: "normal",
    layer: "standard",
    radius: 12,
    render: (view) => renderPanel(view, "dialog"),
  });

  ctx.AddCommand({
    id: "open",
    title: I18n.T("command.open"),
    description: I18n.T("command.openDesc"),
    keywords: "статус модели сбой переключить model status health switch",
    slash: { name: "modelstatus" },
    run: () => openPanel(),
  });

  ctx.AddCommand({
    id: "refresh",
    title: I18n.T("command.refresh"),
    description: I18n.T("command.refreshDesc"),
    keywords: "статус модели обновить model status refresh",
    run: () => refreshAll(),
  });

  ctx.AddCommand({
    id: "toggle",
    title: I18n.T("command.toggle"),
    description: I18n.T("command.toggleDesc"),
    keywords: "статус модели индикатор скрыть показать model status indicator",
    run: () => {
      visible.Set(!visible.Get());
      triggerChange();
    },
  });

  ctx.AddCommand({
    id: "demo",
    title: I18n.T("command.demo"),
    description: I18n.T("command.demoDesc"),
    keywords: "демо сбой проверка тест симуляция demo test simulate status",
    run: () => toggleDemo(),
  });

  // ---------- lifecycle ----------

  visible.Changed.Connect(() => triggerChange());
  I18n.Changed.Connect(() => {
    applyBadges();
    triggerChange();
  });
  Theme.Changed.Connect(() => triggerChange());
  try {
    Models.Changed.Connect(() => {
      loadCatalog();
      triggerChange();
    });
  } catch {
    // Models.Changed is optional on older hosts
  }
  try {
    Sessions.RoutedChanged.Connect((session) => {
      syncModel();
      autoOpenPanel(session);
      triggerChange();
    });
  } catch {
    // optional
  }
  try {
    Sessions.Changed.Connect(() => {
      syncModel();
      autoOpenPanel();
    });
  } catch {
    // optional
  }
  try {
    Composer.Submitted.Connect(() => {
      task.delay(0.2, () => syncModel());
    });
  } catch {
    // optional
  }
  Server.Connected.Connect((up) => {
    if (up) {
      fetchStatus(false);
      loadCatalog();
      syncModel();
      autoOpenPanel();
    }
  });
  App.VisibilityChanged.Connect((shown) => {
    if (disposed) return;
    windowShown = shown !== false;
    if (windowShown) fetchStatus(false);
    schedulePoll();
  });

  ctx.Disposing.Connect(() => {
    disposed = true;
    pendingManual = false;
    for (const sid of Array.from(autoOpenRetries.keys())) cancelAutoOpenRetry(sid);
    if (pollHandle != null) {
      try {
        task.cancel(pollHandle);
      } catch {
        // already settled
      }
      pollHandle = null;
    }
    if (modelPollHandle != null) {
      try {
        task.cancel(modelPollHandle);
      } catch {
        // already settled
      }
      modelPollHandle = null;
    }
    try {
      if (Models && typeof Models.SetBadges === "function") Models.SetBadges([]);
    } catch {
      // ignore
    }
  });

  task.defer(() => {
    fetchStatus(false);
    loadCatalog();
    syncModel();
    autoOpenPanel();
    startTicker();
  });
});
