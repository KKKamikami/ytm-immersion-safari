const STORAGE_PREFIX = 'ytmi_safari_';
const PERMISSIONS_STORAGE_KEY = '__ytmi_granted_origins__';
const CDN_ASSET_BASE = 'https://cdn.jsdelivr.net/gh/naikaku1/YTM_Immersion@main/';

function getGmFn(fnName) {
  try {
    if (fnName === 'GM_getValue' && typeof GM_getValue === 'function') return GM_getValue;
    if (fnName === 'GM_setValue' && typeof GM_setValue === 'function') return GM_setValue;
    if (fnName === 'GM_deleteValue' && typeof GM_deleteValue === 'function') return GM_deleteValue;
    if (fnName === 'GM_listValues' && typeof GM_listValues === 'function') return GM_listValues;
  } catch {
    // Ignore
  }
  try {
    if (typeof globalThis[fnName] === 'function') return globalThis[fnName];
  } catch {
    // Ignore
  }
  const modernName = fnName.replace(/^GM_/, '');
  try {
    if (typeof GM === 'object' && GM !== null && typeof GM[modernName] === 'function') {
      return GM[modernName].bind(GM);
    }
  } catch {
    // Ignore
  }
  try {
    if (
      typeof globalThis.GM === 'object' &&
      globalThis.GM !== null &&
      typeof globalThis.GM[modernName] === 'function'
    ) {
      return globalThis.GM[modernName].bind(globalThis.GM);
    }
  } catch {
    // Ignore
  }
  return null;
}

function createMemoryBackend() {
  const map = new Map();
  return {
    type: 'memory',
    async getAll() {
      return Object.fromEntries(map.entries());
    },
    async get(key) {
      return map.has(key) ? map.get(key) : undefined;
    },
    async set(key, value) {
      map.set(key, value);
    },
    async remove(key) {
      map.delete(key);
    },
  };
}

function createWebStorageBackend(webStorage, areaName) {
  const prefix = `${STORAGE_PREFIX}${areaName}:`;
  return {
    type: areaName === 'session' ? 'sessionStorage' : 'localStorage',
    async getAll() {
      const result = {};
      for (let i = 0; i < webStorage.length; i++) {
        const fullKey = webStorage.key(i);
        if (!fullKey || !fullKey.startsWith(prefix)) continue;
        const shortKey = fullKey.slice(prefix.length);
        try {
          result[shortKey] = JSON.parse(webStorage.getItem(fullKey));
        } catch {
          // Ignore malformed JSON
        }
      }
      return result;
    },
    async get(key) {
      const raw = webStorage.getItem(prefix + key);
      if (raw === null) return undefined;
      try {
        return JSON.parse(raw);
      } catch {
        return undefined;
      }
    },
    async set(key, value) {
      webStorage.setItem(prefix + key, JSON.stringify(value));
    },
    async remove(key) {
      webStorage.removeItem(prefix + key);
    },
  };
}

