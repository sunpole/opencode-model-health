const assert = require("assert");
const Module = require("module");
const path = require("path");

const ROOT = __dirname;
const SOURCE = path.join(ROOT, "gui", "init.js");
const locales = {
  ru: require("./gui/locales/ru.json"),
  en: require("./gui/locales/en.json"),
};

function signal() {
  const listeners = [];
  return {
    Connect(fn) { listeners.push(fn); return () => {}; },
    Fire(value) { for (const fn of listeners.slice()) fn(value); },
  };
}

const ui = new Proxy({}, {
  get(_target, name) {
    return (...args) => ({ __ui: String(name), args });
  },
});
const pluginApi = { defineWindow: (setup) => ({ setup }) };
const originalLoad = Module._load;
Module._load = function (request) {
  if (request === "@opencode/plugin") return pluginApi;
  if (request === "@opencode/ui") return ui;
  return originalLoad.apply(this, arguments);
};

const plugin = require(SOURCE);
const nowBase = 1797860000000;
const wait = (ms = 25) => new Promise((resolve) => setTimeout(resolve, ms));

function catalog(models = []) {
  return { ok: true, json: { data: models } };
}

function model(providerID, modelID, name, variants = []) {
  return {
    providerID,
    modelID,
    name,
    enabled: true,
    cost: [{ input: 0.15, output: 0.6, cache: { read: 0.003 } }],
    variants: variants.map((id) => ({ id })),
  };
}

function status({ updatedAt = nowBase, degraded = false, poison = false } = {}) {
  const breakdown = [
    { id: "deepseek-v4.1-flash", status: degraded ? "degraded" : "operational", reason: degraded ? "upstream" : "none", speed: { ttft: 1500, tps: 120 } },
    { id: "glm-5.3-flash", status: "operational", reason: "none", speed: { ttft: 1100, tps: 100 } },
  ];
  const components = [
    { service: "go", status: degraded ? "degraded" : "operational", reason: degraded ? "upstream" : "none", breakdown },
  ];
  if (poison) {
    components.push({ service: "__proto__", status: "outage", reason: "errors", breakdown: [{ id: "__proto__", status: "outage" }] });
    components.push({ service: "constructor", status: "degraded", reason: "errors", breakdown: [{ id: "constructor", status: "degraded" }] });
  }
  return { status: degraded ? "degraded" : "operational", updatedAt, stale: false, components, incidents: [] };
}

