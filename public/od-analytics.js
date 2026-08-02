/**
 * OnDemand Analytics SDK — self-hosted Mixpanel-style event tracking.
 *
 * Usage:
 *   <script src="https://YOUR-CRM-DOMAIN/od-analytics.js"></script>
 *   <script>
 *     od.init("https://YOURPROJECT.supabase.co", "SUPABASE_ANON_KEY", { app: "ondemand" });
 *     od.identify("user_123");                       // after login
 *     od.track("Checkout Completed", { plan: "pro" });
 *     od.reset();                                    // on logout
 *   </script>
 *
 * Page views ($pageview) are tracked automatically, including SPA route
 * changes. Events are batched and flushed every few seconds; a beacon
 * flush runs when the tab is hidden or closed so events aren't lost.
 */
(function (global) {
  "use strict";

  var SDK_VERSION = "1.0.0";
  var SESSION_TIMEOUT_MS = 30 * 60 * 1000;
  var FLUSH_INTERVAL_MS = 3000;
  var BATCH_SIZE = 25;
  var MAX_QUEUE = 500;

  var config = null;
  var queue = [];

  function uuid() {
    if (global.crypto && global.crypto.randomUUID) return global.crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = (Math.random() * 16) | 0;
      return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
    });
  }

  function store(key, val) {
    try { global.localStorage.setItem(key, val); } catch (e) { /* private mode */ }
  }
  function read(key) {
    try { return global.localStorage.getItem(key); } catch (e) { return null; }
  }
  function remove(key) {
    try { global.localStorage.removeItem(key); } catch (e) { /* ignore */ }
  }

  function deviceId() {
    var id = read("od_device_id");
    if (!id) {
      id = uuid();
      store("od_device_id", id);
    }
    return id;
  }

  function distinctId() {
    return read("od_distinct_id") || deviceId();
  }

  function sessionId() {
    var now = Date.now();
    var id = read("od_session_id");
    var last = Number(read("od_session_last") || 0);
    if (!id || now - last > SESSION_TIMEOUT_MS) {
      id = uuid();
      store("od_session_id", id);
    }
    store("od_session_last", String(now));
    return id;
  }

  function browserInfo() {
    var ua = global.navigator.userAgent || "";
    var browser = "Other";
    if (/Edg\//.test(ua)) browser = "Edge";
    else if (/OPR\//.test(ua)) browser = "Opera";
    else if (/Chrome\//.test(ua)) browser = "Chrome";
    else if (/Safari\//.test(ua) && /Version\//.test(ua)) browser = "Safari";
    else if (/Firefox\//.test(ua)) browser = "Firefox";
    var os = "Other";
    if (/Windows/.test(ua)) os = "Windows";
    else if (/Android/.test(ua)) os = "Android";
    else if (/iPhone|iPad|iPod/.test(ua)) os = "iOS";
    else if (/Mac OS X/.test(ua)) os = "macOS";
    else if (/Linux/.test(ua)) os = "Linux";
    var device = /Mobi|Android|iPhone|iPad/.test(ua) ? "Mobile" : "Desktop";
    return { $browser: browser, $os: os, $device: device };
  }

  function baseProps() {
    var info = browserInfo();
    info.$url = global.location.href;
    info.$path = global.location.pathname;
    info.$referrer = global.document.referrer || null;
    info.$screen_width = global.screen ? global.screen.width : null;
    info.$screen_height = global.screen ? global.screen.height : null;
    info.$lib = "od-analytics";
    info.$lib_version = SDK_VERSION;
    return info;
  }

  function endpoint() {
    return config.url.replace(/\/+$/, "") + "/rest/v1/analytics_events";
  }

  function flush(useBeacon) {
    if (!config || queue.length === 0) return;
    var batch = queue.splice(0, queue.length);
    var body = JSON.stringify(batch);

    if (useBeacon && global.navigator.sendBeacon) {
      // sendBeacon can't set headers, so the key rides as a query param.
      var ok = global.navigator.sendBeacon(
        endpoint() + "?apikey=" + encodeURIComponent(config.key),
        new Blob([body], { type: "application/json" })
      );
      if (!ok) queue = batch.concat(queue);
      return;
    }

    global.fetch(endpoint(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: config.key,
        Authorization: "Bearer " + config.key,
        Prefer: "return=minimal",
      },
      body: body,
      keepalive: body.length < 60000,
    }).catch(function () {
      queue = batch.concat(queue).slice(0, MAX_QUEUE);
    });
  }

  var od = {
    init: function (url, key, opts) {
      if (config || !url || !key) return;
      opts = opts || {};
      config = {
        url: url,
        key: key,
        app: opts.app || "ondemand",
        trackPageviews: opts.trackPageviews !== false,
      };

      setInterval(function () { flush(false); }, FLUSH_INTERVAL_MS);
      global.document.addEventListener("visibilitychange", function () {
        if (global.document.visibilityState === "hidden") flush(true);
      });
      global.addEventListener("pagehide", function () { flush(true); });

      if (config.trackPageviews) {
        od.track("$pageview");
        var push = global.history.pushState;
        global.history.pushState = function () {
          var r = push.apply(this, arguments);
          od.track("$pageview");
          return r;
        };
        global.addEventListener("popstate", function () { od.track("$pageview"); });
      }
    },

    track: function (name, props) {
      if (!config || !name) return;
      var properties = baseProps();
      if (props) {
        for (var k in props) {
          if (Object.prototype.hasOwnProperty.call(props, k)) properties[k] = props[k];
        }
      }
      queue.push({
        app_id: config.app,
        event_name: String(name).slice(0, 200),
        distinct_id: distinctId(),
        device_id: deviceId(),
        session_id: sessionId(),
        properties: properties,
        client_ts: new Date().toISOString(),
      });
      if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE);
      if (queue.length >= BATCH_SIZE) flush(false);
    },

    identify: function (id, props) {
      if (!id) return;
      var anon = deviceId();
      store("od_distinct_id", String(id));
      var merged = { $anon_id: anon };
      if (props) {
        for (var k in props) {
          if (Object.prototype.hasOwnProperty.call(props, k)) merged[k] = props[k];
        }
      }
      od.track("$identify", merged);
    },

    reset: function () {
      flush(false);
      remove("od_distinct_id");
      remove("od_session_id");
      remove("od_session_last");
    },
  };

  global.od = od;
})(typeof window !== "undefined" ? window : this);