function createGmBackend(areaName) {
  const gmGet = getGmFn('GM_getValue');
  const gmSet = getGmFn('GM_setValue');
  const gmDelete = getGmFn('GM_deleteValue');
  const gmList = getGmFn('GM_listValues');
  if (!gmGet || !gmSet) return null;

  const prefix = `${STORAGE_PREFIX}${areaName}:`;
  const indexKey = `${STORAGE_PREFIX}${areaName}__keys`;

  const readIndex = async () => {
    try {
      const raw = await gmGet(indexKey, '[]');
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const writeIndex = async (keys) => {
    try {
      await gmSet(indexKey, JSON.stringify(Array.from(new Set(keys))));
    } catch {
      // Ignore
    }
  };

  return {
    type: 'gm',
    async getAll() {
      let keys = [];
      if (gmList) {
        try {
          const allKeys = await gmList();
          if (Array.isArray(allKeys)) {
            keys = allKeys
              .filter((k) => typeof k === 'string' && k.startsWith(prefix))
              .map((k) => k.slice(prefix.length));
          }
        } catch {
          keys = await readIndex();
        }
      } else {
        keys = await readIndex();
      }
      const result = {};
      for (const key of keys) {
        const val = await this.get(key);
        if (val !== undefined) result[key] = val;
      }
      return result;
    },
    async get(key) {
      const raw = await gmGet(prefix + key, undefined);
      if (raw === undefined || raw === null) return undefined;
      if (typeof raw === 'string') {
        try {
          return JSON.parse(raw);
        } catch {
          return raw;
        }
      }
      return raw;
    },
    async set(key, value) {
      await gmSet(prefix + key, JSON.stringify(value));
      if (!gmList) {
        const keys = await readIndex();
        if (!keys.includes(key)) {
          keys.push(key);
          await writeIndex(keys);
        }
      }
    },
    async remove(key) {
      if (gmDelete) {
        await gmDelete(prefix + key);
      } else {
        await gmSet(prefix + key, undefined);
      }
      if (!gmList) {
        const keys = await readIndex();
        const next = keys.filter((k) => k !== key);
        if (next.length !== keys.length) await writeIndex(next);
      }
    },
  };
}

function selectBackend(areaName, customBackend) {
  if (customBackend) return customBackend;
  if (areaName === 'local') {
    const gmBackend = createGmBackend('local');
    if (gmBackend) return gmBackend;
    try {
      if (globalThis.localStorage) {
        const probe = `${STORAGE_PREFIX}__probe__`;
        globalThis.localStorage.setItem(probe, '1');
        globalThis.localStorage.removeItem(probe);
        return createWebStorageBackend(globalThis.localStorage, 'local');
      }
    } catch {
      // Fallback
    }
  } else if (areaName === 'session') {
    try {
      if (globalThis.sessionStorage) {
        const probe = `${STORAGE_PREFIX}__sprobe__`;
        globalThis.sessionStorage.setItem(probe, '1');
        globalThis.sessionStorage.removeItem(probe);
        return createWebStorageBackend(globalThis.sessionStorage, 'session');
      }
    } catch {
      // Fallback
    }
  }
  return createMemoryBackend();
}

function createStorageArea(areaName, { backend: customBackend, onAreaChanged } = {}) {
  const backend = selectBackend(areaName, customBackend);
  const listeners = new Set();

  const emitChanges = (changes) => {
    if (!changes || Object.keys(changes).length === 0) return;
    for (const fn of Array.from(listeners)) {
      try {
        fn(changes, areaName);
      } catch (ex) {
        globalThis.console?.warn?.('[YTMI Safari] storage listener error:', ex);
      }
    }
    onAreaChanged?.(changes, areaName);
  };

  return {
    _backendType: backend.type,
    get(keys, callback) {
      const promise = (async () => {
        if (keys === null || keys === undefined) return await backend.getAll();
        if (typeof keys === 'string') {
          const val = await backend.get(keys);
          return val === undefined ? {} : { [keys]: val };
        }
        if (Array.isArray(keys)) {
          const result = {};
          for (const key of keys) {
            const val = await backend.get(key);
            if (val !== undefined) result[key] = val;
          }
          return result;
        }
        if (typeof keys === 'object') {
          const result = {};
          for (const [key, def] of Object.entries(keys)) {
            const val = await backend.get(key);
            result[key] = val === undefined ? def : val;
          }
          return result;
        }
        return {};
      })();

      if (typeof callback === 'function') {
        promise.then((res) => callback(res));
        return;
      }
      return promise;
    },

    set(items, callback) {
      const promise = (async () => {
        const changes = {};
        for (const [key, newValue] of Object.entries(items || {})) {
          const oldValue = await backend.get(key);
          if (newValue === undefined) {
            await backend.remove(key);
            if (oldValue !== undefined) changes[key] = { oldValue };
          } else {
            await backend.set(key, newValue);
            changes[key] = { oldValue, newValue };
          }
        }
        emitChanges(changes);
      })();

      if (typeof callback === 'function') {
        promise.then(() => callback());
        return;
      }
      return promise;
    },

    remove(keys, callback) {
      const list = Array.isArray(keys) ? keys : [keys];
      const promise = (async () => {
        const changes = {};
        for (const key of list) {
          const oldValue = await backend.get(key);
          await backend.remove(key);
          if (oldValue !== undefined) changes[key] = { oldValue };
        }
        emitChanges(changes);
      })();

      if (typeof callback === 'function') {
        promise.then(() => callback());
        return;
      }
      return promise;
    },

    clear(callback) {
      const promise = (async () => {
        const all = await backend.getAll();
        const changes = {};
        for (const [key, oldValue] of Object.entries(all)) {
          await backend.remove(key);
          changes[key] = { oldValue };
        }
        emitChanges(changes);
      })();

      if (typeof callback === 'function') {
        promise.then(() => callback());
        return;
      }
      return promise;
    },

    onChanged: {
      addListener(fn) {
        if (typeof fn === 'function') listeners.add(fn);
      },
      removeListener(fn) {
        listeners.delete(fn);
      },
      hasListener(fn) {
        return listeners.has(fn);
      },
    },
  };
}

export function createYtmChromeShim({
  version = '3.0.7-safari.1',
  inlinedAssets = {},
  localBackend,
  sessionBackend,
} = {}) {
  const globalStorageListeners = new Set();
  const backgroundMessageListeners = new Set();
  const contentMessageListeners = new Set();
  const installedListeners = new Set();
  const actionClickListeners = new Set();
  const commandListeners = new Set();
  const tabRemovedListeners = new Set();
  const permAddedListeners = new Set();
  const permRemovedListeners = new Set();
  const alarmListeners = new Set();

  let activeMessageRegistrationTarget = 'background';
  const alarmsMap = new Map();

  const notifyGlobalStorageChanged = (changes, areaName) => {
    for (const fn of Array.from(globalStorageListeners)) {
      try {
        fn(changes, areaName);
      } catch (ex) {
        globalThis.console?.warn?.('[YTMI Safari] storage.onChanged listener error:', ex);
      }
    }
  };

  const localArea = createStorageArea('local', {
    backend: localBackend,
    onAreaChanged: notifyGlobalStorageChanged,
  });

  const sessionArea = createStorageArea('session', {
    backend: sessionBackend,
    onAreaChanged: notifyGlobalStorageChanged,
  });

  const getCurrentUrl = () => globalThis.location?.href || 'https://music.youtube.com/';

  const makeSender = () => ({
    id: runtime.id,
    frameId: 0,
    url: getCurrentUrl(),
    tab: { id: 1, windowId: 1, active: true, url: getCurrentUrl() },
  });

  const dispatchToListeners = (listenerSet, message, sender, callback) => {
    const promise = new Promise((resolve) => {
      let responded = false;
      let pendingAsync = false;

      const finish = (response) => {
        if (responded) return;
        responded = true;
        resolve(response);
      };

      for (const listener of Array.from(listenerSet)) {
        try {
          const ret = listener(message, sender, finish);
          if (ret === true) {
            pendingAsync = true;
          } else if (ret && typeof ret.then === 'function') {
            pendingAsync = true;
            ret.then(finish, () => finish(undefined));
          }
          if (responded) break;
        } catch (ex) {
          globalThis.console?.warn?.('[YTMI Safari] message listener error:', ex);
        }
      }

      if (!responded && !pendingAsync) {
        finish(undefined);
      }
    });

    if (typeof callback === 'function') {
      promise.then((res) => callback(res));
      return;
    }
    return promise;
  };

  const readGrantedOrigins = async () => {
    const res = await localArea.get([PERMISSIONS_STORAGE_KEY]);
    const list = res?.[PERMISSIONS_STORAGE_KEY];
    return new Set(Array.isArray(list) ? list : []);
  };

  const writeGrantedOrigins = async (set) => {
    await localArea.set({ [PERMISSIONS_STORAGE_KEY]: Array.from(set) });
  };

  const runtime = {
    id: 'ytm-immersion-safari-userscript',
    lastError: null,
    getManifest() {
      return {
        manifest_version: 3,
        name: 'YTM-Immersion (Safari Userscript)',
        short_name: 'YTM-Immersion',
        version,
      };
    },
    getURL(relPath = '') {
      const normalized = String(relPath).replace(/^\/+/, '');
      if (Object.hasOwn(inlinedAssets, normalized)) {
        return inlinedAssets[normalized];
      }
      if (
        normalized.startsWith('src/assets/fonts/') ||
        normalized.startsWith('src/assets/pronunciation/')
      ) {
        return `${CDN_ASSET_BASE}${normalized}`;
      }
      return `https://music.youtube.com/__ytmi_virtual__/${normalized}`;
    },
    sendMessage(message, callback) {
      return dispatchToListeners(backgroundMessageListeners, message, makeSender(), callback);
    },
    onMessage: {
      addListener(fn) {
        if (typeof fn !== 'function') return;
        if (activeMessageRegistrationTarget === 'background') {
          backgroundMessageListeners.add(fn);
        } else {
          contentMessageListeners.add(fn);
        }
      },
      removeListener(fn) {
        backgroundMessageListeners.delete(fn);
        contentMessageListeners.delete(fn);
      },
      hasListener(fn) {
        return backgroundMessageListeners.has(fn) || contentMessageListeners.has(fn);
      },
    },
    onInstalled: {
      addListener(fn) {
        if (typeof fn === 'function') installedListeners.add(fn);
      },
      removeListener(fn) {
        installedListeners.delete(fn);
      },
    },
    openOptionsPage(callback) {
      dispatchToListeners(
        contentMessageListeners,
        { type: 'YTMI_OPEN_LYRICS_SOURCES' },
        makeSender(),
      );
      if (typeof callback === 'function') callback();
      return Promise.resolve();
    },
  };

  const permissions = {
    contains(details, callback) {
      const origins = Array.isArray(details?.origins) ? details.origins : [];
      const promise = (async () => {
        if (origins.length === 0) return true;
        const granted = await readGrantedOrigins();
        return origins.every((origin) => granted.has(origin));
      })();
      if (typeof callback === 'function') {
        promise.then((ok) => callback(ok));
        return;
      }
      return promise;
    },
    request(details, callback) {
      const origins = Array.isArray(details?.origins) ? details.origins : [];
      const promise = (async () => {
        const granted = await readGrantedOrigins();
        for (const origin of origins) granted.add(origin);
        await writeGrantedOrigins(granted);
        for (const fn of Array.from(permAddedListeners)) {
          try {
            fn({ origins });
          } catch {}
        }
        return true;
      })();
      if (typeof callback === 'function') {
        promise.then((ok) => callback(ok));
        return;
      }
      return promise;
    },
    remove(details, callback) {
      const origins = Array.isArray(details?.origins) ? details.origins : [];
      const promise = (async () => {
        const granted = await readGrantedOrigins();
        for (const origin of origins) granted.delete(origin);
        await writeGrantedOrigins(granted);
        for (const fn of Array.from(permRemovedListeners)) {
          try {
            fn({ origins });
          } catch {}
        }
        return true;
      })();
      if (typeof callback === 'function') {
        promise.then((ok) => callback(ok));
        return;
      }
      return promise;
    },
    onAdded: {
      addListener(fn) {
        if (typeof fn === 'function') permAddedListeners.add(fn);
      },
      removeListener(fn) {
        permAddedListeners.delete(fn);
      },
    },
    onRemoved: {
      addListener(fn) {
        if (typeof fn === 'function') permRemovedListeners.add(fn);
      },
      removeListener(fn) {
        permRemovedListeners.delete(fn);
      },
    },
  };

  const tabs = {
    query(_queryInfo, callback) {
      const list = [{ id: 1, windowId: 1, active: true, url: getCurrentUrl() }];
      if (typeof callback === 'function') {
        callback(list);
        return;
      }
      return Promise.resolve(list);
    },
    sendMessage(_tabId, message, optionsOrCb, maybeCb) {
      const callback = typeof optionsOrCb === 'function' ? optionsOrCb : maybeCb;
      return dispatchToListeners(contentMessageListeners, message, makeSender(), callback);
    },
    update(_tabId, _props, callback) {
      const tab = { id: 1, windowId: 1, active: true, url: getCurrentUrl() };
      if (typeof callback === 'function') {
        callback(tab);
        return;
      }
      return Promise.resolve(tab);
    },
    create(createProps, callback) {
      if (createProps?.url && typeof globalThis.open === 'function') {
        try {
          globalThis.open(createProps.url, '_blank', 'noopener');
        } catch {}
      }
      const tab = { id: 2, windowId: 1, active: true, url: createProps?.url || '' };
      if (typeof callback === 'function') {
        callback(tab);
        return;
      }
      return Promise.resolve(tab);
    },
    onRemoved: {
      addListener(fn) {
        if (typeof fn === 'function') tabRemovedListeners.add(fn);
      },
      removeListener(fn) {
        tabRemovedListeners.delete(fn);
      },
    },
  };

  const alarms = {
    get(name, callback) {
      const entry = alarmsMap.get(name)?.meta || undefined;
      if (typeof callback === 'function') {
        callback(entry);
        return;
      }
      return Promise.resolve(entry);
    },
    create(name, info = {}) {
      alarms.clear(name);
      const delayMs = Math.max(1000, Number(info.delayInMinutes || info.periodInMinutes || 0.5) * 60_000);
      const periodMs = info.periodInMinutes ? Math.max(1000, Number(info.periodInMinutes) * 60_000) : null;
      const meta = { name, scheduledTime: Date.now() + delayMs, periodInMinutes: info.periodInMinutes };
      const fire = () => {
        for (const fn of Array.from(alarmListeners)) {
          try {
            fn(meta);
          } catch {}
        }
        if (periodMs && alarmsMap.has(name)) {
          const nextId = setTimeout(fire, periodMs);
          if (typeof nextId.unref === 'function') nextId.unref();
          alarmsMap.set(name, { timerId: nextId, meta });
        } else {
          alarmsMap.delete(name);
        }
      };
      const timerId = setTimeout(fire, delayMs);
      if (typeof timerId.unref === 'function') timerId.unref();
      alarmsMap.set(name, { timerId, meta });
      return Promise.resolve();
    },
    clear(name, callback) {
      const existing = alarmsMap.get(name);
      if (existing) {
        clearTimeout(existing.timerId);
        alarmsMap.delete(name);
      }
      if (typeof callback === 'function') {
        callback(Boolean(existing));
        return;
      }
      return Promise.resolve(Boolean(existing));
    },
    onAlarm: {
      addListener(fn) {
        if (typeof fn === 'function') alarmListeners.add(fn);
      },
      removeListener(fn) {
        alarmListeners.delete(fn);
      },
    },
  };

  const shim = {
    runtime,
    storage: {
      local: localArea,
      session: sessionArea,
      onChanged: {
        addListener(fn) {
          if (typeof fn === 'function') globalStorageListeners.add(fn);
        },
        removeListener(fn) {
          globalStorageListeners.delete(fn);
        },
      },
    },
    permissions,
    tabs,
    windows: {
      update(_windowId, _props, callback) {
        if (typeof callback === 'function') callback({});
        return Promise.resolve({});
      },
    },
    action: {
      onClicked: {
        addListener(fn) {
          if (typeof fn === 'function') actionClickListeners.add(fn);
        },
      },
    },
    commands: {
      onCommand: {
        addListener(fn) {
          if (typeof fn === 'function') commandListeners.add(fn);
        },
      },
    },
    alarms,
    i18n: {
      getUILanguage() {
        return globalThis.navigator?.language || 'en';
      },
    },
    __ytmiInternal: {
      setMessageTarget(target) {
        activeMessageRegistrationTarget = target;
      },
      triggerInstalled() {
        for (const fn of Array.from(installedListeners)) {
          try {
            fn({ reason: 'install' });
          } catch {}
        }
      },
      toggleImmersion() {
        return dispatchToListeners(
          contentMessageListeners,
          { type: 'YTMI_IMMERSION', action: 'toggle' },
          makeSender(),
        );
      },
    },
  };

  return shim;
}