function createInstance(options = {}) {
  let currentTime = options.now || nowBase;
  let statusPayload = options.status || status();
  const catalogPayload = options.catalog || catalog([
    model("opencode-go", "deepseek-v4.1-flash", "DeepSeek V4.1 Flash 1214", ["max", "high"]),
    model("opencode-go", "glm-5.3-flash", "GLM-5.3-Flash", ["max", "high"]),
    model("opencode-go", "future-go-model", "Future Go Model", ["max"]),
  ]);
  const storeData = {};
  const storeSignals = {};
  const calls = { toast: [], notify: [], badges: [], external: [], setModel: [], tasks: [], delays: [], panel: [] };
  const contrib = { slots: [], dialogs: [], popovers: [], panels: [], commands: [] };
  const signals = {};
  const pending = [];
  const panelStates = new Map();
  const panelRegions = new Map();
  let skipOpenPanelCalls = options.skipOpenPanelCalls || 0;
  let disposed = false;
  let routedSession = "routedSession" in options ? options.routedSession : "session-test";
  let currentModel = options.currentModel || {
    providerId: "opencode-go",
    modelId: "deepseek-v4.1-flash",
    name: "DeepSeek V4.1 Flash 1214",
    variant: "max",
  };

  function t(key, args) {
    let value = locales[options.locale || "ru"][key] ?? locales.en[key] ?? key;
    if (args) for (const [name, replacement] of Object.entries(args)) value = value.replaceAll("{{" + name + "}}", String(replacement));
    return value;
  }

  const services = {
    I18n: { T: t, Locale: () => ({ id: options.locale || "ru" }), Date: (ms) => new Date(ms).toISOString(), Changed: signal() },
    Server: {
      IsLive: () => true,
      EncodeUri: encodeURIComponent,
      Connected: signal(),
      RequestAsync: async (_method, url) => url.startsWith("/api/model") ? structuredClone(catalogPayload) : { ok: false, error: "unexpected request" },
    },
    Composer: {
      Directory: () => "C:\\work",
      Model: () => currentModel,
      Active: () => true,
      SetModel: (providerId, modelId, variant) => {
        calls.setModel.push({ providerId, modelId, variant });
        currentModel = { providerId, modelId, variant, name: modelId };
      },
      Submitted: signal(),
    },
    Store: {
      Value: (name, defaultValue) => {
        if (!(name in storeData)) storeData[name] = options.stores && name in options.stores ? options.stores[name] : defaultValue;
        if (!storeSignals[name]) storeSignals[name] = signal();
        return {
          Get: () => storeData[name],
          Set: (value) => { storeData[name] = value; storeSignals[name].Fire(value); },
          Version: () => 0,
          Changed: storeSignals[name],
        };
      },
    },
    Toast: { Show: (value) => calls.toast.push(value) },
    Notifications: { Notify: (value) => calls.notify.push(value) },
    Dialog: { Open: (id) => calls.toast.push({ dialog: id }), Close() {} },
    Popover: { Open() {}, Toggle() {}, Close() {} },
    Commands: { Run: () => false },
    Theme: { Current: () => ({ id: "oc-2", scheme: "dark" }), Changed: signal() },
    App: { VisibilityChanged: signal() },
    System: { Now: () => currentTime, OpenExternal: (url) => calls.external.push(url) },
    Http: {
      FetchAsync: async () => ({ ok: true, json: structuredClone(statusPayload), text: "" }),
    },
    Models: { Get: () => null, SetBadges: (badges) => calls.badges.push(badges), Changed: signal() },
    Layout: {
      OpenPanel: (id, opts) => {
        calls.panel.push({ op: "open", id, ...(opts || {}) });
        const sid = String((opts && opts.sessionId) || routedSession || "");
        if (!sid) return;
        if (skipOpenPanelCalls > 0) { skipOpenPanelCalls--; return; }
        panelStates.set(sid, "visible");
        panelRegions.set(sid, true);
      },
      TogglePanel: (id, opts) => {
        calls.panel.push({ op: "toggle", id, ...(opts || {}) });
        const sid = String((opts && opts.sessionId) || routedSession || "");
        if (!sid) return;
        panelStates.set(sid, "closed");
        panelRegions.set(sid, false);
      },
      ClosePanel: (id, opts) => {
        calls.panel.push({ op: "close", id, ...(opts || {}) });
        const sid = String((opts && opts.sessionId) || routedSession || "");
        if (!sid) return;
        panelStates.set(sid, "closed");
        panelRegions.set(sid, false);
      },
      ResizeSide: (width) => calls.panel.push({ op: "resize", width }),
      SideWidth: () => options.sideWidth || 0,
      PanelState: (id, sid) => {
        if (id !== "status") return "closed";
        return panelStates.get(String(sid || routedSession || "")) || "closed";
      },
      RegionOpen: (sid) => !!panelRegions.get(String(sid || routedSession || "")),
      Narrow: () => !!options.narrow,
    },
    Sessions: {
      Get: (id) => ({ id: id || routedSession }),
      Routed: () => (routedSession ? { id: routedSession } : null),
      RoutedChanged: signal(),
      Changed: signal(),
    },
  };

  const ctx = {
    id: "model-health",
    contract: "1.22",
    GetService(name) {
      if (!(name in services)) throw new Error("Unexpected service: " + name);
      return services[name];
    },
    CreateSignal() {
      const s = signal();
      let version = 0;
      return {
        Version: () => version,
        Fire: (value) => { if (!disposed) { version++; s.Fire(value); } },
        Connect: s.Connect,
      };
    },
    AddSlot(value) { contrib.slots.push(value); return { Withdraw() {} }; },
    AddDialog(value) { contrib.dialogs.push(value); return { Withdraw() {} }; },
    AddPopover(value) { contrib.popovers.push(value); return { Withdraw() {} }; },
    AddPanel(value) { contrib.panels.push(value); return { Withdraw() {} }; },
    AddCommand(value) { contrib.commands.push(value); return { Withdraw() {} }; },
    Disposing: (() => { const s = signal(); signals.disposing = s; return s; })(),
  };

  global.task = {
    spawn(fn) {
      const promise = Promise.resolve().then(fn);
      pending.push(promise);
      promise.catch((error) => calls.tasks.push(error));
      return { promise };
    },
    defer(fn) { fn(); return {}; },
    delay(seconds, fn) {
      const handle = { seconds, fn, cancelled: false };
      calls.delays.push(handle);
      return handle;
    },
    cancel(handle) { if (handle) handle.cancelled = true; },
  };

  plugin.setup(ctx);
  const view = { Handler: (fn) => fn, Memo: (_key, _version, build) => build(), dark: true, reducedMotion: false };

  function setStatus(next) { statusPayload = next; }
  function setNow(next) { currentTime = next; }
  function setRouted(id) {
    routedSession = id;
    services.Sessions.RoutedChanged.Fire(id ? { id } : undefined);
  }
  function emitRouted(sessionArg, routedId) {
    routedSession = routedId;
    services.Sessions.RoutedChanged.Fire(sessionArg);
  }
  function panelStateFor(id) { return panelStates.get(String(id || routedSession || "")) || "closed"; }
  function runNextDelay(seconds) {
    const handle = calls.delays.find((entry) => entry.seconds === seconds && !entry.cancelled && !entry.ran);
    if (!handle) return false;
    handle.ran = true;
    handle.fn();
    return true;
  }
  function command(id) { return contrib.commands.find((entry) => entry.id === id); }
  function dispose() { disposed = true; signals.disposing.Fire(); }

  return {
    calls, contrib, view, storeData, command, setStatus, setNow, setRouted, emitRouted, dispose,
    panelStateFor, runNextDelay, services,
    currentModel: () => currentModel,
    dialog: () => contrib.dialogs.find((entry) => entry.id === "details"),
    panel: () => contrib.panels.find((entry) => entry.id === "status"),
    chip: () => contrib.slots.find((entry) => entry.id === "chip"),
    wait,
  };
}

