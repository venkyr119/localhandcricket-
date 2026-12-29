(function () {
  const CACHE_PREFIX = "lhc_cache_v1:";
  const WAKEUP_BANNER_DELAY_MS = 2500;
  const GET_RETRY_DELAYS_MS = [3000, 5000, 8000];
  const REQUEST_TIMEOUT_MS = 12000;
  const HEALTH_POLL_INTERVAL_MS = 4000;
  const IDB_NAME = "lhc_offline_queue";
  const IDB_STORE = "actions";
  const RETRYABLE_STATUSES = new Set([502, 503, 504]);
  const QUEUEABLE_POST_RE = /^\/api\/(?:rooms|team-rooms)\/[^/]+\/game\/[a-z-]+$/i;

  let bannerEl = null;
  let bannerTextEl = null;
  let slowRequestCount = 0;
  let isFlushing = false;
  let healthPollTimer = null;
  let dbPromise = null;
  let memoryFallbackQueue = [];
  let onQueueItemSuccess = null;
  let apiBaseUrl = "";
  let queueCount = 0;
  let wakeupBannerForced = false;

  const DEFAULT_WAKEUP_TEXT = "Waking up live server... showing last saved data.";

  function ensureBannerElements() {
    if (!bannerEl) bannerEl = document.getElementById("wakeup-banner");
    if (!bannerTextEl) bannerTextEl = document.getElementById("wakeup-banner-text");
  }

  function updateBanner(customText) {
    ensureBannerElements();
    if (!bannerEl) return;
    const shouldShow = slowRequestCount > 0 || wakeupBannerForced || queueCount > 0;
    bannerEl.hidden = !shouldShow;
    if (!shouldShow || !bannerTextEl) return;
    if (customText) {
      bannerTextEl.textContent = customText;
    } else if (queueCount > 0) {
      bannerTextEl.textContent = `${DEFAULT_WAKEUP_TEXT} (${queueCount} action${queueCount === 1 ? "" : "s"} queued)`;
    } else {
      bannerTextEl.textContent = DEFAULT_WAKEUP_TEXT;
    }
  }

  function stripInlineAvatars(value) {
    if (Array.isArray(value)) return value.map(stripInlineAvatars);
    if (value && typeof value === "object") {
      const out = {};
      for (const [k, v] of Object.entries(value)) {
        if ((k === "avatarUrl" || k === "fromUserAvatarUrl" || k === "toUserAvatarUrl" || k === "userAvatarUrl" || k === "activeBatterAvatarUrl" || k === "activeBowlerAvatarUrl" || k === "pendingBowlerAvatarUrl") && typeof v === "string" && v.startsWith("data:")) {
          out[k] = null;
        } else {
          out[k] = stripInlineAvatars(v);
        }
      }
      return out;
    }
    return value;
  }

  function cacheGet(key) {
    try {
      const raw = window.localStorage.getItem(CACHE_PREFIX + key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && Object.prototype.hasOwnProperty.call(parsed, "data") ? parsed.data : null;
    } catch {
      return null;
    }
  }

  function cacheSet(key, data) {
    const payload = JSON.stringify({ ts: Date.now(), data });
    try {
      window.localStorage.setItem(CACHE_PREFIX + key, payload);
    } catch {
      // Retry without heavy base64 avatar strings if localStorage quota is tight
      try {
        window.localStorage.setItem(
          CACHE_PREFIX + key,
          JSON.stringify({ ts: Date.now(), data: stripInlineAvatars(data) })
        );
      } catch {
        // Ignore storage failures in private mode or full quota
      }
    }
  }

  function cacheRemove(key) {
    try {
      window.localStorage.removeItem(CACHE_PREFIX + key);
    } catch {
      // Ignore
    }
  }

  function clearUserCache() {
    cacheRemove("me");
  }

  function openDb() {
    if (dbPromise) return dbPromise;
    if (typeof window.indexedDB === "undefined") {
      return Promise.resolve(null);
    }
    dbPromise = new Promise((resolve) => {
      try {
        const req = window.indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE, { keyPath: "id", autoIncrement: true });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return dbPromise;
  }

  async function refreshQueueCount() {
    const items = await getAllQueued();
    queueCount = items.length;
    updateBanner();
    return queueCount;
  }

  async function enqueueAction(entry) {
    const record = {
      url: entry.url,
      method: entry.method || "POST",
      body: entry.body !== undefined ? entry.body : null,
      createdAt: Date.now(),
    };
    const db = await openDb();
    if (!db) {
      record.id = Date.now() + Math.random();
      memoryFallbackQueue.push(record);
      queueCount = memoryFallbackQueue.length;
      updateBanner();
      startHealthPoll();
      return record;
    }
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, "readwrite");
        const store = tx.objectStore(IDB_STORE);
        const req = store.add(record);
        req.onsuccess = () => {
          record.id = req.result;
          refreshQueueCount().catch(() => {});
          startHealthPoll();
          resolve(record);
        };
        req.onerror = () => {
          memoryFallbackQueue.push(record);
          queueCount = memoryFallbackQueue.length;
          updateBanner();
          startHealthPoll();
          resolve(record);
        };
      } catch {
        memoryFallbackQueue.push(record);
        queueCount = memoryFallbackQueue.length;
        updateBanner();
        startHealthPoll();
        resolve(record);
      }
    });
  }

  async function getAllQueued() {
    const db = await openDb();
    if (!db) return [...memoryFallbackQueue];
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, "readonly");
        const req = tx.objectStore(IDB_STORE).getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => resolve([...memoryFallbackQueue]);
      } catch {
        resolve([...memoryFallbackQueue]);
      }
    });
  }

  async function deleteQueued(id) {
    const db = await openDb();
    if (!db) {
      memoryFallbackQueue = memoryFallbackQueue.filter((item) => item.id !== id);
      queueCount = memoryFallbackQueue.length;
      updateBanner();
      return;
    }
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  function isNetworkOrWakeError(err) {
    if (!err) return false;
    if (err.status && RETRYABLE_STATUSES.has(err.status)) return true;
    if (err.name === "AbortError") return true;
    if (!err.status && (err instanceof TypeError || /failed to fetch|network/i.test(String(err.message)))) {
      return true;
    }
    return false;
  }

  function isQueueableRequest(url, method) {
    if (method !== "POST") return false;
    const pathname = url.replace(/^https?:\/\/[^/]+/i, "").split("?")[0];
    return QUEUEABLE_POST_RE.test(pathname);
  }

  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  async function singleFetch(targetUrl, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const response = await fetch(targetUrl, {
        credentials: apiBaseUrl ? "include" : "same-origin",
        headers: {
          "Content-Type": "application/json",
          "ngrok-skip-browser-warning": "true",
          ...(options.headers || {}),
        },
        ...options,
        signal: options.signal || (controller ? controller.signal : undefined),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const err = new Error(data.error || "Something went wrong. Please try again.");
        err.status = response.status;
        err.data = data;
        throw err;
      }
      return data;
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  async function probeHealth() {
    const healthUrl = `${apiBaseUrl}/health`;
    try {
      await singleFetch(healthUrl, { method: "GET", headers: { "ngrok-skip-browser-warning": "true" } }, 6000);
      return true;
    } catch {
      return false;
    }
  }

  function stopHealthPoll() {
    if (healthPollTimer) {
      clearInterval(healthPollTimer);
      healthPollTimer = null;
    }
  }

  function startHealthPoll() {
    if (healthPollTimer) return;
    healthPollTimer = setInterval(async () => {
      if (queueCount === 0 && !wakeupBannerForced) {
        stopHealthPoll();
        return;
      }
      const healthy = await probeHealth();
      if (healthy) {
        stopHealthPoll();
        await flushQueue();
      }
    }, HEALTH_POLL_INTERVAL_MS);
  }

  async function flushQueue() {
    if (isFlushing) return;
    isFlushing = true;
    try {
      const items = await getAllQueued();
      queueCount = items.length;
      updateBanner();
      for (const item of items) {
        const targetUrl = /^https?:\/\//i.test(item.url) ? item.url : `${apiBaseUrl}${item.url}`;
        try {
          const data = await singleFetch(targetUrl, {
            method: item.method || "POST",
            body: item.body !== null ? item.body : undefined,
          });
          await deleteQueued(item.id);
          if (typeof onQueueItemSuccess === "function") {
            try {
              onQueueItemSuccess(item.url, data);
            } catch {
              // Keep draining remaining queued actions
            }
          }
        } catch (err) {
          if (isNetworkOrWakeError(err)) {
            // Backend still waking or offline — preserve remaining queue in exact FIFO order
            startHealthPoll();
            break;
          }
          // Permanent 4xx (e.g. ball already resolved) — drop stale item so queue never blocks
          await deleteQueued(item.id);
        }
      }
      const remaining = await getAllQueued();
      queueCount = remaining.length;
      if (queueCount === 0) {
        wakeupBannerForced = false;
        stopHealthPoll();
      }
      updateBanner();
    } finally {
      isFlushing = false;
    }
  }

  const LIVE_GAME_RE = /^\/api\/(?:rooms|team-rooms)\/[^/]+(?:\/game\/[a-z-]+)?(?:\?.*)?$/i;

  function isLiveGameplayRequest(url) {
    const pathname = url.replace(/^https?:\/\/[^/]+/i, "");
    return LIVE_GAME_RE.test(pathname);
  }

  async function request(url, options = {}) {
    const method = (options.method || "GET").toUpperCase();
    const targetUrl = /^https?:\/\//i.test(url) ? url : `${apiBaseUrl}${url}`;
    const isLive = isLiveGameplayRequest(url);
    const canRetryGet = method === "GET" && !options.noRetry && !isLive;
    const canQueuePost = isQueueableRequest(url, method) && !options.noQueue;
    const timeoutMs = isLive ? 5000 : REQUEST_TIMEOUT_MS;

    let markedSlow = false;
    const slowTimer = setTimeout(() => {
      markedSlow = true;
      slowRequestCount += 1;
      updateBanner();
    }, WAKEUP_BANNER_DELAY_MS);

    try {
      let lastErr = null;
      const maxAttempts = canRetryGet ? GET_RETRY_DELAYS_MS.length + 1 : isLive ? 2 : 1;

      for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        try {
          const data = await singleFetch(targetUrl, options, timeoutMs);
          // Backend is awake — flush any pending offline scoring actions in background
          if (queueCount > 0 && !isFlushing) {
            flushQueue().catch(() => {});
          }
          if (wakeupBannerForced && queueCount === 0) {
            wakeupBannerForced = false;
          }
          return data;
        } catch (err) {
          lastErr = err;
          if (!isNetworkOrWakeError(err)) {
            throw err;
          }
          // Fast 250ms retry for live gameplay requests so player picks land immediately
          if (isLive && attempt < maxAttempts - 1) {
            await sleep(250);
            continue;
          }
          if (canRetryGet && attempt < GET_RETRY_DELAYS_MS.length) {
            if (!markedSlow) {
              markedSlow = true;
              slowRequestCount += 1;
            }
            wakeupBannerForced = true;
            updateBanner();
            await sleep(GET_RETRY_DELAYS_MS[attempt]);
            continue;
          }
          if (canQueuePost) {
            await enqueueAction({ url, method, body: options.body });
            wakeupBannerForced = true;
            updateBanner();
            return { queued: true, offline: true };
          }
          throw err;
        }
      }
      throw lastErr;
    } finally {
      clearTimeout(slowTimer);
      if (markedSlow) {
        slowRequestCount = Math.max(0, slowRequestCount - 1);
      }
      updateBanner();
    }
  }

  function init(config = {}) {
    apiBaseUrl = (config.apiBaseUrl || "").replace(/\/+$/, "");
    onQueueItemSuccess = typeof config.onQueueItemSuccess === "function" ? config.onQueueItemSuccess : null;
    ensureBannerElements();
    refreshQueueCount()
      .then((count) => {
        if (count > 0) startHealthPoll();
      })
      .catch(() => {});
    window.addEventListener("online", () => {
      flushQueue().catch(() => {});
    });
  }

  window.AppResilience = {
    init,
    request,
    flushQueue,
    getPendingCount: () => queueCount,
    cacheGet,
    cacheSet,
    cacheRemove,
    clearUserCache,
    probeHealth,
  };
})();