function walk(value, visit, seen = new Set()) {
  if (!value || typeof value !== "object" || seen.has(value)) return;
  seen.add(value);
  visit(value);
  if (Array.isArray(value)) {
    for (const child of value) walk(child, visit, seen);
  } else {
    for (const child of Object.values(value)) walk(child, visit, seen);
  }
}

function textValues(tree) {
  const out = [];
  walk(tree, (node) => {
    if (node.__ui === "text" && typeof node.args[0] === "string") out.push(node.args[0]);
  });
  return out;
}

async function run() {
  // 1. Hostile remote keys do not alter map prototypes; demo overlay still renders.
  {
    const inst = createInstance({ status: status({ poison: true }) });
    await inst.wait();
    const chipText = textValues(inst.chip().render(inst.view, { sessionId: "session-test", compact: false }));
    assert(chipText.includes("OK"), "current Go model should stay operational: " + JSON.stringify(chipText));
    inst.command("demo").run();
    await inst.wait();
    const panelText = textValues(inst.dialog().render(inst.view));
    assert(panelText.some((value) => value.includes("Демо-режим проверки")), "demo overlay should render safely");
    assert(inst.calls.tasks.length === 0, "no async task errors expected");
    inst.dispose();
    console.log("PASS 1 hostile JSON keys and demo copy are safe");
  }

  // 2. A no-ID outage alerts once across updatedAt buckets, then rearms after recovery.
  {
    let current = status({ updatedAt: nowBase, degraded: true });
    const inst = createInstance({ status: current });
    await inst.wait();
    assert.equal(inst.calls.notify.length, 1);
    current = status({ updatedAt: nowBase + 15 * 60 * 1000, degraded: true });
    inst.setStatus(current);
    inst.command("refresh").run();
    await inst.wait();
    assert.equal(inst.calls.notify.length, 1, "same continuous failure must not alert again after 10 minutes");
    inst.setStatus(status({ updatedAt: nowBase + 16 * 60 * 1000, degraded: false }));
    inst.command("refresh").run();
    await inst.wait();
    assert.equal(inst.storeData.alerted, "", "recovery clears the alert key");
    inst.setStatus(status({ updatedAt: nowBase + 31 * 60 * 1000, degraded: true }));
    inst.command("refresh").run();
    await inst.wait();
    assert.equal(inst.calls.notify.length, 2, "a later outage after recovery should notify");
    inst.dispose();
    console.log("PASS 2 no-ID outage dedupe and rearm after recovery");
  }

  // 3. Models come from the live catalog; untracked models have no stale quota/benchmark claims.
  {
    const inst = createInstance({ status: status() });
    await inst.wait();
    const dialog = inst.dialog();
    let tree = dialog.render(inst.view);
    let toggle = null;
    walk(tree, (node) => {
      if (node.__ui === "row" && node.args[0] && node.args[0].key === "model-health:others-toggle") toggle = node;
    });
    assert(toggle, "other Go models toggle should appear from the catalog");
    toggle.args[0].onPress();
    tree = dialog.render(inst.view);
    const texts = textValues(tree);
    assert(texts.includes("Future Go Model"), "new enabled catalog model should be listed");
    assert(!texts.some((value) => /req\.\/5h|запр\.\/5ч|BenchLeader|Vibe Coding|13×/.test(value)), "obsolete static claims must be absent");
    inst.dispose();
    console.log("PASS 3 dynamic model catalog and removal of static estimates");
  }

  // 4. Switching keeps the current reasoning variant when the catalog supports it.
  {
    const inst = createInstance({ status: status() });
    await inst.wait();
    let tree = inst.dialog().render(inst.view);
    let toggle = null;
    walk(tree, (node) => {
      if (node.__ui === "row" && node.args[0] && node.args[0].key === "model-health:others-toggle") toggle = node;
    });
    assert(toggle, "other Go models toggle should appear before switching");
    toggle.args[0].onPress();
    tree = inst.dialog().render(inst.view);
    let targetButton = null;
    walk(tree, (node) => {
      if (node.__ui === "button" && node.args[0] && node.args[0].key === "mh-sw-other-future-go-model") targetButton = node;
    });
    assert(targetButton, "dynamic model should have a switch action");
    targetButton.args[0].onPress();
    await inst.wait();
    assert.equal(inst.currentModel().modelId, "future-go-model");
    assert.equal(inst.calls.setModel[0].variant, "max", "supported reasoning variant should be preserved");
    const verify = inst.calls.delays.filter((entry) => entry.seconds === 0.15 && !entry.cancelled).slice(-1)[0];
    assert(verify, "post-switch verification should be scheduled");
    verify.fn();
    assert(inst.calls.toast.some((value) => value.title === "Модель переключена"));
    inst.dispose();
    console.log("PASS 4 preserves a supported reasoning variant when switching");
  }

  // 5. The status panel is a persistent side panel, auto-opened once per session.
  {
    const inst = createInstance({ status: status() });
    await inst.wait();
    const panel = inst.panel();
    assert(panel, "side panel contribution should be registered");
    assert.equal(panel.title, "Статус моделей");
    assert.equal(panel.width, 460);
    assert(inst.calls.panel.some((entry) => entry.op === "open" && entry.id === "status" && entry.sessionId === "session-test"), "panel should auto-open for the routed session");
    assert(inst.calls.panel.some((entry) => entry.op === "resize" && entry.width === 460), "panel should fit the side region to its 460 pt width");
    const tree = panel.render(inst.view, { sessionId: "session-test", active: true, placement: "side", width: 420, height: 700 });
    const texts = textValues(tree);
    assert(texts.some((value) => value.includes("OpenCode Go")), "panel should show the plan status");
    assert(texts.some((value) => value.includes("DeepSeek V4.1 Flash 1214")), "panel should show the current model");
    assert(texts.some((value) => value.includes("запрос") && value.includes("ответ")), "panel should show model prices");
    assert(tree.__ui === "col" && tree.args[0].h === "full" && tree.args[0].scrollY === true, "panel should fill the side region and scroll");

    const chip = inst.chip().render(inst.view, { sessionId: "session-test", compact: false });
    let chipRow = null;
    walk(chip, (node) => {
      if (node.__ui === "row" && node.args[0] && node.args[0].key === "model-health:chip") chipRow = node;
    });
    assert(chipRow, "header chip should render");
    chipRow.args[0].onPress();
    assert(inst.calls.panel.some((entry) => entry.op === "toggle" && entry.id === "status" && entry.sessionId === "session-test"), "chip click should toggle the side panel");

    inst.command("open").run();
    assert(inst.calls.panel.some((entry) => entry.op === "open" && entry.id === "status" && entry.sessionId === "session-test"), "open command should open the side panel");
    const opensBefore = inst.calls.panel.filter((entry) => entry.op === "open" && entry.sessionId === "session-2").length;
    inst.setRouted("session-2");
    await inst.wait();
    inst.setRouted("session-2");
    await inst.wait();
    const opensAfter = inst.calls.panel.filter((entry) => entry.op === "open" && entry.sessionId === "session-2").length;
    assert.equal(opensBefore, 0);
    assert.equal(opensAfter, 1, "a newly routed session should auto-open the panel once");
    inst.dispose();
    console.log("PASS 5 persistent side panel auto-opens once per session");
  }

  // 6. A late host restore that hides an early open is retried until visible.
  {
    const inst = createInstance({ status: status(), skipOpenPanelCalls: 1 });
    await inst.wait();
    const opens = () => inst.calls.panel.filter((entry) => entry.op === "open" && entry.id === "status" && entry.sessionId === "session-test");
    assert.equal(opens().length, 1, "initial open attempt should be made");
    assert.equal(inst.panelStateFor("session-test"), "closed", "first attempt is swallowed by the simulated host restore");
    assert(inst.calls.delays.some((entry) => entry.seconds === 0.15 && !entry.cancelled), "auto-open retry should be scheduled");
    assert(inst.runNextDelay(0.15), "first retry should run");
    assert.equal(opens().length, 2, "retry should call OpenPanel again");
    assert.equal(inst.panelStateFor("session-test"), "visible", "panel should be visible after the retry");
    assert(inst.runNextDelay(0.45), "settling retry should run");
    assert.equal(opens().length, 2, "no extra OpenPanel calls once the panel is visible");
    inst.dispose();
    console.log("PASS 6 auto-open retries until the panel is actually visible");
  }

  // 7. RoutedChanged uses its session argument even while Sessions.Routed is stale;
  //    a panel closed by the user stays closed for the rest of the run.
  {
    const inst = createInstance({ status: status(), routedSession: "" });
    await inst.wait();
    assert(!inst.calls.panel.some((entry) => entry.op === "open"), "nothing should auto-open without a routed session");
    inst.emitRouted({ id: "session-new" }, "");
    await inst.wait();
    assert(inst.calls.panel.some((entry) => entry.op === "open" && entry.sessionId === "session-new"), "RoutedChanged session argument should be used for auto-open");

    const opensBefore = inst.calls.panel.filter((entry) => entry.op === "open" && entry.sessionId === "session-new").length;
    inst.panelStateFor("session-new");
    inst.panel().onClose({ sessionId: "session-new" });
    inst.setRouted("session-other");
    inst.setRouted("session-new");
    await inst.wait();
    const opensAfter = inst.calls.panel.filter((entry) => entry.op === "open" && entry.sessionId === "session-new").length;
    assert.equal(opensAfter, opensBefore, "manually closed panel must not auto-open again in the same run");
    inst.dispose();
    console.log("PASS 7 stale Routed fallback and manual-close suppression");
  }

  console.log("ALL MODEL HEALTH TESTS PASSED");
}

run().catch((error) => {
  console.error("MODEL HEALTH TEST FAILED", error);
  process.exitCode = 1;
});