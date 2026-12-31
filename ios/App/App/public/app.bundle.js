var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// node_modules/@capacitor/core/dist/index.js
var ExceptionCode, CapacitorException, getPlatformId, createCapacitor, initCapacitorGlobal, Capacitor, registerPlugin, WebPlugin, encode2, decode2, CapacitorCookiesPluginWeb, CapacitorCookies, readBlobAsBase64, normalizeHttpHeaders, buildUrlParams, buildRequestInit, CapacitorHttpPluginWeb, CapacitorHttp, SystemBarsStyle, SystemBarType, SystemBarsPluginWeb, SystemBars;
var init_dist = __esm({
  "node_modules/@capacitor/core/dist/index.js"() {
    (function(ExceptionCode2) {
      ExceptionCode2["Unimplemented"] = "UNIMPLEMENTED";
      ExceptionCode2["Unavailable"] = "UNAVAILABLE";
    })(ExceptionCode || (ExceptionCode = {}));
    CapacitorException = class extends Error {
      constructor(message, code, data) {
        super(message);
        this.message = message;
        this.code = code;
        this.data = data;
      }
    };
    getPlatformId = (win) => {
      var _a, _b;
      if (win === null || win === void 0 ? void 0 : win.androidBridge) {
        return "android";
      } else if ((_b = (_a = win === null || win === void 0 ? void 0 : win.webkit) === null || _a === void 0 ? void 0 : _a.messageHandlers) === null || _b === void 0 ? void 0 : _b.bridge) {
        return "ios";
      } else {
        return "web";
      }
    };
    createCapacitor = (win) => {
      const capCustomPlatform = win.CapacitorCustomPlatform || null;
      const cap = win.Capacitor || {};
      const Plugins = cap.Plugins = cap.Plugins || {};
      const getPlatform = () => {
        return capCustomPlatform !== null ? capCustomPlatform.name : getPlatformId(win);
      };
      const isNativePlatform2 = () => getPlatform() !== "web";
      const isPluginAvailable = (pluginName) => {
        const plugin = registeredPlugins.get(pluginName);
        if (plugin === null || plugin === void 0 ? void 0 : plugin.platforms.has(getPlatform())) {
          return true;
        }
        if (getPluginHeader(pluginName)) {
          return true;
        }
        return false;
      };
      const getPluginHeader = (pluginName) => {
        var _a;
        return (_a = cap.PluginHeaders) === null || _a === void 0 ? void 0 : _a.find((h) => h.name === pluginName);
      };
      const handleError = (err) => win.console.error(err);
      const registeredPlugins = /* @__PURE__ */ new Map();
      const registerPlugin2 = (pluginName, jsImplementations = {}) => {
        const registeredPlugin = registeredPlugins.get(pluginName);
        if (registeredPlugin) {
          console.warn(`Capacitor plugin "${pluginName}" already registered. Cannot register plugins twice.`);
          return registeredPlugin.proxy;
        }
        const platform = getPlatform();
        const pluginHeader = getPluginHeader(pluginName);
        let jsImplementation;
        const loadPluginImplementation = async () => {
          if (!jsImplementation && platform in jsImplementations) {
            jsImplementation = typeof jsImplementations[platform] === "function" ? jsImplementation = await jsImplementations[platform]() : jsImplementation = jsImplementations[platform];
          } else if (capCustomPlatform !== null && !jsImplementation && "web" in jsImplementations) {
            jsImplementation = typeof jsImplementations["web"] === "function" ? jsImplementation = await jsImplementations["web"]() : jsImplementation = jsImplementations["web"];
          }
          return jsImplementation;
        };
        const createPluginMethod = (impl, prop) => {
          var _a, _b;
          if (pluginHeader) {
            const methodHeader = pluginHeader === null || pluginHeader === void 0 ? void 0 : pluginHeader.methods.find((m) => prop === m.name);
            if (methodHeader) {
              if (methodHeader.rtype === "promise") {
                return (options) => cap.nativePromise(pluginName, prop.toString(), options);
              } else {
                return (options, callback) => cap.nativeCallback(pluginName, prop.toString(), options, callback);
              }
            } else if (impl) {
              return (_a = impl[prop]) === null || _a === void 0 ? void 0 : _a.bind(impl);
            }
          } else if (impl) {
            return (_b = impl[prop]) === null || _b === void 0 ? void 0 : _b.bind(impl);
          } else {
            throw new CapacitorException(`"${pluginName}" plugin is not implemented on ${platform}`, ExceptionCode.Unimplemented);
          }
        };
        const createPluginMethodWrapper = (prop) => {
          let remove;
          const wrapper = (...args) => {
            const p = loadPluginImplementation().then((impl) => {
              const fn = createPluginMethod(impl, prop);
              if (fn) {
                const p2 = fn(...args);
                remove = p2 === null || p2 === void 0 ? void 0 : p2.remove;
                return p2;
              } else {
                throw new CapacitorException(`"${pluginName}.${prop}()" is not implemented on ${platform}`, ExceptionCode.Unimplemented);
              }
            });
            if (prop === "addListener") {
              p.remove = async () => remove();
            }
            return p;
          };
          wrapper.toString = () => `${prop.toString()}() { [capacitor code] }`;
          Object.defineProperty(wrapper, "name", {
            value: prop,
            writable: false,
            configurable: false
          });
          return wrapper;
        };
        const addListener = createPluginMethodWrapper("addListener");
        const removeListener = createPluginMethodWrapper("removeListener");
        const addListenerNative = (eventName, callback) => {
          const call = addListener({ eventName }, callback);
          const remove = async () => {
            const callbackId = await call;
            removeListener({
              eventName,
              callbackId
            }, callback);
          };
          const p = new Promise((resolve) => call.then(() => resolve({ remove })));
          p.remove = async () => {
            console.warn(`Using addListener() without 'await' is deprecated.`);
            await remove();
          };
          return p;
        };
        const proxy = new Proxy({}, {
          get(_, prop) {
            switch (prop) {
              // https://github.com/facebook/react/issues/20030
              case "$$typeof":
                return void 0;
              case "toJSON":
                return () => ({});
              case "addListener":
                return pluginHeader ? addListenerNative : addListener;
              case "removeListener":
                return removeListener;
              default:
                return createPluginMethodWrapper(prop);
            }
          }
        });
        Plugins[pluginName] = proxy;
        registeredPlugins.set(pluginName, {
          name: pluginName,
          proxy,
          platforms: /* @__PURE__ */ new Set([...Object.keys(jsImplementations), ...pluginHeader ? [platform] : []])
        });
        return proxy;
      };
      if (!cap.convertFileSrc) {
        cap.convertFileSrc = (filePath) => filePath;
      }
      cap.getPlatform = getPlatform;
      cap.handleError = handleError;
      cap.isNativePlatform = isNativePlatform2;
      cap.isPluginAvailable = isPluginAvailable;
      cap.registerPlugin = registerPlugin2;
      cap.Exception = CapacitorException;
      cap.DEBUG = !!cap.DEBUG;
      cap.isLoggingEnabled = !!cap.isLoggingEnabled;
      return cap;
    };
    initCapacitorGlobal = (win) => win.Capacitor = createCapacitor(win);
    Capacitor = /* @__PURE__ */ initCapacitorGlobal(typeof globalThis !== "undefined" ? globalThis : typeof self !== "undefined" ? self : typeof window !== "undefined" ? window : typeof global !== "undefined" ? global : {});
    registerPlugin = Capacitor.registerPlugin;
    WebPlugin = class {
      constructor() {
        this.listeners = {};
        this.retainedEventArguments = {};
        this.windowListeners = {};
      }
      addListener(eventName, listenerFunc) {
        let firstListener = false;
        const listeners = this.listeners[eventName];
        if (!listeners) {
          this.listeners[eventName] = [];
          firstListener = true;
        }
        this.listeners[eventName].push(listenerFunc);
        const windowListener = this.windowListeners[eventName];
        if (windowListener && !windowListener.registered) {
          this.addWindowListener(windowListener);
        }
        if (firstListener) {
          this.sendRetainedArgumentsForEvent(eventName);
        }
        const remove = async () => this.removeListener(eventName, listenerFunc);
        const p = Promise.resolve({ remove });
        return p;
      }
      async removeAllListeners() {
        this.listeners = {};
        for (const listener in this.windowListeners) {
          this.removeWindowListener(this.windowListeners[listener]);
        }
        this.windowListeners = {};
      }
      notifyListeners(eventName, data, retainUntilConsumed) {
        const listeners = this.listeners[eventName];
        if (!listeners) {
          if (retainUntilConsumed) {
            let args = this.retainedEventArguments[eventName];
            if (!args) {
              args = [];
            }
            args.push(data);
            this.retainedEventArguments[eventName] = args;
          }
          return;
        }
        listeners.forEach((listener) => listener(data));
      }
      hasListeners(eventName) {
        var _a;
        return !!((_a = this.listeners[eventName]) === null || _a === void 0 ? void 0 : _a.length);
      }
      registerWindowListener(windowEventName, pluginEventName) {
        this.windowListeners[pluginEventName] = {
          registered: false,
          windowEventName,
          pluginEventName,
          handler: (event) => {
            this.notifyListeners(pluginEventName, event);
          }
        };
      }
      unimplemented(msg = "not implemented") {
        return new Capacitor.Exception(msg, ExceptionCode.Unimplemented);
      }
      unavailable(msg = "not available") {
        return new Capacitor.Exception(msg, ExceptionCode.Unavailable);
      }
      async removeListener(eventName, listenerFunc) {
        const listeners = this.listeners[eventName];
        if (!listeners) {
          return;
        }
        const index = listeners.indexOf(listenerFunc);
        this.listeners[eventName].splice(index, 1);
        if (!this.listeners[eventName].length) {
          this.removeWindowListener(this.windowListeners[eventName]);
        }
      }
      addWindowListener(handle) {
        window.addEventListener(handle.windowEventName, handle.handler);
        handle.registered = true;
      }
      removeWindowListener(handle) {
        if (!handle) {
          return;
        }
        window.removeEventListener(handle.windowEventName, handle.handler);
        handle.registered = false;
      }
      sendRetainedArgumentsForEvent(eventName) {
        const args = this.retainedEventArguments[eventName];
        if (!args) {
          return;
        }
        delete this.retainedEventArguments[eventName];
        args.forEach((arg) => {
          this.notifyListeners(eventName, arg);
        });
      }
    };
    encode2 = (str) => encodeURIComponent(str).replace(/%(2[346B]|5E|60|7C)/g, decodeURIComponent).replace(/[()]/g, escape);
    decode2 = (str) => str.replace(/(%[\dA-F]{2})+/gi, decodeURIComponent);
    CapacitorCookiesPluginWeb = class extends WebPlugin {
      async getCookies() {
        const cookies = document.cookie;
        const cookieMap = {};
        cookies.split(";").forEach((cookie) => {
          if (cookie.length <= 0)
            return;
          let [key, value] = cookie.replace(/=/, "CAP_COOKIE").split("CAP_COOKIE");
          key = decode2(key).trim();
          value = decode2(value).trim();
          cookieMap[key] = value;
        });
        return cookieMap;
      }
      async setCookie(options) {
        try {
          const encodedKey = encode2(options.key);
          const encodedValue = encode2(options.value);
          const expires = options.expires ? `; expires=${options.expires.replace("expires=", "")}` : "";
          const path = (options.path || "/").replace("path=", "");
          const domain = options.url != null && options.url.length > 0 ? `domain=${options.url}` : "";
          document.cookie = `${encodedKey}=${encodedValue || ""}${expires}; path=${path}; ${domain};`;
        } catch (error) {
          return Promise.reject(error);
        }
      }
      async deleteCookie(options) {
        try {
          document.cookie = `${options.key}=; Max-Age=0`;
        } catch (error) {
          return Promise.reject(error);
        }
      }
      async clearCookies() {
        try {
          const cookies = document.cookie.split(";") || [];
          for (const cookie of cookies) {
            document.cookie = cookie.replace(/^ +/, "").replace(/=.*/, `=;expires=${(/* @__PURE__ */ new Date()).toUTCString()};path=/`);
          }
        } catch (error) {
          return Promise.reject(error);
        }
      }
      async clearAllCookies() {
        try {
          await this.clearCookies();
        } catch (error) {
          return Promise.reject(error);
        }
      }
    };
    CapacitorCookies = registerPlugin("CapacitorCookies", {
      web: () => new CapacitorCookiesPluginWeb()
    });
    readBlobAsBase64 = async (blob) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const base64String = reader.result;
        resolve(base64String.indexOf(",") >= 0 ? base64String.split(",")[1] : base64String);
      };
      reader.onerror = (error) => reject(error);
      reader.readAsDataURL(blob);
    });
    normalizeHttpHeaders = (headers = {}) => {
      const originalKeys = Object.keys(headers);
      const loweredKeys = Object.keys(headers).map((k) => k.toLocaleLowerCase());
      const normalized = loweredKeys.reduce((acc, key, index) => {
        acc[key] = headers[originalKeys[index]];
        return acc;
      }, {});
      return normalized;
    };
    buildUrlParams = (params, shouldEncode = true) => {
      if (!params)
        return null;
      const output = Object.entries(params).reduce((accumulator, entry) => {
        const [key, value] = entry;
        let encodedValue;
        let item;
        if (Array.isArray(value)) {
          item = "";
          value.forEach((str) => {
            encodedValue = shouldEncode ? encodeURIComponent(str) : str;
            item += `${key}=${encodedValue}&`;
          });
          item.slice(0, -1);
        } else {
          encodedValue = shouldEncode ? encodeURIComponent(value) : value;
          item = `${key}=${encodedValue}`;
        }
        return `${accumulator}&${item}`;
      }, "");
      return output.substr(1);
    };
    buildRequestInit = (options, extra = {}) => {
      const output = Object.assign({ method: options.method || "GET", headers: options.headers }, extra);
      const headers = normalizeHttpHeaders(options.headers);
      const type = headers["content-type"] || "";
      if (typeof options.data === "string") {
        output.body = options.data;
      } else if (type.includes("application/x-www-form-urlencoded")) {
        const params = new URLSearchParams();
        for (const [key, value] of Object.entries(options.data || {})) {
          params.set(key, value);
        }
        output.body = params.toString();
      } else if (type.includes("multipart/form-data") || options.data instanceof FormData) {
        const form = new FormData();
        if (options.data instanceof FormData) {
          options.data.forEach((value, key) => {
            form.append(key, value);
          });
        } else {
          for (const key of Object.keys(options.data)) {
            form.append(key, options.data[key]);
          }
        }
        output.body = form;
        const headers2 = new Headers(output.headers);
        headers2.delete("content-type");
        output.headers = headers2;
      } else if (type.includes("application/json") || typeof options.data === "object") {
        output.body = JSON.stringify(options.data);
      }
      return output;
    };
    CapacitorHttpPluginWeb = class extends WebPlugin {
      /**
       * Perform an Http request given a set of options
       * @param options Options to build the HTTP request
       */
      async request(options) {
        const requestInit = buildRequestInit(options, options.webFetchExtra);
        const urlParams = buildUrlParams(options.params, options.shouldEncodeUrlParams);
        const url = urlParams ? `${options.url}?${urlParams}` : options.url;
        const response = await fetch(url, requestInit);
        const contentType = response.headers.get("content-type") || "";
        let { responseType = "text" } = response.ok ? options : {};
        if (contentType.includes("application/json")) {
          responseType = "json";
        }
        let data;
        let blob;
        switch (responseType) {
          case "arraybuffer":
          case "blob":
            blob = await response.blob();
            data = await readBlobAsBase64(blob);
            break;
          case "json":
            data = await response.json();
            break;
          case "document":
          case "text":
          default:
            data = await response.text();
        }
        const headers = {};
        response.headers.forEach((value, key) => {
          headers[key] = value;
        });
        return {
          data,
          headers,
          status: response.status,
          url: response.url
        };
      }
      /**
       * Perform an Http GET request given a set of options
       * @param options Options to build the HTTP request
       */
      async get(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "GET" }));
      }
      /**
       * Perform an Http POST request given a set of options
       * @param options Options to build the HTTP request
       */
      async post(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "POST" }));
      }
      /**
       * Perform an Http PUT request given a set of options
       * @param options Options to build the HTTP request
       */
      async put(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "PUT" }));
      }
      /**
       * Perform an Http PATCH request given a set of options
       * @param options Options to build the HTTP request
       */
      async patch(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "PATCH" }));
      }
      /**
       * Perform an Http DELETE request given a set of options
       * @param options Options to build the HTTP request
       */
      async delete(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "DELETE" }));
      }
    };
    CapacitorHttp = registerPlugin("CapacitorHttp", {
      web: () => new CapacitorHttpPluginWeb()
    });
    (function(SystemBarsStyle2) {
      SystemBarsStyle2["Dark"] = "DARK";
      SystemBarsStyle2["Light"] = "LIGHT";
      SystemBarsStyle2["Default"] = "DEFAULT";
    })(SystemBarsStyle || (SystemBarsStyle = {}));
    (function(SystemBarType2) {
      SystemBarType2["StatusBar"] = "StatusBar";
      SystemBarType2["NavigationBar"] = "NavigationBar";
    })(SystemBarType || (SystemBarType = {}));
    SystemBarsPluginWeb = class extends WebPlugin {
      async setStyle() {
        this.unavailable("not available for web");
      }
      async setAnimation() {
        this.unavailable("not available for web");
      }
      async show() {
        this.unavailable("not available for web");
      }
      async hide() {
        this.unavailable("not available for web");
      }
    };
    SystemBars = registerPlugin("SystemBars", {
      web: () => new SystemBarsPluginWeb()
    });
  }
});

// node_modules/@capacitor/local-notifications/dist/esm/web.js
var web_exports = {};
__export(web_exports, {
  LocalNotificationsWeb: () => LocalNotificationsWeb
});
var LocalNotificationsWeb;
var init_web = __esm({
  "node_modules/@capacitor/local-notifications/dist/esm/web.js"() {
    init_dist();
    LocalNotificationsWeb = class extends WebPlugin {
      constructor() {
        super(...arguments);
        this.pending = [];
        this.deliveredNotifications = [];
        this.hasNotificationSupport = () => {
          if (!("Notification" in window) || !Notification.requestPermission) {
            return false;
          }
          if (Notification.permission !== "granted") {
            try {
              new Notification("");
            } catch (e) {
              if (e instanceof Error && e.name === "TypeError") {
                return false;
              }
            }
          }
          return true;
        };
      }
      async getDeliveredNotifications() {
        const deliveredSchemas = [];
        for (const notification of this.deliveredNotifications) {
          const deliveredSchema = {
            title: notification.title,
            id: parseInt(notification.tag),
            body: notification.body
          };
          deliveredSchemas.push(deliveredSchema);
        }
        return {
          notifications: deliveredSchemas
        };
      }
      async removeDeliveredNotifications(delivered) {
        for (const toRemove of delivered.notifications) {
          const found = this.deliveredNotifications.find((n) => n.tag === String(toRemove.id));
          found === null || found === void 0 ? void 0 : found.close();
          this.deliveredNotifications = this.deliveredNotifications.filter(() => !found);
        }
      }
      async removeDeliveredNotificationsById(options) {
        for (const id of options.ids) {
          const found = this.deliveredNotifications.find((n) => n.tag === String(id));
          found === null || found === void 0 ? void 0 : found.close();
          this.deliveredNotifications = this.deliveredNotifications.filter((n) => n !== found);
        }
      }
      async removeAllDeliveredNotifications() {
        for (const notification of this.deliveredNotifications) {
          notification.close();
        }
        this.deliveredNotifications = [];
      }
      async getByIds(options) {
        const ids = options.ids.map((id) => String(id));
        const scheduled = this.pending.filter((n) => ids.includes(String(n.id)));
        const delivered = this.deliveredNotifications.filter((n) => ids.includes(n.tag)).map((n) => this.deliveredToSchema(n));
        return { notifications: [...scheduled, ...delivered] };
      }
      async getAll(options) {
        const scheduled = [...this.pending];
        const delivered = this.deliveredNotifications.map((n) => this.deliveredToSchema(n));
        if ((options === null || options === void 0 ? void 0 : options.state) === "SCHEDULED") {
          return { notifications: scheduled };
        }
        if ((options === null || options === void 0 ? void 0 : options.state) === "TRIGGERED") {
          return { notifications: delivered };
        }
        return { notifications: [...scheduled, ...delivered] };
      }
      deliveredToSchema(notification) {
        return {
          title: notification.title,
          id: parseInt(notification.tag),
          body: notification.body
        };
      }
      async createChannel() {
        throw this.unimplemented("Not implemented on web.");
      }
      async deleteChannel() {
        throw this.unimplemented("Not implemented on web.");
      }
      async listChannels() {
        throw this.unimplemented("Not implemented on web.");
      }
      async schedule(options) {
        if (!this.hasNotificationSupport()) {
          throw this.unavailable("Notifications not supported in this browser.");
        }
        for (const notification of options.notifications) {
          this.sendNotification(notification);
        }
        return {
          notifications: options.notifications.map((notification) => ({
            id: notification.id
          }))
        };
      }
      async update(options) {
        if (!this.hasNotificationSupport()) {
          throw this.unavailable("Notifications not supported in this browser.");
        }
        const updated = [];
        for (const notification of options.notifications) {
          const index = this.pending.findIndex((n) => n.id === notification.id);
          if (index === -1) {
            continue;
          }
          this.pending.splice(index, 1);
          this.sendNotification(notification);
          updated.push(notification);
        }
        return {
          notifications: updated.map((notification) => ({ id: notification.id }))
        };
      }
      async getPending() {
        return {
          notifications: this.pending
        };
      }
      async cancelAll() {
        this.pending = [];
      }
      async registerActionTypes() {
        throw this.unimplemented("Not implemented on web.");
      }
      async cancel(pending) {
        this.pending = this.pending.filter((notification) => !pending.notifications.find((n) => n.id === notification.id));
      }
      async areEnabled() {
        const { display } = await this.checkPermissions();
        return {
          value: display === "granted"
        };
      }
      async changeExactNotificationSetting() {
        throw this.unimplemented("Not implemented on web.");
      }
      async checkExactNotificationSetting() {
        throw this.unimplemented("Not implemented on web.");
      }
      async requestPermissions() {
        if (!this.hasNotificationSupport()) {
          throw this.unavailable("Notifications not supported in this browser.");
        }
        const display = this.transformNotificationPermission(await Notification.requestPermission());
        return { display };
      }
      async checkPermissions() {
        if (!this.hasNotificationSupport()) {
          throw this.unavailable("Notifications not supported in this browser.");
        }
        const display = this.transformNotificationPermission(Notification.permission);
        return { display };
      }
      transformNotificationPermission(permission) {
        switch (permission) {
          case "granted":
            return "granted";
          case "denied":
            return "denied";
          default:
            return "prompt";
        }
      }
      sendPending() {
        var _a;
        const toRemove = [];
        const now = (/* @__PURE__ */ new Date()).getTime();
        for (const notification of this.pending) {
          if (((_a = notification.schedule) === null || _a === void 0 ? void 0 : _a.at) && notification.schedule.at.getTime() <= now) {
            this.buildNotification(notification);
            toRemove.push(notification);
          }
        }
        this.pending = this.pending.filter((notification) => !toRemove.find((n) => n === notification));
      }
      sendNotification(notification) {
        var _a;
        if ((_a = notification.schedule) === null || _a === void 0 ? void 0 : _a.at) {
          const diff = notification.schedule.at.getTime() - (/* @__PURE__ */ new Date()).getTime();
          this.pending.push(notification);
          setTimeout(() => {
            this.sendPending();
          }, diff);
          return;
        }
        this.buildNotification(notification);
      }
      buildNotification(notification) {
        const localNotification = new Notification(notification.title, {
          body: notification.body,
          tag: String(notification.id)
        });
        localNotification.addEventListener("click", this.onClick.bind(this, notification), false);
        localNotification.addEventListener("show", this.onShow.bind(this, notification), false);
        localNotification.addEventListener("close", () => {
          this.deliveredNotifications = this.deliveredNotifications.filter(() => !this);
        }, false);
        this.deliveredNotifications.push(localNotification);
        return localNotification;
      }
      onClick(notification) {
        const data = {
          actionId: "tap",
          notification
        };
        this.notifyListeners("localNotificationActionPerformed", data);
      }
      onShow(notification) {
        this.notifyListeners("localNotificationReceived", notification);
      }
    };
  }
});

// src/backup.js
var encode = (bytes) => {
  let text = "";
  for (let i = 0; i < bytes.length; i += 16384) text += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(text);
};
var decode = (value) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
var utf8 = new TextEncoder();
async function backupKey(password, salt, usage) {
  const raw = await crypto.subtle.importKey("raw", utf8.encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", iterations: 6e5, salt },
    raw,
    { name: "AES-GCM", length: 256 },
    false,
    [usage]
  );
}
async function protectBackup(payload, password) {
  if (password.length < 12) throw Error("password");
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await backupKey(password, salt, "encrypt");
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    utf8.encode(JSON.stringify(payload))
  );
  return { rainbowEncrypted: 1, salt: encode(salt), iv: encode(iv), data: encode(new Uint8Array(encrypted)) };
}
async function unlockBackup(file, password) {
  if (file.rainbowEncrypted !== 1 || file.salt?.length !== 24 || file.iv?.length !== 16 || typeof file.data !== "string" || file.data.length > 16 * 1024 * 1024)
    throw Error("format");
  const salt = decode(file.salt), iv = decode(file.iv);
  if (salt.length !== 16 || iv.length !== 12) throw Error("format");
  const key = await backupKey(password, salt, "decrypt");
  const bytes = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, decode(file.data));
  return JSON.parse(new TextDecoder().decode(bytes));
}

// src/logic.js
var STORAGE_KEYS = {
  transfer: "weightRainbow.transfer",
  draft: "weightRainbow.draft",
  records: "weightRainbow.records",
  profile: "weightRainbow.profile",
  settings: "weightRainbow.settings",
  firstLaunchDone: "weightRainbow.firstLaunchDone"
};
var THEME_LIST = [
  { id: "prism", color: "#ff5f6d" },
  { id: "sunrise", color: "#ff7a59" },
  { id: "mist", color: "#0ea5e9" },
  { id: "forest", color: "#10b981" },
  { id: "lavender", color: "#8b5cf6" },
  { id: "ocean", color: "#3b82f6" },
  { id: "cherry", color: "#ec4899" },
  { id: "midnight", color: "#818cf8" },
  { id: "amber", color: "#f59e0b" },
  { id: "rose", color: "#f43f5e" },
  { id: "mint", color: "#14b8a6" }
];
var WEIGHT_RANGE = { min: 20, max: 300 };
var HEIGHT_RANGE = { min: 80, max: 250 };
var AGE_RANGE = { min: 1, max: 120 };
var BODY_FAT_RANGE = { min: 1, max: 70 };
function localDateStr(d = /* @__PURE__ */ new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function daysAgoStr(days) {
  const d = /* @__PURE__ */ new Date();
  d.setDate(d.getDate() - days);
  return localDateStr(d);
}
function countConsecutiveDateSet(dateSet, startDate) {
  let streak = 0;
  const cursor = new Date(startDate);
  while (true) {
    const dateStr = localDateStr(cursor);
    if (!dateSet.has(dateStr)) break;
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
function isValidISODate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const parsed = /* @__PURE__ */ new Date(`${dateStr}T00:00:00`);
  return Number.isFinite(parsed.getTime()) && localDateStr(parsed) === dateStr;
}
function normalizeNumericInput(value) {
  return String(value ?? "").trim().replace(/[０-９]/g, (char) => String(char.charCodeAt(0) - 65296)).replace(/[．，]/g, ".").replace(/,/g, ".").replace(/\s*\.\s*/g, ".");
}
function validateWeight(value) {
  const normalized = normalizeNumericInput(value);
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(normalized)) {
    return { valid: false, error: "weight.invalid" };
  }
  const weight = Number(normalized);
  if (!Number.isFinite(weight) || weight < WEIGHT_RANGE.min || weight > WEIGHT_RANGE.max) {
    return { valid: false, error: "weight.range" };
  }
  return { valid: true, weight };
}
function validateBodyFat(value) {
  if (!value && value !== 0) return { valid: true, bodyFat: null };
  const normalized = normalizeNumericInput(value);
  if (!normalized) return { valid: true, bodyFat: null };
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(normalized)) {
    return { valid: false, error: "bodyFat.invalid" };
  }
  const bodyFat = Number(normalized);
  if (!Number.isFinite(bodyFat) || bodyFat < BODY_FAT_RANGE.min || bodyFat > BODY_FAT_RANGE.max) {
    return { valid: false, error: "bodyFat.range" };
  }
  return { valid: true, bodyFat };
}
function validateProfile(profile) {
  const result = {
    name: String(profile.name ?? "").trim().slice(0, 40),
    heightCm: null,
    age: null,
    gender: String(profile.gender ?? "unspecified")
  };
  const heightValue = normalizeNumericInput(profile.heightCm);
  if (heightValue) {
    const heightCm = Number(heightValue);
    if (!Number.isFinite(heightCm) || heightCm < HEIGHT_RANGE.min || heightCm > HEIGHT_RANGE.max) {
      return { valid: false, error: "profile.heightRange" };
    }
    result.heightCm = heightCm;
  }
  const ageValue = normalizeNumericInput(profile.age);
  if (ageValue) {
    const age = Number(ageValue);
    if (!Number.isInteger(age) || age < AGE_RANGE.min || age > AGE_RANGE.max) {
      return { valid: false, error: "profile.ageRange" };
    }
    result.age = age;
  }
  if (!["female", "male", "nonbinary", "unspecified"].includes(result.gender)) {
    result.gender = "unspecified";
  }
  return { valid: true, profile: result };
}
function calculateBMI(weightKg, heightCm) {
  const weight = Number(weightKg);
  const height = Number(heightCm);
  if (!Number.isFinite(weight) || !Number.isFinite(height) || weight <= 0 || height < HEIGHT_RANGE.min || height > HEIGHT_RANGE.max) {
    return null;
  }
  const bmi = weight / (height / 100) ** 2;
  return Math.round(bmi * 10) / 10;
}
function calcBMIZoneWeights(heightCm) {
  const h = Number(heightCm);
  if (!Number.isFinite(h) || h <= 0) return null;
  const hm = h / 100;
  const hm2 = hm * hm;
  return {
    underMax: Math.round(18.5 * hm2 * 10) / 10,
    normalMax: Math.round(25 * hm2 * 10) / 10,
    overMax: Math.round(30 * hm2 * 10) / 10
  };
}
function getBMIStatus(bmi) {
  if (!Number.isFinite(bmi)) return "bmi.unknown";
  if (bmi < 18.5) return "bmi.under";
  if (bmi < 25) return "bmi.normal";
  if (bmi < 30) return "bmi.over";
  return "bmi.obese";
}
function isUnderweight(weight, heightCm, recordBMI = null) {
  const bmi = calculateBMI(weight, heightCm) ?? recordBMI;
  return Number.isFinite(bmi) && bmi < 18.5;
}
function extractWeightCandidates(text) {
  const input = String(text ?? "").normalize("NFKC").replace(/\s*(?:点|point)\s*|,/gi, ".");
  const explicit = [], other = [];
  for (const match of input.matchAll(/\d+(?:\.\d+)?/g)) {
    const before = input.slice(0, match.index);
    const after = input.slice(match.index + match[0].length);
    if (/[-−]\s*$|[./:年月日]$/.test(before) || /^\s*(?:%|年|月|日|時|分|歳|cm|lb|pounds?|ポンド|[/:]|[.-]\d)/i.test(after) || /(?:体脂肪率?|body fat|bmi)\s*[:=]?\s*$/i.test(before)) continue;
    const result = validateWeight(match[0]);
    if (!result.valid) continue;
    const labeled = /^\s*(?:kg|キロ)/i.test(after) || /(?:体重|weight)\s*[:=]?\s*$/i.test(before);
    (labeled ? explicit : other).push(result.weight);
  }
  return [...new Set(explicit.length ? explicit : other)];
}
function pickerValue(value) {
  const tenths = Math.round(value * 10);
  return { weight: (tenths / 10).toFixed(1), pickerInt: Math.floor(tenths / 10), pickerDec: tenths % 10 };
}
function pickWeightCandidate(candidates, fallbackWeight = null) {
  if (!candidates.length) return null;
  if (!Number.isFinite(fallbackWeight)) return candidates[0];
  return [...candidates].sort((left, right) => {
    const leftDelta = Math.abs(left - fallbackWeight);
    const rightDelta = Math.abs(right - fallbackWeight);
    return leftDelta - rightDelta;
  })[0];
}
function parseVoiceWeight(transcript, fallbackWeight = null) {
  const candidates = extractWeightCandidates(transcript);
  return pickWeightCandidate(candidates, fallbackWeight);
}
function buildRecord({ date, weight, profile, source, imageName = "", bodyFat = null, note = "" }) {
  const bmi = calculateBMI(weight, profile.heightCm);
  return {
    dt: date,
    wt: weight,
    bmi,
    bf: bodyFat,
    note: limitNote(String(note || "").trim()),
    source,
    imageName,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
function upsertRecord(records, record) {
  const next = [...records];
  const existingIndex = next.findIndex((entry) => entry.dt === record.dt);
  if (existingIndex >= 0) {
    next[existingIndex] = { ...next[existingIndex], ...record };
  } else {
    next.push(record);
  }
  next.sort((left, right) => left.dt.localeCompare(right.dt));
  return next;
}
function calcStats(records, profile = {}) {
  if (!records.length) return null;
  const weights = records.map((record) => record.wt);
  const latestWeight = weights[weights.length - 1];
  const firstWeight = weights[0];
  const avgWeight = weights.reduce((sum, value) => sum + value, 0) / weights.length;
  const latestBMI = calculateBMI(latestWeight, profile.heightCm);
  return {
    latestWeight,
    minWeight: Math.min(...weights),
    maxWeight: Math.max(...weights),
    change: Math.round((latestWeight - firstWeight) * 10) / 10,
    avgWeight: Math.round(avgWeight * 10) / 10,
    latestBMI,
    latestDate: records[records.length - 1].dt
  };
}
function createDefaultProfile() {
  return {
    name: "",
    heightCm: "",
    age: "",
    gender: "unspecified"
  };
}
function createDefaultSettings() {
  return {
    language: "ja",
    theme: "prism",
    chartStyle: "detailed",
    adPreviewEnabled: true,
    goalWeight: null,
    reminderEnabled: false,
    reminderTime: "21:00",
    autoTheme: false
  };
}
function calcDailyDiff(records) {
  if (records.length < 2) return null;
  const today = localDateStr();
  const yd = /* @__PURE__ */ new Date();
  yd.setDate(yd.getDate() - 1);
  const yesterday = localDateStr(yd);
  const todayRecord = records.find((r) => r.dt === today);
  const yesterdayRecord = records.find((r) => r.dt === yesterday);
  if (!todayRecord || !yesterdayRecord) return null;
  const diff = Math.round((todayRecord.wt - yesterdayRecord.wt) * 10) / 10;
  return { today: todayRecord.wt, yesterday: yesterdayRecord.wt, diff };
}
function calcGoalProgress(records, goalWeight) {
  if (!records.length || !Number.isFinite(goalWeight)) return null;
  const firstWeight = records[0].wt;
  const latestWeight = records[records.length - 1].wt;
  const totalToLose = firstWeight - goalWeight;
  if (totalToLose === 0) {
    const delta = Math.round((latestWeight - goalWeight) * 100) / 100;
    return { percent: delta === 0 ? 100 : 0, remaining: Math.abs(delta), delta };
  }
  const lost = firstWeight - latestWeight;
  const percent = Math.max(0, Math.min(100, Math.round(lost / totalToLose * 100)));
  const remaining = Math.round(Math.sign(totalToLose) * (latestWeight - goalWeight) * 100) / 100;
  return { percent, remaining };
}
function calcGoalMilestones(records, goalWeight) {
  if (!records.length || !Number.isFinite(goalWeight)) return null;
  const firstWeight = records[0].wt;
  const latestWeight = records[records.length - 1].wt;
  const totalToLose = firstWeight - goalWeight;
  if (totalToLose === 0) return null;
  const checkpoints = [25, 50, 75, 100];
  return checkpoints.map((pct2) => {
    const targetWeight = firstWeight - totalToLose * pct2 / 100;
    const reached = totalToLose > 0 ? latestWeight <= targetWeight : latestWeight >= targetWeight;
    return { pct: pct2, targetWeight: Math.round(targetWeight * 10) / 10, reached };
  });
}
function calcStreak(records) {
  if (!records.length) return 0;
  const dates = new Set(records.map((r) => r.dt));
  const startDate = /* @__PURE__ */ new Date();
  if (!dates.has(localDateStr(startDate))) {
    startDate.setDate(startDate.getDate() - 1);
  }
  return countConsecutiveDateSet(dates, startDate);
}
function calcWeightTrend(records, days = 7) {
  if (records.length < 2) return null;
  const cutoff = daysAgoStr(days - 1);
  const recent = records.filter((r) => r.dt >= cutoff);
  if (recent.length < 2) return null;
  const first = recent[0].wt;
  const last = recent[recent.length - 1].wt;
  const diff = Math.round((last - first) * 10) / 10;
  if (diff < -0.1) return "down";
  if (diff > 0.1) return "up";
  return "flat";
}
function calcGoalPrediction(records, goalWeight) {
  if (!records.length || !Number.isFinite(goalWeight)) return null;
  const latestWeight = records[records.length - 1].wt;
  if (calcGoalProgress(records, goalWeight).remaining <= 0) return { achieved: true, days: 0 };
  const cutoff = daysAgoStr(13);
  const recent = records.filter((r) => !r.synthetic && r.dt >= cutoff);
  if (recent.length < 2) return { achieved: false, insufficient: true };
  const firstRecent = recent[0].wt;
  const lastRecent = recent[recent.length - 1].wt;
  const daySpan = Math.max(1, (Date.parse(recent.at(-1).dt) - Date.parse(recent[0].dt)) / 864e5);
  const dailyChange = (lastRecent - firstRecent) / daySpan;
  if (dailyChange * (goalWeight - latestWeight) <= 0) return { achieved: false, noTrend: true };
  const remaining = Math.abs(latestWeight - goalWeight);
  const days = Math.ceil(remaining / Math.abs(dailyChange));
  const pd = /* @__PURE__ */ new Date();
  pd.setDate(pd.getDate() + days);
  const predictedDate = localDateStr(pd);
  return { achieved: false, days, predictedDate };
}
function calcPeriodSummary(records, days, today = localDateStr()) {
  const { from, to } = recentRange(today, days);
  const filtered = filterRecordsByDateRange(records, from, to);
  if (!filtered.length) return null;
  const weights = filtered.map((r) => r.wt);
  const avg2 = Math.round(weights.reduce((s, w) => s + w, 0) / weights.length * 10) / 10;
  return {
    count: filtered.length,
    avg: avg2,
    min: Math.min(...weights),
    max: Math.max(...weights),
    change: filtered.length >= 2 ? Math.round((weights[weights.length - 1] - weights[0]) * 10) / 10 : 0
  };
}
function calcWeeklyRate(records) {
  if (records.length < 2) return null;
  const first = records[0];
  const last = records[records.length - 1];
  const daySpan = (Date.parse(last.dt) - Date.parse(first.dt)) / 864e5;
  if (daySpan < 7) return null;
  const totalChange = last.wt - first.wt;
  const weeklyRate = Math.round(totalChange / daySpan * 7 * 100) / 100;
  return { weeklyRate, totalDays: Math.round(daySpan), totalChange: Math.round(totalChange * 10) / 10 };
}
function buildCalendarMonth(records, year, month) {
  if (!Number.isFinite(year) || !Number.isFinite(month)) return null;
  const firstDay = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startDow = firstDay.getDay();
  const recordMap = {};
  for (const r of records) {
    recordMap[r.dt] = r.wt;
  }
  const monthWeights = [];
  const days = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const wt = recordMap[dt] ?? null;
    if (wt !== null) monthWeights.push(wt);
    days.push({ day: d, dt, wt });
  }
  const minWt = monthWeights.length ? Math.min(...monthWeights) : 0;
  const maxWt = monthWeights.length ? Math.max(...monthWeights) : 0;
  const range = maxWt - minWt || 1;
  for (const d of days) {
    d.intensity = d.wt !== null ? (d.wt - minWt) / range : null;
  }
  return {
    year,
    month,
    startDow,
    daysInMonth,
    days,
    recordCount: monthWeights.length,
    label: `${year}-${String(month + 1).padStart(2, "0")}`
  };
}
function calcMonthlyStats(records) {
  if (!records.length) return [];
  const byMonth = {};
  for (const r of records) {
    const key = r.dt.slice(0, 7);
    if (!byMonth[key]) byMonth[key] = [];
    byMonth[key].push(r);
  }
  const months = Object.keys(byMonth).sort((a, b) => b.localeCompare(a));
  return months.map((key) => {
    const sorted = byMonth[key].sort((a, b) => a.dt.localeCompare(b.dt));
    const weights = sorted.map((r) => r.wt);
    const avg2 = Math.round(weights.reduce((a, b) => a + b, 0) / weights.length * 10) / 10;
    const min = Math.round(Math.min(...weights) * 10) / 10;
    const max = Math.round(Math.max(...weights) * 10) / 10;
    const change2 = Math.round((weights[weights.length - 1] - weights[0]) * 10) / 10;
    return { month: key, count: weights.length, avg: avg2, min, max, change: change2 };
  });
}
var NOTE_TAGS = ["exercise", "diet", "cheatday", "sick", "travel", "stress", "sleep", "alcohol"];
function limitNote(text) {
  return String(text ?? "").slice(0, 100).replace(/[\uD800-\uDBFF]$/, "");
}
function toggleNoteTag(note, tag) {
  const tagStr = `#${tag}`;
  const current = String(note || "").trim();
  if (current.split(/\s+/).includes(tagStr)) {
    return current.split(/(\s+)/).map(
      (part, i, parts) => part === tagStr || parts[i - 1] === tagStr && !part.includes("\n") ? "" : part
    ).join("").trim();
  }
  const combined = current ? `${current} ${tagStr}` : tagStr;
  return combined.length > 100 ? limitNote(current) : combined;
}
function filterRecords(records, query, sourceLabel = (source) => source) {
  if (!query || !query.trim()) return records;
  const q = query.normalize("NFKC").trim().toLowerCase();
  return records.filter((r) => {
    if (r.dt.includes(q)) return true;
    if (r.tags?.some((tag) => tag.normalize("NFKC").toLowerCase().includes(q))) return true;
    if (r.note && r.note.normalize("NFKC").toLowerCase().includes(q)) return true;
    if (sourceLabel(r.source || "manual").toLowerCase().includes(q) || r.source?.toLowerCase().includes(q)) return true;
    if (String(r.wt).includes(q) || Number.isInteger(r.wt) && r.wt.toFixed(1).includes(q)) return true;
    return false;
  });
}
function calcDayOfWeekAvg(records) {
  if (records.length < 7) return null;
  const sums = [0, 0, 0, 0, 0, 0, 0];
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const r of records) {
    const dow = (/* @__PURE__ */ new Date(r.dt + "T00:00:00")).getDay();
    sums[dow] += r.wt;
    counts[dow]++;
  }
  const avgs = sums.map((s, i) => counts[i] > 0 ? Math.round(s / counts[i] * 10) / 10 : null);
  const validAvgs = avgs.filter((a) => a !== null);
  if (!validAvgs.length) return null;
  const overallAvg = Math.round(validAvgs.reduce((a, b) => a + b, 0) / validAvgs.length * 10) / 10;
  return { avgs, counts, overallAvg };
}
function calcSourceBreakdown(records) {
  if (!records.length) return null;
  const counts = {};
  for (const r of records) {
    const src = r.source || "manual";
    counts[src] = (counts[src] || 0) + 1;
  }
  return counts;
}
function calcWeightStability(records, days = 7) {
  if (records.length < 3) return null;
  const cutoff = daysAgoStr(days - 1);
  const recent = records.filter((r) => r.dt >= cutoff);
  if (recent.length < 3) return null;
  const weights = recent.map((r) => r.wt);
  const avg2 = weights.reduce((s, w) => s + w, 0) / weights.length;
  const variance = weights.reduce((s, w) => s + (w - avg2) ** 2, 0) / weights.length;
  const stdDev = Math.round(Math.sqrt(variance) * 100) / 100;
  const score = Math.max(0, Math.min(100, Math.round((1 - stdDev / 2) * 100)));
  return { stdDev, score, count: recent.length, avg: Math.round(avg2 * 10) / 10 };
}
function detectMilestone(records, newWeight, heightCm) {
  if (!records.length) return null;
  const weights = records.map((r) => r.wt);
  const allTimeMin = Math.min(...weights);
  if (newWeight < allTimeMin) {
    return { type: "allTimeLow", diff: Math.round((allTimeMin - newWeight) * 10) / 10 };
  }
  const lastWeight = weights[weights.length - 1];
  if (lastWeight > newWeight) {
    const lastFloor = Math.floor(lastWeight);
    const newFloor = Math.floor(newWeight);
    if (newFloor < lastFloor) {
      return { type: "roundNumber", value: lastFloor };
    }
  }
  if (heightCm) {
    const prevBMI = calculateBMI(lastWeight, heightCm);
    const newBMI = calculateBMI(newWeight, heightCm);
    if (prevBMI && newBMI) {
      const thresholds = [30, 25, 18.5];
      for (const th of thresholds) {
        if (prevBMI >= th && newBMI < th) {
          return { type: "bmiCrossing", threshold: th, bmi: newBMI };
        }
      }
    }
  }
  return null;
}
function recentRange(today, days) {
  const start = /* @__PURE__ */ new Date(today + "T00:00:00Z");
  start.setUTCDate(start.getUTCDate() - days + 1);
  return { from: start.toISOString().slice(0, 10), to: today };
}
function filterRecordsByDateRange(records, fromDate, toDate) {
  if (!fromDate && !toDate) return records;
  return records.filter((r) => {
    if (fromDate && r.dt < fromDate) return false;
    if (toDate && r.dt > toDate) return false;
    return true;
  });
}
function readingRows(records) {
  return records.flatMap((record) => {
    const { alternate, ...main } = record;
    const rows = [{ ...main, daily: true }];
    if (!alternate || !["am", "pm"].includes(main.period)) return rows;
    const other = { ...alternate, dt: main.dt, period: main.period === "am" ? "pm" : "am", daily: false };
    return main.period === "am" ? [...rows, other] : [other, ...rows];
  });
}
function joinReadings(rows, daily) {
  const waiting = /* @__PURE__ */ new Map(), result = [];
  for (const row of rows) {
    const index = row.period ? waiting.get(row.dt) : void 0;
    const first = result[index];
    if (!first || first.period === row.period) {
      if (row.period) waiting.set(row.dt, result.length);
      result.push(row);
      continue;
    }
    waiting.delete(row.dt);
    const [main, other] = daily.has(first) && !daily.has(row) ? [first, row] : [row, first];
    const { dt, period, original, ...alternate } = other;
    result[index] = { ...main, alternate };
  }
  return result;
}
function parseCSVImport(csvText, options = {}) {
  if (!csvText || !csvText.trim()) return { records: [], errors: [] };
  const text = csvText.replace(/^\uFEFF/, "").trim();
  const firstLine = text.split(/[\r\n]/, 1)[0].replace(/"(?:[^"]|"")*"/g, "");
  const delimiter = [",", "	", ";"].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
  const allRows = [];
  let fields = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      fields.push(field);
      field = "";
    } else if (ch === "\r" && text[i + 1] === "\n") {
      fields.push(field);
      field = "";
      allRows.push(fields);
      fields = [];
      i++;
    } else if (ch === "\n" || ch === "\r") {
      fields.push(field);
      field = "";
      allRows.push(fields);
      fields = [];
    } else {
      field += ch;
    }
  }
  if (inQuotes) {
    return { records: [], errors: ["CSV contains unterminated quoted field"] };
  }
  fields.push(field);
  allRows.push(fields);
  if (options.headerOnly) return allRows[0];
  if (Array.isArray(options.mapping)) allRows[0] = options.mapping;
  const names = allRows[0].map((v) => v.trim().toLowerCase().replace(/[\s_]/g, ""));
  const aliases = [
    ["date", "dt", "\u65E5\u4ED8"],
    ["weight", "wt", "weight(kg)", "\u4F53\u91CD", "\u4F53\u91CD(kg)", "weight(lb)", "\u4F53\u91CD(lb)"],
    ["bmi"],
    ["bf", "bodyfat", "bodyfat(%)", "\u4F53\u8102\u80AA\u7387", "\u4F53\u8102\u80AA\u7387(%)"],
    ["source", "\u5165\u529B\u65B9\u6CD5", "\u8A18\u9332\u5143"],
    ["note", "\u30E1\u30E2"]
  ];
  const header = aliases.map((group) => names.findIndex((v) => group.includes(v)));
  const start = header.some((index) => index >= 0) && !/^\d{4}-/.test(names[0]) ? 1 : 0;
  header.push(...[["period", "timeofday", "\u6642\u9593\u5E2F"], ["daily", "dailyvalue", "\u4EE3\u8868\u5024"]].map((group) => names.findIndex((v) => group.includes(v))));
  if (start && (header[0] < 0 || header[1] < 0 || aliases.some((group) => names.filter((v) => group.includes(v)).length > 1))) {
    return { records: [], errors: ["Row 1: date / weight / duplicate column"] };
  }
  if (allRows.length <= start) return { records: [], errors: ["No data rows found"] };
  const records = [];
  const errors = [];
  const daily = /* @__PURE__ */ new Set();
  const pounds = options.unit === "lb" || options.headerPounds || names[header[1]]?.endsWith("(lb)");
  for (let i = start; i < allRows.length; i++) {
    if (allRows[i].every((v) => !v.trim())) continue;
    const row = start ? header.map((index) => allRows[i][index]) : allRows[i];
    let dt = row[0]?.trim();
    const slash = dt?.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
    const iso = dt?.match(/^(\d{4})[\/年](\d{1,2})[\/月](\d{1,2})日?$/);
    if (iso) dt = [iso[1], iso[2].padStart(2, "0"), iso[3].padStart(2, "0")].join("-");
    if (slash && ["mdy", "dmy"].includes(options.order)) {
      const m = options.order === "mdy" ? 1 : 2;
      dt = [slash[3], slash[m].padStart(2, "0"), slash[3 - m].padStart(2, "0")].join("-");
    }
    if (options.blanks) {
      for (const i2 of [2, 3]) if (/^(?:-|—|未測定|N\/A)$/i.test(row[i2]?.trim())) row[i2] = "";
    }
    const raw = row[1]?.trim() || "";
    const wt = validateWeight(pounds ? /^\d+(?:\.\d+)?$/.test(raw) ? Math.round(Number(raw) * 45.359237) / 100 : NaN : row[1]).weight;
    if (!dt || !isValidISODate(dt)) {
      errors.push(`Row ${i + 1}: invalid date "${row[0]}"`);
      continue;
    }
    if (!Number.isFinite(wt) || wt < WEIGHT_RANGE.min || wt > WEIGHT_RANGE.max) {
      errors.push(`Row ${i + 1}: invalid weight "${row[1]}"`);
      continue;
    }
    const bmi = row[2]?.trim() ? Number(row[2]) : null;
    const fat = validateBodyFat(row[3]);
    if (!fat.valid) {
      errors.push(`Row ${i + 1}: bodyFat`);
      continue;
    }
    const bf = fat.bodyFat;
    const note = row[5]?.trim() || "";
    const VALID_SOURCES = ["manual", "voice", "photo", "quick", "import"];
    const rawSource = row[4]?.trim().toLowerCase() || "";
    const source = VALID_SOURCES.includes(rawSource) ? rawSource : "import";
    const record = { dt, wt, bmi: Number.isFinite(bmi) ? bmi : null };
    if (pounds || slash) record.original = [row[0], raw + (pounds ? " lb" : " kg")].join(" \xB7 ");
    if (row[3] !== void 0) record.bf = bf;
    if (row[4] !== void 0) record.source = source;
    if (row[5] !== void 0) record.note = note;
    const slot = row[6]?.normalize("NFKC").trim() || "";
    if (/^(?:朝|am|morning)$/i.test(slot)) record.period = "am";
    else if (/^(?:夜|pm|evening)$/i.test(slot)) record.period = "pm";
    if (/^(?:[○◯〇]|1|true|yes)$/i.test(row[7]?.normalize("NFKC").trim() || "")) daily.add(record);
    records.push(record);
  }
  return { records: joinReadings(records, daily), errors };
}
function calcBodyFatStats(records) {
  const withBF = records.filter((r) => r.bf != null && Number.isFinite(Number(r.bf)));
  if (withBF.length < 2) return null;
  const values = withBF.map((r) => Number(r.bf));
  const latest = values[values.length - 1];
  const first = values[0];
  const min = Math.round(Math.min(...values) * 10) / 10;
  const max = Math.round(Math.max(...values) * 10) / 10;
  const avg2 = Math.round(values.reduce((s, v) => s + v, 0) / values.length * 10) / 10;
  const change2 = Math.round((latest - first) * 10) / 10;
  return { latest, first, min, max, avg: avg2, change: change2, count: withBF.length };
}
function calcDaysSinceLastRecord(records) {
  if (!records.length) return null;
  const lastDate = records[records.length - 1].dt;
  const today = /* @__PURE__ */ new Date();
  today.setHours(0, 0, 0, 0);
  const last = /* @__PURE__ */ new Date(lastDate + "T00:00:00");
  const diffMs = today - last;
  return Math.max(0, Math.floor(diffMs / 864e5));
}
function calcTrendForecast(records, forecastDays = 14, asOf = null) {
  if (records.length < 7) return null;
  const cutoff = asOf ? new Date(Date.parse(asOf) - 13 * 864e5).toISOString().slice(0, 10) : daysAgoStr(13);
  const recent = records.filter((r) => r.dt >= cutoff && (!asOf || r.dt <= asOf));
  if (recent.length < 4) return null;
  const startDate = /* @__PURE__ */ new Date(recent[0].dt + "T00:00:00");
  const points = recent.map((r) => {
    const dayIdx = (/* @__PURE__ */ new Date(r.dt + "T00:00:00") - startDate) / 864e5;
    return { x: dayIdx, y: r.wt };
  });
  const n = points.length;
  const sumX = points.reduce((s, p) => s + p.x, 0);
  const sumY = points.reduce((s, p) => s + p.y, 0);
  const sumXY = points.reduce((s, p) => s + p.x * p.y, 0);
  const sumX2 = points.reduce((s, p) => s + p.x * p.x, 0);
  const denom = n * sumX2 - sumX * sumX;
  if (denom === 0) return null;
  const slope = (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;
  const lastDayIdx = points[points.length - 1].x;
  const forecast = [];
  for (let d = 0; d <= forecastDays; d++) {
    const dayIdx = lastDayIdx + d;
    const weight = Math.round((slope * dayIdx + intercept) * 10) / 10;
    if (weight < 20 || weight > 300) break;
    forecast.push({ dayOffset: d, weight });
  }
  return { slope: Math.round(slope * 100) / 100, forecast };
}
function calcCalendarChangeMap(records) {
  if (records.length < 2) return {};
  const map = {};
  for (let i = 1; i < records.length; i++) {
    const diff = Math.round((records[i].wt - records[i - 1].wt) * 10) / 10;
    map[records[i].dt] = diff;
  }
  return map;
}
function calcBMIDistribution(records) {
  const withBMI = records.filter((r) => r.bmi != null && Number.isFinite(r.bmi));
  if (!withBMI.length) return null;
  const zones = { under: 0, normal: 0, over: 0, obese: 0 };
  for (const r of withBMI) {
    if (r.bmi < 18.5) zones.under++;
    else if (r.bmi < 25) zones.normal++;
    else if (r.bmi < 30) zones.over++;
    else zones.obese++;
  }
  const total = withBMI.length;
  return {
    under: { count: zones.under, pct: Math.round(zones.under / total * 100) },
    normal: { count: zones.normal, pct: Math.round(zones.normal / total * 100) },
    over: { count: zones.over, pct: Math.round(zones.over / total * 100) },
    obese: { count: zones.obese, pct: Math.round(zones.obese / total * 100) },
    total
  };
}
function calcWeightPercentile(records) {
  if (records.length < 3) return null;
  const latest = records[records.length - 1].wt;
  const sorted = records.map((r) => r.wt).sort((a, b) => a - b);
  let below = 0;
  for (const w of sorted) {
    if (w < latest) below++;
    else break;
  }
  const percentile = Math.round(below / sorted.length * 100);
  return {
    percentile,
    latest,
    min: sorted[0],
    max: sorted[sorted.length - 1],
    rank: below + 1,
    total: sorted.length
  };
}
function calcRecordingTimeStats(records) {
  const withTime = records.filter((r) => r.createdAt && Number.isFinite(Date.parse(r.createdAt)));
  if (withTime.length < 3) return null;
  const hours = withTime.map((r) => new Date(r.createdAt).getHours());
  const buckets = { morning: 0, afternoon: 0, evening: 0, night: 0 };
  for (const h of hours) {
    if (h >= 5 && h < 12) buckets.morning++;
    else if (h >= 12 && h < 17) buckets.afternoon++;
    else if (h >= 17 && h < 22) buckets.evening++;
    else buckets.night++;
  }
  const total = withTime.length;
  const angle = (h) => h * Math.PI / 12;
  const x = hours.reduce((s, h) => s + Math.cos(angle(h)), 0);
  const y = hours.reduce((s, h) => s + Math.sin(angle(h)), 0);
  const avgHour = Math.hypot(x, y) < 1e-8 ? null : (Math.round(Math.atan2(y, x) * 12 / Math.PI) + 24) % 24;
  const most = Object.entries(buckets).sort((a, b) => b[1] - a[1])[0];
  return {
    morning: { count: buckets.morning, pct: Math.round(buckets.morning / total * 100) },
    afternoon: { count: buckets.afternoon, pct: Math.round(buckets.afternoon / total * 100) },
    evening: { count: buckets.evening, pct: Math.round(buckets.evening / total * 100) },
    night: { count: buckets.night, pct: Math.round(buckets.night / total * 100) },
    avgHour,
    mostCommon: most?.[0] || "morning",
    total
  };
}
function calcMovingAverages(records, shortWindow = 7, longWindow = 30) {
  if (records.length < longWindow) return null;
  const weights = records.map((r) => r.wt);
  const shortAvg = weights.slice(-shortWindow).reduce((s, w) => s + w, 0) / shortWindow;
  const longAvg = weights.slice(-longWindow).reduce((s, w) => s + w, 0) / longWindow;
  const diff = Math.round((shortAvg - longAvg) * 100) / 100;
  let prevSignal = null;
  if (records.length >= longWindow + 1) {
    const prevShort = weights.slice(-(shortWindow + 1), -1).reduce((s, w) => s + w, 0) / shortWindow;
    const prevLong = weights.slice(-(longWindow + 1), -1).reduce((s, w) => s + w, 0) / longWindow;
    const prevDiff = prevShort - prevLong;
    if (prevDiff > 0 && shortAvg < longAvg) prevSignal = "crossDown";
    else if (prevDiff < 0 && shortAvg > longAvg) prevSignal = "crossUp";
  }
  return {
    shortAvg: Math.round(shortAvg * 10) / 10,
    longAvg: Math.round(longAvg * 10) / 10,
    diff,
    signal: diff < -0.3 ? "below" : diff > 0.3 ? "above" : "aligned",
    crossing: prevSignal
  };
}
function calcConsistencyStreak(records, tolerance = 0.5) {
  if (records.length < 2) return null;
  const latest = records[records.length - 1].wt;
  let streak = 1;
  for (let i = records.length - 2; i >= 0; i--) {
    if (Math.abs(records[i].wt - records[i + 1].wt) <= tolerance) streak++;
    else break;
  }
  let best = 1;
  let current = 1;
  for (let i = 1; i < records.length; i++) {
    if (Math.abs(records[i].wt - records[i - 1].wt) <= tolerance) {
      current++;
      if (current > best) best = current;
    } else {
      current = 1;
    }
  }
  return { streak, best, tolerance, latest };
}
function calcDataHealth(records) {
  if (records.length < 2) return null;
  const issues = [];
  for (let i = 1; i < records.length; i++) {
    const prev = /* @__PURE__ */ new Date(records[i - 1].dt + "T00:00:00");
    const curr = /* @__PURE__ */ new Date(records[i].dt + "T00:00:00");
    const gap = Math.round((curr - prev) / (1e3 * 60 * 60 * 24));
    if (gap > 7) {
      issues.push({ type: "gap", days: gap, from: records[i - 1].dt, to: records[i].dt });
    }
  }
  for (let i = 1; i < records.length - 1; i++) {
    const avg2 = (records[i - 1].wt + records[i + 1].wt) / 2;
    const diff = Math.abs(records[i].wt - avg2);
    if (diff > 3) {
      issues.push({ type: "outlier", date: records[i].dt, weight: records[i].wt, expected: Math.round(avg2 * 10) / 10 });
    }
  }
  const missingBMI = records.filter((r) => r.bmi == null).length;
  if (missingBMI > 0 && missingBMI === records.length) {
    issues.push({ type: "noBMI", count: missingBMI });
  }
  const score = Math.max(0, 100 - issues.length * 15);
  return { score, issues, total: records.length };
}
function calcWeekdayVsWeekend(records) {
  if (records.length < 5) return null;
  const weekday = [];
  const weekend = [];
  for (const r of records) {
    const day = (/* @__PURE__ */ new Date(r.dt + "T00:00:00")).getDay();
    if (day === 0 || day === 6) weekend.push(r.wt);
    else weekday.push(r.wt);
  }
  if (!weekday.length || !weekend.length) return null;
  const wdAvg = Math.round(weekday.reduce((s, w) => s + w, 0) / weekday.length * 10) / 10;
  const weAvg = Math.round(weekend.reduce((s, w) => s + w, 0) / weekend.length * 10) / 10;
  const diff = Math.round((weAvg - wdAvg) * 10) / 10;
  return {
    weekdayAvg: wdAvg,
    weekendAvg: weAvg,
    diff,
    weekdayCount: weekday.length,
    weekendCount: weekend.length,
    heavier: diff > 0.2 ? "weekend" : diff < -0.2 ? "weekday" : "similar"
  };
}
function csvEscape(val) {
  const str = String(val ?? "");
  if (/[,"\r\n\t]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}
function calcWeightRangePosition(records) {
  if (records.length < 3) return null;
  const latest = records[records.length - 1].wt;
  const weights = records.map((r) => r.wt);
  const min = Math.min(...weights);
  const max = Math.max(...weights);
  const range = max - min;
  if (range === 0) return { position: 50, latest, min, max, zone: "middle" };
  const position = Math.round((latest - min) / range * 100);
  const zone = position <= 25 ? "low" : position >= 75 ? "high" : "middle";
  return { position, latest, min, max, zone };
}
function calcTagImpact(records) {
  if (records.length < 5) return null;
  const tagData = {};
  for (let i = 1; i < records.length; i++) {
    if (Date.parse(records[i].dt) - Date.parse(records[i - 1].dt) !== 864e5) continue;
    const note = [records[i - 1].note, ...records[i - 1].tags || []].join(" ");
    const diff = Math.round((records[i].wt - records[i - 1].wt) * 10) / 10;
    for (const tag of NOTE_TAGS) {
      if (note.split(/\s+/).includes(`#${tag}`)) {
        if (!tagData[tag]) tagData[tag] = { diffs: [], count: 0 };
        tagData[tag].diffs.push(diff);
        tagData[tag].count++;
      }
    }
  }
  const results = [];
  for (const [tag, data] of Object.entries(tagData)) {
    if (data.count < 3) continue;
    const avg2 = Math.round(data.diffs.reduce((s, d) => s + d, 0) / data.count * 100) / 100;
    results.push({ tag, avgChange: avg2, count: data.count });
  }
  if (!results.length) return null;
  results.sort((a, b) => a.avgChange - b.avgChange);
  return results;
}
function calcBestPeriod(records) {
  if (records.length < 7) return null;
  const result = {};
  for (const window2 of [7, 30]) {
    if (records.length < window2) continue;
    let bestChange = Infinity;
    let bestStart = 0;
    for (let i = 0; i <= records.length - window2; i++) {
      if (Date.parse(records[i + window2 - 1].dt) - Date.parse(records[i].dt) !== (window2 - 1) * 864e5) continue;
      const change2 = records[i + window2 - 1].wt - records[i].wt;
      if (change2 < bestChange) {
        bestChange = change2;
        bestStart = i;
      }
    }
    if (bestChange === Infinity) continue;
    result[window2] = {
      count: window2,
      change: Math.round(bestChange * 10) / 10,
      from: records[bestStart].dt,
      to: records[bestStart + window2 - 1].dt,
      startWeight: records[bestStart].wt,
      endWeight: records[bestStart + window2 - 1].wt
    };
  }
  return Object.keys(result).length ? result : null;
}
function calcWeeklyFrequency(records, weeks = 8) {
  if (!records.length) return null;
  const today = /* @__PURE__ */ new Date();
  today.setHours(0, 0, 0, 0);
  const firstDate = records.reduce((date, r) => r.dt < date ? r.dt : date, records[0].dt);
  const dayOfWeek = (today.getDay() + 6) % 7;
  const currentWeekStart = new Date(today);
  currentWeekStart.setDate(today.getDate() - dayOfWeek);
  const buckets = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const weekStart = new Date(currentWeekStart);
    weekStart.setDate(currentWeekStart.getDate() - w * 7);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    const startStr = `${weekStart.getFullYear()}-${String(weekStart.getMonth() + 1).padStart(2, "0")}-${String(weekStart.getDate()).padStart(2, "0")}`;
    const endStr = `${weekEnd.getFullYear()}-${String(weekEnd.getMonth() + 1).padStart(2, "0")}-${String(weekEnd.getDate()).padStart(2, "0")}`;
    const count = records.filter((r) => r.dt >= startStr && r.dt <= endStr).length;
    buckets.push({ startStr, endStr, count, active: endStr >= firstDate });
  }
  const maxCount = Math.max(...buckets.map((b) => b.count), 1);
  const totalRecords = buckets.reduce((s, b) => s + b.count, 0);
  const activeWeeks = buckets.filter((b) => b.active).length;
  const avgPerWeek = Math.round(totalRecords / Math.max(1, activeWeeks) * 10) / 10;
  return { buckets, maxCount, avgPerWeek, weeks, activeWeeks };
}
function calcWeightVelocity(records) {
  if (records.length < 3) return null;
  const calc = (days) => {
    const cutoff = /* @__PURE__ */ new Date();
    cutoff.setDate(cutoff.getDate() - days + 1);
    const cutoffStr = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, "0")}-${String(cutoff.getDate()).padStart(2, "0")}`;
    const recent = records.filter((r) => r.dt >= cutoffStr);
    if (recent.length < 2) return null;
    const first = recent[0];
    const last = recent[recent.length - 1];
    const daySpan = (Date.parse(last.dt) - Date.parse(first.dt)) / 864e5;
    if (daySpan < 1) return null;
    const dailyRate = (last.wt - first.wt) / daySpan;
    return {
      dailyRate: Math.round(dailyRate * 100) / 100,
      monthlyProjection: Math.round(dailyRate * 30 * 10) / 10,
      change: Math.round((last.wt - first.wt) * 10) / 10,
      days: Math.round(daySpan)
    };
  };
  const week = calc(7);
  const month = calc(30);
  if (!week && !month) return null;
  return { week, month };
}
function calcWeightVariance(records) {
  if (records.length < 5) return null;
  const last14 = records.slice(-14);
  const weights = last14.map((r) => r.wt);
  const avg2 = weights.reduce((s, w) => s + w, 0) / weights.length;
  if (avg2 === 0) return null;
  const variance = weights.reduce((s, w) => s + (w - avg2) ** 2, 0) / weights.length;
  const stdDev = Math.sqrt(variance);
  const cv = stdDev / avg2 * 100;
  const maxSwing = Math.round((Math.max(...weights) - Math.min(...weights)) * 10) / 10;
  const diffs = [];
  for (let i = 1; i < weights.length; i++) {
    diffs.push(Math.abs(weights[i] - weights[i - 1]));
  }
  const avgDailySwing = diffs.length ? Math.round(diffs.reduce((s, d) => s + d, 0) / diffs.length * 100) / 100 : 0;
  const level = cv < 0.5 ? "veryLow" : cv < 1 ? "low" : cv < 2 ? "moderate" : "high";
  return {
    cv: Math.round(cv * 100) / 100,
    stdDev: Math.round(stdDev * 100) / 100,
    avg: Math.round(avg2 * 10) / 10,
    maxSwing,
    avgDailySwing,
    count: weights.length,
    level
  };
}
function calcWeightPlateau(records) {
  if (records.length < 14) return null;
  const recent = records.slice(-14);
  const weights = recent.map((r) => r.wt);
  const min = Math.min(...weights);
  const max = Math.max(...weights);
  const range = Math.round((max - min) * 10) / 10;
  const avg2 = Math.round(weights.reduce((s, w) => s + w, 0) / weights.length * 10) / 10;
  const first = recent[0];
  const last = recent[recent.length - 1];
  const daySpan = Math.max(1, (/* @__PURE__ */ new Date(last.dt + "T00:00:00") - /* @__PURE__ */ new Date(first.dt + "T00:00:00")) / 864e5);
  const recentChange = Math.abs(last.wt - first.wt);
  let previousRate = null;
  if (records.length >= 28) {
    const prev = records.slice(-28, -14);
    const prevFirst = prev[0];
    const prevLast = prev[prev.length - 1];
    const prevDays = Math.max(1, (/* @__PURE__ */ new Date(prevLast.dt + "T00:00:00") - /* @__PURE__ */ new Date(prevFirst.dt + "T00:00:00")) / 864e5);
    previousRate = Math.round((prevLast.wt - prevFirst.wt) / prevDays * 100) / 100;
  }
  const isPlateau = range <= 1 && recentChange <= 0.5;
  return {
    isPlateau,
    days: Math.round(daySpan),
    range,
    avg: avg2,
    recentChange: Math.round(recentChange * 10) / 10,
    previousRate
  };
}
function calcRecordGaps(records) {
  if (records.length < 2) return null;
  const gaps = [];
  for (let i = 1; i < records.length; i++) {
    const prev = /* @__PURE__ */ new Date(records[i - 1].dt + "T00:00:00");
    const curr = /* @__PURE__ */ new Date(records[i].dt + "T00:00:00");
    const days = Math.round((curr - prev) / 864e5);
    if (days > 1) {
      prev.setDate(prev.getDate() + 1);
      curr.setDate(curr.getDate() - 1);
      gaps.push({ from: localDateStr(prev), to: localDateStr(curr), days: days - 1 });
    }
  }
  gaps.sort((a, b) => b.days - a.days);
  const totalDays = Math.max(1, (/* @__PURE__ */ new Date(records[records.length - 1].dt + "T00:00:00") - /* @__PURE__ */ new Date(records[0].dt + "T00:00:00")) / 864e5);
  const coverage = Math.round(records.length / (totalDays + 1) * 100);
  return {
    gaps: gaps.slice(0, 5),
    totalGaps: gaps.length,
    longestGap: gaps.length ? gaps[0].days : 0,
    coverage,
    totalDays: Math.round(totalDays),
    recordCount: records.length
  };
}
function calcMomentumScore(records, goalWeight = null) {
  if (records.length < 7) return null;
  let score = 50;
  const factors = [];
  const recent7 = records.slice(-7);
  const change7 = recent7[recent7.length - 1].wt - recent7[0].wt;
  const isLossGoal = !Number.isFinite(goalWeight) || goalWeight < records[0].wt;
  if (isLossGoal) {
    if (change7 < -0.3) {
      score += 20;
      factors.push("trendGood");
    } else if (change7 < 0) {
      score += 10;
      factors.push("trendOk");
    } else if (change7 > 0.3) {
      score -= 15;
      factors.push("trendBad");
    }
  } else {
    if (change7 > 0.3) {
      score += 20;
      factors.push("trendGood");
    } else if (change7 > 0) {
      score += 10;
      factors.push("trendOk");
    } else if (change7 < -0.3) {
      score -= 15;
      factors.push("trendBad");
    }
  }
  const now = /* @__PURE__ */ new Date();
  let freq = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    if (records.some((r) => r.dt === ds)) freq++;
  }
  if (freq >= 6) {
    score += 15;
    factors.push("consistencyHigh");
  } else if (freq >= 4) {
    score += 5;
    factors.push("consistencyMed");
  } else {
    score -= 10;
    factors.push("consistencyLow");
  }
  if (records.length >= 5) {
    const last5 = records.slice(-5).map((r) => r.wt);
    const avg5 = last5.reduce((s, w) => s + w, 0) / last5.length;
    const maxDev = Math.max(...last5.map((w) => Math.abs(w - avg5)));
    if (maxDev < 0.5) {
      score += 10;
      factors.push("stable");
    } else if (maxDev > 2) {
      score -= 10;
      factors.push("volatile");
    }
  }
  if (Number.isFinite(goalWeight)) {
    const latest = records[records.length - 1].wt;
    if (Math.abs(latest - goalWeight) < 1) {
      score += 5;
      factors.push("nearGoal");
    }
  }
  score = Math.max(0, Math.min(100, score));
  const level = score >= 75 ? "great" : score >= 50 ? "good" : score >= 25 ? "fair" : "low";
  return { score, level, factors };
}
function calcNextMilestones(records, heightCm = null) {
  if (!records.length) return null;
  const latest = records[records.length - 1].wt;
  const milestones = [];
  const nextRoundDown = Math.floor(latest);
  if (nextRoundDown >= WEIGHT_RANGE.min && nextRoundDown < latest) {
    milestones.push({
      type: "roundDown",
      target: nextRoundDown,
      remaining: Math.round((latest - nextRoundDown) * 10) / 10
    });
  }
  const next5Down = Math.floor(latest / 5) * 5;
  if (next5Down >= WEIGHT_RANGE.min && next5Down < latest && next5Down !== nextRoundDown) {
    milestones.push({
      type: "fiveDown",
      target: next5Down,
      remaining: Math.round((latest - next5Down) * 10) / 10
    });
  }
  if (heightCm) {
    const hm2 = (heightCm / 100) ** 2;
    const currentBMI = latest / hm2;
    const boundaries = [
      { bmi: 25, label: "normalMax" },
      { bmi: 30, label: "overMax" }
    ];
    for (const b of boundaries) {
      const targetWt = Math.round(b.bmi * hm2 * 10) / 10;
      if (currentBMI > b.bmi && targetWt < latest) {
        milestones.push({
          type: "bmiZone",
          target: targetWt,
          remaining: Math.round((latest - targetWt) * 10) / 10,
          bmiLabel: b.label,
          bmiValue: b.bmi
        });
      }
    }
  }
  if (heightCm) {
    const floor = 18.5 * (heightCm / 100) ** 2;
    const safe = milestones.filter((m) => m.target > floor);
    return safe.length ? safe.sort((a, b) => a.remaining - b.remaining).slice(0, 3) : null;
  }
  milestones.sort((a, b) => a.remaining - b.remaining);
  return milestones.length ? milestones.slice(0, 3) : null;
}
function calcSeasonality(records) {
  if (records.length < 30) return null;
  const monthData = Array.from({ length: 12 }, () => ({ sum: 0, count: 0 }));
  for (const r of records) {
    const month = parseInt(r.dt.slice(5, 7), 10) - 1;
    monthData[month].sum += r.wt;
    monthData[month].count++;
  }
  const avgs = monthData.map((m) => m.count > 0 ? Math.round(m.sum / m.count * 10) / 10 : null);
  const validAvgs = avgs.filter((a) => a !== null);
  if (validAvgs.length < 3) return null;
  const overallAvg = Math.round(validAvgs.reduce((s, a) => s + a, 0) / validAvgs.length * 10) / 10;
  const lightest = avgs.reduce((best, a, i) => a !== null && (best === null || a < avgs[best]) ? i : best, null);
  const heaviest = avgs.reduce((best, a, i) => a !== null && (best === null || a > avgs[best]) ? i : best, null);
  const seasonalRange = lightest !== null && heaviest !== null ? Math.round((avgs[heaviest] - avgs[lightest]) * 10) / 10 : 0;
  return {
    monthAvgs: avgs,
    counts: monthData.map((m) => m.count),
    overallAvg,
    lightestMonth: lightest,
    heaviestMonth: heaviest,
    seasonalRange
  };
}
function calcWeightDistribution(records, bucketSize = 1) {
  if (records.length < 5) return null;
  const weights = records.map((r) => r.wt);
  const min = Math.floor(Math.min(...weights));
  const max = Math.ceil(Math.max(...weights));
  if (min === max) return null;
  const buckets = [];
  for (let start = min; start < max; start += bucketSize) {
    const end = start + bucketSize;
    const count = weights.filter((w) => w >= start && w < end).length;
    buckets.push({ start, end, count });
  }
  const lastBucket = buckets[buckets.length - 1];
  lastBucket.count += weights.filter((w) => w === max).length;
  const maxCount = Math.max(...buckets.map((b) => b.count));
  const latest = weights[weights.length - 1];
  const latestBucketIdx = buckets.findIndex((b) => latest >= b.start && latest < b.end);
  const latestBucket = latestBucketIdx >= 0 ? latestBucketIdx : buckets.length - 1;
  const modeBucket = buckets.reduce((best, b, i) => b.count > buckets[best].count ? i : best, 0);
  return {
    buckets,
    maxCount,
    latestBucket,
    modeBucket,
    modeRange: `${buckets[modeBucket].start}-${buckets[modeBucket].end}`,
    total: records.length
  };
}
function calcDayOfWeekChange(records) {
  if (records.length < 7) return null;
  const sums = [0, 0, 0, 0, 0, 0, 0];
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (let i = 1; i < records.length; i++) {
    const prev = /* @__PURE__ */ new Date(records[i - 1].dt + "T00:00:00");
    const curr = /* @__PURE__ */ new Date(records[i].dt + "T00:00:00");
    const gap = Math.round((curr - prev) / 864e5);
    if (gap !== 1) continue;
    const dow = curr.getDay();
    const diff = records[i].wt - records[i - 1].wt;
    sums[dow] += diff;
    counts[dow]++;
  }
  const avgs = sums.map((s, i) => counts[i] > 0 ? Math.round(s / counts[i] * 100) / 100 : null);
  const valid = avgs.filter((a) => a !== null);
  if (valid.length < 3) return null;
  const worstDay = avgs.reduce((best, a, i) => a !== null && (best === null || a > avgs[best]) ? i : best, null);
  const bestDay = avgs.reduce((best, a, i) => a !== null && (best === null || a < avgs[best]) ? i : best, null);
  return { avgs, counts, worstDay: avgs[worstDay] > 0 ? worstDay : null, bestDay: avgs[bestDay] < 0 ? bestDay : null };
}
function calcPersonalRecords(records) {
  if (records.length < 3) return null;
  const weights = records.map((r) => r.wt);
  const allTimeLow = Math.min(...weights);
  const allTimeLowDate = records.find((r) => r.wt === allTimeLow)?.dt ?? null;
  let biggestDrop = 0;
  let biggestDropDate = null;
  for (let i = 1; i < records.length; i++) {
    if (Date.parse(records[i].dt) - Date.parse(records[i - 1].dt) !== 864e5) continue;
    const drop = records[i - 1].wt - records[i].wt;
    if (drop > biggestDrop) {
      biggestDrop = drop;
      biggestDropDate = records[i].dt;
    }
  }
  biggestDrop = Math.round(biggestDrop * 10) / 10;
  const best = calcBestPeriod(records)?.[7];
  const best7 = best?.change ?? null;
  const best7From = best?.from ?? null;
  const totalChange = Math.round((weights[weights.length - 1] - weights[0]) * 10) / 10;
  return {
    allTimeLow,
    allTimeLowDate,
    biggestDrop,
    biggestDropDate,
    best7DayChange: best7,
    best7DayFrom: best7From,
    totalChange,
    totalRecords: records.length,
    firstDate: records[0].dt,
    latestDate: records[records.length - 1].dt
  };
}
function calcWeightRegression(records) {
  if (records.length < 5) return null;
  const startDate = /* @__PURE__ */ new Date(records[0].dt + "T00:00:00");
  const points = records.map((r) => ({
    x: (/* @__PURE__ */ new Date(r.dt + "T00:00:00") - startDate) / 864e5,
    y: r.wt
  }));
  const n = points.length;
  const sumX = points.reduce((s, p) => s + p.x, 0);
  const sumY = points.reduce((s, p) => s + p.y, 0);
  const sumXY = points.reduce((s, p) => s + p.x * p.y, 0);
  const sumX2 = points.reduce((s, p) => s + p.x * p.x, 0);
  const denom = n * sumX2 - sumX * sumX;
  if (denom === 0) return null;
  const slope = (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;
  const meanY = sumY / n;
  const ssTotal = points.reduce((s, p) => s + (p.y - meanY) ** 2, 0);
  const ssResidual = points.reduce((s, p) => s + (p.y - (slope * p.x + intercept)) ** 2, 0);
  const r2 = ssTotal > 0 ? Math.round((1 - ssResidual / ssTotal) * 1e3) / 1e3 : 0;
  const totalDays = points[points.length - 1].x;
  const weeklyRate = Math.round(slope * 7 * 100) / 100;
  const direction = slope < -0.01 ? "losing" : slope > 0.01 ? "gaining" : "maintaining";
  const fit = r2 >= 0.7 ? "strong" : r2 >= 0.3 ? "moderate" : "weak";
  return {
    slope: Math.round(slope * 1e3) / 1e3,
    intercept: Math.round(intercept * 10) / 10,
    r2,
    weeklyRate,
    direction,
    fit,
    totalDays: Math.round(totalDays)
  };
}
function calcBMIHistory(records) {
  const withBMI = records.filter((r) => r.bmi != null && Number.isFinite(r.bmi));
  if (withBMI.length < 3) return null;
  const bmis = withBMI.map((r) => r.bmi);
  const first = Math.round(bmis[0] * 10) / 10;
  const latest = Math.round(bmis[bmis.length - 1] * 10) / 10;
  const min = Math.round(Math.min(...bmis) * 10) / 10;
  const max = Math.round(Math.max(...bmis) * 10) / 10;
  const change2 = Math.round((latest - first) * 10) / 10;
  const avg2 = Math.round(bmis.reduce((s, b) => s + b, 0) / bmis.length * 10) / 10;
  const zones = { under: 0, normal: 0, over: 0, obese: 0 };
  for (const b of bmis) {
    if (b < 18.5) zones.under++;
    else if (b < 25) zones.normal++;
    else if (b < 30) zones.over++;
    else zones.obese++;
  }
  const total = bmis.length;
  const zonePcts = {
    under: Math.round(zones.under / total * 100),
    normal: Math.round(zones.normal / total * 100),
    over: Math.round(zones.over / total * 100),
    obese: Math.round(zones.obese / total * 100)
  };
  const currentZone = latest < 18.5 ? "under" : latest < 25 ? "normal" : latest < 30 ? "over" : "obese";
  const improving = change2 < 0 && first >= 25 && latest >= 18.5;
  return { first, latest, min, max, change: change2, avg: avg2, zones: zonePcts, currentZone, improving, count: total };
}
function calcWeightHeatmap(records, anchor = /* @__PURE__ */ new Date()) {
  if (records.length < 7) return null;
  const sorted = [...records].sort((a, b) => a.dt.localeCompare(b.dt));
  const byDate = new Map(sorted.map((r) => [r.dt, r.wt]));
  const today = new Date(anchor);
  const dayOfWeek = today.getDay();
  const startOffset = dayOfWeek + 7 * 11;
  const weeks = [];
  let totalChanges = 0;
  let changeCount = 0;
  for (let w = 0; w < 12; w++) {
    const week = [];
    for (let d = 0; d < 7; d++) {
      const daysBack = startOffset - (w * 7 + d);
      const date = new Date(today);
      date.setDate(date.getDate() - daysBack);
      const ds = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      const wt = byDate.get(ds) ?? null;
      const prevDate = new Date(date);
      prevDate.setDate(prevDate.getDate() - 1);
      const prevDs = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, "0")}-${String(prevDate.getDate()).padStart(2, "0")}`;
      const prevWt = byDate.get(prevDs) ?? null;
      let change2 = null;
      if (wt != null && prevWt != null) {
        change2 = Math.round((wt - prevWt) * 100) / 100;
        totalChanges += Math.abs(change2);
        changeCount++;
      }
      week.push({ date: ds, weight: wt, change: change2, isFuture: daysBack < 0 });
    }
    weeks.push(week);
  }
  const avgChange = changeCount > 0 ? totalChanges / changeCount : 0.3;
  const threshold = Math.max(avgChange, 0.1);
  for (const week of weeks) {
    for (const day of week) {
      if (day.isFuture || day.weight == null) {
        day.level = 0;
      } else if (day.change == null) {
        day.level = 1;
      } else {
        const absChange = Math.abs(day.change);
        if (absChange < threshold * 0.5) day.level = 1;
        else if (absChange < threshold) day.level = 2;
        else if (absChange < threshold * 2) day.level = 3;
        else day.level = 4;
        day.direction = day.change < 0 ? "loss" : day.change > 0 ? "gain" : "same";
      }
    }
  }
  return { weeks, threshold: Math.round(threshold * 100) / 100, daysWithData: changeCount };
}
function calcStreakRewards(records) {
  if (records.length < 1) return null;
  const sorted = [...records].sort((a, b) => a.dt.localeCompare(b.dt));
  const today = /* @__PURE__ */ new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const dateSet = new Set(sorted.map((r) => r.dt));
  let streak = 0;
  const d = new Date(today);
  if (!dateSet.has(todayStr)) {
    d.setDate(d.getDate() - 1);
  }
  while (true) {
    const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    if (dateSet.has(ds)) {
      streak++;
      d.setDate(d.getDate() - 1);
    } else {
      break;
    }
  }
  const milestones = [3, 7, 14, 21, 30, 60, 90, 120, 180, 365];
  const earned = milestones.filter((m) => streak >= m);
  const next = milestones.find((m) => streak < m) || null;
  const nextRemaining = next ? next - streak : 0;
  let level = "starter";
  if (streak >= 365) level = "legend";
  else if (streak >= 180) level = "master";
  else if (streak >= 90) level = "expert";
  else if (streak >= 30) level = "dedicated";
  else if (streak >= 14) level = "committed";
  else if (streak >= 7) level = "steady";
  else if (streak >= 3) level = "beginner";
  return { streak, level, earned, next, nextRemaining, totalRecords: records.length };
}
function calcWeightConfidence(records) {
  if (records.length < 7) return null;
  const sorted = [...records].sort((a, b) => a.dt.localeCompare(b.dt));
  const recent = sorted.slice(-30);
  if (recent.length < 7) return null;
  const firstDate = /* @__PURE__ */ new Date(recent[0].dt + "T00:00:00");
  const xs = recent.map((r) => (/* @__PURE__ */ new Date(r.dt + "T00:00:00") - firstDate) / 864e5);
  const ys = recent.map((r) => r.wt);
  const n = xs.length;
  const sumX = xs.reduce((a, b) => a + b, 0);
  const sumY = ys.reduce((a, b) => a + b, 0);
  const sumXY = xs.reduce((a, x, i) => a + x * ys[i], 0);
  const sumX2 = xs.reduce((a, x) => a + x * x, 0);
  const denom = n * sumX2 - sumX * sumX;
  if (denom === 0) return null;
  const slope = (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;
  const residuals = xs.map((x, i) => ys[i] - (intercept + slope * x));
  const residualSq = residuals.reduce((a, r) => a + r * r, 0);
  const stdDev = Math.sqrt(residualSq / (n - 2));
  const latest = recent[recent.length - 1].wt;
  const lastDay = xs[xs.length - 1];
  const forecasts = [7, 14, 30].map((days) => {
    const futureX = lastDay + days;
    const predicted = intercept + slope * futureX;
    const margin = stdDev * 1.96;
    return {
      days,
      predicted: Math.round(predicted * 10) / 10,
      low: Math.round((predicted - margin) * 10) / 10,
      high: Math.round((predicted + margin) * 10) / 10,
      margin: Math.round(margin * 10) / 10
    };
  });
  const ssTotal = ys.reduce((a, y) => a + (y - sumY / n) ** 2, 0);
  const r2 = ssTotal > 0 ? 1 - residualSq / ssTotal : 0;
  let confidence = "low";
  if (r2 > 0.7 && n >= 14) confidence = "high";
  else if (r2 > 0.4 && n >= 7) confidence = "medium";
  return {
    dailyRate: Math.round(slope * 100) / 100,
    weeklyRate: Math.round(slope * 7 * 100) / 100,
    stdDev: Math.round(stdDev * 100) / 100,
    confidence,
    r2: Math.round(r2 * 100) / 100,
    forecasts,
    latest,
    dataPoints: n
  };
}
function calcGoalCountdown(records, goalWeight) {
  if (!goalWeight || records.length < 3) return null;
  const sorted = [...records].sort((a, b) => a.dt.localeCompare(b.dt));
  const latest = sorted[sorted.length - 1].wt;
  const remaining = Math.round((latest - goalWeight) * 10) / 10;
  const absRemaining = Math.abs(remaining);
  const first = sorted[0].wt;
  if (calcGoalProgress(sorted, goalWeight).remaining <= 0) {
    return { reached: true, latest, goal: goalWeight, remaining: 0, pct: 100 };
  }
  const totalToLose = first - goalWeight;
  const lost = first - latest;
  const pct2 = totalToLose !== 0 ? Math.max(0, Math.min(100, Math.round(lost / totalToLose * 100))) : 0;
  const recent = sorted.filter((r) => !r.synthetic).slice(-14);
  let etaDays = null;
  if (recent.length >= 3) {
    const daySpan = Math.max(1, Math.round((/* @__PURE__ */ new Date(recent[recent.length - 1].dt + "T00:00:00") - /* @__PURE__ */ new Date(recent[0].dt + "T00:00:00")) / 864e5));
    const rate = (recent[recent.length - 1].wt - recent[0].wt) / daySpan;
    if (rate < -0.01 && remaining > 0) {
      etaDays = Math.ceil(remaining / Math.abs(rate));
    } else if (rate > 0.01 && remaining < 0) {
      etaDays = Math.ceil(absRemaining / rate);
    }
  }
  return {
    reached: false,
    latest,
    goal: goalWeight,
    remaining,
    absRemaining,
    pct: pct2,
    etaDays,
    direction: remaining > 0 ? "lose" : "gain"
  };
}
function calcStreakBadges(records) {
  if (!records || records.length < 2) return null;
  const sorted = [...records].sort((a, b) => a.dt.localeCompare(b.dt));
  const dateSet = new Set(sorted.map((r) => r.dt));
  const dates = [...dateSet].sort();
  let longestStreak = 1;
  let currentRun = 1;
  for (let i = 1; i < dates.length; i++) {
    const prev = /* @__PURE__ */ new Date(dates[i - 1] + "T00:00:00");
    const curr = /* @__PURE__ */ new Date(dates[i] + "T00:00:00");
    const diffDays = Math.round((curr - prev) / 864e5);
    if (diffDays === 1) {
      currentRun++;
      longestStreak = Math.max(longestStreak, currentRun);
    } else {
      currentRun = 1;
    }
  }
  let currentStreak = 1;
  for (let i = dates.length - 1; i > 0; i--) {
    const curr = /* @__PURE__ */ new Date(dates[i] + "T00:00:00");
    const prev = /* @__PURE__ */ new Date(dates[i - 1] + "T00:00:00");
    const diffDays = Math.round((curr - prev) / 864e5);
    if (diffDays === 1) {
      currentStreak++;
    } else {
      break;
    }
  }
  const milestones = [3, 7, 14, 30, 60, 90];
  const icons = ["\u{1F525}", "\u2B50", "\u{1F4AA}", "\u{1F3C6}", "\u{1F48E}", "\u{1F451}"];
  const badges = milestones.map((days, i) => ({
    days,
    earned: longestStreak >= days,
    icon: icons[i]
  }));
  return { badges, longestStreak, currentStreak };
}
function calcNoteWordFrequency(records, topN = 10) {
  if (!records || records.length < 1) return null;
  const withNotes = records.filter((r) => r.note && r.note.trim().length > 0);
  if (withNotes.length < 2) return null;
  const stopWords = /* @__PURE__ */ new Set([
    "the",
    "a",
    "an",
    "is",
    "was",
    "are",
    "were",
    "be",
    "been",
    "to",
    "of",
    "in",
    "for",
    "and",
    "on",
    "at",
    "it",
    "by",
    "with",
    "as",
    "or",
    "but",
    "not",
    "no",
    "so",
    "if",
    "my",
    "i",
    "me",
    "we",
    "he",
    "she",
    "they",
    "this",
    "that",
    "from",
    "had",
    "has",
    "have",
    "\u306E",
    "\u306F",
    "\u304C",
    "\u3092",
    "\u306B",
    "\u3067",
    "\u3068",
    "\u3082",
    "\u305F",
    "\u3066",
    "\u3057",
    "\u306A",
    "\u3060",
    "\u3059\u308B",
    "\u3057\u305F",
    "\u3067\u3059",
    "\u307E\u3059",
    "\u306A\u3044",
    "\u3042\u308B",
    "\u3044\u308B",
    "\u3053\u3068",
    "\u3082\u306E",
    "\u305D\u306E",
    "\u3053\u306E"
  ]);
  const freq = {};
  for (const r of withNotes) {
    const cleaned = r.note.replace(/#\w+/g, "").trim();
    const words = cleaned.split(/[\s,、。.!?！？\-/]+/).filter((w) => w.length >= 2 && !stopWords.has(w.toLowerCase()));
    for (const w of words) {
      const key = w.toLowerCase();
      freq[key] = (freq[key] || 0) + 1;
    }
  }
  const sorted = Object.entries(freq).filter(([, count]) => count >= 2).sort((a, b) => b[1] - a[1]).slice(0, topN).map(([text, count]) => ({ text, count }));
  if (sorted.length === 0) return null;
  return {
    words: sorted,
    totalNotes: withNotes.length,
    totalWords: Object.values(freq).reduce((s, c) => s + c, 0)
  };
}
function calcShareText(records, goalWeight, heightCm) {
  if (!records || records.length < 2) return null;
  const sorted = [...records].sort((a, b) => a.dt.localeCompare(b.dt));
  const first = sorted[0];
  const latest = sorted[sorted.length - 1];
  const change2 = +(latest.wt - first.wt).toFixed(1);
  const days = Math.max(1, Math.round((new Date(latest.dt) - new Date(first.dt)) / 864e5));
  const sign = change2 > 0 ? "+" : "";
  const dates = new Set(sorted.map((r) => r.dt));
  const streak = countConsecutiveDateSet(dates, /* @__PURE__ */ new Date(`${latest.dt}T00:00:00`));
  let bmi = null;
  if (heightCm && heightCm > 0) {
    const hm = heightCm / 100;
    bmi = +(latest.wt / (hm * hm)).toFixed(1);
  }
  const goalPct = goalWeight > 0 ? calcGoalProgress(sorted, goalWeight)?.percent ?? null : null;
  return {
    currentWt: +latest.wt.toFixed(1),
    startWt: +first.wt.toFixed(1),
    change: change2,
    sign,
    days,
    streak,
    bmi,
    goalPct,
    totalRecords: sorted.length
  };
}
function calcEntryCountByMonth(records, numMonths = 6) {
  if (!records || records.length < 1) return null;
  const sorted = [...records].sort((a, b) => a.dt.localeCompare(b.dt));
  const latest = sorted[sorted.length - 1].dt;
  const latestDate = new Date(latest);
  const months = [];
  for (let i = numMonths - 1; i >= 0; i--) {
    const d = new Date(latestDate.getFullYear(), latestDate.getMonth() - i, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const daysInMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    const count = sorted.filter((r) => r.dt.startsWith(ym)).length;
    months.push({ yearMonth: ym, count, daysInMonth });
  }
  const maxCount = Math.max(...months.map((m) => m.count), 1);
  return { months, maxCount };
}
function calcDailyFluctuation(records) {
  if (!records || records.length < 3) return null;
  const sorted = [...records].sort((a, b) => a.dt.localeCompare(b.dt));
  const fluctuations = [];
  for (let i = 1; i < sorted.length; i++) {
    if (Date.parse(sorted[i].dt) - Date.parse(sorted[i - 1].dt) !== 864e5) continue;
    const diff = Math.abs(sorted[i].wt - sorted[i - 1].wt);
    fluctuations.push({
      dt: sorted[i].dt,
      change: Math.round(diff * 100) / 100
    });
  }
  if (!fluctuations.length) return null;
  const values = fluctuations.map((f) => f.change);
  const avg2 = Math.round(values.reduce((a, b) => a + b, 0) / values.length * 100) / 100;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const stableDays = values.filter((v) => v <= 0.3).length;
  const stablePct = Math.round(stableDays / values.length * 100);
  return {
    avgFluctuation: avg2,
    maxFluctuation: Math.round(max * 100) / 100,
    minFluctuation: Math.round(min * 100) / 100,
    fluctuations: fluctuations.slice(-14),
    stableDays,
    stablePct,
    totalDays: values.length
  };
}
function calcWeekOverWeek(records) {
  if (!records || records.length < 2) return null;
  const sorted = [...records].sort((a, b) => a.dt.localeCompare(b.dt));
  const latestDate = /* @__PURE__ */ new Date(sorted[sorted.length - 1].dt + "T00:00:00");
  const day = latestDate.getDay();
  const diffToMon = day === 0 ? 6 : day - 1;
  const thisMonday = new Date(latestDate);
  thisMonday.setDate(thisMonday.getDate() - diffToMon);
  const lastMonday = new Date(thisMonday);
  lastMonday.setDate(lastMonday.getDate() - 7);
  const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const thisMon = fmt(thisMonday);
  const lastMon = fmt(lastMonday);
  const thisWeek = sorted.filter((r) => r.dt >= thisMon);
  const lastWeek = sorted.filter((r) => r.dt >= lastMon && r.dt < thisMon);
  if (thisWeek.length === 0 || lastWeek.length === 0) return null;
  const avg2 = (arr) => Math.round(arr.reduce((s, r) => s + r.wt, 0) / arr.length * 10) / 10;
  const thisWeekAvg = avg2(thisWeek);
  const lastWeekAvg = avg2(lastWeek);
  const change2 = Math.round((thisWeekAvg - lastWeekAvg) * 10) / 10;
  const direction = change2 < 0 ? "down" : change2 > 0 ? "up" : "flat";
  return { thisMon, lastMon, thisWeekAvg, lastWeekAvg, change: change2, direction, thisWeekCount: thisWeek.length, lastWeekCount: lastWeek.length };
}
function calcTrendSummary(records) {
  if (!records || records.length < 2) return null;
  const sorted = [...records].sort((a, b) => a.dt.localeCompare(b.dt));
  const latestDt = sorted[sorted.length - 1].dt;
  const latestDate = /* @__PURE__ */ new Date(latestDt + "T00:00:00");
  const cutoff = new Date(latestDate);
  cutoff.setDate(cutoff.getDate() - 6);
  const cutoffStr = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, "0")}-${String(cutoff.getDate()).padStart(2, "0")}`;
  const recent = sorted.filter((r) => r.dt >= cutoffStr);
  if (recent.length < 2) {
    return { status: "insufficient", changeKg: 0, days: 0, latestWt: sorted[sorted.length - 1].wt, avgWt: sorted[sorted.length - 1].wt };
  }
  const first = recent[0].wt;
  const last = recent[recent.length - 1].wt;
  const changeKg = Math.round((last - first) * 10) / 10;
  const daySpan = Math.max(1, Math.round((/* @__PURE__ */ new Date(recent[recent.length - 1].dt + "T00:00:00") - /* @__PURE__ */ new Date(recent[0].dt + "T00:00:00")) / 864e5));
  const dailyRate = changeKg / daySpan;
  const avgWt = Math.round(recent.reduce((s, r) => s + r.wt, 0) / recent.length * 10) / 10;
  let status;
  if (dailyRate <= -0.15) status = "losing_fast";
  else if (dailyRate < -0.03) status = "losing";
  else if (dailyRate <= 0.03) status = "stable";
  else if (dailyRate < 0.15) status = "gaining";
  else status = "gaining_fast";
  return { status, changeKg, days: daySpan, latestWt: last, avgWt };
}
function calcTrackingAnniversary(records) {
  if (!records || records.length < 2) return null;
  const sorted = [...records].sort((a, b) => a.dt.localeCompare(b.dt));
  const firstDt = sorted[0].dt;
  const latestDt = sorted[sorted.length - 1].dt;
  const first = /* @__PURE__ */ new Date(firstDt + "T00:00:00");
  const latest = /* @__PURE__ */ new Date(latestDt + "T00:00:00");
  const totalDays = Math.round((latest - first) / 864e5);
  const milestones = [7, 30, 60, 90, 180, 365, 730, 1095];
  let milestone = null;
  let nextMilestone = milestones[0];
  for (const m of milestones) {
    if (totalDays >= m) {
      milestone = m;
    } else {
      nextMilestone = m;
      break;
    }
  }
  if (totalDays >= milestones[milestones.length - 1]) {
    nextMilestone = null;
  }
  const nextMilestoneDays = nextMilestone != null ? nextMilestone - totalDays : null;
  return { totalDays, milestone, nextMilestone, nextMilestoneDays, firstDt, latestDt };
}
function calcMonthlyChange(records, numMonths = 3) {
  if (!records || records.length < 2) return null;
  const sorted = [...records].sort((a, b) => a.dt.localeCompare(b.dt));
  const latestDate = /* @__PURE__ */ new Date(sorted[sorted.length - 1].dt + "T00:00:00");
  const months = [];
  for (let i = numMonths - 1; i >= 0; i--) {
    const d = new Date(latestDate.getFullYear(), latestDate.getMonth() - i, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const monthRecords = sorted.filter((r) => r.dt.startsWith(ym));
    if (monthRecords.length < 2) {
      months.push({ yearMonth: ym, startWt: null, endWt: null, change: null });
      continue;
    }
    const startWt = monthRecords[0].wt;
    const endWt = monthRecords[monthRecords.length - 1].wt;
    const change2 = Math.round((endWt - startWt) * 10) / 10;
    months.push({ yearMonth: ym, startWt, endWt, change: change2 });
  }
  const withChange = months.filter((m) => m.change !== null);
  const bestMonth = withChange.length > 0 ? withChange.reduce((a, b) => a.change < b.change ? a : b).yearMonth : null;
  const worstMonth = withChange.length > 0 ? withChange.reduce((a, b) => a.change > b.change ? a : b).yearMonth : null;
  return { months, bestMonth, worstMonth };
}
function calcWeightSparkline(records, count = 10) {
  if (!records || records.length < 3) return null;
  const sorted = [...records].sort((a, b) => a.dt.localeCompare(b.dt));
  const recent = sorted.slice(-count);
  const values = recent.map((r) => r.wt);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min;
  const bars = "\u2581\u2582\u2583\u2584\u2585\u2586\u2587\u2588";
  const sparkline = values.map((v) => {
    if (range === 0) return bars[3];
    const idx = Math.min(7, Math.floor((v - min) / range * 7.99));
    return bars[idx];
  }).join("");
  return { sparkline, min: Math.round(min * 10) / 10, max: Math.round(max * 10) / 10, values };
}
function calcDataCompleteness(records, totalDays = 30) {
  if (!records || records.length === 0) return null;
  const sorted = [...records].sort((a, b) => a.dt.localeCompare(b.dt));
  const latestDate = /* @__PURE__ */ new Date(sorted[sorted.length - 1].dt + "T00:00:00");
  const cutoff = new Date(latestDate);
  cutoff.setDate(cutoff.getDate() - totalDays + 1);
  const cutoffStr = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, "0")}-${String(cutoff.getDate()).padStart(2, "0")}`;
  const uniqueDays = new Set(sorted.filter((r) => r.dt >= cutoffStr).map((r) => r.dt));
  const recordedDays = uniqueDays.size;
  const pct2 = Math.round(recordedDays / totalDays * 100);
  let grade;
  if (pct2 >= 90) grade = "A";
  else if (pct2 >= 70) grade = "B";
  else if (pct2 >= 50) grade = "C";
  else if (pct2 >= 30) grade = "D";
  else grade = "F";
  return { recordedDays, totalDays, pct: pct2, grade };
}
function calcPersonalBest(records) {
  if (!records || records.length < 2) return null;
  const sorted = [...records].sort((a, b) => a.dt.localeCompare(b.dt));
  const currentWt = sorted[sorted.length - 1].wt;
  let allTimeLow = Infinity;
  let allTimeHigh = -Infinity;
  let lowDt = "";
  let highDt = "";
  for (const r of sorted) {
    if (r.wt < allTimeLow) {
      allTimeLow = r.wt;
      lowDt = r.dt;
    }
    if (r.wt > allTimeHigh) {
      allTimeHigh = r.wt;
      highDt = r.dt;
    }
  }
  const isNewLow = lowDt === sorted.at(-1).dt;
  const isNewHigh = highDt === sorted.at(-1).dt;
  const distFromLow = Math.round((currentWt - allTimeLow) * 10) / 10;
  const distFromHigh = Math.round((allTimeHigh - currentWt) * 10) / 10;
  return { allTimeLow, allTimeHigh, currentWt, isNewLow, isNewHigh, distFromLow, distFromHigh, lowDt, highDt };
}
function calcWeeklyReport(records) {
  const valid = (Array.isArray(records) ? records : []).filter((r) => r && isValidISODate(r.dt) && Number.isFinite(r.wt)).slice().sort((a, b) => a.dt.localeCompare(b.dt));
  if (!valid.length) return null;
  const byDate = new Map(valid.map((r) => [r.dt, r]));
  const end = /* @__PURE__ */ new Date(`${valid[valid.length - 1].dt}T00:00:00`);
  const shift2 = (base, days2) => {
    const d = new Date(base);
    d.setDate(d.getDate() + days2);
    return localDateStr(d);
  };
  const windowDays = (offset) => Array.from({ length: 7 }, (_, i) => {
    const dt = shift2(end, offset + i);
    const rec = byDate.get(dt);
    return { dt, wt: rec ? rec.wt : null, note: rec?.note || "" };
  });
  const current = windowDays(-6);
  const previous = windowDays(-13);
  const avgOf = (days2) => {
    const ws = days2.filter((d) => d.wt !== null).map((d) => d.wt);
    return ws.length ? Math.round(ws.reduce((a, b) => a + b, 0) / ws.length * 10) / 10 : null;
  };
  const avg2 = avgOf(current);
  const prevAvg = avgOf(previous);
  const days = current.map((d) => ({
    ...d,
    deviation: d.wt !== null && avg2 !== null ? Math.round((d.wt - avg2) * 10) / 10 : null
  }));
  const count = days.filter((d) => d.wt !== null).length;
  const prevCount = previous.filter((d) => d.wt !== null).length;
  let streak = 0;
  for (let i = 0; ; i--) {
    if (byDate.has(shift2(end, i))) streak++;
    else break;
  }
  const dow = calcDayOfWeekAvg(valid);
  let weekdayInsight = null;
  if (dow) {
    let best = -1, bestDev = 0;
    dow.avgs.forEach((a, i) => {
      if (a !== null && Math.abs(a - dow.overallAvg) > Math.abs(bestDev)) {
        bestDev = Math.round((a - dow.overallAvg) * 10) / 10;
        best = i;
      }
    });
    if (best >= 0 && bestDev !== 0) weekdayInsight = { dow: best, deviation: bestDev };
  }
  const tags = calcTagImpact(valid);
  return {
    startDate: current[0].dt,
    endDate: current[6].dt,
    days,
    count,
    avg: avg2,
    prevAvg,
    prevCount,
    diff: avg2 !== null && prevAvg !== null ? Math.round((avg2 - prevAvg) * 10) / 10 : null,
    remainingDays: Math.max(0, 7 - count),
    streak,
    weekdayInsight,
    tagInsight: tags?.[0] ? { tag: tags[0].tag, avgChange: tags[0].avgChange, count: tags[0].count } : null
  };
}
function buildSampleRecords(today = localDateStr()) {
  const end = /* @__PURE__ */ new Date(`${today}T00:00:00`);
  const records = [];
  for (let i = 59; i >= 0; i--) {
    const d = new Date(end);
    d.setDate(d.getDate() - i);
    const dow = d.getDay();
    const base = 72.8 - (59 - i) * 0.055;
    const wave = [0.4, 0.2, 0, -0.1, -0.2, -0.1, 0.3][dow] + Math.sin(i * 1.7) * 0.15;
    const wt = Math.round((base + wave) * 10) / 10;
    const note = dow === 2 || dow === 5 ? "#exercise" : dow === 6 ? "#alcohol" : "";
    const record = { dt: localDateStr(d), wt, bmi: calculateBMI(wt, 170), bf: null, note, source: "sample", imageName: "", createdAt: "" };
    if (i % 5 !== 4) {
      record.period = i % 2 ? "pm" : "am";
      if (i % 5 !== 3) {
        const gap = [0.4, -0.1, 0.2, 0, 0.5, -0.2, 0.3][dow];
        const other = Math.round((wt + (record.period === "am" ? gap : -gap)) * 100) / 100;
        record.alternate = { wt: other, bmi: calculateBMI(other, 170), source: "sample", note: "" };
      }
    }
    records.push(record);
  }
  return records;
}

// src/review.js
function shift(day, n) {
  if (!isValidISODate(day)) return "";
  const date = new Date(day);
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
}
var daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
var monday = (day) => shift(day, -((new Date(day).getUTCDay() + 6) % 7));
var avg = (values) => values.length ? Math.round(values.reduce((s, v) => s + v, 0) * 100 / values.length) / 100 : null;
var tagsOf = (text) => [...new Set((text || "").split(/\s+/).filter((t2) => /^#\S+$/u.test(t2)))];
function groups(rows, key) {
  const result = /* @__PURE__ */ new Map();
  for (const r of rows) {
    const id = key(r);
    if (!result.has(id)) result.set(id, []);
    result.get(id).push(r);
  }
  return result;
}
function aggregate(rows, mode) {
  if (!mode) return rows;
  const by = groups(rows, (r) => mode === "week" ? monday(r.dt) : r.dt.slice(0, 7));
  return [...by.values()].map((list) => ({
    dt: list.at(-1).dt,
    start: list[0].dt,
    count: list.length,
    wt: avg(list.map((r) => r.wt)),
    bf: avg(list.map((r) => r.bf).filter(Number.isFinite)),
    bmi: avg(list.map((r) => r.bmi).filter(Number.isFinite))
  }));
}
function readingGroup(row) {
  if (row.period !== "am" && row.period !== "pm") return "unassigned";
  if (row.alternate) return "paired";
  return row.period === "am" ? "amOnly" : "pmOnly";
}
function refine(rows, f, history) {
  if (!f.scale && !f.readings && !f.hour && !f.bmiMin && !f.bmiMax && !f.weekday && !f.delta && !f.tagQuery && !f.noTags && !f.pinned)
    return rows;
  const previous = new Map(history.map((r, i) => [r.dt, history[i - 1]]));
  return rows.filter((r) => {
    if (f.readings && readingGroup(r) !== f.readings) return false;
    if (f.scale && r.scale !== f.scale) return false;
    if (f.hour && r.measured?.slice(0, 2) !== f.hour) return false;
    if (f.weekday && String(new Date(r.dt).getUTCDay()) !== f.weekday) return false;
    if ((f.bmiMin || f.bmiMax) && (r.bmi == null || f.bmiMin && r.bmi < +f.bmiMin || f.bmiMax && r.bmi > +f.bmiMax))
      return false;
    if (f.delta && (!previous.get(r.dt) || Math.abs(r.wt - previous.get(r.dt).wt) + 1e-8 < +f.delta)) return false;
    if (f.pinned && !r.pinned) return false;
    const tags = tagsOf([r.note, ...r.tags || []].join(" "));
    if (f.noTags && tags.length) return false;
    const terms = (f.tagQuery || "").trim().split(/\s+/).filter(Boolean);
    return !terms.length || terms[f.anyTag ? "some" : "every"]((s) => tags.includes(s.startsWith("#") ? s : "#" + s));
  });
}
function bulkChange(rows, dates, action, value) {
  if (action === "remove") return rows.filter((r) => !dates.has(r.dt));
  return rows.map((r) => {
    if (!dates.has(r.dt)) return r;
    if (action === "clear") {
      const { versions, ...record } = r;
      return {
        ...record,
        note: "",
        ...record.alternate ? { alternate: { ...record.alternate, note: "" } } : {}
      };
    }
    if (tagsOf(r.note).includes(value)) return r;
    const note = [r.note, value].filter(Boolean).join(" ");
    if (note.length > 100) throw Error("length");
    return { ...r, note };
  });
}
function revision(record, next) {
  const { versions = [], ...old } = record;
  const editedAt = (/* @__PURE__ */ new Date()).toISOString();
  return { ...next, editedAt, versions: [{ at: editedAt, before: old }, ...versions].slice(0, 10) };
}
function splitHistory(rows) {
  const monthly = groups(rows, (r) => r.dt.slice(0, 7));
  return [...monthly].map(([month, list]) => {
    const values = list.map((r) => r.wt);
    return {
      month,
      n: list.length,
      first: values[0],
      last: values.at(-1),
      avg: avg(values),
      min: Math.min(...values),
      max: Math.max(...values)
    };
  });
}
function restAdjusted(rows, from, to, today) {
  const dates = new Set(rows.map((r) => r.dt));
  let day = dates.has(today) ? today : shift(today, -1), actual = 0, adjusted = 0, skipped = 0;
  const paused = from && to && from <= to;
  while (dates.has(day)) {
    actual++;
    day = shift(day, -1);
  }
  day = dates.has(today) ? today : shift(today, -1);
  while (day && rows.length && day >= rows[0].dt) {
    if (dates.has(day)) adjusted++;
    else if (paused && day >= from && day <= to) skipped++;
    else break;
    day = shift(day, -1);
  }
  return { actual, adjusted, skipped };
}

// src/reports.js
var round = (n) => Math.round(n * 100) / 100;
var average = (list) => avg(list.map((r) => r.wt));
var change = (list) => list.length > 1 ? round(list.at(-1).wt - list[0].wt) : "\u2014";
function spread(list) {
  const mean = average(list);
  return round(Math.sqrt(list.reduce((s, r) => s + (r.wt - mean) ** 2, 0) / list.length));
}
var pct = (a, b) => b ? round(100 * a / b) + "%" : "\u2014";
var classify = (rows, key) => [...groups(rows, key)].map(([id, list]) => [
  id,
  list.length,
  average(list),
  list[0].wt,
  list.at(-1).wt,
  change(list)
]);
function reportTables(rows, kind, today, lang2, dayName, prefs = {}) {
  if (!rows.length) return [];
  const reports = [];
  const add = (title, labels, data) => {
    if (data.length) reports.push({ title, labels, data });
  };
  const first = rows[0], last = rows.at(-1);
  const count = lang2("\u4EF6\u6570", "Count"), date = lang2("\u65E5\u4ED8", "Date"), mean = lang2("\u5E73\u5747", "Mean"), difference = lang2("\u5909\u5316", "Change");
  const columns = [lang2("\u671F\u9593", "Period"), count, mean, lang2("\u6700\u521D", "First"), lang2("\u6700\u5F8C", "Last"), difference];
  const week = monday(today);
  const since = (day) => rows.filter((r) => r.dt >= day && r.dt <= today);
  const deltas = rows.slice(1).map((r, i) => ({ dt: r.dt, gap: daysBetween(rows[i].dt, r.dt), wt: round(r.wt - rows[i].wt) }));
  if (kind === "month") {
    const months = splitHistory(rows).reverse();
    add(
      lang2("\u6708\u5225 (kg)", "Monthly (kg)"),
      [...columns, lang2("\u6700\u5C0F", "Low"), lang2("\u6700\u5927", "High")],
      months.map((m) => [m.month, m.n, m.avg, m.first, m.last, round(m.last - m.first), m.min, m.max])
    );
    add(
      lang2("\u6708\u5185\u306E\u5E73\u5747 (kg)", "Monthly thirds (kg)"),
      [columns[0], "1\u201310", "11\u201320", "21\u2013"],
      [...groups(rows, (r) => r.dt.slice(0, 7))].reverse().map(([month, list]) => [
        month,
        ...[0, 1, 2].map(
          (i) => average(list.filter((r) => Math.min(2, Math.floor((+r.dt.slice(8) - 1) / 10)) === i)) ?? "\u2014"
        )
      ])
    );
    add(
      lang2("\u56DB\u534A\u671F (kg)", "Quarterly (kg)"),
      columns,
      classify(rows, (r) => r.dt.slice(0, 4) + " Q" + Math.ceil(+r.dt.slice(5, 7) / 3)).reverse()
    );
    add(
      lang2("\u540C\u3058\u6708\u306E\u6BD4\u8F03 (kg)", "Compare across years (kg)"),
      [lang2("\u6708", "Month"), lang2("\u5E74", "Year"), mean, count],
      [...months].sort((a, b) => a.month.slice(5).localeCompare(b.month.slice(5))).map((m) => [m.month.slice(5), m.month.slice(0, 4), m.avg, m.n])
    );
  }
  if (kind === "week") {
    add(
      lang2("\u9031\u5225 (kg)\u30FB\u6708\u66DC\u59CB\u307E\u308A", "Weekly (kg) from Monday"),
      columns,
      classify(rows, (r) => monday(r.dt)).reverse()
    );
    const same = rows.filter((r) => r.dt >= shift(week, -7) && r.dt <= shift(today, -7));
    add(lang2("\u540C\u3058\u66DC\u65E5\u307E\u3067 (kg)", "Through the same weekday (kg)"), columns, [
      ...classify(since(week), () => week),
      ...classify(same, () => shift(week, -7))
    ]);
    const span = daysBetween(first.dt, today) + 1;
    add(
      lang2("\u66DC\u65E5\u5225", "By weekday"),
      [lang2("\u66DC\u65E5", "Day"), count, lang2("\u8A18\u9332\u7387", "Coverage"), "kg"],
      Array.from({ length: 7 }, (_, i) => {
        const list = rows.filter((r) => new Date(r.dt).getUTCDay() === i);
        const total = Math.floor(span / 7) + Number((i + 7 - new Date(first.dt).getUTCDay()) % 7 < span % 7);
        return [dayName(i), list.length, pct(list.length, total), average(list) ?? "\u2014"];
      })
    );
  }
  if (kind === "details") {
    const data = rows.filter((r) => r.measured);
    const span = circularSpread(data);
    if (span != null)
      add(
        lang2("\u6E2C\u5B9A\u6642\u523B\u3092\u542B\u3080\u6700\u77ED\u306E\u6642\u9593\u5E45", "Smallest time span covering measurement times"),
        [count, lang2("\u5206", "Minutes")],
        [[data.length, span]]
      );
    add(
      lang2("\u6E2C\u5B9A\u6642\u523B\u5225 (kg)", "By measurement hour (kg)"),
      columns,
      classify(data, (r) => r.measured.slice(0, 2) + ":00").sort((a, b) => a[0].localeCompare(b[0]))
    );
    add(lang2("\u79FB\u52D5\u5E73\u5747\u306E\u4EA4\u5DEE (kg)", "Moving average crossings (kg)"), [date, "7", "14"], crossings(rows));
    if (!prefs.noForecast)
      add(
        lang2("\u904E\u53BB\u6642\u70B9\u3067\u306E\u518D\u8A66\u7B97 (kg)", "Historical forecasts (kg)"),
        [lang2("\u57FA\u6E96", "As of"), date, lang2("\u63A8\u5B9A", "Estimate"), "kg", "\u0394"],
        forecastChecks(rows).reverse()
      );
    if (prefs.goalStart)
      add(
        lang2("\u76EE\u6A19\u8A2D\u5B9A\u5F8C (kg)", "Since goal start (kg)"),
        columns,
        classify(since(prefs.goalStart), () => prefs.goalStart)
      );
    if (prefs.band) {
      const { low, high } = prefs.band;
      const { data: data2, run } = bandStats(rows, low, high);
      add(
        low + " \u2013 " + high + " kg \xB7 " + lang2("\u6700\u7D42\u8A18\u9332\u65E5\u307E\u3067\u3002\u7A7A\u767D\u3067\u30EA\u30BB\u30C3\u30C8", "Through last entry. Gaps reset streak"),
        ["<", lang2("\u7BC4\u56F2\u5185", "Inside"), ">", lang2("\u9023\u7D9A\u65E5", "Streak"), date],
        [[...data2, run, last.dt]]
      );
    }
    const allowed = prefs.reminderDays?.length ? prefs.reminderDays : [1, 2, 3, 4, 5];
    const days = daysBetween(first.dt, today) + 1;
    const total = Math.floor(days / 7) * allowed.length + Array.from(
      { length: days % 7 },
      (_, i) => allowed.includes((new Date(first.dt).getUTCDay() + i) % 7)
    ).filter(Boolean).length;
    const matches = rows.filter((r) => allowed.includes(new Date(r.dt).getUTCDay())).length;
    add(
      lang2("\u6307\u5B9A\u66DC\u65E5\u306E\u8A18\u9332\u7387", "Coverage on selected weekdays"),
      [date, count, lang2("\u5BFE\u8C61\u65E5", "Eligible days"), "%"],
      [[allowed.map(dayName).join(" "), matches, total, pct(matches, total)]]
    );
  }
  if (kind === "notes") {
    const tags = /* @__PURE__ */ new Map();
    for (const row of rows)
      for (const tag of tagsOf([row.note, ...row.tags || []].join(" "))) tags.set(tag, (tags.get(tag) || 0) + 1);
    add(
      lang2("\u30BF\u30B0\u3092\u4F7F\u3063\u305F\u65E5\u6570", "Tagged days"),
      [lang2("\u30BF\u30B0", "Tag"), count],
      [...tags].sort((a, b) => b[1] - a[1])
    );
    add(
      lang2("\u30E1\u30E2\u306E\u983B\u51FA\u8A9E", "Frequent words"),
      [lang2("\u8A9E", "Word"), count],
      (calcNoteWordFrequency(rows)?.words || []).map(({ text, count: count2 }) => [text, count2])
    );
    const times = rows.filter((r) => r.createdAt && Number.isFinite(Date.parse(r.createdAt)));
    add(
      lang2("\u4F5C\u6210\u6642\u523B\u5225 (kg)", "By entry creation time (kg)"),
      columns,
      classify(times, (r) => String(new Date(r.createdAt).getHours()).padStart(2, "0") + ":00").sort(
        (a, b) => a[0].localeCompare(b[0])
      )
    );
    const notes = rows.filter((r) => r.note?.trim()).length, fat = rows.filter((r) => Number.isFinite(r.bf)).length;
    add(
      lang2("\u5165\u529B\u72B6\u6CC1", "Completion"),
      ["", count, "%"],
      [
        [lang2("\u30E1\u30E2", "Note"), notes, pct(notes, rows.length)],
        [lang2("\u4F53\u8102\u80AA\u7387", "Body fat"), fat, pct(fat, rows.length)]
      ]
    );
  }
  if (kind === "changes") {
    const sorted = [...deltas].sort((a, b) => Math.abs(b.wt) - Math.abs(a.wt));
    add(
      lang2("\u524D\u56DE\u5DEE\u306E\u5927\u304D\u3044\u9806 (kg)", "Largest absolute changes (kg)"),
      [date, difference, lang2("\u9593\u9694\uFF08\u65E5\uFF09", "Gap days"), lang2("\u8981\u78BA\u8A8D", "Check")],
      sorted.map((r) => [r.dt, r.wt, r.gap, Math.abs(r.wt) >= 2 ? "\u2691" : ""])
    );
    const bins = [
      ...groups(
        deltas.filter((r) => r.gap === 1),
        (r) => Math.floor(r.wt * 2) / 2
      )
    ].sort(([a], [b]) => a - b);
    add(
      lang2("\u9023\u7D9A\u65E5\u306E\u5897\u6E1B\u5206\u5E03 (kg)", "Daily change distribution (kg)"),
      ["\u2265", "<", count],
      bins.map(([k, g]) => [k, k + 0.5, g.length])
    );
    add(
      lang2("\u671F\u9593\u3054\u3068\u306E\u30DA\u30FC\u30B9\u3068\u3070\u3089\u3064\u304D", "Rate and spread"),
      [lang2("\u65E5\u6570", "Days"), count, difference, "kg / " + lang2("\u65E5", "day"), "\u03C3 kg", "%"],
      [7, 14, 30, 90, 180, 365].map((n) => {
        const list = since(shift(today, 1 - n));
        if (list.length < 2) return null;
        return [
          n,
          list.length,
          change(list),
          round(change(list) / daysBetween(list[0].dt, list.at(-1).dt)),
          spread(list),
          pct(change(list), list[0].wt)
        ];
      }).filter(Boolean)
    );
    for (const width of [0.5, 1]) {
      const histogram = [...groups(rows, (r) => Math.floor(r.wt / width) * width)].sort(([a], [b]) => a - b);
      add(
        lang2("\u4F53\u91CD\u5206\u5E03", "Distribution") + " \xB7 " + width + " kg",
        ["\u2265", "<", count],
        histogram.map(([a, list]) => [a, a + width, list.length])
      );
    }
    const runs = [];
    for (const r of deltas) {
      if (r.gap !== 1) continue;
      const sign = Math.sign(r.wt), prior = runs.at(-1);
      if (prior && prior.sign === sign && shift(prior.end, 1) === r.dt) {
        prior.end = r.dt;
        prior.n++;
        prior.sum += r.wt;
      } else runs.push({ start: shift(r.dt, -1), end: r.dt, sign, n: 1, sum: r.wt });
    }
    add(
      lang2("\u540C\u3058\u65B9\u5411\u306E\u9023\u7D9A\u65E5", "Consecutive changes"),
      [columns[3], columns[4], lang2("\u56DE", "Steps"), "kg"],
      runs.reverse().filter((r) => r.n > 1).map((r) => [r.start, r.end, r.n, round(r.sum)])
    );
  }
  if (kind === "habits") {
    const badges = calcStreakBadges(rows);
    const stops = [1, 10, 30, 50, 100, 180, 365, 730, 1e3];
    for (let n = 1500; n <= rows.length; n += 500) stops.push(n);
    const points = stops.filter((n) => n <= rows.length).map((n) => [n, rows[n - 1].dt]);
    add(lang2("\u7BC0\u76EE\u306E\u5E74\u8868", "Milestone timeline"), [count, date], points);
    add(
      lang2("\u9031\u3054\u3068\u306E\u8A18\u9332\u76EE\u6A19", "Weekly goal"),
      [columns[0], count, lang2("\u76EE\u6A19", "Goal"), "%"],
      prefs.weeklyTarget > 0 ? [...groups(rows, (r) => monday(r.dt))].reverse().map(([k, list]) => [k, list.length, prefs.weeklyTarget, pct(list.length, +prefs.weeklyTarget)]) : []
    );
    for (const [key, list] of groups(rows, (r) => r.dt.slice(0, 4))) {
      if (key === first.dt.slice(0, 4)) continue;
      const dt = key + first.dt.slice(4), anniversary = Number.isNaN(Date.parse(dt)) ? dt : new Date(dt).toISOString().slice(0, 10);
      if (anniversary <= today)
        add(
          lang2("\u8A18\u9332\u958B\u59CB\u306E\u5468\u5E74\uFF082\u670829\u65E5\u306F\u5E73\u5E743\u67081\u65E5\uFF09", "Anniversary (Feb 29 moves to March 1)"),
          [date, lang2("\u5E74", "Years"), lang2("\u305D\u306E\u5E74\u306E\u4EF6\u6570", "Entries that year")],
          [[anniversary, +key - Number(first.dt.slice(0, 4)), list.length]]
        );
    }
    add(
      lang2("\u9023\u7D9A\u65E5\u6570", "Streak milestones"),
      [lang2("\u65E5\u6570", "Days"), lang2("\u9054\u6210", "Earned")],
      (badges?.badges || []).map((b) => [b.days, b.earned ? b.icon : "\u2014"])
    );
    const next = [1, 10, 30, 50, 100, 180, 365, 730, 1e3].find((n) => n > rows.length) || Math.ceil((rows.length + 1) / 500) * 500;
    add(lang2("\u6B21\u306E\u7BC0\u76EE", "Next milestone"), [count, lang2("\u6B8B\u308A", "Remaining")], [[next, next - rows.length]]);
    const past = rows.find((r) => r.dt === +last.dt.slice(0, 4) - 1 + last.dt.slice(4));
    if (past)
      add(
        lang2("1\u5E74\u524D\u306E\u540C\u65E5", "Year ago"),
        [date, "kg", difference],
        [
          [past.dt, past.wt, "\u2014"],
          [last.dt, last.wt, round(last.wt - past.wt)]
        ]
      );
  }
  return reports;
}
function periodComparison(rows, a, b, n) {
  return [a, b].map((from) => {
    const to = shift(from, n - 1), list = rows.filter((r) => r.dt >= from && r.dt <= to);
    return { from, to, count: list.length, delta: change(list), mean: average(list) };
  });
}
function pairedReadingReport(rows, today, period = "30") {
  const from = period === "all" ? "" : recentRange(today, Number(period)).from;
  const dates = /* @__PURE__ */ new Map();
  const valid = (kg) => Number.isFinite(kg) && kg >= WEIGHT_RANGE.min && kg <= WEIGHT_RANGE.max;
  for (const row of rows) {
    if (typeof row?.dt !== "string" || !isValidISODate(row.dt) || row.dt < from || row.dt > today) continue;
    dates.set(row.dt, dates.has(row.dt) ? null : row);
  }
  const pairs = [];
  const counts = { amOnly: 0, pmOnly: 0, unassigned: 0, excluded: 0 };
  let amSum = 0, pmSum = 0;
  for (const row of dates.values()) {
    if (!row || !valid(row.wt) || row.alternate != null && !valid(row.alternate.wt)) {
      counts.excluded++;
      continue;
    }
    const group = readingGroup(row);
    if (group !== "paired") {
      counts[group]++;
      continue;
    }
    const am = Math.round(100 * (row.period === "am" ? row.wt : row.alternate.wt));
    const pm = Math.round(100 * (row.period === "pm" ? row.wt : row.alternate.wt));
    amSum += am;
    pmSum += pm;
    pairs.push({ dt: row.dt, am: am / 100, pm: pm / 100, delta: (pm - am) / 100 });
  }
  pairs.sort((a, b) => b.dt.localeCompare(a.dt));
  const mean = (total) => {
    const rounded = Math.round(Math.abs(total) / pairs.length);
    return rounded === 0 ? 0 : Math.sign(total) * rounded / 100;
  };
  return {
    from,
    to: today,
    pairs,
    ...counts,
    means: pairs.length ? { am: mean(amSum), pm: mean(pmSum), delta: mean(pmSum - amSum) } : null
  };
}
function stableRanges(rows, n, limit) {
  const result = [];
  for (let i = n - 1; i < rows.length; i++) {
    const first = rows[i - n + 1], last = rows[i];
    if (daysBetween(first.dt, last.dt) !== n - 1) continue;
    const values = rows.slice(i - n + 1, i + 1).map((r) => r.wt);
    const span = round(Math.max(...values) - Math.min(...values));
    if (span <= limit) result.push([first.dt, last.dt, span]);
  }
  return result;
}
function bandStats(rows, low, high) {
  const data = [0, 0, 0];
  let run = 0, previous;
  for (const r of rows) {
    const group = r.wt < low ? 0 : r.wt > high ? 2 : 1;
    data[group]++;
    run = group === 1 ? previous && daysBetween(previous, r.dt) === 1 ? run + 1 : 1 : 0;
    previous = r.dt;
  }
  return { data, run };
}
function circularSpread(rows) {
  const minutes = rows.filter((r) => r.measured).map((r) => Number(r.measured.slice(0, 2)) * 60 + Number(r.measured.slice(3))).sort((a, b) => a - b);
  if (minutes.length < 2) return null;
  return 1440 - Math.max(...minutes.map((x, i) => (minutes[i + 1] ?? minutes[0] + 1440) - x));
}
function crossings(rows) {
  const result = [];
  let prev;
  for (let i = 13; i < rows.length; i++) {
    const a = average(rows.slice(i - 6, i + 1)), b = average(rows.slice(i - 13, i + 1));
    if (prev && (a - b) * prev < 0) result.push([rows[i].dt, a, b]);
    if (a !== b) prev = a - b;
  }
  return result;
}
function forecastChecks(rows) {
  const result = [];
  for (let i = 7; i < rows.length; i++) {
    const prior = rows[i - 1], current = rows[i], gap = daysBetween(prior.dt, current.dt);
    if (gap > 14) continue;
    const forecast = calcTrendForecast(rows.slice(Math.max(0, i - 14), i), gap, prior.dt);
    const expected = forecast?.forecast.at(-1);
    if (expected?.dayOffset === gap)
      result.push([prior.dt, current.dt, expected.weight, current.wt, round(current.wt - expected.weight)]);
  }
  return result;
}

// src/reminder.js
var notificationId = 90401;
function usesSlots(s) {
  return !!(s.retryTime || s.snoozeAt || Number.isFinite(s.fixedOffset) || s.skipRecorded || s.weekendTime || s.pauseThrough || s.reminderDays?.length < 7);
}
function upcoming(time, options = {}, limit = 48) {
  const now = options.now || /* @__PURE__ */ new Date(), result = [];
  const fixed = Number.isFinite(options.fixedOffset);
  const wall = fixed ? new Date(now.getTime() - options.fixedOffset * 6e4) : now;
  const year = fixed ? wall.getUTCFullYear() : wall.getFullYear(), month = fixed ? wall.getUTCMonth() : wall.getMonth(), date = fixed ? wall.getUTCDate() : wall.getDate();
  for (let i = 0; i < limit; i++) {
    const day = new Date(Date.UTC(year, month, date + i));
    const weekday = day.getUTCDay(), iso = day.toISOString().slice(0, 10);
    if (options.pauseThrough && iso <= options.pauseThrough) continue;
    if (options.reminderDays && !options.reminderDays.includes(weekday)) continue;
    const recorded = i === 0 && options.recorded;
    if (recorded && options.skipRecorded) continue;
    const selected = (weekday === 0 || weekday === 6) && options.weekendTime || time;
    const times = options.retryTime && !recorded && options.retryTime > selected ? [selected, options.retryTime] : [selected];
    if (!i && options.snoozeAt && options.snoozeDay === iso) {
      const later = new Date(options.snoozeAt);
      if (later > now) result.push({ index: result.length, at: later });
      continue;
    }
    for (const value of times) {
      const [hour, minute] = value.split(":").map(Number);
      const at = fixed ? new Date(day.getTime() + (hour * 60 + minute + options.fixedOffset) * 6e4) : new Date(year, month, date + i, hour, minute);
      if (at > now) result.push({ index: options.retryTime ? result.length : i, at });
      if (result.length >= limit) return result;
    }
  }
  return result;
}
async function configureReminder(plugin, enabled, time, title, body, options = {}) {
  const slots = Array.from({ length: 48 }, (_, i) => ({ id: notificationId + 1 + i }));
  if (!enabled) {
    await plugin.cancel({ notifications: [{ id: notificationId }, ...slots] });
    return [];
  }
  let permission = await plugin.checkPermissions();
  if (options.background && permission.display !== "granted") return;
  if (permission.display === "prompt" || permission.display === "prompt-with-rationale") {
    permission = await plugin.requestPermissions();
  }
  if (permission.display !== "granted") throw new Error("denied");
  const sound = options.soundOn ? { sound: "default" } : {};
  const [hour, minute] = time.split(":").map(Number);
  if (usesSlots(options)) {
    const notifications = upcoming(time, options).map(({ index, at }) => ({
      ...slots[index],
      ...sound,
      title,
      body,
      schedule: { at }
    }));
    if (notifications.length) await plugin.schedule({ notifications });
    const keep = new Set(notifications.map((n) => n.id));
    await plugin.cancel({ notifications: [{ id: notificationId }, ...slots.filter((s) => !keep.has(s.id))] });
    return [...keep];
  }
  await plugin.schedule({
    notifications: [
      {
        id: notificationId,
        ...sound,
        title,
        body,
        schedule: { on: { hour, minute }, repeats: true }
      }
    ]
  });
  await plugin.cancel({ notifications: slots });
  return [notificationId];
}
async function verifyReminders(plugin, enabled, skipRecorded, expectedIds) {
  const { notifications } = await plugin.getPending();
  const ids = new Set(
    notifications.map((n) => n.id).filter((id) => id >= notificationId && id <= notificationId + 48)
  );
  const correct = expectedIds ? ids.size === expectedIds.length && expectedIds.every((id) => ids.has(id)) : !enabled ? !ids.size : skipRecorded ? !ids.has(notificationId) : ids.size === 1 && ids.has(notificationId);
  if (!correct) throw Error("pending");
}

// node_modules/@capacitor/local-notifications/dist/esm/index.js
init_dist();

// node_modules/@capacitor/local-notifications/dist/esm/definitions.js
var Weekday;
(function(Weekday2) {
  Weekday2[Weekday2["Sunday"] = 1] = "Sunday";
  Weekday2[Weekday2["Monday"] = 2] = "Monday";
  Weekday2[Weekday2["Tuesday"] = 3] = "Tuesday";
  Weekday2[Weekday2["Wednesday"] = 4] = "Wednesday";
  Weekday2[Weekday2["Thursday"] = 5] = "Thursday";
  Weekday2[Weekday2["Friday"] = 6] = "Friday";
  Weekday2[Weekday2["Saturday"] = 7] = "Saturday";
})(Weekday || (Weekday = {}));

// node_modules/@capacitor/local-notifications/dist/esm/index.js
var LocalNotifications = registerPlugin("LocalNotifications", {
  web: () => Promise.resolve().then(() => (init_web(), web_exports)).then((m) => new m.LocalNotificationsWeb())
});

// src/history.js
function validStoredWeight(value) {
  if (!Number.isFinite(value)) return false;
  const rounded = Math.round(value * 100) / 100;
  return Math.abs(value - rounded) <= Number.EPSILON * Math.abs(value) * 2 && validateWeight(rounded).valid;
}
function readExtras(row) {
  const extras = {};
  if (typeof row.scale === "string") extras.scale = row.scale.slice(0, 32);
  if (row.measured != null) {
    if (typeof row.measured !== "string" || row.measured && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(row.measured)) return null;
    extras.measured = row.measured;
  }
  if (Array.isArray(row.tags)) extras.tags = row.tags.filter((x) => typeof x === "string" && /^#\S+$/.test(x));
  if (typeof row.pinned === "boolean") extras.pinned = row.pinned;
  if (["am", "pm"].includes(row.period)) extras.period = row.period;
  if (row.alternate != null) {
    const other = row.alternate;
    const fat = validateBodyFat(other.bf);
    if (!extras.period || !validStoredWeight(other.wt) || !fat.valid || typeof (other.note ?? "") !== "string") return null;
    extras.alternate = {
      wt: other.wt,
      bf: fat.bodyFat,
      bmi: validBMI(other.wt, other.bmi),
      note: limitNote(other.note),
      source: ["manual", "voice", "quick", "photo"].includes(other.source) ? other.source : "import",
      imageName: typeof other.imageName === "string" ? other.imageName.slice(0, 255) : "",
      createdAt: typeof other.createdAt === "string" && Number.isFinite(Date.parse(other.createdAt)) ? other.createdAt : null
    };
  }
  return extras;
}
var READING_KEYS = ["wt", "bmi", "bf", "note", "source", "imageName", "createdAt"];
var otherPeriod = (period) => period === "am" ? "pm" : "am";
var has = (row, key) => Object.prototype.hasOwnProperty.call(row, key);
function keepMissing(row, stored, absent, absentOther) {
  const next = { ...row };
  const period = stored.period || (row.alternate ? "am" : row.period);
  const matched = row.period ? { [period]: stored, [otherPeriod(period)]: stored.alternate } : null;
  for (const key of absent) {
    if (matched && key === "alternate") continue;
    const from = matched && READING_KEYS.includes(key) ? matched[row.period] : stored;
    if (from && has(from, key)) next[key] = from[key];
  }
  const other = matched?.[otherPeriod(row.period)];
  if (other) {
    const keys = absent.includes("alternate") ? READING_KEYS : row.alternate ? absentOther : [];
    if (keys.length) next.alternate = {
      ...next.alternate,
      ...Object.fromEntries(keys.filter((key) => has(other, key)).map((key) => [key, other[key]]))
    };
  }
  return next;
}
function planImport(current, rows, today, parseErrors = 0, heightCm = null) {
  const local = new Map(current.map((r) => [r.dt, r]));
  const incoming = /* @__PURE__ */ new Map();
  const bmiWarnings = [];
  const variants = /* @__PURE__ */ new Map(), missing = /* @__PURE__ */ new WeakMap(), missingOther = /* @__PURE__ */ new WeakMap(), longNotes = /* @__PURE__ */ new Set();
  const reasons = /* @__PURE__ */ new Map();
  let skipped = parseErrors;
  for (const [index, row] of rows.entries()) {
    const fat = validateBodyFat(row?.bf);
    const extras = row && readExtras(row);
    const invalid = typeof row?.dt !== "string" || !isValidISODate(row.dt) || row.dt > today ? "date" : !validStoredWeight(row.wt) ? "weight" : row.bf != null && !["string", "number"].includes(typeof row.bf) || !fat.valid ? "bodyFat" : !extras ? "alternate" : row.note != null && typeof row.note !== "string" ? "note" : null;
    if (invalid) {
      skipped++;
      if (!reasons.has(invalid)) reasons.set(invalid, { first: index + 1, count: 0 });
      reasons.get(invalid).count++;
      continue;
    }
    if (incoming.has(row.dt)) skipped++;
    const height = typeof heightCm === "function" ? heightCm(row.dt) : heightCm;
    const expected = calculateBMI(row.wt, height);
    const bmi = validBMI(row.wt, row.bmi);
    const mismatch = row.bmi != null && (!bmi || expected && Math.abs(expected - bmi) > 0.11);
    const other = extras.alternate;
    const otherMismatch = other && row.alternate.bmi != null && (!other.bmi || calculateBMI(other.wt, height) && Math.abs(calculateBMI(other.wt, height) - other.bmi) > 0.11);
    if (otherMismatch) other.bmi = null;
    if (mismatch || otherMismatch) bmiWarnings.push(row.dt);
    const record = {
      ...extras,
      dt: row.dt,
      wt: row.wt,
      bf: fat.bodyFat,
      bmi: mismatch ? null : bmi,
      note: limitNote(row.note),
      source: ["manual", "voice", "quick", "photo"].includes(row.source) ? row.source : "import",
      imageName: typeof row.imageName === "string" ? row.imageName.slice(0, 255) : "",
      createdAt: typeof row.createdAt === "string" && Number.isFinite(Date.parse(row.createdAt)) ? row.createdAt : null
    };
    if (typeof row.editedAt === "string" && Number.isFinite(Date.parse(row.editedAt))) record.editedAt = row.editedAt;
    if (row.note?.length > 100 || row.alternate?.note?.length > 100) longNotes.add(row.dt);
    const absent = ["bf", "note", "imageName", "source", "createdAt", "period", "alternate", "tags", "pinned", "measured", "scale"].filter((k) => !has(row, k));
    missing.set(record, absent);
    missingOther.set(record, row.alternate ? READING_KEYS.filter((k) => k !== "bmi" && !has(row.alternate, k)) : []);
    if (!variants.has(row.dt)) variants.set(row.dt, []);
    variants.get(row.dt).push(record);
    incoming.set(row.dt, record);
  }
  const duplicates = [...incoming.keys()].filter((date) => local.has(date)).length;
  return {
    bmiWarnings,
    longNotes,
    reasons,
    variants,
    repeated: [...variants.values()].reduce((n, items) => n + items.length - 1, 0),
    added: incoming.size - duplicates,
    duplicates,
    skipped,
    merge(replace, selections = /* @__PURE__ */ new Map(), preserveMissing = false) {
      const result = new Map(local);
      for (const [date, row] of incoming) {
        if (!replace && result.has(date)) continue;
        const chosen = variants.get(date)[selections.get(date)] || row;
        result.set(date, preserveMissing && local.has(date) ? keepMissing(chosen, local.get(date), missing.get(chosen), missingOther.get(chosen)) : { ...chosen });
      }
      return [...result.values()].sort((a, b) => a.dt.localeCompare(b.dt));
    }
  };
}
function storeChanges(storage, changes, onPartial = () => {
}) {
  const previous = [];
  try {
    for (const [key, value] of Object.entries(changes)) {
      const before = storage.getItem(key);
      const after = JSON.stringify(value);
      if (before === after) continue;
      storage.setItem(key, after);
      previous.push([key, before]);
    }
    return true;
  } catch {
    const failed = [];
    for (const [key, value] of previous.reverse()) {
      try {
        if (value === null) storage.removeItem(key);
        else storage.setItem(key, value);
      } catch {
        failed.push(key);
      }
    }
    if (failed.length) onPartial(failed);
    return false;
  }
}
function validBMI(weight, bmi) {
  return Number.isFinite(bmi) && bmi >= calculateBMI(weight, 250) && bmi <= calculateBMI(weight, 80) ? bmi : null;
}
function inspectHistory(rows) {
  const records = [], seen = /* @__PURE__ */ new Set();
  let invalid = 0, duplicates = 0;
  for (const row of rows) {
    if (typeof row?.dt !== "string" || !isValidISODate(row.dt) || !validStoredWeight(row.wt) || !validateBodyFat(row.bf).valid || row.note != null && typeof row.note !== "string") {
      invalid++;
      continue;
    }
    if (seen.has(row.dt)) duplicates++;
    seen.add(row.dt);
    const extras = readExtras(row);
    if (!extras) {
      invalid++;
      continue;
    }
    const clean = { ...row, ...extras };
    if (!Array.isArray(row.tags)) delete clean.tags;
    if (!Array.isArray(row.versions)) delete clean.versions;
    if (!extras.period) delete clean.period;
    if (row.bmi != null) clean.bmi = validBMI(row.wt, row.bmi);
    if (row.bf != null) clean.bf = validateBodyFat(row.bf).bodyFat;
    if (row.source != null && typeof row.source !== "string") clean.source = "import";
    records.push(clean);
  }
  records.sort((a, b) => a.dt.localeCompare(b.dt));
  return { records, invalid, duplicates };
}
function indexHistory(rows) {
  const positions = /* @__PURE__ */ new Map();
  let low = Infinity, high = -Infinity;
  rows.forEach((r, i) => {
    positions.set(r, i);
    low = Math.min(low, r.wt);
    high = Math.max(high, r.wt);
  });
  return { rows, positions, low, high };
}
function newestPage(rows, page, size) {
  const end = Math.max(0, rows.length - page * size);
  return rows.slice(Math.max(0, end - size), end).reverse();
}
function selectHistory(rows, f) {
  if (!f.sources.length && !f.note && !f.emptyFat && !f.wMin && !f.wMax && !f.bMin && !f.bMax) return rows;
  return rows.filter((r) => {
    if (f.sources.length && !f.sources.includes(r.source || "manual")) return false;
    if (f.note && Boolean(r.note?.trim()) !== (f.note === "yes")) return false;
    if (f.wMin && r.wt < +f.wMin || f.wMax && r.wt > +f.wMax) return false;
    if (f.emptyFat) return r.bf == null;
    if ((f.bMin || f.bMax) && r.bf == null) return false;
    return !(f.bMin && r.bf < +f.bMin || f.bMax && r.bf > +f.bMax);
  });
}
function historyPage(rows, page, size, order) {
  if (!order) return newestPage(rows, page, size);
  const sorted = order === "old" ? rows : [...rows].sort((a, b) => (order === "light" ? a.wt - b.wt : b.wt - a.wt) || b.dt.localeCompare(a.dt));
  return sorted.slice(page * size, (page + 1) * size);
}
function recordSpan(records) {
  const dates = records.map((r) => r?.dt).filter((d) => typeof d === "string" && isValidISODate(d)).sort();
  return { count: records.length, first: dates[0] ?? null, last: dates.at(-1) ?? null };
}
function backupPayload({ records, profile, settings }, mode) {
  const payload = { formatVersion: 1, exportedAt: (/* @__PURE__ */ new Date()).toISOString(), ...recordSpan(records), records: records.map(({ versions, ...r }) => r) };
  if (mode === "records") return payload;
  payload.profile = { ...profile };
  if (mode === "omitName") delete payload.profile.name;
  payload.settings = settings;
  return payload;
}
function inspectBackup(data) {
  if (data?.formatVersion === void 0) return "legacy";
  if (data.formatVersion !== 1) return "unsupported";
  if (!Array.isArray(data.records)) return "invalid";
  const span = recordSpan(data.records);
  return Object.keys(span).every((key) => data[key] === span[key]) ? "ok" : "mismatch";
}
function restorableSettings(settings, today) {
  const result = {};
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) return result;
  const day = (value) => typeof value === "string" && isValidISODate(value) && value <= today;
  const weight = (value) => Number.isFinite(value) && validateWeight(value).valid;
  const text = (value, max) => typeof value === "string" && value.trim() ? Array.from(value.trim()).slice(0, max).join("") : "";
  const list = (key) => (Array.isArray(settings[key]) ? settings[key] : []).filter((item) => item && typeof item === "object");
  const notes = settings.weekNotes;
  if (notes && typeof notes === "object" && !Array.isArray(notes)) {
    const valid = Object.entries(notes).filter(([dt, note]) => day(dt) && text(note, 400)).map(([dt, note]) => [dt, text(note, 400)]);
    if (valid.length) result.weekNotes = Object.fromEntries(valid);
  }
  const heights = list("heights").filter((item) => day(item.dt) && Number(item.cm) >= 80 && Number(item.cm) <= 250).map((item) => ({ dt: item.dt, cm: String(Number(item.cm)) }));
  if (heights.length) result.heights = heights;
  const events7 = list("events7").filter((item) => day(item.dt) && text(item.name, 24)).map((item) => ({ dt: item.dt, name: text(item.name, 24) }));
  if (events7.length) result.events7 = events7;
  const goal = {
    goalStart: day(settings.goalStart) ? settings.goalStart : "",
    goalMode: ["loss", "maintain", "gain"].includes(settings.goalMode) ? settings.goalMode : "",
    goalBase: weight(settings.goalBase) ? settings.goalBase : null,
    pausedGoal: weight(settings.pausedGoal) ? settings.pausedGoal : null,
    goalHistory: list("goalHistory").filter((item) => day(item.start) && day(item.end) && weight(item.target)).map(({ start, end, target, reached }) => ({ start, end, target, ...day(reached) ? { reached } : {} })),
    goalSteps: list("goalSteps").filter((item) => text(item.name, 24) && [item.wt, item.start, item.target].every(weight)).map((item) => ({ name: text(item.name, 24), wt: item.wt, start: item.start, target: item.target, date: day(item.date) ? item.date : "" }))
  };
  if (Object.values(goal).some((value) => Array.isArray(value) ? value.length : value)) result.goal = goal;
  return result;
}
function mergeSettings(current, chosen) {
  const next = {};
  const unique = (items) => [...new Map(items.map((item) => [JSON.stringify(item), item])).values()];
  if (chosen.weekNotes) next.weekNotes = { ...current.weekNotes, ...chosen.weekNotes };
  if (chosen.heights) next.heights = [...new Map([...current.heights || [], ...chosen.heights].map((item) => [item.dt, item])).values()].sort((a, b) => a.dt.localeCompare(b.dt));
  if (chosen.events7) next.events7 = unique([...current.events7 || [], ...chosen.events7]);
  if (chosen.goal) Object.assign(next, chosen.goal, {
    goalHistory: unique([...chosen.goal.goalHistory, ...current.goalHistory || []]),
    goalSteps: unique([...current.goalSteps || [], ...chosen.goal.goalSteps])
  });
  return next;
}

// src/app.js
init_dist();

// node_modules/@capacitor/camera/dist/esm/index.js
init_dist();

// node_modules/@capacitor/camera/dist/esm/web.js
init_dist();

// node_modules/@capacitor/camera/dist/esm/definitions.js
var CameraSource;
(function(CameraSource2) {
  CameraSource2["Prompt"] = "PROMPT";
  CameraSource2["Camera"] = "CAMERA";
  CameraSource2["Photos"] = "PHOTOS";
})(CameraSource || (CameraSource = {}));
var CameraDirection;
(function(CameraDirection2) {
  CameraDirection2["Rear"] = "REAR";
  CameraDirection2["Front"] = "FRONT";
})(CameraDirection || (CameraDirection = {}));
var CameraResultType;
(function(CameraResultType2) {
  CameraResultType2["Uri"] = "uri";
  CameraResultType2["Base64"] = "base64";
  CameraResultType2["DataUrl"] = "dataUrl";
})(CameraResultType || (CameraResultType = {}));

// node_modules/@capacitor/camera/dist/esm/web.js
var CameraWeb = class extends WebPlugin {
  async getPhoto(options) {
    return new Promise(async (resolve, reject) => {
      if (options.webUseInput || options.source === CameraSource.Photos) {
        this.fileInputExperience(options, resolve, reject);
      } else if (options.source === CameraSource.Prompt) {
        let actionSheet = document.querySelector("pwa-action-sheet");
        if (!actionSheet) {
          actionSheet = document.createElement("pwa-action-sheet");
          document.body.appendChild(actionSheet);
        }
        actionSheet.header = options.promptLabelHeader || "Photo";
        actionSheet.cancelable = true;
        actionSheet.options = [
          { title: options.promptLabelPhoto || "From Photos" },
          { title: options.promptLabelPicture || "Take Picture" }
        ];
        actionSheet.addEventListener("onSelection", async (e) => {
          const selection = e.detail;
          if (selection === 0) {
            this.fileInputExperience(options, resolve, reject);
          } else {
            this.cameraExperience(options, resolve, reject);
          }
        });
        actionSheet.addEventListener("onCanceled", async () => {
          reject(new CapacitorException("User cancelled photos app"));
        });
      } else {
        this.cameraExperience(options, resolve, reject);
      }
    });
  }
  async pickImages(_options) {
    return new Promise(async (resolve, reject) => {
      this.multipleFileInputExperience(resolve, reject);
    });
  }
  async cameraExperience(options, resolve, reject) {
    if (customElements.get("pwa-camera-modal")) {
      const cameraModal = document.createElement("pwa-camera-modal");
      cameraModal.facingMode = options.direction === CameraDirection.Front ? "user" : "environment";
      document.body.appendChild(cameraModal);
      try {
        await cameraModal.componentOnReady();
        cameraModal.addEventListener("onPhoto", async (e) => {
          const photo = e.detail;
          if (photo === null) {
            reject(new CapacitorException("User cancelled photos app"));
          } else if (photo instanceof Error) {
            reject(photo);
          } else {
            resolve(await this._getCameraPhoto(photo, options));
          }
          cameraModal.dismiss();
          document.body.removeChild(cameraModal);
        });
        cameraModal.present();
      } catch (e) {
        this.fileInputExperience(options, resolve, reject);
      }
    } else {
      console.error(`Unable to load PWA Element 'pwa-camera-modal'. See the docs: https://capacitorjs.com/docs/web/pwa-elements.`);
      this.fileInputExperience(options, resolve, reject);
    }
  }
  fileInputExperience(options, resolve, reject) {
    let input = document.querySelector("#_capacitor-camera-input");
    const cleanup = () => {
      var _a;
      (_a = input.parentNode) === null || _a === void 0 ? void 0 : _a.removeChild(input);
    };
    if (!input) {
      input = document.createElement("input");
      input.id = "_capacitor-camera-input";
      input.type = "file";
      input.hidden = true;
      document.body.appendChild(input);
      input.addEventListener("change", (_e) => {
        const file = input.files[0];
        let format = "jpeg";
        if (file.type === "image/png") {
          format = "png";
        } else if (file.type === "image/gif") {
          format = "gif";
        }
        if (options.resultType === "dataUrl" || options.resultType === "base64") {
          const reader = new FileReader();
          reader.addEventListener("load", () => {
            if (options.resultType === "dataUrl") {
              resolve({
                dataUrl: reader.result,
                format
              });
            } else if (options.resultType === "base64") {
              const b64 = reader.result.split(",")[1];
              resolve({
                base64String: b64,
                format
              });
            }
            cleanup();
          });
          reader.readAsDataURL(file);
        } else {
          resolve({
            webPath: URL.createObjectURL(file),
            format
          });
          cleanup();
        }
      });
      input.addEventListener("cancel", (_e) => {
        reject(new CapacitorException("User cancelled photos app"));
        cleanup();
      });
    }
    input.accept = "image/*";
    input.capture = true;
    if (options.source === CameraSource.Photos || options.source === CameraSource.Prompt) {
      input.removeAttribute("capture");
    } else if (options.direction === CameraDirection.Front) {
      input.capture = "user";
    } else if (options.direction === CameraDirection.Rear) {
      input.capture = "environment";
    }
    input.click();
  }
  multipleFileInputExperience(resolve, reject) {
    let input = document.querySelector("#_capacitor-camera-input-multiple");
    const cleanup = () => {
      var _a;
      (_a = input.parentNode) === null || _a === void 0 ? void 0 : _a.removeChild(input);
    };
    if (!input) {
      input = document.createElement("input");
      input.id = "_capacitor-camera-input-multiple";
      input.type = "file";
      input.hidden = true;
      input.multiple = true;
      document.body.appendChild(input);
      input.addEventListener("change", (_e) => {
        const photos = [];
        for (let i = 0; i < input.files.length; i++) {
          const file = input.files[i];
          let format = "jpeg";
          if (file.type === "image/png") {
            format = "png";
          } else if (file.type === "image/gif") {
            format = "gif";
          }
          photos.push({
            webPath: URL.createObjectURL(file),
            format
          });
        }
        resolve({ photos });
        cleanup();
      });
      input.addEventListener("cancel", (_e) => {
        reject(new CapacitorException("User cancelled photos app"));
        cleanup();
      });
    }
    input.accept = "image/*";
    input.click();
  }
  _getCameraPhoto(photo, options) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      const format = photo.type.split("/")[1];
      if (options.resultType === "uri") {
        resolve({
          webPath: URL.createObjectURL(photo),
          format,
          saved: false
        });
      } else {
        reader.readAsDataURL(photo);
        reader.onloadend = () => {
          const r = reader.result;
          if (options.resultType === "dataUrl") {
            resolve({
              dataUrl: r,
              format,
              saved: false
            });
          } else {
            resolve({
              base64String: r.split(",")[1],
              format,
              saved: false
            });
          }
        };
        reader.onerror = (e) => {
          reject(e);
        };
      }
    });
  }
  async checkPermissions() {
    if (typeof navigator === "undefined" || !navigator.permissions) {
      throw this.unavailable("Permissions API not available in this browser");
    }
    try {
      const permission = await window.navigator.permissions.query({
        name: "camera"
      });
      return {
        camera: permission.state,
        photos: "granted"
      };
    } catch (_a) {
      throw this.unavailable("Camera permissions are not available in this browser");
    }
  }
  async requestPermissions() {
    throw this.unimplemented("Not implemented on web.");
  }
  async pickLimitedLibraryPhotos() {
    throw this.unavailable("Not implemented on web.");
  }
  async getLimitedLibraryPhotos() {
    throw this.unavailable("Not implemented on web.");
  }
};
var Camera = new CameraWeb();

// node_modules/@capacitor/camera/dist/esm/index.js
var Camera2 = registerPlugin("Camera", {
  web: () => new CameraWeb()
});

// src/i18n.js
var translations = {
  ja: {
    "records.edit": "\u7DE8\u96C6",
    "records.update": "\u5909\u66F4\u3092\u4FDD\u5B58",
    "records.updated": "\u8A18\u9332\u3092\u66F4\u65B0\u3057\u307E\u3057\u305F",
    "entry.replace": "{date} \u306E\u8A18\u9332\uFF08{weight}kg\uFF09\u3092\u4E0A\u66F8\u304D\u3057\u307E\u3059\u304B\uFF1F\u30E1\u30E2\u3068\u4F53\u8102\u80AA\u7387\u3082\u4ECA\u56DE\u306E\u5165\u529B\u5185\u5BB9\u306B\u7F6E\u304D\u63DB\u308F\u308A\u307E\u3059\u3002",
    "entry.invalidDate": "\u4ECA\u65E5\u4EE5\u524D\u306E\u6709\u52B9\u306A\u65E5\u4ED8\u3092\u9078\u3093\u3067\u304F\u3060\u3055\u3044\u3002",
    "calendar.action": "\u65E5\u4ED8\u3092\u30BF\u30C3\u30D7\u3057\u3066\u8A18\u9332\u3092\u8FFD\u52A0\u30FB\u7DE8\u96C6\u3067\u304D\u307E\u3059\u3002",
    "import.preview": "\u65B0\u898F {new}\u4EF6\u30FB\u65E2\u5B58\u3068\u91CD\u8907 {same}\u4EF6\u30FB\u9664\u5916 {skip}\u4EF6",
    "import.replace": "\u540C\u3058\u65E5\u4ED8\u306E\u8A18\u9332\u3092\u4E0A\u66F8\u304D\u3059\u308B",
    "import.skipped": "\u7121\u52B9\u306A\u884C\u3068\u30D5\u30A1\u30A4\u30EB\u5185\u306E\u91CD\u8907\u3092\u9664\u5916\u3057\u307E\u3059\u3002\u540C\u65E5\u306F\u6700\u5F8C\u306E\u6709\u52B9\u306A\u884C\u3092\u4F7F\u7528\u3057\u307E\u3059\u3002",
    "import.empty": "\u8FFD\u52A0\u3067\u304D\u308B\u8A18\u9332\u304C\u3042\u308A\u307E\u305B\u3093\u3002",
    "reminder.failed": "\u901A\u77E5\u3092\u8A2D\u5B9A\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F\u3002\u7AEF\u672B\u306E\u901A\u77E5\u8A2D\u5B9A\u3092\u78BA\u8A8D\u3057\u3001\u6642\u523B\u3092\u518D\u4FDD\u5B58\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    "reminder.ios": "\u6307\u5B9A\u6642\u523B\u306B\u6BCE\u65E5\u901A\u77E5\u3057\u307E\u3059\u3002\u901A\u77E5\u306E\u8A31\u53EF\u306F\u7AEF\u672B\u306E\u8A2D\u5B9A\u3067\u5909\u66F4\u3067\u304D\u307E\u3059\u3002",
    "reminder.web": "\u3053\u306E\u30DA\u30FC\u30B8\u3092\u958B\u3044\u3066\u3044\u308B\u9593\u306B\u901A\u77E5\u3057\u307E\u3059\u3002",
    "app.title": "\u30EC\u30A4\u30F3\u30DC\u30FC\u4F53\u91CD\u7BA1\u7406",
    "app.subtitle": "\u5199\u771F\u30FB\u97F3\u58F0\u30FB\u624B\u5165\u529B\u3067\u8A18\u9332\u3057\u3001BMI \u3092\u30ED\u30FC\u30AB\u30EB\u3067\u78BA\u8A8D\u3067\u304D\u308B\u4F53\u91CD\u30A2\u30D7\u30EA",
    "app.description": "\u5199\u771F\u30FB\u97F3\u58F0\u30FB\u624B\u5165\u529B\u306B\u5BFE\u5FDC\u3057\u305F\u3001\u30ED\u30FC\u30AB\u30EB\u4FDD\u5B58\u4E2D\u5FC3\u306E\u4F53\u91CD\u7BA1\u7406\u30A2\u30D7\u30EA\u3067\u3059\u3002",
    "badge.local": "\u30ED\u30FC\u30AB\u30EB\u4FDD\u5B58\u4E2D\u5FC3",
    "badge.free": "\u57FA\u672C\u7121\u6599\u4E88\u5B9A",
    "badge.safe": "\u5916\u90E8\u9001\u4FE1\u306A\u3057\u306E\u8A2D\u8A08",
    "hero.copy": "\u540D\u524D\u30FB\u8EAB\u9577\u30FB\u4F53\u91CD\u30FB\u5E74\u9F62\u30FB\u6027\u5225\u306E\u307F\u3092\u6271\u3044\u3001\u500B\u4EBA\u60C5\u5831\u306F\u3053\u306E\u7AEF\u672B\u306B\u4FDD\u5B58\u3057\u307E\u3059\u3002",
    "hero.disclaimer": "BMI \u306F\u5065\u5EB7\u7BA1\u7406\u306E\u53C2\u8003\u5024\u3067\u3042\u308A\u3001\u533B\u7642\u8A3A\u65AD\u3092\u76EE\u7684\u3068\u3057\u305F\u3082\u306E\u3067\u306F\u3042\u308A\u307E\u305B\u3093\u3002",
    "section.profile": "\u30D7\u30ED\u30D5\u30A3\u30FC\u30EB",
    "section.entry": "\u8A18\u9332\u5165\u529B",
    "section.chart": "\u63A8\u79FB\u3068\u5C65\u6B74",
    "section.settings": "\u8A2D\u5B9A",
    "section.review": "\u5B89\u5FC3\u8A2D\u8A08\u3068\u5BE9\u67FB\u89B3\u70B9",
    "profile.name": "\u540D\u524D",
    "profile.height": "\u8EAB\u9577 (cm)",
    "profile.age": "\u5E74\u9F62",
    "profile.gender": "\u6027\u5225",
    "gender.female": "\u5973\u6027",
    "gender.male": "\u7537\u6027",
    "gender.nonbinary": "\u30CE\u30F3\u30D0\u30A4\u30CA\u30EA\u30FC",
    "gender.unspecified": "\u672A\u56DE\u7B54",
    "profile.save": "\u30D7\u30ED\u30D5\u30A3\u30FC\u30EB\u3092\u4FDD\u5B58",
    "profile.saved": "\u30D7\u30ED\u30D5\u30A3\u30FC\u30EB\u3092\u4FDD\u5B58\u3057\u307E\u3057\u305F",
    "profile.helper": "BMI \u306E\u8A08\u7B97\u306B\u306F\u8EAB\u9577\u304C\u5FC5\u8981\u3067\u3059\u3002\u672A\u5165\u529B\u3067\u3082\u8A18\u9332\u306F\u3067\u304D\u307E\u3059\u3002",
    "entry.weight": "\u4F53\u91CD (kg)",
    "entry.date": "\u8A18\u9332\u65E5",
    "entry.manual": "\u624B\u5165\u529B",
    "entry.voice": "\u97F3\u58F0\u5165\u529B",
    "entry.photo": "\u5199\u771F\u8AAD\u8FBC",
    "entry.save": "\u8A18\u9332\u3059\u308B",
    "entry.lastVoice": "\u97F3\u58F0\u8A8D\u8B58\u7D50\u679C",
    "entry.photoHint": "\u4F53\u91CD\u8A08\u306E\u5199\u771F\u3092\u8AAD\u307F\u8FBC\u307F\u3001\u5FC5\u8981\u306A\u3089\u30D7\u30EC\u30D3\u30E5\u30FC\u3092\u898B\u306A\u304C\u3089\u6570\u5024\u3092\u88DC\u6B63\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    "entry.photoSelect": "\u5199\u771F\u3092\u9078\u3076",
    "entry.photoPreview": "\u5199\u771F\u30D7\u30EC\u30D3\u30E5\u30FC",
    "entry.photoDetected": "\u5199\u771F\u304B\u3089\u898B\u3064\u304B\u3063\u305F\u5019\u88DC",
    "entry.photoFallback": "\u3053\u306E\u30D6\u30E9\u30A6\u30B6\u3067\u306F\u81EA\u52D5\u62BD\u51FA\u306B\u672A\u5BFE\u5FDC\u306E\u305F\u3081\u3001\u5199\u771F\u3092\u898B\u306A\u304C\u3089\u624B\u5165\u529B\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    "entry.voiceStart": "\u97F3\u58F0\u5165\u529B\u3092\u958B\u59CB",
    "entry.voiceStop": "\u97F3\u58F0\u5165\u529B\u3092\u505C\u6B62",
    "entry.voiceHint": "\u30DE\u30A4\u30AF\u6A29\u9650\u3092\u4F7F\u3063\u3066\u4F53\u91CD\u3092\u805E\u304D\u53D6\u308A\u3001\u6570\u5024\u5019\u88DC\u3092\u5165\u529B\u6B04\u3078\u53CD\u6620\u3057\u307E\u3059\u3002",
    "entry.voiceUnsupported": "\u7AEF\u672B\u5185\u3067\u306E\u8A8D\u8B58\u3092\u78BA\u8A8D\u3067\u304D\u306A\u3044\u305F\u3081\u97F3\u58F0\u5165\u529B\u306F\u4F7F\u3048\u307E\u305B\u3093\u3002",
    "entry.saved": "\u4F53\u91CD\u3092\u8A18\u9332\u3057\u307E\u3057\u305F",
    "entry.noWeight": "\u4F53\u91CD\u3092\u5165\u529B\u3057\u3066\u304F\u3060\u3055\u3044",
    "entry.bmiReady": "\u4ECA\u56DE\u306E BMI",
    "entry.source.manual": "\u624B\u5165\u529B",
    "entry.source.voice": "\u97F3\u58F0",
    "entry.source.photo": "\u5199\u771F",
    "weight.invalid": "\u4F53\u91CD\u306F\u6570\u5024\u3067\u5165\u529B\u3057\u3066\u304F\u3060\u3055\u3044",
    "weight.range": "\u4F53\u91CD\u306F 20kg \u4EE5\u4E0A 300kg \u4EE5\u4E0B\u3067\u5165\u529B\u3057\u3066\u304F\u3060\u3055\u3044",
    "profile.heightRange": "\u8EAB\u9577\u306F 80cm \u4EE5\u4E0A 250cm \u4EE5\u4E0B\u3067\u5165\u529B\u3057\u3066\u304F\u3060\u3055\u3044",
    "profile.ageRange": "\u5E74\u9F62\u306F 1 \u6B73\u4EE5\u4E0A 120 \u6B73\u4EE5\u4E0B\u3067\u5165\u529B\u3057\u3066\u304F\u3060\u3055\u3044",
    "chart.empty": "\u307E\u3060\u8A18\u9332\u304C\u3042\u308A\u307E\u305B\u3093\u3002\u6700\u521D\u306E\u4F53\u91CD\u3092\u4FDD\u5B58\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    "chart.latest": "\u6700\u65B0",
    "chart.min": "\u6700\u5C0F",
    "chart.max": "\u6700\u5927",
    "chart.change": "\u5909\u5316",
    "chart.avg": "\u5E73\u5747",
    "chart.bmi": "\u6700\u65B0 BMI",
    "chart.records": "\u8A18\u9332\u4E00\u89A7",
    "chart.none": "BMI \u672A\u8A08\u7B97",
    "bmi.title": "BMI",
    "bmi.unknown": "\u8EAB\u9577\u672A\u8A2D\u5B9A",
    "bmi.under": "\u4F4E\u4F53\u91CD",
    "bmi.normal": "\u6A19\u6E96",
    "bmi.over": "\u904E\u4F53\u91CD",
    "bmi.obese": "\u80A5\u6E80",
    "settings.language": "\u8A00\u8A9E",
    "settings.theme": "\u30C6\u30FC\u30DE\u30AB\u30E9\u30FC",
    "settings.chartStyle": "\u8868\u793A\u30B9\u30BF\u30A4\u30EB",
    "settings.theme.prism": "Prism",
    "settings.theme.sunrise": "Sunrise",
    "settings.theme.mist": "Mist",
    "settings.theme.forest": "Forest",
    "settings.theme.lavender": "Lavender",
    "settings.theme.ocean": "Ocean",
    "settings.theme.cherry": "Cherry",
    "settings.theme.midnight": "Midnight",
    "settings.theme.amber": "Amber",
    "settings.theme.rose": "Rose",
    "settings.theme.mint": "Mint",
    "settings.chartStyle.detailed": "\u8A73\u7D30",
    "settings.chartStyle.compact": "\u30B3\u30F3\u30D1\u30AF\u30C8",
    "settings.adPreview": "\u5E83\u544A\u67A0\u30D7\u30EC\u30D3\u30E5\u30FC",
    "settings.on": "\u30AA\u30F3",
    "settings.off": "\u30AA\u30D5",
    "settings.save": "\u8A2D\u5B9A\u3092\u4FDD\u5B58",
    "settings.saved": "\u8A2D\u5B9A\u3092\u4FDD\u5B58\u3057\u307E\u3057\u305F",
    "settings.platforms": "\u5BFE\u5FDC\u753B\u9762",
    "settings.platformsValue": "iPhone / iPad / macOS",
    "settings.version": "\u30D0\u30FC\u30B8\u30E7\u30F3",
    "settings.storage": "\u4FDD\u5B58\u65B9\u5F0F",
    "settings.storageValue": "localStorage / \u7AEF\u672B\u5185\u4FDD\u5B58",
    "settings.export": "\u30C7\u30FC\u30BF\u3092\u66F8\u304D\u51FA\u3059",
    "settings.reset": "\u8A18\u9332\u3068\u30D7\u30ED\u30D5\u30A3\u30FC\u30EB\u3092\u524A\u9664",
    "privacy.title": "\u30D7\u30E9\u30A4\u30D0\u30B7\u30FC",
    "privacy.body": "\u30D7\u30ED\u30D5\u30A3\u30FC\u30EB\u3001\u4F53\u91CD\u306E\u8A18\u9332\u3001\u76EE\u6A19\u3001\u8A2D\u5B9A\u306F\u3053\u306E\u7AEF\u672B\u5185\u306B\u4FDD\u5B58\u3057\u307E\u3059\u3002\u30A2\u30D7\u30EA\u306E\u958B\u767A\u8005\u306E\u30B5\u30FC\u30D0\u30FC\u3078\u306F\u9001\u4FE1\u3057\u307E\u305B\u3093\u3002\u5E83\u544A\u3084\u30A2\u30AF\u30BB\u30B9\u89E3\u6790\u306E\u6A5F\u80FD\u306F\u3042\u308A\u307E\u305B\u3093\u3002\u66F8\u304D\u51FA\u3057\u3084\u5171\u6709\u3092\u3057\u305F\u3068\u304D\u3060\u3051\u3001\u9078\u3093\u3060\u4FDD\u5B58\u5148\u3084\u30A2\u30D7\u30EA\u306B\u6E21\u308A\u307E\u3059\u3002",
    "privacy.policy": "\u30D7\u30E9\u30A4\u30D0\u30B7\u30FC\u30DD\u30EA\u30B7\u30FC\u3092\u958B\u304F",
    "health.info.title": "\u5065\u5EB7\u60C5\u5831\u306B\u3064\u3044\u3066",
    "health.info.categories": "BMI = \u4F53\u91CD(kg) \xF7 \u8EAB\u9577(m)\u306E2\u4E57\u3002\u6210\u4EBA\u306E\u533A\u5206\u306F\u300118.5\u672A\u6E80\u304C\u4F4E\u4F53\u91CD\u300118.5\u4EE5\u4E0A25\u672A\u6E80\u304C\u6A19\u6E96\u300125\u4EE5\u4E0A30\u672A\u6E80\u304C\u904E\u4F53\u91CD\u300130\u4EE5\u4E0A\u304C\u80A5\u6E80\u3067\u3059\u3002",
    "health.info.consult": "\u6E1B\u91CF\u3084\u6CBB\u7642\u306A\u3069\u3001\u5065\u5EB7\u306B\u95A2\u3059\u308B\u5224\u65AD\u3092\u3059\u308B\u524D\u306B\u533B\u5E2B\u306B\u76F8\u8AC7\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    "bmi.source.label": "BMI\u533A\u5206\u306E\u51FA\u5178\uFF1A",
    "bmi.source.categories": "WHO\uFF08BMI\u306E\u533A\u5206\u30FB\u82F1\u8A9E\uFF09",
    "bmi.source.obesity": "WHO\uFF08\u80A5\u6E80\u3068\u904E\u4F53\u91CD\u30FB\u82F1\u8A9E\uFF09",
    "review.permissions": "\u5199\u771F\u3068\u97F3\u58F0\u306F\u5165\u529B\u88DC\u52A9\u306E\u305F\u3081\u3060\u3051\u306B\u4F7F\u3044\u3001\u7AEF\u672B\u5916\u3078\u9001\u4FE1\u3057\u307E\u305B\u3093\u3002",
    "review.ads": "\u73FE\u6642\u70B9\u3067\u306F\u5E83\u544A SDK \u3092\u7D44\u307F\u8FBC\u3093\u3067\u304A\u3089\u305A\u3001\u5BE9\u67FB\u6642\u306F\u30C8\u30E9\u30C3\u30AD\u30F3\u30B0\u306A\u3057\u306E\u7121\u6599\u30A2\u30D7\u30EA\u3068\u3057\u3066\u8AAC\u660E\u3067\u304D\u307E\u3059\u3002\u5C06\u6765\u5E83\u544A\u3092\u5C0E\u5165\u3059\u308B\u5834\u5408\u306F ATT \u3068\u30D7\u30E9\u30A4\u30D0\u30B7\u30FC\u958B\u793A\u3092\u8FFD\u52A0\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    "review.medical": "BMI \u3068\u30B0\u30E9\u30D5\u306F\u5065\u5EB7\u7BA1\u7406\u306E\u53C2\u8003\u8868\u793A\u3067\u3059\u3002\u533B\u7642\u5224\u65AD\u3084\u8A3A\u65AD\u7D50\u679C\u3068\u3057\u3066\u4F7F\u308F\u306A\u3044\u3088\u3046\u6CE8\u610F\u66F8\u304D\u3092\u8868\u793A\u3057\u3066\u3044\u307E\u3059\u3002",
    "review.permissionsTitle": "\u6A29\u9650\u306E\u8AAC\u660E",
    "review.medicalTitle": "\u533B\u7642\u8AA4\u8A8D\u306E\u56DE\u907F",
    "review.adsTitle": "\u5E83\u544A\u53CE\u76CA\u5316\u306E\u524D\u63D0",
    "review.note": "Apple \u5BE9\u67FB\u5411\u3051\u6587\u8A00\u6848\u306F `docs/apple-review-notes.md` \u306B\u6574\u7406\u3057\u3066\u3044\u307E\u3059\u3002",
    "review.checklistTitle": "\u63D0\u51FA\u524D\u306E\u78BA\u8A8D",
    "review.checklist.permissions": "\u5199\u771F\u30FB\u30DE\u30A4\u30AF\u306F\u7528\u9014\u3092\u660E\u793A\u3057\u3001\u5165\u529B\u88DC\u52A9\u4EE5\u5916\u306B\u4F7F\u308F\u306A\u3044",
    "review.checklist.privacy": "\u500B\u4EBA\u60C5\u5831\u306F\u540D\u524D\u30FB\u8EAB\u9577\u30FB\u4F53\u91CD\u30FB\u5E74\u9F62\u30FB\u6027\u5225\u306B\u9650\u5B9A",
    "review.checklist.medical": "BMI \u306F\u533B\u7642\u8A3A\u65AD\u3067\u306F\u306A\u3044\u3053\u3068\u3092\u753B\u9762\u4E0A\u3067\u660E\u793A",
    "review.checklist.ads": "\u5E83\u544A SDK \u672A\u5C0E\u5165\u3002\u5C0E\u5165\u6642\u306F ATT \u3068\u30D7\u30E9\u30A4\u30D0\u30B7\u30FC\u66F4\u65B0\u304C\u5FC5\u8981",
    "status.ready": "\u6E96\u5099\u5B8C\u4E86",
    "status.loading": "\u8AAD\u307F\u8FBC\u307F\u4E2D\u2026",
    "status.listening": "\u805E\u304D\u53D6\u308A\u4E2D",
    "status.storageError": "\u7AEF\u672B\u5185\u3078\u306E\u4FDD\u5B58\u306B\u5931\u6557\u3057\u307E\u3057\u305F\u3002\u7AEF\u672B\u306E\u7A7A\u304D\u5BB9\u91CF\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    "status.photoReady": "\u5199\u771F\u3092\u8AAD\u307F\u8FBC\u307F\u307E\u3057\u305F\u3002\u5019\u88DC\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    "status.photoNoDetection": "\u5199\u771F\u304B\u3089\u6570\u5024\u3092\u691C\u51FA\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F\u3002\u624B\u5165\u529B\u3067\u4F53\u91CD\u3092\u8A2D\u5B9A\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    "status.voiceError": "\u97F3\u58F0\u5165\u529B\u3092\u958B\u59CB\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F\u3002\u30DE\u30A4\u30AF\u6A29\u9650\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    "status.exported": "\u7AEF\u672B\u5185\u30C7\u30FC\u30BF\u306E\u66F8\u304D\u51FA\u3057\u3092\u958B\u59CB\u3057\u307E\u3057\u305F\u3002",
    "status.reset": "\u8A18\u9332\u3068\u30D7\u30ED\u30D5\u30A3\u30FC\u30EB\u3092\u524A\u9664\u3057\u307E\u3057\u305F\u3002",
    "status.permissionDenied": "\u5FC5\u8981\u306A\u6A29\u9650\u304C\u8A31\u53EF\u3055\u308C\u3066\u3044\u307E\u305B\u3093\u3002\u8A2D\u5B9A\u30A2\u30D7\u30EA\u304B\u3089\u5199\u771F\u307E\u305F\u306F\u30DE\u30A4\u30AF\u306E\u6A29\u9650\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    "confirm.reset": "\u4FDD\u5B58\u6E08\u307F\u30D7\u30ED\u30D5\u30A3\u30FC\u30EB\u3068\u4F53\u91CD\u8A18\u9332\u3092\u3059\u3079\u3066\u524A\u9664\u3057\u307E\u3059\u3002\u3088\u308D\u3057\u3044\u3067\u3059\u304B\uFF1F",
    "confirm.deleteRecord": "\u3053\u306E\u8A18\u9332\u3092\u524A\u9664\u3057\u307E\u3059\u304B\uFF1F",
    "lang.ja": "\u65E5\u672C\u8A9E",
    "lang.en": "English",
    "picker.integer": "\u6574\u6570\u90E8",
    "picker.decimal": "\u5C0F\u6570\u90E8",
    "picker.kg": "kg",
    "quick.title": "\u9023\u6253\u8A18\u9332",
    "quick.hint": "\u30EF\u30F3\u30BF\u30C3\u30D7\u3067\u7D20\u65E9\u304F\u8A18\u9332\u3067\u304D\u307E\u3059",
    "quick.save": "\u3053\u306E\u4F53\u91CD\u3067\u8A18\u9332",
    "quick.lastWeight": "\u524D\u56DE\u306E\u4F53\u91CD",
    "section.records": "\u8A18\u9332\u4E00\u89A7",
    "records.empty": "\u307E\u3060\u8A18\u9332\u304C\u3042\u308A\u307E\u305B\u3093",
    "records.delete": "\u524A\u9664",
    "records.deleted": "\u8A18\u9332\u3092\u524A\u9664\u3057\u307E\u3057\u305F",
    "records.showAll": "\u5C65\u6B74\u3092\u958B\u304F",
    "records.showLess": "\u9589\u3058\u308B",
    "records.total": "\u5168{count}\u4EF6",
    "records.noMatch": "\u8A72\u5F53\u3059\u308B\u8A18\u9332\u304C\u3042\u308A\u307E\u305B\u3093\u3002\u691C\u7D22\u6761\u4EF6\u3092\u5909\u66F4\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    "records.search": "\u65E5\u4ED8\u30FB\u30E1\u30E2\u30FB\u4F53\u91CD\u3067\u691C\u7D22",
    "records.searchResult": "{count}\u4EF6\u304C\u30D2\u30C3\u30C8",
    "records.best": "\u6700\u4F4E\u4F53\u91CD\u8A18\u9332",
    "records.highest": "\u6700\u9AD8\u4F53\u91CD\u8A18\u9332",
    "export.excel": "Excel\u51FA\u529B",
    "export.count": "\u66F8\u304D\u51FA\u3057\u5BFE\u8C61\uFF1A{count}\u4EF6",
    "export.csv": "CSV\u51FA\u529B",
    "export.text": "\u30C6\u30AD\u30B9\u30C8\u51FA\u529B",
    "export.excelDone": "Excel\u30D5\u30A1\u30A4\u30EB\u306E\u66F8\u304D\u51FA\u3057\u3092\u958B\u59CB\u3057\u307E\u3057\u305F",
    "export.csvDone": "CSV\u30D5\u30A1\u30A4\u30EB\u306E\u66F8\u304D\u51FA\u3057\u3092\u958B\u59CB\u3057\u307E\u3057\u305F",
    "export.textDone": "\u30C6\u30AD\u30B9\u30C8\u30D5\u30A1\u30A4\u30EB\u306E\u66F8\u304D\u51FA\u3057\u3092\u958B\u59CB\u3057\u307E\u3057\u305F",
    "export.error": "\u4FDD\u5B58\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F\u3002\u4FDD\u5B58\u5148\u3092\u5909\u3048\u3066\u3001\u3082\u3046\u4E00\u5EA6\u304A\u8A66\u3057\u304F\u3060\u3055\u3044\u3002",
    "import.csv": "CSV\u30A4\u30F3\u30DD\u30FC\u30C8",
    "import.csv.success": "{count}\u4EF6\u306E\u30C7\u30FC\u30BF\u3092\u30A4\u30F3\u30DD\u30FC\u30C8\u3057\u307E\u3057\u305F",
    "import.csv.errors": "{count}\u4EF6\u306E\u30A8\u30E9\u30FC\u304C\u3042\u308A\u307E\u3057\u305F",
    "import.csv.empty": "\u30A4\u30F3\u30DD\u30FC\u30C8\u3067\u304D\u308B\u30C7\u30FC\u30BF\u304C\u3042\u308A\u307E\u305B\u3093\u3067\u3057\u305F",
    "import.csv.confirm": "{count}\u4EF6\u306E\u30C7\u30FC\u30BF\u3092\u30A4\u30F3\u30DD\u30FC\u30C8\u3057\u307E\u3059\u304B\uFF1F\u65E2\u5B58\u306E\u540C\u3058\u65E5\u4ED8\u306E\u30C7\u30FC\u30BF\u306F\u4E0A\u66F8\u304D\u3055\u308C\u307E\u3059\u3002",
    "export.header.date": "\u65E5\u4ED8",
    "export.header.weight": "\u4F53\u91CD (kg)",
    "export.header.bmi": "BMI",
    "export.header.bodyFat": "\u4F53\u8102\u80AA\u7387 (%)",
    "export.header.source": "\u5165\u529B\u65B9\u6CD5",
    "export.header.note": "\u30E1\u30E2",
    "export.header.period": "\u6642\u9593\u5E2F",
    "export.header.daily": "\u4EE3\u8868\u5024",
    "export.period.am": "\u671D",
    "export.period.pm": "\u591C",
    "export.daily.yes": "\u25CB",
    "bodyFat.stats": "\u4F53\u8102\u80AA\u7387\u306E\u63A8\u79FB",
    "bodyFat.latest": "\u6700\u65B0",
    "bodyFat.change": "\u5909\u5316",
    "bodyFat.avg": "\u5E73\u5747",
    "bodyFat.min": "\u6700\u4F4E",
    "bodyFat.max": "\u6700\u9AD8",
    "bodyFat.count": "{count}\u4EF6\u306E\u30C7\u30FC\u30BF",
    "freshness.today": "\u4ECA\u65E5\u8A18\u9332\u6E08\u307F \u2713",
    "freshness.yesterday": "\u6628\u65E5\u304B\u3089\u672A\u8A18\u9332",
    "freshness.days": "{days}\u65E5\u9593 \u672A\u8A18\u9332",
    "freshness.nudge": "\u4ECA\u65E5\u306E\u4F53\u91CD\u3092\u8A18\u9332\u3057\u307E\u3057\u3087\u3046\uFF01",
    "streak.longest": "\u6700\u9577\u9023\u7D9A\u8A18\u9332: {days}\u65E5",
    "smoothed.title": "\u5E73\u6ED1\u5316\u4F53\u91CD",
    "smoothed.value": "\u30C8\u30EC\u30F3\u30C9\u4F53\u91CD",
    "smoothed.trend": "7\u56DE\u5206\u306E\u5909\u5316",
    "smoothed.hint": "\u65E5\u3005\u306E\u5909\u52D5\u3092\u9664\u3044\u305F\u672C\u5F53\u306E\u4F53\u91CD\u30C8\u30EC\u30F3\u30C9",
    "bmiDist.title": "BMI\u30BE\u30FC\u30F3\u5206\u5E03",
    "bmiDist.under": "\u4F4E\u4F53\u91CD",
    "bmiDist.normal": "\u6A19\u6E96",
    "bmiDist.over": "\u904E\u4F53\u91CD",
    "bmiDist.obese": "\u80A5\u6E80",
    "bmiDist.total": "BMI\u8A18\u9332\u6570: {count}\u4EF6",
    "percentile.title": "\u4F53\u91CD\u30D1\u30FC\u30BB\u30F3\u30BF\u30A4\u30EB",
    "percentile.value": "\u4ECA\u56DE\u3088\u308A\u8EFD\u3044\u8A18\u9332\u306F\u5168\u4F53\u306E{pct}%",
    "percentile.rank": "{rank}\u4F4D / {total}\u4EF6\u4E2D\uFF08\u8EFD\u3044\u9806\uFF09",
    "percentile.best": "\u904E\u53BB\u6700\u8EFD\u91CF\u306B\u8FD1\u3044\uFF01",
    "entry.preview.vsLast": "\u524D\u56DE\u6BD4",
    "entry.preview.large": "\u26A0\uFE0F \u5909\u52D5\u304C\u5927\u304D\u3044\u3067\u3059\u3002\u5165\u529B\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044",
    "ma.title": "\u79FB\u52D5\u5E73\u5747\u30AF\u30ED\u30B9",
    "ma.short": "7\u56DE\u5E73\u5747",
    "ma.long": "30\u56DE\u5E73\u5747",
    "ma.below": "\u77ED\u671F\u30C8\u30EC\u30F3\u30C9\u304C\u9577\u671F\u3092\u4E0B\u56DE\u3063\u3066\u3044\u307E\u3059\uFF08\u6E1B\u5C11\u50BE\u5411\uFF09",
    "ma.above": "\u77ED\u671F\u30C8\u30EC\u30F3\u30C9\u304C\u9577\u671F\u3092\u4E0A\u56DE\u3063\u3066\u3044\u307E\u3059\uFF08\u5897\u52A0\u50BE\u5411\uFF09",
    "ma.aligned": "\u77ED\u671F\u30FB\u9577\u671F\u30C8\u30EC\u30F3\u30C9\u304C\u307B\u307C\u4E00\u81F4\u3057\u3066\u3044\u307E\u3059",
    "ma.crossDown": "\u{1F4C9} \u6E1B\u5C11\u30B7\u30B0\u30CA\u30EB: \u77ED\u671F\u5E73\u5747\u304C\u9577\u671F\u5E73\u5747\u3092\u4E0B\u56DE\u308A\u307E\u3057\u305F",
    "ma.crossUp": "\u{1F4C8} \u5897\u52A0\u30B7\u30B0\u30CA\u30EB: \u77ED\u671F\u5E73\u5747\u304C\u9577\u671F\u5E73\u5747\u3092\u4E0A\u56DE\u308A\u307E\u3057\u305F",
    "goal.milestone": "{pct}% \u9054\u6210",
    "goal.milestoneTarget": "\u76EE\u6A19: {weight}kg",
    "timeStats.title": "\u8A18\u9332\u6642\u9593\u5E2F",
    "timeStats.morning": "\u671D (5-12\u6642)",
    "timeStats.afternoon": "\u663C (12-17\u6642)",
    "timeStats.evening": "\u591C (17-22\u6642)",
    "timeStats.night": "\u6DF1\u591C (22-5\u6642)",
    "timeStats.avg": "\u5E73\u5747\u8A18\u9332\u6642\u523B: {hour}\u6642",
    "timeStats.most": "\u6700\u3082\u591A\u3044\u6642\u9593\u5E2F: {period}",
    "consistency.title": "\u4F53\u91CD\u5B89\u5B9A\u30B9\u30C8\u30EA\u30FC\u30AF",
    "consistency.current": "\u73FE\u5728: {days}\u56DE\u9023\u7D9A (\xB1{tol}kg\u4EE5\u5185)",
    "consistency.best": "\u904E\u53BB\u6700\u9577: {days}\u56DE\u9023\u7D9A",
    "consistency.great": "\u5B89\u5B9A\u3092\u7DAD\u6301\u3057\u3066\u3044\u307E\u3059\uFF01",
    "entry.duplicate.warn": "\u26A0\uFE0F \u3053\u306E\u65E5\u4ED8\u306B\u306F\u65E2\u306B\u8A18\u9332\u304C\u3042\u308A\u307E\u3059:",
    "entry.duplicate.overwrite": "\u4FDD\u5B58\u3059\u308B\u3068\u4E0A\u66F8\u304D\u3055\u308C\u307E\u3059",
    "health.title": "\u30C7\u30FC\u30BF\u54C1\u8CEA",
    "health.score": "\u30B9\u30B3\u30A2: {score}/100",
    "health.perfect": "\u30C7\u30FC\u30BF\u54C1\u8CEA\u306F\u5B8C\u74A7\u3067\u3059\uFF01",
    "health.gap": "{from} \u301C {to} \u306B{days}\u65E5\u9593\u306E\u7A7A\u767D\u304C\u3042\u308A\u307E\u3059",
    "health.outlier": "{date}\u306E{weight}kg\u306F\u5916\u308C\u5024\u306E\u53EF\u80FD\u6027\u304C\u3042\u308A\u307E\u3059\uFF08\u524D\u5F8C\u5E73\u5747: {expected}kg\uFF09",
    "health.noBMI": "BMI\u304C\u8A08\u7B97\u3055\u308C\u3066\u3044\u307E\u305B\u3093\u3002\u8EAB\u9577\u3092\u8A2D\u5B9A\u3057\u3066\u304F\u3060\u3055\u3044",
    "wdwe.title": "\u5E73\u65E5 vs \u9031\u672B",
    "wdwe.weekday": "\u5E73\u65E5\u5E73\u5747",
    "wdwe.weekend": "\u9031\u672B\u5E73\u5747",
    "wdwe.diff": "\u5DEE",
    "wdwe.heavier.weekend": "\u9031\u672B\u304C\u3084\u3084\u91CD\u3044\u50BE\u5411",
    "wdwe.heavier.weekday": "\u5E73\u65E5\u304C\u3084\u3084\u91CD\u3044\u50BE\u5411",
    "wdwe.heavier.similar": "\u5E73\u65E5\u30FB\u9031\u672B\u3067\u307B\u307C\u540C\u3058",
    "error.init": "\u521D\u671F\u5316\u30A8\u30E9\u30FC",
    "error.render": "\u63CF\u753B\u30A8\u30E9\u30FC",
    "error.reload": "\u518D\u8AAD\u307F\u8FBC\u307F",
    "error.resetData": "\u30C7\u30FC\u30BF\u30EA\u30BB\u30C3\u30C8",
    "rainbow.congrats": "\u304A\u3081\u3067\u3068\u3046\uFF01\u4F53\u91CD\u304C\u6E1B\u308A\u307E\u3057\u305F\uFF01",
    "milestone.allTimeLow": "\u81EA\u5DF1\u30D9\u30B9\u30C8\u66F4\u65B0\uFF01\uFF08-{diff}kg\uFF09",
    "milestone.roundNumber": "{value}kg\u3092\u4E0B\u56DE\u308A\u307E\u3057\u305F\uFF01",
    "milestone.bmiCrossing": "BMI {threshold}\u3092\u4E0B\u56DE\u308A\u307E\u3057\u305F\uFF01",
    "export.csv.success": "CSV\u30D5\u30A1\u30A4\u30EB\u3092\u30C0\u30A6\u30F3\u30ED\u30FC\u30C9\u3057\u307E\u3057\u305F",
    "export.csv.empty": "\u51FA\u529B\u3059\u308B\u30C7\u30FC\u30BF\u304C\u3042\u308A\u307E\u305B\u3093",
    "entry.source.quick": "\u9023\u6253",
    "entry.source.import": "\u30A4\u30F3\u30DD\u30FC\u30C8",
    "diff.title": "\u524D\u65E5\u6BD4",
    "diff.today": "\u4ECA\u65E5",
    "diff.yesterday": "\u6628\u65E5",
    "diff.noData": "\u4ECA\u65E5\u3068\u6628\u65E5\u306E\u8A18\u9332\u304C\u5FC5\u8981\u3067\u3059",
    "diff.up": "\u5897\u52A0",
    "diff.down": "\u6E1B\u5C11",
    "diff.same": "\u5909\u5316\u306A\u3057",
    "compare.week": "vs 1\u9031\u9593\u524D",
    "compare.month": "vs 1\u30F6\u6708\u524D",
    "compare.quarter": "vs 3\u30F6\u6708\u524D",
    "goal.title": "\u76EE\u6A19\u4F53\u91CD",
    "goal.set": "\u76EE\u6A19 (kg)",
    "goal.save": "\u76EE\u6A19\u3092\u8A2D\u5B9A",
    "goal.progress": "\u9054\u6210\u5EA6",
    "goal.remaining": "\u6B8B\u308A",
    "goal.achieved": "\u76EE\u6A19\u9054\u6210\uFF01",
    "goal.reached": "\u76EE\u6A19\u4F53\u91CD\u306B\u5230\u9054",
    "goal.notSet": "\u672A\u8A2D\u5B9A",
    "reminder.title": "\u30EA\u30DE\u30A4\u30F3\u30C9\u901A\u77E5",
    "reminder.enable": "\u6BCE\u65E5\u901A\u77E5",
    "reminder.time": "\u901A\u77E5\u6642\u523B",
    "reminder.on": "\u30AA\u30F3",
    "reminder.off": "\u30AA\u30D5",
    "reminder.saved": "\u30EA\u30DE\u30A4\u30F3\u30C9\u8A2D\u5B9A\u3092\u4FDD\u5B58\u3057\u307E\u3057\u305F",
    "reminder.body": "\u4ECA\u65E5\u306E\u4F53\u91CD\u3092\u8A18\u9332\u3057\u307E\u3057\u3087\u3046\uFF01",
    "reminder.denied": "\u901A\u77E5\u306E\u6A29\u9650\u304C\u8A31\u53EF\u3055\u308C\u3066\u3044\u307E\u305B\u3093\u3002\u30D6\u30E9\u30A6\u30B6\u306E\u8A2D\u5B9A\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    "summary.title": "\u30B5\u30DE\u30EA\u30FC",
    "summary.week": "\u9031\u9593",
    "summary.month": "\u6708\u9593",
    "summary.avg": "\u5E73\u5747",
    "summary.min": "\u6700\u4F4E",
    "summary.max": "\u6700\u9AD8",
    "summary.change": "\u5909\u5316",
    "summary.count": "\u8A18\u9332\u6570",
    "summary.noData": "\u3053\u306E\u671F\u9593\u306E\u30C7\u30FC\u30BF\u304C\u3042\u308A\u307E\u305B\u3093",
    "firstLaunch.title": "\u3088\u3046\u3053\u305D",
    "firstLaunch.subtitle": "\u8A00\u8A9E\u3092\u9078\u629E\u3057\u3066\u304F\u3060\u3055\u3044",
    "firstLaunch.ja": "\u65E5\u672C\u8A9E",
    "firstLaunch.en": "English",
    "streak.title": "\u9023\u7D9A\u8A18\u9332",
    "streak.days": "\u65E5\u9023\u7D9A",
    "streak.fire": "\u7D99\u7D9A\u4E2D\uFF01",
    "trend.title": "7\u65E5\u9593\u30C8\u30EC\u30F3\u30C9",
    "trend.down": "\u6E1B\u5C11\u50BE\u5411",
    "trend.up": "\u5897\u52A0\u50BE\u5411",
    "trend.flat": "\u6A2A\u3070\u3044",
    "google.backup": "Google Drive\u306B\u30D0\u30C3\u30AF\u30A2\u30C3\u30D7",
    "google.restore": "Google Drive\u304B\u3089\u5FA9\u5143",
    "google.backupDone": "Google Drive\u306B\u30D0\u30C3\u30AF\u30A2\u30C3\u30D7\u3057\u307E\u3057\u305F",
    "google.restoreDone": "Google Drive\u304B\u3089\u5FA9\u5143\u3057\u307E\u3057\u305F",
    "google.restoreConfirm": "Google Drive\u304B\u3089\u30C7\u30FC\u30BF\u3092\u5FA9\u5143\u3057\u307E\u3059\u304B\uFF1F\u65E2\u5B58\u306E\u30C7\u30FC\u30BF\u3068\u30DE\u30FC\u30B8\u3055\u308C\u307E\u3059\u3002",
    "google.error": "Google\u9023\u643A\u3067\u30A8\u30E9\u30FC\u304C\u767A\u751F\u3057\u307E\u3057\u305F",
    "google.noData": "\u30D0\u30C3\u30AF\u30A2\u30C3\u30D7\u30C7\u30FC\u30BF\u304C\u898B\u3064\u304B\u308A\u307E\u305B\u3093",
    "google.title": "Google\u9023\u643A",
    "google.hint": "\u4F53\u91CD\u30C7\u30FC\u30BF\u306E\u307F\u3092\u30D0\u30C3\u30AF\u30A2\u30C3\u30D7\u3057\u307E\u3059\uFF08\u540D\u524D\u306F\u9001\u4FE1\u3055\u308C\u307E\u305B\u3093\uFF09",
    "google.notConfigured": "Google\u9023\u643A\u306E\u8A2D\u5B9A\u304C\u5FC5\u8981\u3067\u3059",
    "reminder.save": "\u4FDD\u5B58",
    "photo.manualHint": "\u5199\u771F\u3092\u53C2\u8003\u306B\u3057\u3066\u3001\u4E0B\u306E\u6570\u5024\u30D4\u30C3\u30AB\u30FC\u3067\u4F53\u91CD\u3092\u5165\u529B\u3057\u3066\u304F\u3060\u3055\u3044",
    "photo.zoomHint": "\u5199\u771F\u3092\u30BF\u30C3\u30D7\u3057\u3066\u62E1\u5927",
    "import.title": "\u30C7\u30FC\u30BF\u3092\u8AAD\u307F\u8FBC\u3080",
    "import.button": "JSON\u3092\u8AAD\u307F\u8FBC\u3080",
    "import.success": "\u30C7\u30FC\u30BF\u3092\u8AAD\u307F\u8FBC\u307F\u307E\u3057\u305F",
    "import.invalid": "\u7121\u52B9\u306A\u30D5\u30A1\u30A4\u30EB\u5F62\u5F0F\u3067\u3059\u3002weight-rainbow\u306E\u30A8\u30AF\u30B9\u30DD\u30FC\u30C8\u30D5\u30A1\u30A4\u30EB\u3092\u9078\u3093\u3067\u304F\u3060\u3055\u3044\u3002",
    "import.confirm": "{count}\u4EF6\u306E\u30C7\u30FC\u30BF\u3092\u73FE\u5728\u306E\u30C7\u30FC\u30BF\u306B\u7D71\u5408\u3057\u307E\u3059\u3002\u3088\u308D\u3057\u3044\u3067\u3059\u304B\uFF1F",
    "import.new": "\u4EF6\u304C\u65B0\u898F",
    "goal.prediction": "\u9054\u6210\u4E88\u6E2C\u65E5",
    "goal.predictionDays": "\u7D04{days}\u65E5\u5F8C",
    "goal.predictionAchieved": "\u9054\u6210\u6E08\u307F\uFF01",
    "goal.predictionInsufficient": "\u30C7\u30FC\u30BF\u4E0D\u8DB3",
    "goal.predictionNoTrend": "\u76EE\u6A19\u306B\u5411\u304B\u3046\u50BE\u5411\u304C\u78BA\u8A8D\u3067\u304D\u307E\u305B\u3093",
    "motivation.streak3": "3\u65E5\u9023\u7D9A\u8A18\u9332\uFF01\u3053\u306E\u8ABF\u5B50\u3067\u7D9A\u3051\u307E\u3057\u3087\u3046",
    "motivation.streak7": "1\u9031\u9593\u9023\u7D9A\uFF01\u7D20\u6674\u3089\u3057\u3044\u7FD2\u6163\u3067\u3059",
    "motivation.streak14": "2\u9031\u9593\u9023\u7D9A\uFF01\u3042\u306A\u305F\u306E\u52AA\u529B\u306F\u78BA\u5B9F\u306B\u6210\u679C\u306B",
    "motivation.streak30": "1\u30F6\u6708\u9023\u7D9A\uFF01\u5727\u5012\u7684\u306A\u7D99\u7D9A\u529B\u3067\u3059",
    "motivation.trendDown": "\u6E1B\u5C11\u50BE\u5411\u3067\u3059\u3002\u826F\u3044\u8ABF\u5B50\uFF01",
    "motivation.newRecord": "\u65B0\u3057\u3044\u6700\u4F4E\u4F53\u91CD\u3092\u8A18\u9332\uFF01",
    "motivation.goalClose": "\u76EE\u6A19\u307E\u3067\u3042\u3068\u5C11\u3057\uFF01\u9811\u5F35\u308A\u307E\u3057\u3087\u3046",
    "motivation.firstRecord": "\u6700\u521D\u306E\u8A18\u9332\u304A\u3081\u3067\u3068\u3046\uFF01\u6BCE\u65E5\u7D9A\u3051\u307E\u3057\u3087\u3046",
    "settings.autoTheme": "\u30B7\u30B9\u30C6\u30E0\u306B\u5408\u308F\u305B\u308B",
    "settings.autoTheme.on": "\u81EA\u52D5",
    "settings.autoTheme.off": "\u624B\u52D5",
    "settings.autoTheme.hint": "\u30C0\u30FC\u30AF\u30E2\u30FC\u30C9\u6642\u306F\u81EA\u52D5\u3067Midnight\u30C6\u30FC\u30DE\u306B\u5207\u308A\u66FF\u308F\u308A\u307E\u3059",
    "undo.button": "\u5143\u306B\u623B\u3059",
    "undo.done": "\u8A18\u9332\u3092\u5143\u306B\u623B\u3057\u307E\u3057\u305F",
    "chart.period.7": "7\u65E5",
    "chart.period.30": "30\u65E5",
    "chart.period.90": "90\u65E5",
    "chart.period.all": "\u5168\u3066",
    "chart.bmiZones": "\u80CC\u666F\u8272\u306FBMI\u533A\u5206\u3092\u8868\u793A\uFF08\u8EAB\u9577\u8A2D\u5B9A\u6642\uFF09",
    "chart.forecast": "\u4E88\u6E2C",
    "chart.legend.weight": "\u4F53\u91CD",
    "chart.legend.movingAvg": "7\u56DE\u79FB\u52D5\u5E73\u5747",
    "chart.legend.goal": "\u76EE\u6A19",
    "chart.legend.forecast": "\u30C8\u30EC\u30F3\u30C9\u4E88\u6E2C",
    "share.chart": "\u5171\u6709",
    "share.done": "\u30C1\u30E3\u30FC\u30C8\u3092\u5171\u6709\u3057\u307E\u3057\u305F",
    "share.error": "\u5171\u6709\u306B\u5931\u6557\u3057\u307E\u3057\u305F",
    "calendar.title": "\u8A18\u9332\u30AB\u30EC\u30F3\u30C0\u30FC",
    "calendar.hint": "\u8272\u306E\u6FC3\u3055\u306F\u6708\u5185\u306E\u4F53\u91CD\u306E\u76F8\u5BFE\u4F4D\u7F6E\u3092\u793A\u3057\u307E\u3059",
    "calendar.prev": "\u25C0",
    "calendar.next": "\u25B6",
    "calendar.sun": "\u65E5",
    "calendar.mon": "\u6708",
    "calendar.tue": "\u706B",
    "calendar.wed": "\u6C34",
    "calendar.thu": "\u6728",
    "calendar.fri": "\u91D1",
    "calendar.sat": "\u571F",
    "calendar.records": "{count}\u4EF6\u306E\u8A18\u9332",
    "calendar.dayUnit": "\u65E5",
    "calendar.decreased": "\u6E1B\u5C11",
    "calendar.increased": "\u5897\u52A0",
    "achievement.records_1": "\u521D\u8A18\u9332",
    "achievement.records_10": "10\u56DE\u8A18\u9332\u9054\u6210",
    "achievement.records_30": "30\u56DE\u8A18\u9332\u9054\u6210",
    "achievement.records_50": "50\u56DE\u8A18\u9332\u9054\u6210",
    "achievement.records_100": "100\u56DE\u8A18\u9332\u9054\u6210",
    "achievement.records_180": "180\u56DE\u8A18\u9332\u9054\u6210",
    "achievement.streak_3": "3\u65E5\u9023\u7D9A",
    "achievement.streak_7": "7\u65E5\u9023\u7D9A",
    "achievement.streak_14": "14\u65E5\u9023\u7D9A",
    "achievement.streak_30": "30\u65E5\u9023\u7D9A",
    "achievement.streak_60": "60\u65E5\u9023\u7D9A",
    "achievement.streak_100": "100\u65E5\u9023\u7D9A",
    "achievement.loss_1": "-1kg\u9054\u6210",
    "achievement.loss_3": "-3kg\u9054\u6210",
    "achievement.loss_5": "-5kg\u9054\u6210",
    "achievement.loss_10": "-10kg\u9054\u6210",
    "achievement.loss_20": "-20kg\u9054\u6210",
    "achievement.goal_achieved": "\u76EE\u6A19\u9054\u6210\uFF01",
    "bodyFat.label": "\u4F53\u8102\u80AA\u7387 (%)",
    "bodyFat.hint": "\u4F53\u8102\u80AA\u7387\uFF08\u4EFB\u610F\uFF09",
    "bodyFat.invalid": "\u4F53\u8102\u80AA\u7387\u306F\u6570\u5024\u3067\u5165\u529B\u3057\u3066\u304F\u3060\u3055\u3044",
    "bodyFat.range": "\u4F53\u8102\u80AA\u7387\u306F1%\u301C70%\u3067\u5165\u529B\u3057\u3066\u304F\u3060\u3055\u3044",
    "goal.saved": "\u76EE\u6A19\u4F53\u91CD\u3092\u4FDD\u5B58\u3057\u307E\u3057\u305F",
    "camera.cancel": "\u30AD\u30E3\u30F3\u30BB\u30EB",
    "camera.photo": "\u30D5\u30A9\u30C8\u30E9\u30A4\u30D6\u30E9\u30EA",
    "camera.picture": "\u30AB\u30E1\u30E9",
    "record.dailyLimit": "1\u65E510\u56DE\u307E\u3067\u4F53\u91CD\u3092\u8A18\u9332\u3067\u304D\u307E\u3059\uFF08\u540C\u65E5\u306F\u4E0A\u66F8\u304D\uFF09",
    "entry.note": "\u30E1\u30E2",
    "entry.noteHint": "\u98DF\u4E8B\u30FB\u904B\u52D5\u306A\u3069\uFF08100\u6587\u5B57\u307E\u3067\uFF09",
    "rate.title": "\u9031\u9593\u30DA\u30FC\u30B9",
    "rate.value": "{rate}kg/\u9031",
    "rate.period": "{days}\u65E5\u9593\u3067{change}kg",
    "rate.insufficient": "1\u9031\u9593\u4EE5\u4E0A\u306E\u30C7\u30FC\u30BF\u304C\u5FC5\u8981\u3067\u3059",
    "monthly.title": "\u6708\u5225\u7D71\u8A08",
    "monthly.hint": "\u6708\u3054\u3068\u306E\u4F53\u91CD\u63A8\u79FB\u3092\u78BA\u8A8D\u3067\u304D\u307E\u3059",
    "monthly.records": "{count}\u4EF6",
    "monthly.showAll": "\u5168{count}\u30F6\u6708\u3092\u8868\u793A",
    "insight.bestDay": "\u3088\u304F\u8A18\u9332\u3059\u308B\u66DC\u65E5: {day}",
    "insight.weekUp": "\u4ECA\u9031\u306E\u5E73\u5747\u306F\u5148\u9031\u3088\u308A +{diff}kg",
    "insight.weekDown": "\u4ECA\u9031\u306E\u5E73\u5747\u306F\u5148\u9031\u3088\u308A {diff}kg",
    "insight.weekSame": "\u4ECA\u9031\u3068\u5148\u9031\u306E\u5E73\u5747\u306F\u307B\u307C\u540C\u3058\u3067\u3059",
    "day.0": "\u65E5\u66DC",
    "day.1": "\u6708\u66DC",
    "day.2": "\u706B\u66DC",
    "day.3": "\u6C34\u66DC",
    "day.4": "\u6728\u66DC",
    "day.5": "\u91D1\u66DC",
    "day.6": "\u571F\u66DC",
    "note.tags": "\u30BF\u30B0",
    "note.tag.exercise": "\u904B\u52D5",
    "note.tag.diet": "\u98DF\u4E8B\u5236\u9650",
    "note.tag.cheatday": "\u30C1\u30FC\u30C8\u30C7\u30A4",
    "note.tag.sick": "\u4F53\u8ABF\u4E0D\u826F",
    "note.tag.travel": "\u65C5\u884C",
    "note.tag.stress": "\u30B9\u30C8\u30EC\u30B9",
    "note.tag.sleep": "\u7761\u7720\u4E0D\u8DB3",
    "note.tag.alcohol": "\u98F2\u9152",
    "records.dateRange": "\u671F\u9593\u3067\u7D5E\u308A\u8FBC\u307F",
    "records.from": "\u958B\u59CB\u65E5",
    "records.to": "\u7D42\u4E86\u65E5",
    "records.clearRange": "\u30AF\u30EA\u30A2",
    "source.breakdown": "\u5165\u529B\u65B9\u6CD5\u306E\u5185\u8A33",
    "source.count": "{count}\u4EF6",
    "dowAvg.title": "\u66DC\u65E5\u5225\u5E73\u5747\u4F53\u91CD",
    "dowAvg.diff": "\u5168\u4F53\u5E73\u5747\u3068\u306E\u5DEE",
    "stability.title": "\u4F53\u91CD\u5B89\u5B9A\u5EA6",
    "stability.score": "\u30B9\u30B3\u30A2",
    "stability.stddev": "\u6A19\u6E96\u504F\u5DEE",
    "stability.high": "\u5B89\u5B9A",
    "stability.medium": "\u3084\u3084\u5909\u52D5",
    "stability.low": "\u5909\u52D5\u5927",
    "range.title": "\u4F53\u91CD\u30EC\u30F3\u30B8",
    "range.position": "\u73FE\u5728\u306E\u4F4D\u7F6E: \u4E0B\u304B\u3089{pct}%",
    "range.low": "\u904E\u53BB\u6700\u8EFD\u91CF\u306B\u8FD1\u3044",
    "range.high": "\u904E\u53BB\u6700\u91CD\u91CF\u306B\u8FD1\u3044",
    "range.middle": "\u4E2D\u9593\u306E\u7BC4\u56F2",
    "range.min": "\u6700\u5C0F {weight}kg",
    "range.max": "\u6700\u5927 {weight}kg",
    "tagImpact.title": "\u30BF\u30B0\u5225 \u4F53\u91CD\u5909\u5316",
    "tagImpact.avg": "\u5E73\u5747\u5909\u5316",
    "tagImpact.count": "{count}\u56DE",
    "tagImpact.hint": "\u5404\u30BF\u30B0\u304C\u3042\u308B\u65E5\u306E\u7FCC\u65E5\u306E\u4F53\u91CD\u5909\u5316",
    "tagImpact.positive": "\u5897\u52A0\u50BE\u5411",
    "tagImpact.negative": "\u6E1B\u5C11\u50BE\u5411",
    "tagImpact.neutral": "\u5909\u5316\u306A\u3057",
    "bestPeriod.title": "\u30D9\u30B9\u30C8\u8A18\u9332\u671F\u9593",
    "bestPeriod.week": "\u6700\u826F\u306E7\u65E5\u9593",
    "bestPeriod.month": "\u6700\u826F\u306E30\u65E5\u9593",
    "bestPeriod.change": "{change}kg",
    "bestPeriod.range": "{from} \u301C {to}",
    "bestPeriod.weight": "{start}kg \u2192 {end}kg",
    "freq.title": "\u9031\u5225 \u8A18\u9332\u983B\u5EA6",
    "freq.avg": "\u5E73\u5747: \u9031{avg}\u56DE",
    "freq.perfect": "\u6BCE\u65E5\u8A18\u9332\u9054\u6210\u306E\u9031\u3042\u308A\uFF01",
    "freq.hint": "\u904E\u53BB{weeks}\u9031\u9593\u306E\u8A18\u9332\u6570",
    "velocity.title": "\u4F53\u91CD\u5909\u5316\u30DA\u30FC\u30B9",
    "velocity.week": "\u76F4\u8FD17\u65E5\u9593",
    "velocity.month": "\u76F4\u8FD130\u65E5\u9593",
    "velocity.daily": "{rate}kg/\u65E5",
    "velocity.projection": "\u3053\u306E\u30DA\u30FC\u30B9\u3060\u3068\u6708{amount}kg",
    "velocity.losing": "\u6E1B\u5C11\u4E2D",
    "velocity.gaining": "\u5897\u52A0\u4E2D",
    "velocity.stable": "\u5B89\u5B9A",
    "variance.title": "\u4F53\u91CD\u5909\u52D5\u5206\u6790",
    "variance.cv": "\u5909\u52D5\u4FC2\u6570: {cv}%",
    "variance.swing": "\u6700\u5927\u5909\u52D5\u5E45: {swing}kg",
    "variance.daily": "\u5E73\u5747\u65E5\u6B21\u5909\u52D5: {avg}kg",
    "variance.veryLow": "\u975E\u5E38\u306B\u5B89\u5B9A",
    "variance.low": "\u5B89\u5B9A",
    "variance.moderate": "\u3084\u3084\u5909\u52D5\u3042\u308A",
    "variance.high": "\u5909\u52D5\u5927",
    "variance.hint": "\u76F4\u8FD1{count}\u56DE\u306E\u8A18\u9332\u304B\u3089\u7B97\u51FA",
    "plateau.title": "\u30D7\u30E9\u30C8\u30FC\u691C\u51FA",
    "plateau.detected": "\u4F53\u91CD\u505C\u6EDE\u671F\u306B\u5165\u3063\u3066\u3044\u308B\u53EF\u80FD\u6027\u304C\u3042\u308A\u307E\u3059",
    "plateau.notDetected": "\u73FE\u5728\u30D7\u30E9\u30C8\u30FC\u3067\u306F\u3042\u308A\u307E\u305B\u3093",
    "plateau.days": "\u76F4\u8FD1{days}\u65E5\u9593",
    "plateau.range": "\u5909\u52D5\u5E45: {range}kg",
    "plateau.avg": "\u5E73\u5747: {avg}kg",
    "plateau.change": "\u5909\u5316\u91CF: {change}kg",
    "plateau.prevRate": "\u524D\u671F\u9593\u306E\u30DA\u30FC\u30B9: {rate}kg/\u65E5",
    "plateau.hint": "\u4F53\u91CD\u304C\u9577\u671F\u9593\u307B\u307C\u5909\u5316\u3057\u306A\u3044\u72B6\u614B\u3092\u691C\u51FA\u3057\u307E\u3059",
    "gaps.title": "\u8A18\u9332\u306E\u7A7A\u767D",
    "gaps.longest": "\u6700\u9577\u7A7A\u767D: {days}\u65E5\u9593",
    "gaps.coverage": "\u8A18\u9332\u30AB\u30D0\u30FC\u7387: {pct}%",
    "gaps.total": "{count}\u56DE\u306E\u7A7A\u767D\u671F\u9593",
    "gaps.period": "{from} \u301C {to} ({days}\u65E5\u9593)",
    "gaps.perfect": "\u7A7A\u767D\u306A\u3057\uFF01\u6BCE\u65E5\u8A18\u9332\u3057\u3066\u3044\u307E\u3059",
    "gaps.hint": "\u8A18\u9332\u306E\u7D99\u7D9A\u6027\u3092\u78BA\u8A8D\u3067\u304D\u307E\u3059",
    "analytics.showMore": "\u25BC \u8A73\u7D30\u5206\u6790\u3092\u8868\u793A",
    "analytics.showLess": "\u25B2 \u8A73\u7D30\u5206\u6790\u3092\u975E\u8868\u793A",
    "momentum.title": "\u30E2\u30E1\u30F3\u30BF\u30E0\u30B9\u30B3\u30A2",
    "momentum.score": "{score}/100",
    "momentum.great": "\u7D76\u597D\u8ABF\uFF01",
    "momentum.good": "\u9806\u8ABF",
    "momentum.fair": "\u3082\u3046\u5C11\u3057",
    "momentum.low": "\u7ACB\u3066\u76F4\u3057\u304C\u5FC5\u8981",
    "momentum.hint": "\u30C8\u30EC\u30F3\u30C9\u30FB\u8A18\u9332\u983B\u5EA6\u30FB\u5B89\u5B9A\u6027\u304B\u3089\u7B97\u51FA",
    "milestone.next.title": "\u6B21\u306E\u30DE\u30A4\u30EB\u30B9\u30C8\u30FC\u30F3",
    "milestone.next.roundDown": "{target}kg \u307E\u3067\u3042\u3068 {remaining}kg",
    "milestone.next.fiveDown": "{target}kg \u307E\u3067\u3042\u3068 {remaining}kg",
    "milestone.next.bmiZone": "BMI {bmi}\u4EE5\u4E0B\u307E\u3067\u3042\u3068 {remaining}kg\uFF08{target}kg\uFF09",
    "milestone.next.hint": "\u76F4\u8FD1\u306E\u76EE\u6A19\u5730\u70B9",
    "season.title": "\u5B63\u7BC0\u30D1\u30BF\u30FC\u30F3",
    "season.lightest": "\u6700\u3082\u8EFD\u3044\u6708: {month}\u6708\uFF08\u5E73\u5747 {avg}kg\uFF09",
    "season.heaviest": "\u6700\u3082\u91CD\u3044\u6708: {month}\u6708\uFF08\u5E73\u5747 {avg}kg\uFF09",
    "season.range": "\u5B63\u7BC0\u5909\u52D5\u5E45: {range}kg",
    "season.hint": "\u6708\u5225\u306E\u5E73\u5747\u4F53\u91CD\u30D1\u30BF\u30FC\u30F3",
    "season.month.1": "1\u6708",
    "season.month.2": "2\u6708",
    "season.month.3": "3\u6708",
    "season.month.4": "4\u6708",
    "season.month.5": "5\u6708",
    "season.month.6": "6\u6708",
    "season.month.7": "7\u6708",
    "season.month.8": "8\u6708",
    "season.month.9": "9\u6708",
    "season.month.10": "10\u6708",
    "season.month.11": "11\u6708",
    "season.month.12": "12\u6708",
    "dist.title": "\u4F53\u91CD\u5206\u5E03",
    "dist.mode": "\u6700\u983B\u5024\u5E2F: {range}kg ({count}\u56DE)",
    "dist.current": "\u25BC \u73FE\u5728",
    "dist.hint": "\u4F53\u91CD\u304C\u3069\u306E\u7BC4\u56F2\u306B\u96C6\u4E2D\u3057\u3066\u3044\u308B\u304B\u3092\u8868\u793A",
    "dowChange.title": "\u66DC\u65E5\u5225 \u4F53\u91CD\u5909\u5316",
    "dowChange.best": "\u6700\u3082\u6E1B\u308B\u66DC\u65E5: {day}\uFF08\u5E73\u5747 {avg}kg\uFF09",
    "dowChange.worst": "\u6700\u3082\u5897\u3048\u308B\u66DC\u65E5: {day}\uFF08\u5E73\u5747 +{avg}kg\uFF09",
    "dowChange.hint": "\u9023\u7D9A\u3057\u305F\u65E5\u306E\u4F53\u91CD\u5909\u5316\u3092\u66DC\u65E5\u5225\u306B\u96C6\u8A08",
    "pr.title": "\u81EA\u5DF1\u30D9\u30B9\u30C8\u8A18\u9332",
    "pr.allTimeLow": "\u904E\u53BB\u6700\u8EFD\u91CF: {weight}kg\uFF08{date}\uFF09",
    "pr.biggestDrop": "\u6700\u5927\u65E5\u6B21\u6E1B\u5C11: -{drop}kg\uFF08{date}\uFF09",
    "pr.best7": "\u6700\u826F7\u65E5\u9593: {change}kg\uFF08{from}\u301C\uFF09",
    "pr.totalChange": "\u521D\u56DE\u304B\u3089\u306E\u5909\u5316: {change}kg",
    "pr.totalRecords": "\u7DCF\u8A18\u9332\u6570: {count}\u4EF6",
    "pr.hint": "\u3042\u306A\u305F\u306E\u8A18\u9332\u306E\u30CF\u30A4\u30E9\u30A4\u30C8",
    "regression.title": "\u4F53\u91CD\u30C8\u30EC\u30F3\u30C9\u56DE\u5E30\u5206\u6790",
    "regression.rate": "\u9031\u9593\u5909\u5316\u7387: {rate}kg/\u9031",
    "regression.r2": "\u6C7A\u5B9A\u4FC2\u6570 R\xB2: {r2}",
    "regression.losing": "\u6E1B\u5C11\u50BE\u5411",
    "regression.gaining": "\u5897\u52A0\u50BE\u5411",
    "regression.maintaining": "\u7DAD\u6301\u50BE\u5411",
    "regression.strong": "\u4E00\u8CAB\u3057\u305F\u50BE\u5411",
    "regression.moderate": "\u3084\u3084\u5909\u52D5\u3042\u308A",
    "regression.weak": "\u3070\u3089\u3064\u304D\u304C\u5927\u304D\u3044",
    "regression.hint": "\u5168\u8A18\u9332\u3092\u901A\u3058\u305F\u4F53\u91CD\u306E\u4E00\u8CAB\u6027\u3092\u5206\u6790",
    "bmiHist.title": "BMI \u63A8\u79FB\u30B5\u30DE\u30EA\u30FC",
    "bmiHist.first": "\u521D\u56DE: {bmi}",
    "bmiHist.latest": "\u6700\u65B0: {bmi}",
    "bmiHist.change": "\u5909\u5316: {change}",
    "bmiHist.range": "\u7BC4\u56F2: {min} \u301C {max}",
    "bmiHist.avg": "\u5E73\u5747: {avg}",
    "bmiHist.improving": "\u6539\u5584\u50BE\u5411\u3067\u3059\uFF01",
    "bmiHist.hint": "BMI\u306E\u5909\u9077\u3092\u8FFD\u8DE1",
    "heatmap.title": "\u4F53\u91CD\u5909\u52D5\u30D2\u30FC\u30C8\u30DE\u30C3\u30D7",
    "heatmap.hint": "\u904E\u53BB12\u9031\u9593\u306E\u4F53\u91CD\u5909\u52D5\u30D1\u30BF\u30FC\u30F3\uFF08{days}\u65E5\u5206\u306E\u30C7\u30FC\u30BF\uFF09",
    "heatmap.loss": "\u6E1B\u5C11",
    "heatmap.gain": "\u5897\u52A0",
    "heatmap.noData": "\u30C7\u30FC\u30BF\u306A\u3057",
    "heatmap.low": "\u5C0F",
    "heatmap.high": "\u5927",
    "streakReward.title": "\u8A18\u9332\u30B9\u30C8\u30EA\u30FC\u30AF",
    "streakReward.days": "{streak}\u65E5\u9023\u7D9A\u8A18\u9332\u4E2D",
    "streakReward.next": "\u6B21\u306E\u76EE\u6A19: {next}\u65E5\uFF08\u3042\u3068{remaining}\u65E5\uFF09",
    "streakReward.starter": "\u30B9\u30BF\u30FC\u30C8",
    "streakReward.beginner": "\u30D3\u30AE\u30CA\u30FC",
    "streakReward.steady": "\u5B89\u5B9A",
    "streakReward.committed": "\u7D99\u7D9A",
    "streakReward.dedicated": "\u732E\u8EAB",
    "streakReward.expert": "\u30A8\u30AD\u30B9\u30D1\u30FC\u30C8",
    "streakReward.master": "\u30DE\u30B9\u30BF\u30FC",
    "streakReward.legend": "\u30EC\u30B8\u30A7\u30F3\u30C9",
    "streakReward.hint": "\u6BCE\u65E5\u8A18\u9332\u3057\u3066\u6B21\u306E\u30D0\u30C3\u30B8\u3092\u76EE\u6307\u305D\u3046\uFF01",
    "tab.input": "\u5165\u529B",
    "tab.graph": "\u30B0\u30E9\u30D5",
    "tab.calendar": "\u30AB\u30EC\u30F3\u30C0\u30FC",
    "tab.settings": "\u8A2D\u5B9A",
    "tab.records": "\u5C65\u6B74",
    "nav.home": "\u30DB\u30FC\u30E0",
    "nav.entry": "\u8A18\u9332",
    "nav.chart": "\u63A8\u79FB",
    "nav.records": "\u4E00\u89A7",
    "nav.settings": "\u8A2D\u5B9A",
    "sht.title": "\u9032\u6357\u30B7\u30A7\u30A2",
    "sht.btn": "\u30B3\u30D4\u30FC",
    "sht.copied": "\u30B3\u30D4\u30FC\u3057\u307E\u3057\u305F\uFF01",
    "sht.current": "\u73FE\u5728",
    "sht.change": "\u5909\u5316",
    "sht.days": "\u65E5\u9593",
    "sht.streak": "\u9023\u7D9A\u8A18\u9332",
    "sht.goal": "\u76EE\u6A19\u9054\u6210\u7387",
    "ecm.title": "\u6708\u5225\u8A18\u9332\u6570",
    "ecm.entries": "\u4EF6",
    "dfl.title": "\u65E5\u3005\u306E\u5909\u52D5",
    "dfl.avg": "\u5E73\u5747\u5909\u52D5",
    "dfl.max": "\u6700\u5927\u5909\u52D5",
    "dfl.stable": "\u5B89\u5B9A\u65E5",
    "dfl.hint": "\xB10.3kg\u4EE5\u5185\u306E\u65E5\u3092\u5B89\u5B9A\u65E5\u3068\u30AB\u30A6\u30F3\u30C8",
    "gcd.title": "\u76EE\u6A19\u30AB\u30A6\u30F3\u30C8\u30C0\u30A6\u30F3",
    "gcd.remaining": "\u6B8B\u308A",
    "gcd.rate": "\u65E5\u3042\u305F\u308A",
    "gcd.eta": "\u9054\u6210\u4E88\u5B9A",
    "gcd.reached": "\u76EE\u6A19\u9054\u6210\uFF01",
    "gcd.notrend": "\u30C8\u30EC\u30F3\u30C9\u8A08\u7B97\u4E2D\u2026",
    "gcd.wrong": "\u9006\u65B9\u5411\u306E\u30C8\u30EC\u30F3\u30C9",
    "wow.title": "\u5148\u9031\u3068\u306E\u6BD4\u8F03",
    "wow.this": "\u4ECA\u9031",
    "wow.last": "\u5148\u9031",
    "wow.change": "\u5909\u5316",
    "trs.title": "\u6700\u8FD1\u306E\u30C8\u30EC\u30F3\u30C9",
    "trs.losing_fast": "\u9806\u8ABF\u306B\u6E1B\u91CF\u4E2D\uFF01",
    "trs.losing": "\u5C11\u3057\u305A\u3064\u6E1B\u91CF\u4E2D",
    "trs.stable": "\u4F53\u91CD\u306F\u5B89\u5B9A\u3057\u3066\u3044\u307E\u3059",
    "trs.gaining": "\u5C11\u3057\u5897\u52A0\u50BE\u5411",
    "trs.gaining_fast": "\u5897\u52A0\u30DA\u30FC\u30B9\u304C\u901F\u3081\u3067\u3059",
    "trs.insufficient": "\u30C7\u30FC\u30BF\u53CE\u96C6\u4E2D\u2026",
    "trs.in": "\u76F4\u8FD1",
    "trs.days": "\u65E5\u9593",
    "tka.title": "\u8A18\u9332\u306E\u6B69\u307F",
    "tka.days": "\u65E5\u76EE",
    "tka.m7": "1\u9031\u9593\u9054\u6210",
    "tka.m30": "1\u30F6\u6708\u9054\u6210",
    "tka.m60": "2\u30F6\u6708\u9054\u6210",
    "tka.m90": "3\u30F6\u6708\u9054\u6210",
    "tka.m180": "\u534A\u5E74\u9054\u6210",
    "tka.m365": "1\u5E74\u9054\u6210",
    "tka.m730": "2\u5E74\u9054\u6210",
    "tka.m1095": "3\u5E74\u9054\u6210",
    "tka.next": "\u6B21\u306E\u30DE\u30A4\u30EB\u30B9\u30C8\u30FC\u30F3\u307E\u3067",
    "wcf.title": "\u63A8\u5B9A\u4F53\u91CD\u30EC\u30F3\u30B8",
    "wcf.range": "\u7BC4\u56F2",
    "wcf.sd": "\u6A19\u6E96\u504F\u5DEE",
    "wcf.hint": "\u76F4\u8FD1\u306E\u8A18\u9332\u304B\u3089\u7B97\u51FA",
    "mch.title": "\u6708\u5225\u4F53\u91CD\u5909\u5316",
    "mch.nodata": "\u30C7\u30FC\u30BF\u4E0D\u8DB3",
    "spk.title": "\u4F53\u91CD\u30B9\u30D1\u30FC\u30AF\u30E9\u30A4\u30F3",
    "dcp.title": "\u8A18\u9332\u306E\u5145\u5B9F\u5EA6",
    "dcp.days": "\u65E5\u8A18\u9332",
    "dcp.of": "/",
    "pb.title": "\u81EA\u5DF1\u30D9\u30B9\u30C8",
    "pb.low": "\u6700\u8EFD\u91CF",
    "pb.high": "\u6700\u91CD\u91CF",
    "pb.newlow": "\u81EA\u5DF1\u30D9\u30B9\u30C8\u66F4\u65B0\uFF01",
    "pb.from": "\u6700\u8EFD\u91CF\u307E\u3067",
    "weekly.title": "\u30EC\u30A4\u30F3\u30DC\u30FC\u9031\u6B21\u30EC\u30DD\u30FC\u30C8",
    "weekly.subtitle": "\u5358\u65E5\u306E\u4E0A\u4E0B\u3067\u306F\u306A\u304F\u3001\u76F4\u8FD17\u65E5\uFF08\u66A6\u65E5\uFF09\u306E\u5E73\u5747\u3067\u4ECA\u9031\u3092\u898B\u307E\u3059",
    "weekly.avg": "7\u65E5\u5E73\u5747",
    "weekly.prevDiff": "\u524D\u9031\u5E73\u5747\u3068\u306E\u5DEE",
    "weekly.noPrev": "\u524D\u9031\u306E\u8A18\u9332\u304C\u305F\u307E\u308B\u3068\u6BD4\u8F03\u3067\u304D\u307E\u3059",
    "weekly.progress": "\u3042\u3068{days}\u65E5\u5206\u306E\u8A18\u9332\u30677\u65E5\u5206\u304C\u305D\u308D\u3044\u307E\u3059\uFF08\u73FE\u5728{count}/7\u65E5\uFF09",
    "weekly.missing": "\u8A18\u9332\u306A\u3057",
    "weekly.deviation": "\u5E73\u5747\u304B\u3089",
    "weekly.streak": "{days}\u65E5\u9023\u7D9A\u8A18\u9332\u4E2D",
    "weekly.weekday": "{day}\u306F\u5E73\u5747\u3088\u308A{dev}kg\u306E\u50BE\u5411\u304C\u3042\u308A\u307E\u3059",
    "weekly.tag": "#{tag}\u306E\u7FCC\u65E5\u306F\u5E73\u5747{change}kg\u306E\u5909\u5316\u304C\u898B\u3089\u308C\u307E\u3059\uFF08\u95A2\u9023\u306E\u76EE\u5B89\u3067\u3001\u539F\u56E0\u3092\u793A\u3059\u3082\u306E\u3067\u306F\u3042\u308A\u307E\u305B\u3093\uFF09",
    "weekly.empty": "\u8A18\u9332\u3092\u59CB\u3081\u308B\u3068\u3001\u3053\u3053\u306B\u9031\u6B21\u30EC\u30DD\u30FC\u30C8\u304C\u80B2\u3061\u307E\u3059",
    "weekly.open": "\u9031\u6B21\u30EC\u30DD\u30FC\u30C8\u3092\u898B\u308B",
    "welcome.title": "\u58F0\u3067\u8A18\u9332\u3001\u8272\u3067\u898B\u308B\u9031\u6B21\u30EC\u30DD\u30FC\u30C8",
    "welcome.body": "\u6BCE\u65E5\u306E\u4F53\u91CD\u306E\u4E0A\u4E0B\u306B\u4E00\u559C\u4E00\u6182\u3057\u306A\u3044\u305F\u3081\u306E\u8A18\u9332\u30A2\u30D7\u30EA\u3067\u3059\u3002\u4F53\u91CD\u8A08\u306E\u524D\u3067\u58F0\u306B\u51FA\u3057\u3066\u8A18\u9332\u3057\u30017\u65E5\u5E73\u5747\u3068\u8272\u306E\u30EA\u30DC\u30F3\u3067\u4ECA\u9031\u306E\u50BE\u5411\u3092\u8AAD\u307F\u307E\u3059\u3002\u30A2\u30AB\u30A6\u30F3\u30C8\u306A\u3057\u30FB\u5E83\u544A\u306A\u3057\u3001\u30C7\u30FC\u30BF\u306F\u3053\u306E\u7AEF\u672B\u5185\u3060\u3051\u306B\u4FDD\u5B58\u3055\u308C\u307E\u3059\u3002",
    "welcome.sample": "\u30B5\u30F3\u30D7\u30EB\u3067\u898B\u308B",
    "welcome.start": "\u307E\u305A\u8A18\u9332\u3059\u308B",
    "entry.source.sample": "\u30B5\u30F3\u30D7\u30EB",
    "sample.banner": "\u30B5\u30F3\u30D7\u30EB\u8868\u793A\u4E2D\uFF08\u67B6\u7A7A\u306E60\u65E5\u5206\uFF09\u2014 \u3042\u306A\u305F\u306E\u8A18\u9332\u306B\u306F\u4FDD\u5B58\u3055\u308C\u307E\u305B\u3093",
    "sample.exit": "\u30B5\u30F3\u30D7\u30EB\u3092\u7D42\u4E86",
    "sample.readonly": "\u30B5\u30F3\u30D7\u30EB\u8868\u793A\u4E2D\u306F\u4FDD\u5B58\u30FB\u66F8\u304D\u51FA\u3057\u3067\u304D\u307E\u305B\u3093\u3002\u7D42\u4E86\u3057\u3066\u304B\u3089\u8A18\u9332\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    "empty.cta": "\u4F53\u91CD\u3092\u8A18\u9332\u3059\u308B",
    "empty.sampleCta": "\u30B5\u30F3\u30D7\u30EB\u3067\u9031\u6B21\u30EC\u30DD\u30FC\u30C8\u3092\u898B\u308B",
    "picker.example": "\u521D\u671F\u5024\u306F\u8868\u793A\u4F8B\u3067\u3059\u3002\u3042\u306A\u305F\u306E\u4F53\u91CD\u306B\u5408\u308F\u305B\u3066\u304B\u3089\u8A18\u9332\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    "voice.example": "\u4F8B\uFF1A\u300C\u306A\u306A\u3058\u3085\u3046\u306B\u3066\u3093\u3054\u300D\u3068\u8A71\u3059\u3068 72.5kg \u3068\u3057\u3066\u8AAD\u307F\u53D6\u308A\u307E\u3059",
    "voice.confirmTitle": "\u3053\u306E\u5024\u3067\u8A18\u9332\u3057\u307E\u3059\u304B\uFF1F",
    "voice.heard": "\u805E\u304D\u53D6\u308A\u7D50\u679C",
    "voice.confirm": "\u3053\u306E\u5024\u3067\u8A18\u9332",
    "voice.fix": "\u76F4\u3059",
    "voice.noCandidate": "\u6570\u5024\u3092\u8AAD\u307F\u53D6\u308C\u307E\u305B\u3093\u3067\u3057\u305F\u3002\u3082\u3046\u4E00\u5EA6\u3086\u3063\u304F\u308A\u8A71\u3059\u304B\u3001\u624B\u5165\u529B\u3057\u3066\u304F\u3060\u3055\u3044\u3002"
  },
  en: {
    "records.edit": "Edit",
    "records.update": "Save changes",
    "records.updated": "Record updated",
    "entry.replace": "Replace the {weight}kg record for {date}? This also replaces its note and body fat.",
    "entry.invalidDate": "Choose a valid date up to today.",
    "calendar.action": "Tap a date to add or edit a record.",
    "import.preview": "{new} new \xB7 {same} existing \xB7 {skip} skipped",
    "import.replace": "Replace records on matching dates",
    "import.skipped": "Invalid rows are skipped. The last valid row per date is used.",
    "import.empty": "No records to add.",
    "reminder.failed": "Could not schedule the reminder. Check notification settings and save the time again.",
    "reminder.ios": "Daily at the selected time. Manage notification access in device settings.",
    "reminder.web": "Reminders work while this page is open.",
    "app.title": "Rainbow Weight Log",
    "app.subtitle": "Track weight with photo, voice, or manual input and review BMI locally.",
    "app.description": "A local-first weight tracker with photo, voice, and manual entry.",
    "badge.local": "Local-first",
    "badge.free": "Planned free app",
    "badge.safe": "No external upload by design",
    "hero.copy": "Only name, height, weight, age, and gender are handled, and personal data stays on this device.",
    "hero.disclaimer": "BMI is a wellness reference only and is not intended for medical diagnosis.",
    "section.profile": "Profile",
    "section.entry": "New Record",
    "section.chart": "Trends & History",
    "section.settings": "Settings",
    "section.review": "Safety & Review Notes",
    "profile.name": "Name",
    "profile.height": "Height (cm)",
    "profile.age": "Age",
    "profile.gender": "Gender",
    "gender.female": "Female",
    "gender.male": "Male",
    "gender.nonbinary": "Non-binary",
    "gender.unspecified": "Prefer not to say",
    "profile.save": "Save profile",
    "profile.saved": "Profile saved",
    "profile.helper": "Height is required for BMI. You can still store weight records without it.",
    "entry.weight": "Weight (kg)",
    "entry.date": "Date",
    "entry.manual": "Manual",
    "entry.voice": "Voice",
    "entry.photo": "Photo",
    "entry.save": "Save record",
    "entry.lastVoice": "Voice transcript",
    "entry.photoHint": "Load a scale photo and correct the value while looking at the preview if needed.",
    "entry.photoSelect": "Choose photo",
    "entry.photoPreview": "Photo preview",
    "entry.photoDetected": "Detected candidates",
    "entry.photoFallback": "Automatic extraction is unavailable in this browser, so use the preview and enter the value manually.",
    "entry.voiceStart": "Start voice input",
    "entry.voiceStop": "Stop voice input",
    "entry.voiceHint": "Uses microphone permission only to capture your spoken weight and fill the input locally.",
    "entry.voiceUnsupported": "Voice input requires on-device recognition.",
    "entry.saved": "Weight saved",
    "entry.noWeight": "Enter a weight value",
    "entry.bmiReady": "BMI for this entry",
    "entry.source.manual": "Manual",
    "entry.source.voice": "Voice",
    "entry.source.photo": "Photo",
    "entry.note": "Note",
    "entry.noteHint": "Diet, exercise, etc. (up to 100 characters)",
    "weight.invalid": "Enter weight as a valid number",
    "weight.range": "Weight must be between 20kg and 300kg",
    "profile.heightRange": "Height must be between 80cm and 250cm",
    "profile.ageRange": "Age must be between 1 and 120",
    "chart.empty": "No records yet. Save your first weight entry.",
    "chart.latest": "Latest",
    "chart.min": "Min",
    "chart.max": "Max",
    "chart.change": "Change",
    "chart.avg": "Average",
    "chart.bmi": "Latest BMI",
    "chart.records": "Records",
    "chart.none": "BMI unavailable",
    "bmi.title": "BMI",
    "bmi.unknown": "Height missing",
    "bmi.under": "Underweight",
    "bmi.normal": "Standard",
    "bmi.over": "Overweight",
    "bmi.obese": "Obese",
    "settings.language": "Language",
    "settings.theme": "Theme",
    "settings.chartStyle": "Display style",
    "settings.theme.prism": "Prism",
    "settings.theme.sunrise": "Sunrise",
    "settings.theme.mist": "Mist",
    "settings.theme.forest": "Forest",
    "settings.theme.lavender": "Lavender",
    "settings.theme.ocean": "Ocean",
    "settings.theme.cherry": "Cherry",
    "settings.theme.midnight": "Midnight",
    "settings.theme.amber": "Amber",
    "settings.theme.rose": "Rose",
    "settings.theme.mint": "Mint",
    "settings.chartStyle.detailed": "Detailed",
    "settings.chartStyle.compact": "Compact",
    "settings.adPreview": "Ad slot preview",
    "settings.on": "On",
    "settings.off": "Off",
    "settings.save": "Save settings",
    "settings.saved": "Settings saved",
    "settings.platforms": "Supported layouts",
    "settings.platformsValue": "iPhone / iPad / macOS",
    "settings.version": "Version",
    "settings.storage": "Storage",
    "settings.storageValue": "localStorage / on-device",
    "settings.export": "Export data",
    "settings.reset": "Delete records and profile",
    "privacy.title": "Privacy",
    "privacy.body": "Your profile, weight records, goal and settings are stored on this device. They are not sent to the developer. The app has no ads or analytics. Data goes to an app or location you choose only when you export or share it.",
    "privacy.policy": "Open the privacy policy",
    "health.info.title": "Health information",
    "health.info.categories": "BMI = weight (kg) \xF7 height (m) squared. For adults: below 18.5 is underweight, 18.5 to below 25 is standard, 25 to below 30 is overweight, and 30 or more is obese.",
    "health.info.consult": "Talk to a doctor before making health decisions such as losing weight or changing treatment.",
    "bmi.source.label": "Sources for BMI categories:",
    "bmi.source.categories": "WHO (BMI categories)",
    "bmi.source.obesity": "WHO (Obesity and overweight)",
    "review.permissions": "Photo and microphone access are used only for input assistance and do not leave the device.",
    "review.ads": "No ad SDK is included yet, so the app can be reviewed as a free app without tracking. Add ATT and privacy disclosures before introducing ads.",
    "review.medical": "BMI and charts are wellness references only. The UI shows a clear non-medical disclaimer to avoid medical misrepresentation.",
    "review.permissionsTitle": "Permission use",
    "review.medicalTitle": "Medical risk control",
    "review.adsTitle": "Ad readiness",
    "review.note": "Suggested Apple review copy is documented in `docs/apple-review-notes.md`.",
    "review.checklistTitle": "Pre-submission checks",
    "review.checklist.permissions": "Photo and microphone usage is clearly explained and limited to input assistance",
    "review.checklist.privacy": "Personal data is limited to name, height, weight, age, and gender",
    "review.checklist.medical": "BMI is clearly labeled as a wellness reference, not medical diagnosis",
    "review.checklist.ads": "No ad SDK yet. Add ATT and privacy updates before monetization",
    "status.ready": "Ready",
    "status.loading": "Loading\u2026",
    "status.listening": "Listening",
    "status.storageError": "Saving on this device failed. Check the available storage.",
    "status.photoReady": "Photo loaded. Review detected candidates.",
    "status.photoNoDetection": "No weight detected from photo. Please enter the value manually.",
    "status.voiceError": "Unable to start voice input. Check microphone permission.",
    "status.exported": "On-device data export started.",
    "status.reset": "On-device data deleted.",
    "status.permissionDenied": "A required permission is missing. Check photo or microphone access in Settings.",
    "confirm.reset": "Delete all saved profile and weight records from this device?",
    "confirm.deleteRecord": "Delete this record?",
    "lang.ja": "\u65E5\u672C\u8A9E",
    "lang.en": "English",
    "picker.integer": "Integer",
    "picker.decimal": "Decimal",
    "picker.kg": "kg",
    "quick.title": "Quick Record",
    "quick.hint": "Save weight with a single tap",
    "quick.save": "Save this weight",
    "quick.lastWeight": "Last weight",
    "section.records": "Records",
    "records.empty": "No records yet",
    "records.delete": "Delete",
    "records.deleted": "Record deleted",
    "records.showAll": "Browse history",
    "records.showLess": "Show less",
    "records.total": "{count} total",
    "records.noMatch": "No matches. Try changing your filters.",
    "records.search": "Search by date, note, or weight",
    "records.searchResult": "{count} results",
    "records.best": "Lowest weight",
    "records.highest": "Highest weight",
    "export.excel": "Export Excel",
    "export.count": "Records to export: {count}",
    "export.csv": "Export CSV",
    "export.text": "Export Text",
    "export.excelDone": "Excel export started",
    "export.csvDone": "CSV export started",
    "export.textDone": "Text export started",
    "export.error": "Export failed. Choose another destination and try again.",
    "import.csv": "Import CSV",
    "import.csv.success": "Imported {count} records",
    "import.csv.errors": "{count} errors occurred",
    "import.csv.empty": "No importable data found",
    "import.csv.confirm": "Import {count} records? Existing records on the same dates will be overwritten.",
    "export.header.date": "Date",
    "export.header.weight": "Weight (kg)",
    "export.header.bmi": "BMI",
    "export.header.bodyFat": "Body Fat (%)",
    "export.header.source": "Source",
    "export.header.note": "Note",
    "export.header.period": "Time of day",
    "export.header.daily": "Daily value",
    "export.period.am": "Morning",
    "export.period.pm": "Evening",
    "export.daily.yes": "Yes",
    "bodyFat.stats": "Body Fat Trend",
    "bodyFat.latest": "Latest",
    "bodyFat.change": "Change",
    "bodyFat.avg": "Average",
    "bodyFat.min": "Min",
    "bodyFat.max": "Max",
    "bodyFat.count": "{count} records",
    "freshness.today": "Recorded today \u2713",
    "freshness.yesterday": "No record since yesterday",
    "freshness.days": "No record for {days} days",
    "freshness.nudge": "Time to record today's weight!",
    "streak.longest": "Longest streak: {days} days",
    "rainbow.congrats": "Congrats! Weight decreased!",
    "smoothed.title": "Smoothed Weight",
    "smoothed.value": "Trend Weight",
    "smoothed.trend": "7-record change",
    "smoothed.hint": "Your true weight trend, filtering daily fluctuations",
    "bmiDist.title": "BMI Zone Distribution",
    "bmiDist.under": "Underweight",
    "bmiDist.normal": "Normal",
    "bmiDist.over": "Overweight",
    "bmiDist.obese": "Obese",
    "bmiDist.total": "BMI records: {count}",
    "percentile.title": "Weight Percentile",
    "percentile.value": "{pct}% of all entries are lighter",
    "percentile.rank": "Rank {rank} of {total} (lightest first)",
    "percentile.best": "Near your all-time lightest!",
    "entry.preview.vsLast": "vs last",
    "entry.preview.large": "\u26A0\uFE0F Large change \u2014 please double-check",
    "ma.title": "Moving Average Cross",
    "ma.short": "7-entry avg",
    "ma.long": "30-entry avg",
    "ma.below": "Short-term trend is below long-term (decreasing)",
    "ma.above": "Short-term trend is above long-term (increasing)",
    "ma.aligned": "Short and long-term trends are aligned",
    "ma.crossDown": "\u{1F4C9} Decrease signal: short-term crossed below long-term",
    "ma.crossUp": "\u{1F4C8} Increase signal: short-term crossed above long-term",
    "goal.milestone": "{pct}% reached",
    "goal.milestoneTarget": "Target: {weight}kg",
    "timeStats.title": "Recording Time",
    "timeStats.morning": "Morning (5-12)",
    "timeStats.afternoon": "Afternoon (12-17)",
    "timeStats.evening": "Evening (17-22)",
    "timeStats.night": "Night (22-5)",
    "timeStats.avg": "Average recording time: {hour}:00",
    "timeStats.most": "Most common: {period}",
    "consistency.title": "Weight Consistency Streak",
    "consistency.current": "Current: {days} in a row (within \xB1{tol}kg)",
    "consistency.best": "Personal best: {days} in a row",
    "consistency.great": "Maintaining consistency!",
    "entry.duplicate.warn": "\u26A0\uFE0F A record already exists for this date:",
    "entry.duplicate.overwrite": "Saving will overwrite the existing record",
    "health.title": "Data Quality",
    "health.score": "Score: {score}/100",
    "health.perfect": "Your data quality is perfect!",
    "health.gap": "{days}-day gap between {from} and {to}",
    "health.outlier": "{weight}kg on {date} may be an outlier (neighbor avg: {expected}kg)",
    "health.noBMI": "BMI not calculated \u2014 please set your height",
    "wdwe.title": "Weekday vs Weekend",
    "wdwe.weekday": "Weekday avg",
    "wdwe.weekend": "Weekend avg",
    "wdwe.diff": "Diff",
    "wdwe.heavier.weekend": "Slightly heavier on weekends",
    "wdwe.heavier.weekday": "Slightly heavier on weekdays",
    "wdwe.heavier.similar": "Similar on weekdays and weekends",
    "error.init": "Initialization Error",
    "error.render": "Render Error",
    "error.reload": "Reload",
    "error.resetData": "Reset Data",
    "milestone.allTimeLow": "New all-time low! (-{diff}kg)",
    "milestone.roundNumber": "Dropped below {value}kg!",
    "milestone.bmiCrossing": "BMI dropped below {threshold}!",
    "export.csv.success": "CSV file downloaded",
    "export.csv.empty": "No data to export",
    "entry.source.quick": "Quick",
    "entry.source.import": "Import",
    "diff.title": "Daily Diff",
    "diff.today": "Today",
    "diff.yesterday": "Yesterday",
    "diff.noData": "Need both today's and yesterday's records",
    "diff.up": "Up",
    "diff.down": "Down",
    "diff.same": "No change",
    "compare.week": "vs 1 week ago",
    "compare.month": "vs 1 month ago",
    "compare.quarter": "vs 3 months ago",
    "goal.title": "Goal Weight",
    "goal.set": "Goal (kg)",
    "goal.save": "Set Goal",
    "goal.progress": "Progress",
    "goal.remaining": "Remaining",
    "goal.achieved": "Goal achieved!",
    "goal.reached": "Goal weight reached",
    "goal.notSet": "Not set",
    "reminder.title": "Daily Reminder",
    "reminder.enable": "Daily notification",
    "reminder.time": "Reminder time",
    "reminder.on": "On",
    "reminder.off": "Off",
    "reminder.saved": "Reminder settings saved",
    "reminder.body": "Time to log your weight today!",
    "reminder.denied": "Notification permission denied. Check your browser settings.",
    "summary.title": "Summary",
    "summary.week": "Weekly",
    "summary.month": "Monthly",
    "summary.avg": "Average",
    "summary.min": "Lowest",
    "summary.max": "Highest",
    "summary.change": "Change",
    "summary.count": "Records",
    "summary.noData": "No data for this period",
    "firstLaunch.title": "Welcome",
    "firstLaunch.subtitle": "Choose your language",
    "firstLaunch.ja": "\u65E5\u672C\u8A9E",
    "firstLaunch.en": "English",
    "streak.title": "Recording Streak",
    "streak.days": " day streak",
    "streak.fire": "Keep going!",
    "trend.title": "7-Day Trend",
    "trend.down": "Decreasing",
    "trend.up": "Increasing",
    "trend.flat": "Stable",
    "google.backup": "Backup to Google Drive",
    "google.restore": "Restore from Google Drive",
    "google.backupDone": "Backed up to Google Drive",
    "google.restoreDone": "Restored from Google Drive",
    "google.restoreConfirm": "Restore data from Google Drive? It will be merged with your existing data.",
    "google.error": "Google sync error",
    "google.noData": "No backup data found",
    "google.title": "Google Sync",
    "google.hint": "Only weight data is backed up (name is not sent)",
    "google.notConfigured": "Google sync setup required",
    "reminder.save": "Save",
    "photo.manualHint": "Use the photo as reference and enter weight using the picker below",
    "photo.zoomHint": "Tap photo to zoom",
    "import.title": "Import Data",
    "import.button": "Import JSON",
    "import.success": "Data imported successfully",
    "import.invalid": "Invalid file format. Please select a weight-rainbow export file.",
    "import.confirm": "Merge {count} records with current data?",
    "import.new": "new",
    "goal.prediction": "Predicted date",
    "goal.predictionDays": "~{days} days",
    "goal.predictionAchieved": "Achieved!",
    "goal.predictionInsufficient": "Insufficient data",
    "goal.predictionNoTrend": "No trend toward your goal yet",
    "motivation.streak3": "3-day streak! Keep it going",
    "motivation.streak7": "1-week streak! Great habit",
    "motivation.streak14": "2-week streak! Your effort is paying off",
    "motivation.streak30": "1-month streak! Incredible consistency",
    "motivation.trendDown": "Downward trend. Nice work!",
    "motivation.newRecord": "New lowest weight recorded!",
    "motivation.goalClose": "Almost at your goal! Keep pushing",
    "motivation.firstRecord": "First record! Try to log daily",
    "settings.autoTheme": "Match system",
    "settings.autoTheme.on": "Auto",
    "settings.autoTheme.off": "Manual",
    "settings.autoTheme.hint": "Auto-switches to Midnight theme when dark mode is enabled",
    "undo.button": "Undo",
    "undo.done": "Record undone",
    "chart.period.7": "7 days",
    "chart.period.30": "30 days",
    "chart.period.90": "90 days",
    "chart.period.all": "All",
    "chart.bmiZones": "Background colors show BMI zones (when height is set)",
    "chart.forecast": "Forecast",
    "chart.legend.weight": "Weight",
    "chart.legend.movingAvg": "7-entry moving avg",
    "chart.legend.goal": "Goal",
    "chart.legend.forecast": "Trend forecast",
    "share.chart": "Share",
    "share.done": "Chart shared",
    "share.error": "Sharing failed",
    "calendar.title": "Record Calendar",
    "calendar.hint": "Color intensity shows relative weight within the month",
    "calendar.prev": "\u25C0",
    "calendar.next": "\u25B6",
    "calendar.sun": "Sun",
    "calendar.mon": "Mon",
    "calendar.tue": "Tue",
    "calendar.wed": "Wed",
    "calendar.thu": "Thu",
    "calendar.fri": "Fri",
    "calendar.sat": "Sat",
    "calendar.records": "{count} records",
    "calendar.dayUnit": ",",
    "calendar.decreased": "Decreased",
    "calendar.increased": "Increased",
    "achievement.records_1": "First record",
    "achievement.records_10": "10 records",
    "achievement.records_30": "30 records",
    "achievement.records_50": "50 records",
    "achievement.records_100": "100 records",
    "achievement.records_180": "180 records",
    "achievement.streak_3": "3-day streak",
    "achievement.streak_7": "7-day streak",
    "achievement.streak_14": "14-day streak",
    "achievement.streak_30": "30-day streak",
    "achievement.streak_60": "60-day streak",
    "achievement.streak_100": "100-day streak",
    "achievement.loss_1": "-1kg milestone",
    "achievement.loss_3": "-3kg milestone",
    "achievement.loss_5": "-5kg milestone",
    "achievement.loss_10": "-10kg milestone",
    "achievement.loss_20": "-20kg milestone",
    "achievement.goal_achieved": "Goal achieved!",
    "bodyFat.label": "Body Fat (%)",
    "bodyFat.hint": "Body fat percentage (optional)",
    "bodyFat.invalid": "Enter body fat as a valid number",
    "bodyFat.range": "Body fat must be between 1% and 70%",
    "goal.saved": "Goal weight saved",
    "camera.cancel": "Cancel",
    "camera.photo": "Photo Library",
    "camera.picture": "Camera",
    "record.dailyLimit": "Up to 10 weight entries per day (same date is overwritten)",
    "rate.title": "Weekly Rate",
    "rate.value": "{rate}kg/week",
    "rate.period": "{change}kg over {days} days",
    "rate.insufficient": "Need 1+ week of data",
    "monthly.title": "Monthly Stats",
    "monthly.hint": "Track your weight progress by month",
    "monthly.records": "{count} records",
    "monthly.showAll": "Show all {count} months",
    "insight.bestDay": "Most active day: {day}",
    "insight.weekUp": "This week's avg is +{diff}kg vs last week",
    "insight.weekDown": "This week's avg is {diff}kg vs last week",
    "insight.weekSame": "This week's avg is similar to last week",
    "day.0": "Sunday",
    "day.1": "Monday",
    "day.2": "Tuesday",
    "day.3": "Wednesday",
    "day.4": "Thursday",
    "day.5": "Friday",
    "day.6": "Saturday",
    "note.tags": "Tags",
    "note.tag.exercise": "Exercise",
    "note.tag.diet": "Diet",
    "note.tag.cheatday": "Cheat Day",
    "note.tag.sick": "Sick",
    "note.tag.travel": "Travel",
    "note.tag.stress": "Stress",
    "note.tag.sleep": "Poor Sleep",
    "note.tag.alcohol": "Alcohol",
    "records.dateRange": "Filter by date range",
    "records.from": "From",
    "records.to": "To",
    "records.clearRange": "Clear",
    "source.breakdown": "Input Method Breakdown",
    "source.count": "{count} records",
    "dowAvg.title": "Average Weight by Day",
    "dowAvg.diff": "vs overall avg",
    "stability.title": "Weight Stability",
    "stability.score": "Score",
    "stability.stddev": "Std Dev",
    "stability.high": "Stable",
    "stability.medium": "Moderate",
    "stability.low": "Fluctuating",
    "range.title": "Weight Range",
    "range.position": "Current position: {pct}% from lowest",
    "range.low": "Near your all-time lowest",
    "range.high": "Near your all-time highest",
    "range.middle": "Mid-range",
    "range.min": "Min {weight}kg",
    "range.max": "Max {weight}kg",
    "tagImpact.title": "Tag Impact Analysis",
    "tagImpact.avg": "Avg change",
    "tagImpact.count": "{count} times",
    "tagImpact.hint": "Weight change on days following each tag",
    "tagImpact.positive": "Gain trend",
    "tagImpact.negative": "Loss trend",
    "tagImpact.neutral": "No change",
    "bestPeriod.title": "Best Period",
    "bestPeriod.week": "Best 7 days",
    "bestPeriod.month": "Best 30 days",
    "bestPeriod.change": "{change}kg",
    "bestPeriod.range": "{from} to {to}",
    "bestPeriod.weight": "{start}kg \u2192 {end}kg",
    "freq.title": "Weekly Recording Frequency",
    "freq.avg": "Average: {avg}/week",
    "freq.perfect": "Perfect week achieved!",
    "freq.hint": "Last {weeks} weeks",
    "velocity.title": "Weight Velocity",
    "velocity.week": "Last 7 days",
    "velocity.month": "Last 30 days",
    "velocity.daily": "{rate}kg/day",
    "velocity.projection": "Projected {amount}kg/month at this pace",
    "velocity.losing": "Losing",
    "velocity.gaining": "Gaining",
    "velocity.stable": "Stable",
    "variance.title": "Weight Fluctuation",
    "variance.cv": "Coefficient of Variation: {cv}%",
    "variance.swing": "Max swing: {swing}kg",
    "variance.daily": "Avg daily change: {avg}kg",
    "variance.veryLow": "Very stable",
    "variance.low": "Stable",
    "variance.moderate": "Moderate fluctuation",
    "variance.high": "High fluctuation",
    "variance.hint": "Based on last {count} records",
    "plateau.title": "Plateau Detection",
    "plateau.detected": "You may be in a weight plateau",
    "plateau.notDetected": "Not currently in a plateau",
    "plateau.days": "Last {days} days",
    "plateau.range": "Range: {range}kg",
    "plateau.avg": "Average: {avg}kg",
    "plateau.change": "Change: {change}kg",
    "plateau.prevRate": "Previous rate: {rate}kg/day",
    "plateau.hint": "Detects periods where weight remains relatively unchanged",
    "gaps.title": "Record Gaps",
    "gaps.longest": "Longest gap: {days} days",
    "gaps.coverage": "Coverage: {pct}%",
    "gaps.total": "{count} gap periods",
    "gaps.period": "{from} to {to} ({days} days)",
    "gaps.perfect": "No gaps! Recording every day",
    "gaps.hint": "Review your recording consistency",
    "analytics.showMore": "\u25BC Show detailed analytics",
    "analytics.showLess": "\u25B2 Hide detailed analytics",
    "momentum.title": "Momentum Score",
    "momentum.score": "{score}/100",
    "momentum.great": "Excellent!",
    "momentum.good": "On track",
    "momentum.fair": "Needs improvement",
    "momentum.low": "Time to refocus",
    "momentum.hint": "Based on trend, consistency, and stability",
    "milestone.next.title": "Next Milestones",
    "milestone.next.roundDown": "{remaining}kg to {target}kg",
    "milestone.next.fiveDown": "{remaining}kg to {target}kg",
    "milestone.next.bmiZone": "{remaining}kg to BMI {bmi} ({target}kg)",
    "milestone.next.hint": "Your nearest targets",
    "season.title": "Seasonal Pattern",
    "season.lightest": "Lightest month: {month} (avg {avg}kg)",
    "season.heaviest": "Heaviest month: {month} (avg {avg}kg)",
    "season.range": "Seasonal range: {range}kg",
    "season.hint": "Average weight pattern by month",
    "season.month.1": "Jan",
    "season.month.2": "Feb",
    "season.month.3": "Mar",
    "season.month.4": "Apr",
    "season.month.5": "May",
    "season.month.6": "Jun",
    "season.month.7": "Jul",
    "season.month.8": "Aug",
    "season.month.9": "Sep",
    "season.month.10": "Oct",
    "season.month.11": "Nov",
    "season.month.12": "Dec",
    "dist.title": "Weight Distribution",
    "dist.mode": "Most common: {range}kg ({count} times)",
    "dist.current": "\u25BC Current",
    "dist.hint": "Shows where your weights cluster",
    "dowChange.title": "Weight Change by Day",
    "dowChange.best": "Best day: {day} (avg {avg}kg)",
    "dowChange.worst": "Worst day: {day} (avg +{avg}kg)",
    "dowChange.hint": "Average daily weight change by day of week",
    "pr.title": "Personal Records",
    "pr.allTimeLow": "All-time low: {weight}kg ({date})",
    "pr.biggestDrop": "Biggest daily drop: -{drop}kg ({date})",
    "pr.best7": "Best 7 days: {change}kg (from {from})",
    "pr.totalChange": "Total change: {change}kg",
    "pr.totalRecords": "Total records: {count}",
    "pr.hint": "Your record highlights",
    "regression.title": "Weight Trend Regression",
    "regression.rate": "Weekly rate: {rate}kg/week",
    "regression.r2": "R\xB2 score: {r2}",
    "regression.losing": "Losing trend",
    "regression.gaining": "Gaining trend",
    "regression.maintaining": "Maintaining",
    "regression.strong": "Consistent trend",
    "regression.moderate": "Some variation",
    "regression.weak": "High variability",
    "regression.hint": "Analyzes consistency of your weight trend over all records",
    "bmiHist.title": "BMI History Summary",
    "bmiHist.first": "First: {bmi}",
    "bmiHist.latest": "Latest: {bmi}",
    "bmiHist.change": "Change: {change}",
    "bmiHist.range": "Range: {min} \u2013 {max}",
    "bmiHist.avg": "Average: {avg}",
    "bmiHist.improving": "BMI is improving!",
    "bmiHist.hint": "Track your BMI journey",
    "heatmap.title": "Weight Change Heatmap",
    "heatmap.hint": "Weight change patterns over 12 weeks ({days} days of data)",
    "heatmap.loss": "Loss",
    "heatmap.gain": "Gain",
    "heatmap.noData": "No data",
    "heatmap.low": "Low",
    "heatmap.high": "High",
    "streakReward.title": "Recording Streak",
    "streakReward.days": "{streak}-day streak",
    "streakReward.next": "Next goal: {next} days ({remaining} to go)",
    "streakReward.starter": "Starter",
    "streakReward.beginner": "Beginner",
    "streakReward.steady": "Steady",
    "streakReward.committed": "Committed",
    "streakReward.dedicated": "Dedicated",
    "streakReward.expert": "Expert",
    "streakReward.master": "Master",
    "streakReward.legend": "Legend",
    "streakReward.hint": "Record daily to earn the next badge!",
    "tab.input": "Input",
    "tab.graph": "Graph",
    "tab.calendar": "Calendar",
    "tab.settings": "Settings",
    "tab.records": "Records",
    "nav.home": "Home",
    "nav.entry": "Record",
    "nav.chart": "Trends",
    "nav.records": "List",
    "nav.settings": "Settings",
    "sht.title": "Share Progress",
    "sht.btn": "Copy",
    "sht.copied": "Copied!",
    "sht.current": "Current",
    "sht.change": "Change",
    "sht.days": "days",
    "sht.streak": "Streak",
    "sht.goal": "Goal progress",
    "ecm.title": "Monthly Entries",
    "ecm.entries": "entries",
    "dfl.title": "Daily Fluctuation",
    "dfl.avg": "Avg fluctuation",
    "dfl.max": "Max fluctuation",
    "dfl.stable": "Stable days",
    "dfl.hint": "Days within \xB10.3kg counted as stable",
    "gcd.title": "Goal Countdown",
    "gcd.remaining": "Remaining",
    "gcd.rate": "/day",
    "gcd.eta": "Est. date",
    "gcd.reached": "Goal reached!",
    "gcd.notrend": "Calculating trend\u2026",
    "gcd.wrong": "Trend moving away",
    "wow.title": "Week over Week",
    "wow.this": "This week",
    "wow.last": "Last week",
    "wow.change": "Change",
    "trs.title": "Recent Trend",
    "trs.losing_fast": "Great progress losing weight!",
    "trs.losing": "Gradually losing weight",
    "trs.stable": "Weight is stable",
    "trs.gaining": "Slight upward trend",
    "trs.gaining_fast": "Gaining weight quickly",
    "trs.insufficient": "Collecting data\u2026",
    "trs.in": "Last",
    "trs.days": "days",
    "tka.title": "Tracking Journey",
    "tka.days": "days",
    "tka.m7": "1 week reached",
    "tka.m30": "1 month reached",
    "tka.m60": "2 months reached",
    "tka.m90": "3 months reached",
    "tka.m180": "6 months reached",
    "tka.m365": "1 year reached",
    "tka.m730": "2 years reached",
    "tka.m1095": "3 years reached",
    "tka.next": "Next milestone in",
    "wcf.title": "Estimated Weight Range",
    "wcf.range": "Range",
    "wcf.sd": "Std dev",
    "wcf.hint": "Based on recent readings",
    "mch.title": "Monthly Weight Change",
    "mch.nodata": "Not enough data",
    "spk.title": "Weight Sparkline",
    "dcp.title": "Recording Score",
    "dcp.days": "days recorded",
    "dcp.of": "/",
    "pb.title": "Personal Best",
    "pb.low": "All-time low",
    "pb.high": "All-time high",
    "pb.newlow": "New personal best!",
    "pb.from": "From lowest",
    "weekly.title": "Rainbow Weekly Report",
    "weekly.subtitle": "Your week by its last-7-calendar-day average, not daily ups and downs",
    "weekly.avg": "7-day average",
    "weekly.prevDiff": "vs previous week average",
    "weekly.noPrev": "Record through last week to unlock the comparison",
    "weekly.progress": "{days} more day(s) to complete 7 days ({count}/7 recorded)",
    "weekly.missing": "No record",
    "weekly.deviation": "from average",
    "weekly.streak": "{days}-day recording streak",
    "weekly.weekday": "{day} tends to sit {dev}kg from your overall average",
    "weekly.tag": "Days after #{tag} average {change}kg change (an association, not a cause)",
    "weekly.empty": "Start recording and your weekly report will grow here",
    "weekly.open": "See weekly report",
    "welcome.title": "Voice log, weekly rainbow view",
    "welcome.body": "Stop reacting to daily ups and downs. Say your weight on the scale, then read your week as a color ribbon around your 7-day average. No account, no ads \u2014 data stays on this device.",
    "welcome.sample": "View sample",
    "welcome.start": "Log my weight",
    "entry.source.sample": "Sample",
    "sample.banner": "Sample preview (60 fictional days) \u2014 never saved to your records",
    "sample.exit": "Exit sample",
    "sample.readonly": "Saving and export are disabled in sample preview. Exit the sample to log.",
    "empty.cta": "Log your weight",
    "empty.sampleCta": "See the weekly report with sample data",
    "picker.example": "The initial value is just an example. Adjust it to your weight before saving.",
    "voice.example": 'Example: say "seventy two point five" to enter 72.5kg',
    "voice.confirmTitle": "Record this value?",
    "voice.heard": "Heard",
    "voice.confirm": "Record this value",
    "voice.fix": "Fix it",
    "voice.noCandidate": "No number was recognized. Try again slowly, or enter it manually."
  }
};
function createTranslator(language) {
  const current = translations[language] ?? translations.ja;
  return function t2(key) {
    return current[key] ?? translations.ja[key] ?? key;
  };
}

// src/native-speech.js
init_dist();
var NativeSpeechRecognition = registerPlugin("SpeechRecognition");
var RainbowDevice = registerPlugin("RainbowDevice");

// src/app.js
var app = document.getElementById("app");
var PRIVACY_POLICY_URL = "https://toukanno.github.io/weight-rainbow/docs/privacy-policy.html";
var BMI_SOURCES = [
  ["bmi.source.categories", "https://apps.who.int/nutrition/landscape/help.aspx?menu=0&helpid=420"],
  ["bmi.source.obesity", "https://www.who.int/news-room/fact-sheets/detail/obesity-and-overweight"]
];
var APP_VERSION = false ? "dev" : "1.1.0";
var RIBBON_COLORS = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#0ea5e9", "#6366f1", "#a855f7"];
function escHtml(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
window.onerror = function(msg, src, line, col, err) {
  console.error("[WeightRainbow] Uncaught error:", msg, "at", src, line, col, err);
  if (app && !app.innerHTML.trim()) {
    app.innerHTML = `<div style="padding:40px 20px;text-align:center;font-family:system-ui;">
      <h2 style="color:#dc2626;">\u30A8\u30E9\u30FC\u304C\u767A\u751F\u3057\u307E\u3057\u305F / An error occurred</h2>
      <p style="color:#666;margin:12px 0;">${escHtml(msg)}</p>
      <p style="color:#999;font-size:0.8rem;">Line ${line}:${col}</p>
      <button onclick="location.reload()" style="margin-top:16px;padding:8px 24px;border-radius:8px;border:none;background:#ff5f6d;color:#fff;font-size:1rem;">\u518D\u8AAD\u307F\u8FBC\u307F / Reload</button>
    </div>`;
  }
};
window.addEventListener("unhandledrejection", function(e) {
  console.error("[WeightRainbow] Unhandled rejection:", e.reason);
});
var isNativePlatform = Capacitor.isNativePlatform();
var BrowserSpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
var supportsSpeech = isNativePlatform || Boolean(BrowserSpeechRecognition && "processLocally" in BrowserSpeechRecognition.prototype);
var supportsTextDetection = isNativePlatform || "TextDetector" in window;
var ocrMarks = /* @__PURE__ */ new Map();
var ocrHighlight = null;
var snapshot = /* @__PURE__ */ new Map();
var blocked = 0;
var conflict = false;
var pageIndex = 0;
var state = loadState();
var settingsDraft = { ...state.settings };
var indexed;
var explicitDate = false;
var partialRollback = false;
var profileDraft = { ...state.profile };
function lang(ja, en) {
  return state.settings.language === "ja" ? ja : en;
}
var t = createTranslator(state.settings.language);
var recognition = null;
var voiceActive = false;
var voiceSession = 0;
var photoSession = 0;
var importSession = 0;
var listening = false;
var reminderNotified = "";
var rangeTimer;
var weightSource = "manual";
var voiceTranscript = "";
var voiceChoices = [];
var voiceClock = null;
var lastSpoken = 0;
var voiceStart = 0;
var voiceCandidate = null;
var imagePreviewUrl = "";
var detectedWeights = [];
var activeEntryMode = "manual";
var lastUndoState = null;
var undoTimer = null;
var statusMessage = "";
var statusKind = "ok";
var showAllRecords = false;
var quickWeight = 65;
var rainbowVisible = false;
var activeTab = "input";
var rainbowDetail = "";
var summaryPeriod = "week";
var chartPeriod = "all";
var reminderTimer = null;
var goalDraft = state.settings.goalWeight ?? "";
var reminderDraft = { ...state.settings };
var savingReminder = false;
var reminderQueue = Promise.resolve();
var calendarYear = (/* @__PURE__ */ new Date()).getFullYear();
var calendarMonth = (/* @__PURE__ */ new Date()).getMonth();
var showMonthlyStats = false;
var showAdvancedAnalytics = false;
var recordSearchQuery = "";
var extraFilters = { sources: [] };
var recordDateFrom = "";
var recordDateTo = "";
var sampleMode = false;
var sampleBackup = null;
{
  const lastRecord = state.records[state.records.length - 1];
  if (lastRecord) {
    quickWeight = lastRecord.wt;
    const tenths = Math.round(lastRecord.wt * 10);
    state.form.pickerInt = Math.floor(tenths / 10);
    state.form.pickerDec = tenths % 10;
    state.form.weight = Number.isInteger(lastRecord.wt * 10) ? (tenths / 10).toFixed(1) : lastRecord.wt.toFixed(2);
  }
}
var simpleRevealed = false;
var graphFilter = null;
var compareStart = null;
var heatDate = "";
var weekFocus = "";
var oldImage = "";
var recentRect = null;
var lastSavedDay = "";
var customRange = null;
var grouping = "";
var chosenDays = /* @__PURE__ */ new Set();
if (["graph", "settings", "records", "calendar"].includes(state.settings.startTab)) activeTab = state.settings.startTab;
if (["photo", "voice"].includes(state.settings.startMode)) activeEntryMode = state.settings.startMode;
try {
  if (!window.localStorage.getItem(STORAGE_KEYS.firstLaunchDone)) {
    showFirstLaunchModal();
  } else {
    render();
  }
} catch (e) {
  console.error("[WeightRainbow] Init error:", e);
  app.innerHTML = `<div style="padding:40px 20px;text-align:center;font-family:system-ui;">
    <h2 style="color:#dc2626;">${t("error.init")}</h2>
    <p style="color:#666;margin:12px 0;">${escHtml(e.message)}</p>
    <button onclick="location.reload()" style="margin-top:16px;padding:8px 24px;border-radius:8px;border:none;background:#ff5f6d;color:#fff;font-size:1rem;">${t("error.reload")}</button>
  </div>`;
}
removeExpired();
initReminder();
if (isNativePlatform) LocalNotifications.addListener("localNotificationActionPerformed", (e) => {
  if (e.notification?.id >= 90401 && e.notification.id <= 90449) {
    if (sampleMode) exitSampleMode();
    activeTab = "input";
    state.form.date = todayLocal();
    explicitDate = false;
    render();
    window.scrollTo(0, 0);
  }
});
if (isNativePlatform) {
  window.addEventListener("rainbow-entry", consumeEntry);
  void consumeEntry();
}
checkReminderPermission();
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stopVoice();
    if (simpleRevealed && state.settings.simpleHome) {
      simpleRevealed = false;
      render();
    }
  } else {
    syncDate();
    refreshReminder();
    checkReminderPermission();
  }
});
function syncDate() {
  if (explicitDate || state.form.date === todayLocal() || !app.querySelector("main")) return;
  state.form.date = todayLocal();
  if (activeTab === "input") render();
}
setInterval(syncDate, 3e4);
function applySystemTheme() {
  if (!window.matchMedia) return;
  const isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  if (state.settings.autoTheme) {
    document.body.dataset.theme = isDark ? "midnight" : state.settings.theme;
  }
}
if (window.matchMedia) {
  const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
  const handleThemeChange = () => {
    if (state.settings.autoTheme) {
      applySystemTheme();
      render();
    }
  };
  if (typeof mediaQuery.addEventListener === "function") {
    mediaQuery.addEventListener("change", handleThemeChange);
  } else if (typeof mediaQuery.addListener === "function") {
    mediaQuery.addListener(handleThemeChange);
  }
  applySystemTheme();
}
function loadState() {
  const history = inspectHistory(safeParse(STORAGE_KEYS.records, []));
  blocked += history.invalid + history.duplicates;
  const profile = safeParse(STORAGE_KEYS.profile, {});
  if (!validateProfile(profile).valid) profile.heightCm = profile.age = "";
  const transfer = safeParse(STORAGE_KEYS.transfer, {});
  for (const k of ["log", "trash", "dates", "copies"]) if (transfer[k] != null) transfer[k] = Array.isArray(transfer[k]) ? transfer[k].filter(Boolean) : [];
  if (typeof transfer.at !== "string") delete transfer.at;
  const settings = { ...createDefaultSettings(), ...safeParse(STORAGE_KEYS.settings, {}) };
  for (const key of ["goalHistory", "reminderDays", "filePresets", "tagPrefs", "heights", "goalSteps", "events7", "areas"]) if (!Array.isArray(settings[key])) delete settings[key];
  for (const k of ["tagPrefs", "heights", "filePresets", "goalSteps", "events7", "areas"]) if (settings[k]) settings[k] = settings[k].filter((x) => x && typeof x === "object");
  if (settings.goalHistory) settings.goalHistory = settings.goalHistory.filter((x) => x && typeof x === "object");
  for (const key of ["fixedAxis", "band"]) {
    const range = settings[key];
    if (!Number.isFinite(range?.low) || !Number.isFinite(range?.high) || range.low >= range.high) delete settings[key];
  }
  return {
    transfer,
    draft: safeParse(STORAGE_KEYS.draft, {}),
    records: history.records,
    profile: { ...createDefaultProfile(), ...profile },
    settings,
    form: {
      weight: "",
      date: todayLocal(),
      imageName: "",
      pickerInt: 65,
      pickerDec: 0,
      bodyFat: "",
      note: ""
    }
  };
}
function safeParse(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    snapshot.set(key, raw);
    if (raw === null) return fallback;
    const value = JSON.parse(raw);
    if (value && typeof value === "object" && Array.isArray(value) === Array.isArray(fallback)) return value;
  } catch {
  }
  blocked++;
  return fallback;
}
function persist(next = state, keys = ["settings"], recovery = false) {
  if (sampleMode) return false;
  if (blocked && !recovery || conflict) return false;
  try {
    for (const [key, raw] of snapshot) {
      if (window.localStorage.getItem(key) !== raw) {
        conflict = true;
        return false;
      }
    }
    const changes = Object.fromEntries(keys.map((key) => [STORAGE_KEYS[key], next[key]]));
    if (!storeChanges(window.localStorage, changes, () => {
      partialRollback = conflict = true;
    })) return false;
    for (const [key, value] of Object.entries(changes)) snapshot.set(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
async function exportForRecovery() {
  try {
    await downloadFile(JSON.stringify(Object.fromEntries(snapshot)), "rainbow-original.json", "application/json");
  } catch (error) {
    if (error.name !== "AbortError") setStatus(t("export.error"), "error");
    return;
  }
  if (conflict || snapshot.size < 5) return;
  const repairs = {};
  const choices = [];
  for (const key of ["profile", "settings", "records", "draft", "transfer"]) {
    const raw = snapshot.get(STORAGE_KEYS[key]);
    if (raw === null) continue;
    let value;
    try {
      value = JSON.parse(raw);
    } catch {
      value = null;
    }
    if (!value || typeof value !== "object" || Array.isArray(value) !== (key === "records")) {
      repairs[key] = ["draft", "transfer"].includes(key) ? {} : key === "records" ? [] : key === "profile" ? createDefaultProfile() : createDefaultSettings();
      continue;
    }
    if (key !== "records") continue;
    const { records, invalid, duplicates } = inspectHistory(value);
    if (!invalid && !duplicates) continue;
    repairs.records = records;
    const groups2 = /* @__PURE__ */ new Map();
    for (const [index, row] of records.entries()) {
      if (!groups2.has(row.dt)) groups2.set(row.dt, []);
      groups2.get(row.dt).push(index);
    }
    for (const [date, indices] of groups2) {
      if (indices.length < 2) continue;
      choices.push(`<fieldset><legend>${date} \xB7 ${lang("\u6B8B\u3059\u8A18\u9332\u3092\u9078\u629E", "Choose entry to keep")}</legend>
        ${indices.map((i) => `<label class="replace-option"><input required type="radio" name="${date}" value="${i}">${records[i].wt}kg \xB7 ${records[i].bf ?? "\u2014"}% \xB7 ${escapeAttr(records[i].note || "")}</label>`).join("")}</fieldset>`);
    }
  }
  const keys = Object.keys(repairs);
  if (!keys.length) return;
  openSheet(lang("\u30C7\u30FC\u30BF\u306E\u4FEE\u5FA9", "Data recovery"), `
    <p>${lang("\u4FEE\u5FA9\u5BFE\u8C61", "Affected")} \xB7 ${keys.join(", ")}</p>
    <p>${lang("\u8AAD\u307F\u8FBC\u3081\u306A\u3044\u9805\u76EE\u306F\u521D\u671F\u5316\u3057\u307E\u3059\u3002\u7121\u52B9\u306A\u884C\u3068\u9078\u3070\u306A\u304B\u3063\u305F\u91CD\u8907\u884C\u306F\u524A\u9664\u3055\u308C\u307E\u3059\u3002\u5143\u30C7\u30FC\u30BF\u306E\u4FDD\u5B58\u3092\u78BA\u8A8D\u3057\u3066\u304B\u3089\u9032\u3093\u3067\u304F\u3060\u3055\u3044\u3002", "Unreadable sections will reset. Invalid rows and unselected duplicates will be removed. Verify the original file was saved first.")}</p>
    ${choices.join("")}
    <label class="replace-option"><input required type="checkbox">${lang("\u5143\u30C7\u30FC\u30BF\u3092\u4FDD\u5B58\u3057\u307E\u3057\u305F", "I saved the original data")}</label>
  `, lang("\u4FEE\u5FA9\u3057\u3066\u518D\u8AAD\u307F\u8FBC\u307F", "Repair and reload"), (fields) => {
    const next = { ...repairs };
    if (next.records) next.records = next.records.filter((row, i) => !fields.has(row.dt) || fields.get(row.dt) === String(i));
    if (!persist(next, keys, true)) return t("status.storageError");
    location.reload();
  });
}
function applyRestored(profile, settings) {
  if (profile) {
    state.profile = profile;
    profileDraft = { ...profile };
  }
  if (settings) {
    state.settings = settings;
    settingsDraft = { ...settings };
    goalDraft = settings.goalWeight ?? "";
    reminderDraft = { ...settings };
    t = createTranslator(settings.language);
  }
}
function commitRecords(records, profile, settings, transfer) {
  const keys = ["records"];
  if (profile) keys.push("profile");
  if (settings) keys.push("settings");
  if (transfer) keys.push("transfer");
  if (!persist({ records, profile, settings, transfer }, keys)) {
    setStatus(t("status.storageError"), "error");
    return false;
  }
  lastSavedDay = "";
  chosenDays.clear();
  compareStart = null;
  lastUndoState = { transfer: transfer ? state.transfer : null, records: state.records, quickWeight, settings: settings ? state.settings : null, applied: settings, profile: profile ? state.profile : null };
  if (transfer) state.transfer = transfer;
  state.records = records;
  applyRestored(profile, settings);
  refreshReminder();
  quickWeight = records.at(-1)?.wt ?? 65;
  return true;
}
function showFirstLaunchModal() {
  document.body.dataset.theme = "prism";
  app.innerHTML = `
    <div class="lang-modal-overlay">
      <div class="lang-modal" role="dialog" aria-modal="true" aria-labelledby="langModalTitle">
        <div style="font-size:2.4rem;margin-bottom:8px;" aria-hidden="true">\u{1F308}</div>
        <h2 id="langModalTitle">\u3088\u3046\u3053\u305D / Welcome</h2>
        <p>\u8A00\u8A9E\u3092\u9078\u629E\u3057\u3066\u304F\u3060\u3055\u3044<br>Choose your language</p>
        <p class="helper">\u65E5\u4ED8\u3068\u4F53\u91CD\u3092\u5165\u529B\u3057\u3066\u4FDD\u5B58\u3057\u3001\u5C65\u6B74\u3067\u78BA\u8A8D\u3002\u8A18\u9332\u306F\u7AEF\u672B\u5185\u306B\u6B8B\u308A\u307E\u3059\u3002\u8A2D\u5B9A\u304B\u3089JSON\u3067\u9000\u907F\u3067\u304D\u307E\u3059\u3002<br>Enter date and weight, save, then check History. Data stays on this device. Export JSON in Settings.</p>
        <details><summary>\u6A5F\u7A2E\u5909\u66F4 / Move devices</summary><p>\u65E7\u7AEF\u672B\u306E\u8A2D\u5B9A\u3067JSON\u3092\u4FDD\u5B58\u3057\u3001\u65B0\u7AEF\u672B\u306E\u8A2D\u5B9A\u304B\u3089\u8AAD\u307F\u8FBC\u307F\u3001\u5C65\u6B74\u306E\u4EF6\u6570\u3068\u671F\u9593\u3092\u78BA\u8A8D\u3057\u307E\u3059\u3002<br>Export JSON in Settings on the old device. Import on the new device, then check history counts and dates.</p></details>
        <div class="lang-modal-buttons">
          <button type="button" data-lang="ja"><span class="lang-badge" aria-hidden="true">\u3042</span><span class="lang-flag" aria-hidden="true">\u{1F1EF}\u{1F1F5} </span>\u65E5\u672C\u8A9E</button>
          <button type="button" data-lang="en"><span class="lang-badge" aria-hidden="true">A</span><span class="lang-flag" aria-hidden="true">\u{1F1EC}\u{1F1E7} </span>English</button>
        </div>
      </div>
    </div>
  `;
  app.querySelector(navigator.language?.startsWith("ja") ? '[data-lang="ja"]' : '[data-lang="en"]')?.focus();
  app.querySelectorAll("[data-lang]").forEach((button) => {
    button.addEventListener("click", () => {
      const settings = { ...state.settings, language: button.dataset.lang };
      if (!persist({ settings, firstLaunchDone: 1 }, ["settings", "firstLaunchDone"])) {
        if (blocked || conflict) return render();
        let error = app.querySelector('[role="alert"]');
        if (!error) {
          error = document.createElement("p");
          error.setAttribute("role", "alert");
          button.parentElement.after(error);
        }
        error.textContent = createTranslator(settings.language)("status.storageError");
        return;
      }
      applyRestored(null, settings);
      showWelcomeScreen();
    });
  });
}
function showWelcomeScreen() {
  app.innerHTML = `
    <div class="lang-modal-overlay"><div class="lang-modal" role="dialog" aria-modal="true" aria-labelledby="welcomeTitle">
      <div style="font-size:2.4rem;margin-bottom:8px;" aria-hidden="true">\u{1F308}</div>
      <h2 id="welcomeTitle">${t("welcome.title")}</h2>
      <p>${t("welcome.body")}</p>
      <div class="lang-modal-buttons">
        <button type="button" data-welcome="sample">${t("welcome.sample")}</button>
        <button type="button" data-welcome="start">${t("welcome.start")}</button>
      </div>
    </div></div>`;
  app.querySelectorAll("[data-welcome]").forEach((button) => {
    button.addEventListener("click", () => {
      if (button.dataset.welcome === "sample") enterSampleMode();
      else {
        activeTab = "input";
        render();
        if (isNativePlatform) void consumeEntry();
      }
    });
  });
}
function enterSampleMode() {
  if (sampleMode) return;
  stopCapture();
  sampleBackup = { records: state.records, profile: state.profile, settings: state.settings, form: { ...state.form }, quickWeight, activeTab };
  sampleMode = true;
  state.records = buildSampleRecords(todayLocal());
  applyRestored(
    { ...state.profile, heightCm: 170 },
    { ...state.settings, goalWeight: 68, goalStart: "", goalMode: "", goalBase: null, goalSteps: [], heights: [] }
  );
  quickWeight = state.records.at(-1).wt;
  Object.assign(state.form, pickerValue(quickWeight));
  resetViews();
  activeTab = "graph";
  render();
}
function exitSampleMode() {
  if (!sampleMode || !sampleBackup) return;
  stopCapture();
  const backup = sampleBackup;
  sampleMode = false;
  sampleBackup = null;
  state.records = backup.records;
  applyRestored(backup.profile, backup.settings);
  state.form = backup.form;
  quickWeight = backup.quickWeight;
  activeEntryMode = weightSource = "manual";
  resetViews();
  activeTab = backup.activeTab || "input";
  statusMessage = "";
  render();
}
function resetViews() {
  recordDateFrom = recordDateTo = recordSearchQuery = "";
  extraFilters = { sources: [] };
  pageIndex = 0;
  chosenDays.clear();
  customRange = graphFilter = compareStart = null;
  lastSavedDay = grouping = heatDate = weekFocus = "";
}
function sampleReadonly() {
  if (sampleMode) setStatus(t("sample.readonly"), "error");
  return sampleMode;
}
var statusClearTimer = null;
function setStatus(message, kind = "ok") {
  if (sampleMode && message === t("status.storageError")) message = t("sample.readonly");
  statusMessage = message;
  statusKind = kind;
  clearTimeout(statusClearTimer);
  if (kind === "ok" && message && !lastUndoState) {
    statusClearTimer = setTimeout(() => {
      statusMessage = "";
      document.getElementById("feedback")?.remove();
    }, 4e3);
  }
  render();
}
function todayLocal() {
  const d = /* @__PURE__ */ new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function recordCount(n) {
  return lang(n + "\u4EF6", n + (n === 1 ? " record" : " records"));
}
function formatWeight(weight) {
  if (state.settings.displayUnit === "lb") return (Number(weight) / 0.45359237).toFixed(2) + " lb";
  return Number(weight).toFixed(Number.isInteger(Number(weight) * 10) ? 1 : 2) + "kg";
}
function latestIsUnderweight() {
  const latest = state.records.at(-1);
  return Boolean(latest) && isUnderweight(latest.wt, heightFor(latest.dt), latest.bmi);
}
function renderBMINote() {
  return `
    <div class="bmi-note">
      <p>${t("hero.disclaimer")}</p>
      <p>${t("bmi.source.label")} ${BMI_SOURCES.map(([key, url]) => `<a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer">${t(key)}</a>`).join(" ")}</p>
    </div>`;
}
function formatBMI(bmi) {
  return bmi ? bmi.toFixed(1) : t("chart.none");
}
function formatNote(note) {
  const word = recordSearchQuery.trim();
  if (word && note.toLowerCase().includes(word.toLowerCase()) && !word.startsWith("#")) {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return note.split(new RegExp("(" + escaped + ")", "ig")).map((s, i) => i % 2 ? "<mark>" + escapeAttr(s) + "</mark>" : escapeAttr(s)).join("");
  }
  return escapeAttr(note).replace(/#([\w\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF\uFF66-\uFF9F]+)/g, '<button type="button" class="note-hashtag chip" data-find-tag="#$1">#$1</button>');
}
function getMotivationalMessage(streak, trend, records, goalProgress) {
  if (records.length === 1) return t("motivation.firstRecord");
  const praiseLoss = !latestIsUnderweight();
  if (goalProgress && goalProgress.remaining > 0 && goalProgress.remaining <= 2 && (praiseLoss || state.settings.goalWeight > records.at(-1).wt)) return t("motivation.goalClose");
  const lossGoal = state.settings.goalMode !== "maintain" && state.settings.goalWeight != null && state.settings.goalWeight < goalRows()[0]?.wt;
  if (praiseLoss && lossGoal && records.length >= 2) {
    const weights = records.map((r) => r.wt);
    const latest = weights[weights.length - 1];
    const allTimeMin = Math.min(...weights.slice(0, -1));
    if (latest < allTimeMin) return t("motivation.newRecord");
  }
  if (streak >= 30) return t("motivation.streak30");
  if (streak >= 14) return t("motivation.streak14");
  if (streak >= 7) return t("motivation.streak7");
  if (streak >= 3) return t("motivation.streak3");
  if (praiseLoss && lossGoal && trend === "down") return t("motivation.trendDown");
  return "";
}
function chartPanel(plotted) {
  const chartStats = calcStats(plotted, state.profile);
  const goalWeight = validateWeight(state.settings.goalWeight).weight;
  return `<section class="panel" id="historyChart">
          <div class="section-header">
            <div>
              <h2>${t("section.chart")}</h2>
              <p>${chartStats?.latestDate ?? t("chart.empty")}</p>
            </div>
            ${plotted.length ? `<button type="button" class="btn secondary" data-action="share-chart">${t("share.chart")}</button>` : ""}
          </div>
          <div class="summary-tabs" style="margin-bottom:10px;" role="tablist" aria-label="${t("section.chart")}">
            <button type="button" class="summary-tab ${!customRange && chartPeriod === "7" ? "active" : ""}" data-chart-period="7" role="tab" aria-selected="${!customRange && chartPeriod === "7"}">${t("chart.period.7")}</button>
            <button type="button" class="summary-tab ${!customRange && chartPeriod === "30" ? "active" : ""}" data-chart-period="30" role="tab" aria-selected="${!customRange && chartPeriod === "30"}">${t("chart.period.30")}</button>
            <button type="button" class="summary-tab ${!customRange && chartPeriod === "90" ? "active" : ""}" data-chart-period="90" role="tab" aria-selected="${!customRange && chartPeriod === "90"}">${t("chart.period.90")}</button>
            <button type="button" class="summary-tab ${!customRange && chartPeriod === "all" ? "active" : ""}" data-chart-period="all" role="tab" aria-selected="${!customRange && chartPeriod === "all"}">${t("chart.period.all")}</button>
          </div>
          ${graphControls(plotted)}
          <canvas id="chart" tabindex="0" aria-describedby="chartHelp chartTooltip" width="960" height="${state.settings.chartStyle === "compact" ? 220 : 320}" role="img" aria-label="${t("section.chart")} \xB7 ${customRange ? escapeAttr([customRange.from, customRange.to].join(" \u2013 ")) : t("chart.period." + chartPeriod)}${chartStats ? ` \u2014 ${chartStats.latestWeight.toFixed(1)}kg, ${t("chart.change")}: ${chartStats.change > 0 ? "+" : ""}${chartStats.change.toFixed(1)}kg, ${recordCount(plotted.length)}` : ""}"></canvas>
          <p id="chartHelp" class="helper">${lang("\u70B9\u304B\u308930px\u4EE5\u5185\u3092\u30BF\u30C3\u30D7\u3001\u307E\u305F\u306F\u5DE6\u53F3\u30AD\u30FC\u3067\u8A18\u9332\u3092\u78BA\u8A8D\u3067\u304D\u307E\u3059\u3002", "Tap within 30 px of a point or use the arrow keys to inspect records.")}</p>
          <p class="helper">${lang("\u70B9\u7DDA\u306F\u672A\u8A18\u9332\u65E5\u3092\u307E\u305F\u3050\u533A\u9593\u3067\u3059\u3002", "Dotted segments cross missing days.")}</p>
          <details id="table7" class="options7"><summary>${lang("\u6570\u5024\u8868", "Data table")}</summary><div class="scroll7"></div></details>
          <details id="body7" class="options7"><summary>${lang("\u4F53\u7D44\u6210\u306E\u63A8\u79FB", "Body composition")}</summary><div></div></details>
          ${grouping ? "" : `<button type="button" hidden class="chip" id="editPoint">${t("records.edit")}</button>`}
          <div id="chartTooltip" class="chart-tooltip" role="tooltip" aria-live="polite" style="display:none;"></div>
          ${plotted.length ? `<div class="chart-legend">
            <span class="chart-legend-item"><span class="chart-legend-line gradient"></span>${t("chart.legend.weight")}</span>
            <span data-line="average" class="chart-legend-item"><span class="chart-legend-line dashed accent3"></span>${escapeAttr(state.settings.averageWindow || 7) + lang("\u4EF6\u79FB\u52D5\u5E73\u5747", "-entry moving average")}</span>
            ${!state.settings.logOnly && Number.isFinite(goalWeight) ? `<span data-line="goal" class="chart-legend-item"><span class="chart-legend-line dashed ok"></span>${t("chart.legend.goal")}</span>` : ""}
            <span data-line="forecast" class="chart-legend-item"><span class="chart-legend-line dashed accent2"></span>${t("chart.legend.forecast")}</span>
          </div>` : ""}
          <div class="stat-grid">
            ${renderStat(t("chart.latest"), chartStats ? formatWeight(chartStats.latestWeight) : "--")}
            ${renderStat(t("chart.min"), chartStats ? formatWeight(chartStats.minWeight) : "--")}
            ${renderStat(t("chart.max"), chartStats ? formatWeight(chartStats.maxWeight) : "--")}
            ${renderStat(t("chart.avg"), chartStats ? formatWeight(chartStats.avgWeight) : "--")}
          </div>
          ${plotted.length && state.profile.heightCm && !state.settings.logOnly ? `<p class="helper">${t("chart.bmiZones")}</p>${renderBMINote()}` : ""}
        </section>`;
}
function bindChart() {
  const panel = app.querySelector("#historyChart");
  if (!panel) return;
  graphEvents(panel);
  panel.querySelector("#body7").ontoggle = (e) => {
    e.target.lastElementChild.innerHTML = e.target.open ? bodyCharts() : "";
    if (e.target.open) bindBodyCharts(e.target);
  };
  panel.querySelector('[data-action="share-chart"]')?.addEventListener("click", shareChart);
  panel.querySelectorAll("[data-chart-period]").forEach((button) => {
    button.onclick = () => {
      graphFilter = null;
      customRange = null;
      chartPeriod = button.dataset.chartPeriod;
      const plotted = graphRows();
      panel.outerHTML = chartPanel(plotted);
      bindChart();
      drawChart(plotted);
      app.querySelector(`[data-chart-period="${chartPeriod}"]`)?.focus({ preventScroll: true });
    };
  });
}
function render() {
  clearTimeout(rangeTimer);
  try {
    document.documentElement.lang = state.settings.language;
    document.documentElement.style.fontSize = ([115, 130].includes(+state.settings.fontScale) ? state.settings.fontScale : 100) + "%";
    for (const k of ["contrast", "compact", "stickySave", "colorSource"]) document.body.classList.toggle(k, !!state.settings[k]);
    document.title = t("app.title");
    const manifest = document.querySelector('link[rel="manifest"]');
    const path = state.settings.language === "en" ? "./manifest.en.webmanifest" : "./manifest.webmanifest";
    if (manifest && manifest.getAttribute("href") !== path) manifest.href = path;
    const description = document.querySelector('meta[name="description"]');
    if (description) description.setAttribute("content", t("app.description"));
    document.body.dataset.theme = state.settings.theme;
    applySystemTheme();
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) {
      const accent = getComputedStyle(document.body).getPropertyValue("--accent").trim();
      if (accent) themeColor.setAttribute("content", accent);
    }
    const plotted = activeTab === "graph" ? graphRows() : [];
    const stats = activeTab === "input" ? calcStats(state.records, state.profile) : null;
    const dailyDiff = activeTab === "input" && !state.settings.logOnly ? calcDailyDiff(state.records) : null;
    const goalWeight = validateWeight(state.settings.goalWeight).weight;
    const goalProgress = state.settings.logOnly ? null : calcGoalProgress(goalRows(), goalWeight);
    const goalPrediction = activeTab !== "settings" || state.settings.logOnly || state.settings.noForecast || state.settings.goalMode === "maintain" ? null : calcGoalPrediction(goalRows(), goalWeight);
    const goalMilestones = activeTab !== "settings" ? null : calcGoalMilestones(goalRows(), goalWeight);
    const periodDays = summaryPeriod === "week" ? 7 : 30;
    const periodSummary = activeTab === "graph" ? calcPeriodSummary(state.records, periodDays) : null;
    const streak = activeTab === "input" ? calcStreak(state.records) : 0;
    const trend = activeTab === "input" && !state.settings.logOnly ? calcWeightTrend(state.records) : null;
    const weeklyRate = activeTab === "graph" ? calcWeeklyRate(state.records) : null;
    const motivation = state.settings.logOnly || state.settings.quiet || state.settings.noGoal ? "" : getMotivationalMessage(streak, trend, state.records, goalProgress);
    const daysSinceLast = activeTab === "input" ? calcDaysSinceLastRecord(state.records) : null;
    const selectedDate = state.form.date || todayLocal();
    const existingRecord = activeTab === "input" ? state.records.find((r) => r.dt === selectedDate) : null;
    app.innerHTML = `
    ${state.settings.simpleHome && !simpleRevealed && activeTab === "input" && !state.settings.hideNumbers ? `<div class="cover7"><p>${state.records.some((r) => r.dt === todayLocal()) ? lang("\u672C\u65E5\u8A18\u9332\u6E08\u307F", "Recorded today") : lang("\u672C\u65E5\u672A\u8A18\u9332", "No entry today")}</p>${cmd("reveal7", "\u958B\u304F", "Open")}</div>` : ""}
    ${state.settings.hideNumbers ? `<div class="cover7">${cmd("uncover", "\u30BF\u30C3\u30D7\u3057\u3066\u8868\u793A", "Tap to show")}</div>` : ""}
    <main class="app-shell tab-layout" ${state.settings.hideNumbers || state.settings.simpleHome && !simpleRevealed && activeTab === "input" ? "inert aria-hidden=true" : ""}>
      ${activeTab === "input" ? "" : `<h1 style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)">${t("tab." + activeTab)}</h1>`}
      ${sampleMode ? `<div class="sample-banner" role="status"><span>\u{1F308} ${t("sample.banner")}</span><button type="button" class="btn secondary" data-action="exit-sample">${t("sample.exit")}</button></div>` : ""}
      <!-- Tab Content -->
      ${activeTab === "input" ? `
      <div class="tab-page tab-input">
        ${backupDue()}
        ${homeReview()}${releaseNotes(true)}
        <!-- Mini status header -->
        <div class="input-header">
          <h1 class="input-title">${t("app.title")}</h1>
          ${stats ? `<div class="input-current-weight">${formatWeight(stats.latestWeight)}</div>` : ""}
          ${dailyDiff ? `<div class="input-diff ${dailyDiff.diff > 0 ? "positive" : dailyDiff.diff < 0 ? "negative" : "zero"}">${dailyDiff.diff > 0 ? "+" : ""}${dailyDiff.diff.toFixed(1)} kg</div>` : ""}
          <div class="input-meta-row">
            ${streak > 0 ? `<span class="streak-badge-sm${streak >= 7 ? " rainbow" : ""}">${streak >= 7 ? "\u{1F308}" : "\u{1F525}"} ${streak}${t("streak.days")}</span>` : ""}
            ${trend ? `<details><summary class="trend-sm ${trend}">${trend === "down" ? "\u{1F4C9}" : trend === "up" ? "\u{1F4C8}" : "\u27A1\uFE0F"} \xB7 7${t("sht.days")}</summary>${[7, 30, 90].map((n) => {
      const rows = state.records.filter((r) => r.dt >= shift(todayLocal(), 1 - n));
      return rows.length < 2 ? "" : `<p>${n}${t("sht.days")} \xB7 ${recordCount(rows.length)} \xB7 ${rows[0].dt} \u2192 ${rows.at(-1).dt} \xB7 ${signedWeight(rows.at(-1).wt - rows[0].wt)}</p>`;
    }).join("")}</details>` : ""}
            ${daysSinceLast !== null && daysSinceLast >= 1 ? `<span class="freshness-sm">${daysSinceLast === 1 ? t("freshness.yesterday") : t("freshness.days").replace("{days}", daysSinceLast)}</span>` : ""}
          </div>
          ${daysSinceLast >= 7 ? `<p>${lang("\u4ECA\u65E5\u304B\u3089\u307E\u305F\u8A18\u9332\u3067\u304D\u307E\u3059\u3002", "Ready whenever you want to resume.")}</p>` : ""}
          ${motivation ? `<p class="motivation-sm">${motivation}</p>` : ""}
          ${!state.records.length ? `<button type="button" class="btn secondary" data-action="enter-sample">${t("empty.sampleCta")}</button>` : ""}
        </div>
        ${renderWeeklySummaryCard()}

        <!-- Entry section -->
        <section class="panel">
          <div class="tab-row" role="tablist" aria-label="${t("section.entry")}">
            ${renderTab("manual", "\u270F\uFE0F " + t("entry.manual"))}
            ${renderTab("voice", "\u{1F3A4} " + t("entry.voice"))}
            ${renderTab("photo", "\u{1F4F7} " + t("entry.photo"))}
          </div>

          <div class="entry-layout">
            <div class="field weight-field-main">
              <div class="weight-heading">
                <label for="numberWeight">${t("entry.weight")}</label>
                <input id="numberWeight" type="text" inputmode="decimal" maxlength="7" autocomplete="off" placeholder="65.0" value="${escapeAttr(state.form.weight)}">
              </div>
              <div class="weight-picker">
                <select id="pickerInt" name="pickerInt" aria-label="${t("picker.integer")}">
                  ${renderPickerIntOptions(state.form.pickerInt)}
                </select>
                <span class="picker-dot" aria-hidden="true">.</span>
                <select id="pickerDec" name="pickerDec" ${state.form.pickerInt === 300 ? "disabled" : ""} aria-label="${t("picker.decimal")}">
                  ${renderPickerDecOptions(state.form.pickerDec)}
                </select>
                <span class="picker-unit">${t("picker.kg")}</span>
              </div>
              <small id="weightHint" aria-live="polite"></small>
              ${!state.records.length ? `<p class="helper">${t("picker.example")}</p>` : ""}
            </div>
            <div class="input-grid">
              <div class="field">
                <label for="recordDate">${t("entry.date")}</label>
                <input id="recordDate" name="date" type="date" value="${escapeAttr(state.form.date)}" max="${todayLocal()}" />
                <div class="date-shortcuts">
                  <button type="button" class="date-shortcut" data-offset="-1" aria-label="${lang("\u524D\u65E5", "Previous day")}">\u22121</button>
                  <button type="button" class="date-shortcut" data-offset="1" aria-label="${lang("\u7FCC\u65E5", "Next day")}" ${state.form.date >= todayLocal() ? "disabled" : ""}>+1</button>
                  <button type="button" class="date-shortcut" data-date-shortcut="today">${t("diff.today")}</button>
                  <button type="button" class="date-shortcut" data-date-shortcut="yesterday">${t("diff.yesterday")}</button>
                </div>
              </div>
              <div class="field" ${state.settings.hideFat ? 'style="display:none"' : ""}>
                <label for="bodyFat">${t("bodyFat.label")}</label>
                <input id="bodyFat" name="bodyFat" inputmode="decimal" autocomplete="off" placeholder="${escapeAttr(t("bodyFat.hint"))}" value="${escapeAttr(state.form.bodyFat)}" />
              </div>
            </div>
            <div class="field">
              <label for="entryNote">${t("entry.note")} <small id="noteLeft">${100 - state.form.note.length}/100</small></label>
              <textarea id="entryNote" name="note" rows="2" maxlength="100" placeholder="${escapeAttr(t("entry.noteHint"))}">${escapeAttr(state.form.note)}</textarea>
              <label>${lang("\u8FFD\u52A0\u30BF\u30B0\uFF08\u672C\u6587\u3068\u5225\uFF09", "Separate tags")}<input id="tags7" maxlength="300" placeholder="#tag" value="${escapeAttr(state.form.tags)}"></label>
              <label>${lang("\u6E2C\u5B9A\u6642\u523B\uFF08\u4EFB\u610F\uFF09", "Measured at (optional)")}<input type="time" id="measured7" value="${escapeAttr(state.form.measured)}"></label>
              <label>${lang("\u4F7F\u7528\u3057\u305F\u4F53\u91CD\u8A08\uFF08\u4EFB\u610F\uFF09", "Scale (optional)")}<select id="scale7">${scaleOptions(state.form.scale)}</select></label>
              ${entryExtras()}
              <div class="note-tags-row" role="group" aria-label="${t("note.tags")}">
                ${tagOptions().map(({ key: tag, label }) => {
      const active = (state.form.note || "").split(/\s+/).includes(`#${tag}`);
      return `<button type="button" class="note-tag${active ? " active" : ""}" data-note-tag="${escapeAttr(tag)}" aria-pressed="${active}">${escapeAttr(label)}</button>`;
    }).join("")}
              </div>
            </div>

            <div class="voice-box ${activeEntryMode === "voice" ? "" : "hidden"}">
              <h2>${t("entry.voice")}</h2>
              <p>${supportsSpeech ? isNativePlatform ? t("entry.voiceHint") : lang("\u97F3\u58F0\u306E\u51E6\u7406\u5148\u306F\u30D6\u30E9\u30A6\u30B6\u306B\u3088\u3063\u3066\u7570\u306A\u308A\u3001\u5916\u90E8\u30B5\u30FC\u30D3\u30B9\u306B\u9001\u4FE1\u3055\u308C\u308B\u3053\u3068\u304C\u3042\u308A\u307E\u3059\u3002", "Your browser may send audio to an external speech service.") : t("entry.voiceUnsupported")}</p>
              <p class="helper">${t("voice.example")}</p>
              <div class="row" style="margin-top: 12px;">
                <button type="button" class="btn secondary" data-action="toggle-voice" aria-pressed="${voiceActive}" ${supportsSpeech ? "" : "disabled"}>
                  ${voiceActive ? t("entry.voiceStop") : t("entry.voiceStart")}
                </button>
                ${voiceActive ? `<span class="voice-active-indicator" role="status" aria-live="polite">${t("status.listening")}</span>` : ""}
              </div>
              <label class="toggle7"><input type="checkbox" id="decimalSpeech" ${state.settings.decimalSpeech ? "checked" : ""}>${lang("\u5C0F\u6570\u90E8\u3060\u3051\u3092\u8A71\u3059\uFF081\u301C2\u6841\uFF09", "Speak only 1\u20132 fractional digits")} \xB7 ${Math.floor(+state.form.weight || state.form.pickerInt)} kg</label>
              ${voiceActive ? `<output id="voiceTime"></output>` : ""}
              ${voiceChoices.filter((w) => w !== voiceCandidate).map((w) => `<button class="chip" type="button" data-voice-wt="${w}">${w} kg \xB7 ${lang("\u78BA\u5B9A", "Use")}</button>`).join("")}
              ${cmd("manual", "\u624B\u5165\u529B\u306B\u623B\u308B", "Back to manual")}
              <div class="voice-transcript" role="status" aria-live="polite">${escapeAttr(voiceTranscript || t("entry.lastVoice"))}</div>
              ${voiceTranscript && voiceCandidate !== null ? `<div class="voice-confirm" role="group" aria-label="${t("voice.confirmTitle")}">
                <strong>${t("voice.confirmTitle")}</strong>
                <div>${t("voice.heard")}: \u300C${escapeAttr(voiceTranscript)}\u300D \u2192 <span class="voice-candidate">${voiceCandidate}kg</span></div>
                <div class="row" style="margin-top:8px;">
                  <button type="button" class="btn save-btn-main" data-action="voice-confirm">${t("voice.confirm")}</button>
                  <button type="button" class="btn secondary" data-action="voice-fix">${t("voice.fix")}</button>
                </div></div>` : voiceTranscript && !voiceActive && !voiceChoices.length ? `<p class="helper">${t("voice.noCandidate")}</p>` : ""}
            </div>

            <div class="photo-box ${activeEntryMode === "photo" ? "" : "hidden"}">
              <h2>${t("entry.photo")}</h2>
              ${cmd("manual", "\u624B\u5165\u529B\u306B\u623B\u308B", "Back to manual")}
              ${isNativePlatform ? `<p class="helper">${lang("\u64AE\u5F71\u306B\u306F\u30AB\u30E1\u30E9\u3001\u5199\u771F\u9078\u629E\u306B\u306F\u30E9\u30A4\u30D6\u30E9\u30EA\u306E\u9078\u629E\u753B\u9762\u3092\u4F7F\u3044\u307E\u3059\u3002", "Capture uses the camera. Choose from the library to select a photo.")}</p>` : ""}
              <p class="helper">${lang("\u53CD\u5C04\u3092\u907F\u3051\u3001\u4F53\u91CD\u8A08\u306E\u6570\u5B57\u306B\u30D4\u30F3\u30C8\u3092\u5408\u308F\u305B\u3066\u304F\u3060\u3055\u3044\u3002", "Avoid reflections and focus on the digits on the scale.")}</p>
              <p>${supportsTextDetection ? t("entry.photoHint") : t("photo.manualHint")}</p>
              <div class="row" style="margin-top: 12px;">
                ${isNativePlatform ? `<button type="button" class="btn secondary" data-action="pick-native-photo">${t("camera.photo")}</button>
                    <button type="button" class="btn secondary" data-action="take-photo">${t("camera.picture")}</button>` : `<label class="btn secondary" for="photoInput">${t("entry.photoSelect")}</label>
                <input id="photoInput" type="file" accept="image/*" capture="environment" class="hidden" />`}
              </div>
              ${imagePreviewUrl ? `
                <button type="button" class="chip" data-action="detach-photo">${lang("\u5199\u771F\u3092\u5916\u3057\u3066\u624B\u5165\u529B", "Remove photo and enter manually")}</button>
                <div style="position:relative">
                  <img id="ocrImage" draggable="false" style="width:100%;display:block;touch-action:none" src="${escapeAttr(imagePreviewUrl)}" alt="${t("entry.photoPreview")}">
                  <span id="ocrBox" ${ocrHighlight ? `style="${boxStyle(ocrHighlight)}"` : "hidden"}></span>
                </div>
                <p class="helper">${lang("\u6570\u5B57\u306E\u5468\u308A\u3092\u30C9\u30E9\u30C3\u30B0\u3057\u3066\u5207\u308A\u629C\u304D\u3001\u518D\u8A8D\u8B58\u3067\u304D\u307E\u3059\u3002", "Drag around digits to crop and recognize again.")}</p>
                ${oldImage ? `<details><summary>${lang("\u51E6\u7406\u524D\u3068\u6BD4\u8F03", "Compare original")}</summary><img style="width:100%" alt="${lang("\u51E6\u7406\u524D", "Before")}" src="${escapeAttr(oldImage)}"><button type="button" id="restoreImage7" class="chip">${lang("\u51E6\u7406\u524D\u306B\u623B\u3059", "Restore")}</button></details>` : ""}
                ${recentRect ? `<label>${lang("\u5207\u308A\u629C\u304D\u67A0\u306E\u540D\u524D", "Crop preset name")}<input id="cropName" maxlength="24"></label><button class="chip" type="button" id="saveArea7">${lang("\u67A0\u3060\u3051\u8A18\u61B6", "Keep rectangle only")}</button>` : ""}
                ${(state.settings.areas || []).map((a, i) => `<button class="chip" type="button" data-area7="${i}">${escapeAttr(a.name)}</button>`).join("")}
                <button type="button" class="chip" id="rotate7">\u21BB 90\xB0</button>
                <button type="button" class="chip" data-action="zoom-photo">${lang("\u62E1\u5927", "Zoom")}</button>
                ${!supportsTextDetection && !detectedWeights.length ? `<p class="helper" style="margin-top: 8px; text-align: center;">${t("photo.manualHint")}</p>` : ""}
              ` : ""}
              ${detectedWeights.length ? `<div style="margin-top: 12px;"><div class="helper">${t("entry.photoDetected")} \xB7 ${lang("\u524D\u56DE", "Last")} ${state.records.at(-1)?.wt ?? "\u2014"} kg</div><div class="chip-row" style="margin-top: 8px;">${detectedWeights.map((weight) => `<button type="button" class="chip" data-pick-weight="${weight}">${formatWeight(weight)}</button>`).join("")}</div></div>` : ""}
              ${!supportsTextDetection && !imagePreviewUrl ? `<span class="helper">${t("entry.photoFallback")}</span>` : ""}
            </div>

            <div id="weightPreview"></div>
            ${existingRecord ? `<div class="duplicate-warn">
              <span>${t("entry.duplicate.warn")} ${existingRecord.wt.toFixed(1)}kg</span>
              <span class="hint-small">${t("entry.duplicate.overwrite")}</span>
            </div>` : ""}
            <button type="button" class="btn save-btn-main" data-action="save-record">${t("entry.save")} \xB7 ${state.form.pickerInt}.${state.form.pickerDec}kg</button>
            <div class="save-meta">
              <div class="helper"></div>
            </div>
            ${state.profile.heightCm || state.settings.heights?.length ? renderBMINote() : ""}

            <div class="chart-tools">
              ${state.records.length ? `<button type="button" class="chip" data-action="copy-last">${lang("\u524D\u56DE\u304B\u3089\u30B3\u30D4\u30FC", "Copy last entry")}</button>` : ""}
              <button type="button" class="chip" data-action="clear-entry">${lang("\u5165\u529B\u3092\u30AF\u30EA\u30A2", "Clear form")}</button>
            </div>
            <!-- Quick Record Section -->
            <div class="quick-section">
              <h2>${t("quick.title")}</h2>
              <p class="helper">${t("quick.hint")}</p>
              <div class="quick-display" id="quickDisplay">${quickWeight.toFixed(Number.isInteger(quickWeight * 10) ? 1 : 2)} kg</div>
              <div class="quick-buttons" role="group" aria-label="${t("quick.title")}">
                ${[-10, -5, -1, 1, 5, 10].map((n) => {
      const step = +(state.settings.step || 0.1);
      const label = (n > 0 ? "+" : "") + (n * step).toFixed(Number.isInteger(step * 10) ? 1 : 2);
      return `<button type="button" data-quick-adj="${label}" aria-label="${label} kg">${label}</button>`;
    }).join("")}
              </div>
              <div class="quick-buttons" style="margin-top:10px;">
                <button type="button" class="quick-save" data-action="quick-save">${t("quick.save")} \xB7 ${quickWeight.toFixed(Number.isInteger(quickWeight * 10) ? 1 : 2)}kg</button>
              </div>
            </div>
          </div>

        </section>

        <aside class="sideHistory"><h2>${t("tab.records")}</h2>${state.records.slice(-10).reverse().map((r) => `<p>${displayDate(r.dt)} \xB7 ${formatWeight(r.wt)}</p>`).join("")}</aside>
        <!-- Goal progress on input tab -->
        ${goalProgress && !state.settings.noGoal ? `
        <div class="goal-mini">
          <div class="goal-mini-label">${t("goal.title")}: ${Number.isFinite(goalWeight) ? formatWeight(goalWeight) : ""}</div>
          <div class="progress-bar-track${state.settings.ring ? " ring7" : ""}" style="--progress:${goalProgress.percent}%" role="progressbar" aria-label="${t("goal.title")}" aria-valuenow="${goalProgress.percent}" aria-valuemin="0" aria-valuemax="100">
            <div class="progress-bar-fill" style="width: ${goalProgress.percent}%"></div>
          </div>
          <div class="goal-mini-text">${goalProgress.delta ? lang("\u76EE\u6A19\u3068\u306E\u5DEE ", "Difference ") + (goalProgress.delta > 0 ? "+" : "") + goalProgress.delta + "kg" : goalProgress.remaining <= 0 ? t(latestIsUnderweight() ? "goal.reached" : "goal.achieved") : `${t("goal.remaining")}: ${goalProgress.remaining.toFixed(1)}kg (${goalProgress.percent}%)`}</div>
        </div>
        ` : ""}
      </div>
      ` : ""}

      ${activeTab === "graph" ? `
      <div class="tab-page tab-graph">
        ${state.settings.logOnly ? "" : renderWeeklyReport()}
        ${!state.records.length ? `<section class="panel"><button type="button" class="btn save-btn-main" data-action="goto-input">${t("empty.cta")}</button> <button type="button" class="btn secondary" data-action="enter-sample">${t("empty.sampleCta")}</button></section>` : ""}
        ${chartPanel(plotted)}
        ${insights("top")}
        ${insights("menu")}
        ${state.settings.logOnly ? "" : reportMenu()}
        <!-- Summary Panel -->
        <section class="panel">
          <div class="summary-tabs" role="tablist" aria-label="${t("summary.title")}">
            <button type="button" class="summary-tab ${summaryPeriod === "week" ? "active" : ""}" data-summary="week" role="tab" aria-selected="${summaryPeriod === "week"}">${t("summary.week")}</button>
            <button type="button" class="summary-tab ${summaryPeriod === "month" ? "active" : ""}" data-summary="month" role="tab" aria-selected="${summaryPeriod === "month"}">${t("summary.month")}</button>
          </div>
          ${periodSummary ? `<div class="stat-grid">
                ${renderStat(t("summary.avg"), formatWeight(periodSummary.avg))}
                ${renderStat(t("summary.min"), formatWeight(periodSummary.min))}
                ${renderStat(t("summary.max"), formatWeight(periodSummary.max))}
                ${renderStat(t("summary.change"), signedWeight(periodSummary.change))}
              </div>
              <div class="helper" style="margin-top: 10px;">${t("summary.count")}: ${periodSummary.count}</div>` : `<div class="helper">${t("summary.noData")}</div>`}
          <div class="rate-box" ${state.settings.logOnly ? "hidden" : ""}>
            <div class="label">${t("rate.title")}</div>
            ${weeklyRate ? `<div class="rate-value ${weeklyRate.weeklyRate < 0 ? "loss" : weeklyRate.weeklyRate > 0 ? "gain" : "neutral"}">${weeklyRate.weeklyRate > 0 ? "+" : ""}${t("rate.value").replace("{rate}", weeklyRate.weeklyRate.toFixed(2))}</div>
                <div class="helper">${t("rate.period").replace("{days}", weeklyRate.totalDays).replace("{change}", (weeklyRate.totalChange > 0 ? "+" : "") + weeklyRate.totalChange.toFixed(1))}</div>` : `<div class="helper">${t("rate.insufficient")}</div>`}
          </div>
          ${insights("main")}
          ${!state.settings.logOnly && state.records.length >= 3 ? `
          <div class="analytics-toggle-section">
            <button type="button" class="btn ghost full-width-btn" data-action="toggle-analytics" aria-expanded="${showAdvancedAnalytics}">
              ${showAdvancedAnalytics ? t("analytics.showLess") : t("analytics.showMore")}
            </button>
            ${showAdvancedAnalytics ? `
            <div class="advanced-analytics">
              ${insights("detail")}
            </div>
            ` : ""}
          </div>
          ` : ""}
        </section>
      </div>
      ` : ""}

      ${activeTab === "calendar" ? `
      <div class="tab-page tab-calendar">
        <section class="panel">
          <div class="section-header">
            <div>
              <h2>${t("calendar.title")}</h2>
              <p>${t("calendar.action")}</p>
            </div>
          </div>
          ${cmd("week7view", "\u9031\u30FB\u6708\u3092\u5207\u66FF", "Switch week / month")}${weekFocus ? weeklyCalendar() : calendarTools() + renderCalendar()}
          ${!state.records.length ? `<button type="button" class="btn save-btn-main" data-action="goto-input">${t("empty.cta")}</button>` : ""}
        </section>
        ${renderMonthlyStats()}
      </div>
      ` : ""}

      ${activeTab === "settings" ? `
      <div class="tab-page tab-settings">
        <!-- Profile -->
        <section class="panel">
          <div class="section-header">
            <div><h2>${t("section.profile")}</h2></div>
            <button type="button" class="btn secondary" data-action="save-profile">${t("profile.save")}</button>
          </div>
          <div class="input-grid">
            <div class="field">
              <p class="helper">${lang("\u30D7\u30ED\u30D5\u30A3\u30FC\u30EB\u306F\u5168\u9805\u76EE\u4EFB\u610F\u3067\u3059\u3002", "All profile fields are optional.")}</p>
              <label class="toggle7"><input type="checkbox" id="recalcBMI">${lang("\u8EAB\u9577\u5909\u66F4\u6642\u306B\u904E\u53BB\u306EBMI\u3082\u518D\u8A08\u7B97", "Recalculate past BMI when height changes")}</label>
              <label for="name">${t("profile.name")}</label>
              <input id="name" name="name" maxlength="40" value="${escapeAttr(profileDraft.name)}" />
            </div>
            <div class="field">
              <label for="gender">${t("profile.gender")}</label>
              <select id="gender" name="gender">
                ${renderOption("female", profileDraft.gender, t("gender.female"))}
                ${renderOption("male", profileDraft.gender, t("gender.male"))}
                ${renderOption("nonbinary", profileDraft.gender, t("gender.nonbinary"))}
                ${renderOption("unspecified", profileDraft.gender, t("gender.unspecified"))}
              </select>
            </div>
            <div class="field">
              <label for="heightCm">${t("profile.height")}</label>
              <input id="heightCm" name="heightCm" inputmode="decimal" value="${escapeAttr(profileDraft.heightCm)}" />
            </div>
            <div class="field">
              <label for="age">${t("profile.age")}</label>
              <input id="age" name="age" inputmode="numeric" value="${escapeAttr(profileDraft.age)}" />
            </div>
          </div>
        </section>

        <!-- Goal Weight -->
        <section class="panel" ${state.settings.logOnly ? "hidden" : ""}>
          <div class="section-header">
            <div><h2>${t("goal.title")}</h2></div>
            <button type="button" class="btn secondary" data-action="save-goal">${t("goal.save")}</button>
          </div>
          <div class="field">
            <label for="goalWeight">${t("goal.set")}</label>
            <input id="goalWeight" name="goalWeight" inputmode="decimal" autocomplete="off" value="${escapeAttr(goalDraft)}" />
          </div>
          ${goalControls()}
          ${goalProgress ? `
          <div class="goal-detail" style="margin-top:12px;">
            <div class="progress-bar-track" role="progressbar" aria-label="${t("goal.title")}" aria-valuenow="${goalProgress.percent}" aria-valuemin="0" aria-valuemax="100">
              <div class="progress-bar-fill" style="width: ${goalProgress.percent}%"></div>
              ${goalMilestones ? goalMilestones.filter((m) => m.pct < 100).map((m) => `<div class="goal-milestone-marker${m.reached ? " reached" : ""}" style="left:${m.pct}%" title="${t("goal.milestone").replace("{pct}", m.pct)}"></div>`).join("") : ""}
            </div>
            <div class="progress-text">
              <span>${t("goal.progress")}</span>
              <span>${goalProgress.delta ? lang("\u76EE\u6A19\u3068\u306E\u5DEE ", "Difference ") + (goalProgress.delta > 0 ? "+" : "") + goalProgress.delta + "kg" : goalProgress.remaining <= 0 ? t(latestIsUnderweight() ? "goal.reached" : "goal.achieved") : `${t("goal.remaining")}: ${goalProgress.remaining.toFixed(1)}kg`}</span>
            </div>
            ${goalPrediction ? `<div class="prediction-text">${t("goal.prediction")}: ${goalPrediction.achieved ? t(latestIsUnderweight() ? "goal.reached" : "goal.predictionAchieved") : goalPrediction.insufficient ? t("goal.predictionInsufficient") : goalPrediction.noTrend ? t("goal.predictionNoTrend") : `${t("goal.predictionDays").replace("{days}", goalPrediction.days)} (${goalPrediction.predictedDate})`}</div>` : ""}
          </div>
          ` : ""}
        </section>

        <!-- Settings -->
        <section class="panel">
          <div class="section-header">
            <div><h2>${t("section.settings")}</h2><p>v${APP_VERSION}</p></div>
            <button type="button" class="btn secondary" data-action="save-settings">${t("settings.save")}</button>
          </div>
          <div class="settings-grid">
            <div class="field">
              <label for="language">${t("settings.language")}</label>
              <select id="language" name="language">
                ${renderOption("ja", settingsDraft.language, t("lang.ja"))}
                ${renderOption("en", settingsDraft.language, t("lang.en"))}
              </select>
            </div>
            <div class="field span-2">
              <label>${t("settings.theme")}</label>
              <div class="theme-grid" role="radiogroup" aria-label="${t("settings.theme")}">
                ${THEME_LIST.map((theme) => `
                  <button type="button" class="theme-swatch ${state.settings.theme === theme.id ? "active" : ""}" data-theme-pick="${theme.id}" role="radio" aria-checked="${state.settings.theme === theme.id}" aria-label="${t("settings.theme." + theme.id)}">
                    <span class="swatch-color" style="background: ${theme.color};"></span>
                    <span class="swatch-label">${t("settings.theme." + theme.id)}</span>
                  </button>
                `).join("")}
              </div>
            </div>
            <div class="field">
              <label for="chartStyle">${t("settings.chartStyle")}</label>
              <select id="chartStyle" name="chartStyle">
                ${renderOption("detailed", settingsDraft.chartStyle, t("settings.chartStyle.detailed"))}
                ${renderOption("compact", settingsDraft.chartStyle, t("settings.chartStyle.compact"))}
              </select>
            </div>
            <div class="field">
              <label for="autoTheme">${t("settings.autoTheme")}</label>
              <select id="autoTheme" name="autoTheme">
                ${renderOption("true", String(state.settings.autoTheme), t("settings.autoTheme.on"))}
                ${renderOption("false", String(state.settings.autoTheme), t("settings.autoTheme.off"))}
              </select>
            </div>
          </div>
        </section>

        <!-- Reminder -->
        <section class="panel">
          <div class="section-header">
            <div><h2>${t("reminder.title")}</h2></div>
          </div>
          <p class="helper">${t(isNativePlatform ? "reminder.ios" : "reminder.web")}</p>
          ${isNativePlatform ? `<label class="replace-option"><input id="skipRecorded" type="checkbox" ${reminderDraft.skipRecorded ? "checked" : ""}>${lang("\u8A18\u9332\u6E08\u307F\u306E\u65E5\u306F\u901A\u77E5\u3057\u306A\u3044\uFF08\u8D77\u52D5\u304B\u308948\u65E5\u5206\u3092\u4E88\u7D04\uFF09", "Skip recorded days (48 days scheduled on launch)")}</label>` : ""}
          <details class="options7"><summary>${lang("\u66DC\u65E5\u30FB\u9031\u672B\u6642\u523B\u30FB\u4F11\u6B62", "Days, weekend time and pause")}</summary>
          <p class="helper">${lang("\u66DC\u65E5\u3084\u4F11\u6B62\u3092\u6307\u5B9A\u3059\u308B\u3068\u3001iOS\u306F\u8D77\u52D5\u304B\u308948\u65E5\u5148\u307E\u3067\u4E88\u7D04\u3057\u307E\u3059\u300248\u65E5\u3092\u8D85\u3048\u3066\u4F11\u6B62\u3059\u308B\u3068\u3001\u4F11\u6B62\u7D42\u4E86\u5F8C\u306B\u30A2\u30D7\u30EA\u306E\u8D77\u52D5\u304C\u5FC5\u8981\u3067\u3059\u3002", "Custom iOS schedules cover 48 days from launch. After a longer pause, reopen the app to resume.")}</p>
  <div class="range-actions">${Array.from({ length: 7 }, (_, i) => `<label class="toggle7"><input type="checkbox" data-weekday="${i}" ${!reminderDraft.reminderDays || reminderDraft.reminderDays.includes(i) ? "checked" : ""}>${t("day." + i)}</label>`).join("")}</div>
          <label>${lang("\u571F\u65E5\u3060\u3051\u5225\u306E\u6642\u523B\uFF08\u4EFB\u610F\uFF09", "Saturday and Sunday override")}<input type="time" id="weekendTime" value="${escapeAttr(reminderDraft.weekendTime)}"></label>
          <label>${lang("\u3053\u306E\u65E5\u307E\u3067\u4F11\u6B62", "Pause through")}<input type="date" id="pauseThrough" value="${escapeAttr(reminderDraft.pauseThrough)}"></label>
          ${isNativePlatform ? `<label class="toggle7"><input type="checkbox" id="soundOn" ${reminderDraft.soundOn ? "checked" : ""}>${lang("\u901A\u77E5\u97F3\u3092\u9CF4\u3089\u3059", "Play sound")}</label>
          <label class="toggle7"><input type="checkbox" id="fixedOffset" ${Number.isFinite(reminderDraft.fixedOffset) ? "checked" : ""}>${lang("\u4FDD\u5B58\u6642\u306E\u6642\u5DEE\u3067\u56FA\u5B9A\uFF08\u30AA\u30D5\u3067\u73FE\u5730\u6642\u523B\uFF09", "Keep UTC offset at save time (off for local time)")}</label>
          <label>${lang("\u672A\u8A18\u9332\u6642\u306E\u4E88\u5099\u901A\u77E5\uFF08\u901A\u5E38\u3088\u308A\u9045\u3044\u6642\u523B\uFF09", "Fallback if not recorded (later time)")}<input type="time" id="retryTime" value="${escapeAttr(reminderDraft.retryTime)}"></label>
          <p>${lang("\u500B\u5225\u4E88\u7D04\u306F\u6700\u592748\u4EF6\u3002\u8D77\u52D5\u6642\u306B\u66F4\u65B0\u3057\u307E\u3059\u3002", "Up to 48 individual reminders. Refreshed at launch.")}</p>` : ""}
          <label class="toggle7"><input type="checkbox" id="neutralReminder" ${reminderDraft.neutralReminder ? "checked" : ""}>${lang("\u901A\u77E5\u6587\u304B\u3089\u4F53\u91CD\u306E\u8868\u8A18\u3092\u5916\u3059", "Use discreet reminder text")}</label>
          </details>
          ${state.settings.reminderEnabled ? `<p class="helper">${lang("\u6B21\u56DE\u4E88\u5B9A", "Next planned")} \xB7 ${upcoming(state.settings.reminderTime || "21:00", { ...state.settings, skipRecorded: !isNativePlatform || state.settings.skipRecorded, recorded: state.records.at(-1)?.dt === todayLocal() })[0]?.at.toLocaleString() || lang("48\u65E5\u4EE5\u5185\u306B\u306A\u3057", "None within 48 days")}</p>` : ""}
          ${isNativePlatform ? `<div class="range-actions">${state.settings.reminderEnabled ? cmd("snooze7", "\u4ECA\u65E5\u3060\u305130\u5206\u5F8C\u306B\u901A\u77E5", "Remind me in 30 minutes today") : ""}<button class="chip" type="button" id="testReminder">${lang("10\u79D2\u5F8C\u306B\u30C6\u30B9\u30C8\u901A\u77E5", "Test in 10 seconds")}</button><button class="chip" type="button" id="deviceSettings">${lang("\u7AEF\u672B\u8A2D\u5B9A", "Device settings")}</button></div>` : ""}
          <div class="reminder-grid">
            <div class="field">
              <label for="reminderEnabled">${t("reminder.enable")}</label>
              <select id="reminderEnabled" name="reminderEnabled">
                ${renderOption("true", String(reminderDraft.reminderEnabled), t("reminder.on"))}
                ${renderOption("false", String(reminderDraft.reminderEnabled), t("reminder.off"))}
              </select>
            </div>
            <div class="field">
              <label for="reminderTime">${t("reminder.time")}</label>
              <input id="reminderTime" name="reminderTime" type="time" value="${escapeAttr(reminderDraft.reminderTime || "21:00")}" />
            </div>
          </div>
          <div style="margin-top: 12px;">
            <button type="button" class="btn secondary" data-action="save-reminder">${t("reminder.save")}</button>
          </div>
        </section>

        ${deviceControls()}
        ${displayOptions()}
        <!-- Health information -->
        <section class="panel" id="healthInfo">
          <h2>${t("health.info.title")}</h2>
          <p class="info-text">${t("health.info.categories")}</p>
          ${renderBMINote()}
          <p class="info-text">${t("health.info.consult")}</p>
        </section>

        <!-- Privacy -->
        <section class="panel" id="privacyInfo">
          <h2>${t("privacy.title")}</h2>
          <p class="info-text">${t("privacy.body")}</p>
          <p class="info-text"><a href="${escapeAttr(PRIVACY_POLICY_URL)}" target="_blank" rel="noopener noreferrer">${t("privacy.policy")}</a></p>
        </section>

        <!-- Data management -->
        <section class="panel">
          ${backupInfo()}
          <details class="options7"><summary>${lang("\u30D0\u30C3\u30AF\u30A2\u30C3\u30D7\u306E\u4FDD\u8B77\u30FB\u7AEF\u672B\u5185\u306E\u63A7\u3048", "Protect exports and keep local copies")}</summary>
          <p>${lang("\u4FDD\u8B77\u3059\u308B\u306E\u306F\u6B21\u306EJSON\u30D5\u30A1\u30A4\u30EB\u3060\u3051\u3067\u3059\u3002\u5FD8\u308C\u305F\u30D1\u30B9\u30D5\u30EC\u30FC\u30BA\u306F\u5FA9\u5143\u3067\u304D\u307E\u305B\u3093\u3002\u7AEF\u672B\u5185\u306E\u63A7\u3048\u306F\u6697\u53F7\u5316\u3055\u308C\u307E\u305B\u3093\u3002", "Only this JSON export is protected. Lost passphrases cannot be recovered. Local copies are unencrypted.")}</p>
          ${cmd("protected7", "\u9078\u629E\u5185\u5BB9\u3092\u6697\u53F7\u5316\u3057\u3066\u4FDD\u5B58", "Export selected JSON with password")}
          ${choice7("copyLimit", "\u7AEF\u672B\u5185\u306E\u63A7\u3048\u306E\u4E0A\u9650", "Local copy limit", ["1", "2", "3"].map((n) => [n, n, n]))}
          ${cmd("snapshot7", "\u5168\u8A18\u9332\u306E\u63A7\u3048\u3092\u4F5C\u308B", "Keep local copy of all records")}
          ${(state.transfer.copies || []).map((item, i) => `<p>${escapeAttr(item.exportedAt)} \xB7 ${Number(item.count)} <button type="button" class="chip" data-copy7="${i}">${lang("\u78BA\u8A8D", "Preview")}</button> <button type="button" class="chip" data-remove-copy="${i}">${lang("\u524A\u9664", "Delete")}</button></p>`).join("")}
          </details>
          ${trashPanel()}
          <label for="backupMode">${lang("JSON\u306E\u4FDD\u5B58\u5185\u5BB9", "JSON backup contents")}</label>
          <select id="backupMode">
            <option value="all">${lang("\u5168\u8A18\u9332\u30FB\u30D7\u30ED\u30D5\u30A3\u30FC\u30EB\u30FB\u8A2D\u5B9A", "Records, profile and settings")}</option>
            <option value="records">${lang("\u5168\u8A18\u9332\u306E\u307F", "Records only")}</option>
            <option value="omitName">${lang("\u30D7\u30ED\u30D5\u30A3\u30FC\u30EB\u306E\u540D\u524D\u3092\u9664\u304F", "Omit profile name")}</option>
          </select>
          <p class="helper">${lang("\u8A18\u9332\u306F\u3053\u306E\u7AEF\u672B\u5185\u306B\u4FDD\u5B58\u3055\u308C\u307E\u3059\u3002\u3069\u306E\u5F62\u5F0F\u306B\u3082\u30E1\u30E2\u3068\u5199\u771F\u306E\u30D5\u30A1\u30A4\u30EB\u540D\u304C\u542B\u307E\u308C\u308B\u305F\u3081\u3001\u5171\u6709\u524D\u306B\u5185\u5BB9\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002", "Records are stored on this device. All formats include notes and photo filenames. Check before sharing.")}</p>
          <div class="data-actions">
            <button type="button" class="btn secondary" data-action="export-data">${t("settings.export")}</button>
            <label class="btn secondary" for="importInput">${t("import.button")}</label>
            <input id="importInput" type="file" accept=".json" class="hidden" />
            <button type="button" class="btn ghost" data-action="reset-data">${t("settings.reset")}</button>
            <button type="button" class="btn ghost" data-action="reset-all">${lang("\u901A\u77E5\u30FB\u8A2D\u5B9A\u3092\u542B\u3081\u3066\u5168\u6D88\u53BB", "Erase all including reminders and settings")}</button>
          </div>
        </section>
      </div>
      ` : ""}

      ${activeTab === "records" ? `
      <div class="tab-page tab-records">
        <section class="panel records-panel">
          <div class="section-header">
            <div>
              <h2>${t("section.records")}</h2>
              <p id="recordSummary" role="status"></p><div id="matchPlot"></div>
            </div>
            ${state.records.length > 5 ? `<button type="button" class="btn secondary" data-action="toggle-records">${showAllRecords ? t("records.showLess") : t("records.showAll")}</button>` : ""}
          </div>
          ${state.records.length ? `
          <div class="record-search">
            <input id="recordSearch" type="search" placeholder="${escapeAttr(t("records.search"))}" value="${escapeAttr(recordSearchQuery)}" autocomplete="off" aria-label="${t("records.search")}" />
          </div>
          ${historyFilters()}
          <div class="record-date-range" role="group" aria-label="${t("records.dateRange")}">
            <div class="date-range-fields">
              <label>${t("records.from")}<input type="date" id="dateRangeFrom" value="${recordDateFrom}"></label>
              <label>${t("records.to")}<input type="date" id="dateRangeTo" value="${recordDateTo}"></label>
            </div>
            <div class="range-actions">
              <button type="button" class="chip" data-month-filter="">${lang("\u4ECA\u6708", "This month")}</button>
              <button type="button" class="chip" data-month-filter="prev">${lang("\u5148\u6708", "Last month")}</button>
              <button type="button" class="chip" data-days="90">${lang("90\u65E5", "90 days")}</button>
              <button type="button" class="chip" data-days="365">${lang("365\u65E5", "365 days")}</button>
              <button class="chip" type="button" data-days="7">${t("velocity.week")}</button>
              <button class="chip" type="button" data-days="30">${t("velocity.month")}</button>
              <button class="chip" type="button" data-action="reset-filters">${t("records.clearRange")}</button>
            </div>
          </div>` : ""}
          ${state.records.length ? historyTools() : ""}
          <div class="record-list"></div>
          ${state.records.some((r) => r.bmi) ? renderBMINote() : ""}
          ${renderSourceBreakdown()}
          <p class="helper" id="exportCount"></p>
          ${fileControls()}
          <div class="export-grid">
            <button type="button" class="btn secondary" data-action="export-text">${lang("\u30C6\u30AD\u30B9\u30C8", "Text")}</button>
            <button type="button" class="btn secondary" data-action="export-excel">${t("export.excel")}</button>
            <button type="button" class="btn secondary" data-action="export-csv">${t("export.csv")}</button>
            <p class="helper">${lang("CSV\u306B\u306F\u4F5C\u6210\u65E5\u6642\u3068\u5199\u771F\u540D\u304C\u542B\u307E\u308C\u307E\u305B\u3093\u3002\u5B8C\u5168\u306A\u30D0\u30C3\u30AF\u30A2\u30C3\u30D7\u306B\u306F\u8A2D\u5B9A\u306EJSON\u3092\u4F7F\u3063\u3066\u304F\u3060\u3055\u3044\u3002", "CSV omits timestamps and photo filenames. For a full backup use JSON in Settings.")}</p>
            <button type="button" class="btn ghost" data-action="import-csv">${t("import.csv")}</button>
            <input type="file" id="csvImportInput" accept=".csv" style="display:none" />
          </div>
        </section>
      </div>
      ` : ""}

      ${statusMessage ? `<div id="feedback" class="status ${statusKind === "error" ? "warn" : ""}" role="${statusKind === "error" ? "alert" : "status"}">
        <span>${escapeAttr(statusMessage)}</span>
        ${statusKind === "error" ? `<button class="chip" data-action="dismiss" aria-label="${lang("\u9589\u3058\u308B", "Dismiss")}">\xD7</button>` : ""}
        ${lastSavedDay && lastUndoState && activeTab === "input" ? cmd("saved", "\u5C65\u6B74", "View") : ""}
        ${lastUndoState ? `<button type="button" class="undo-btn" data-action="undo">${t("undo.button")}</button>` : ""}
      </div>` : ""}
      <!-- Bottom Tab Bar -->
      <nav class="bottom-tabs" role="tablist" aria-label="${lang("\u30E1\u30A4\u30F3\u30E1\u30CB\u30E5\u30FC", "Main navigation")}">
        <button type="button" class="bottom-tab ${activeTab === "input" ? "active" : ""}" data-tab="input" role="tab" aria-selected="${activeTab === "input"}">
          <svg class="bottom-tab-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>
          <span class="bottom-tab-label">${t("tab.input")}</span>
        </button>
        <button type="button" class="bottom-tab ${activeTab === "calendar" ? "active" : ""}" data-tab="calendar" role="tab" aria-selected="${activeTab === "calendar"}">
          <svg class="bottom-tab-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          <span class="bottom-tab-label">${t("tab.calendar")}</span>
        </button>
        <button type="button" class="bottom-tab ${activeTab === "graph" ? "active" : ""}" data-tab="graph" role="tab" aria-selected="${activeTab === "graph"}">
          <svg class="bottom-tab-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 17 9 11 13 15 21 7"/><polyline points="14 7 21 7 21 14"/></svg>
          <span class="bottom-tab-label">${t("tab.graph")}</span>
        </button>
        <button type="button" class="bottom-tab ${activeTab === "records" ? "active" : ""}" data-tab="records" role="tab" aria-selected="${activeTab === "records"}">
          <svg class="bottom-tab-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11"/></svg>
          <span class="bottom-tab-label">${t("tab.records")}</span>
        </button>
        <button type="button" class="bottom-tab ${activeTab === "settings" ? "active" : ""}" data-tab="settings" role="tab" aria-selected="${activeTab === "settings"}">
          <svg class="bottom-tab-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>
          <span class="bottom-tab-label">${t("tab.settings")}</span>
        </button>
      </nav>
    </main>
    ${rainbowVisible ? `
    <div class="rainbow-overlay" id="rainbowOverlay" role="alert" aria-live="assertive">
      <div class="confetti-container" id="confettiContainer"></div>
      <div class="rainbow-card">
        <div class="rainbow-emoji" aria-hidden="true">\u{1F308}\u2728</div>
        <div class="rainbow-text">${t("rainbow.congrats")}</div>
        <div class="rainbow-detail">${escapeAttr(rainbowDetail)}</div>
      </div>
    </div>
    ` : ""}
  `;
    if (blocked || conflict) {
      const notice = document.createElement("aside");
      notice.className = "panel";
      notice.setAttribute("role", "alert");
      notice.innerHTML = `<p>${partialRollback ? lang("\u4FDD\u5B58\u306E\u5DFB\u304D\u623B\u3057\u304C\u4E00\u90E8\u5931\u6557\u3057\u307E\u3057\u305F\u3002\u518D\u8AAD\u307F\u8FBC\u307F\u524D\u306B\u5143\u30C7\u30FC\u30BF\u3092\u9000\u907F\u3057\u3066\u304F\u3060\u3055\u3044\u3002", "Rollback incomplete. Export the original data before reloading.") : conflict ? lang("\u5225\u753B\u9762\u3067\u66F4\u65B0\u3055\u308C\u307E\u3057\u305F\u3002\u518D\u8AAD\u307F\u8FBC\u307F\u3057\u3066\u304F\u3060\u3055\u3044\u3002", "Changed elsewhere. Reload before saving.") : lang("\u7834\u640D\u30FB\u91CD\u8907\u304C " + blocked + " \u4EF6\u3042\u308A\u307E\u3059\u3002\u5143\u30C7\u30FC\u30BF\u3092\u4FDD\u8B77\u3059\u308B\u305F\u3081\u8AAD\u307F\u53D6\u308A\u5C02\u7528\u3067\u3059\u3002", "Invalid or duplicate entries: " + blocked + ". Read-only to preserve your data.")}</p>
      <button class="btn secondary">${t("error.reload")}</button> <button class="btn secondary">${lang("\u5143\u30C7\u30FC\u30BF\u3092\u9000\u907F", "Export original data")}</button>`;
      notice.firstElementChild.nextElementSibling.onclick = () => location.reload();
      notice.lastElementChild.onclick = exportForRecovery;
      if (!conflict) notice.lastElementChild.textContent = lang("\u5143\u30C7\u30FC\u30BF\u3092\u9000\u907F\u3057\u3066\u4FEE\u5FA9", "Export original and repair");
      app.prepend(notice);
    }
    bindEvents();
    bindOptions();
    watchSpeech();
    bindHistory();
    bindInsights();
    bindDevice();
    bindReports();
    bindExtras();
    bindHealth();
    bindCustom();
    app.querySelectorAll("[data-forget]").forEach((el) => el.onclick = () => {
      if (updateTransfer({ log: state.transfer.log.filter((_, i) => i !== +el.dataset.forget) })) render();
      else setStatus(t("status.storageError"), "error");
    });
    drawChart(plotted);
    if (rainbowVisible) {
      spawnConfetti();
      if (!state.settings.silent && navigator.vibrate) navigator.vibrate([100, 50, 100]);
      setTimeout(() => {
        const overlay = document.getElementById("rainbowOverlay");
        if (overlay) {
          overlay.classList.add("fade-out");
          setTimeout(() => {
            rainbowVisible = false;
            overlay.remove();
          }, 600);
        }
      }, 3500);
    }
  } catch (e) {
    console.error("[WeightRainbow] Render error:", e);
    app.innerHTML = `<div style="padding:40px 20px;text-align:center;font-family:system-ui;">
      <h2 style="color:#dc2626;">${t("error.render")}</h2>
      <p style="color:#666;margin:12px 0;">${escHtml(e.message)}</p>
      <p style="color:#999;font-size:0.8rem;">${e.stack ? e.stack.split("\n").slice(0, 3).map((l) => escHtml(l)).join("<br>") : ""}</p>
      <button onclick="location.reload()" style="margin-top:16px;padding:8px 24px;border-radius:8px;border:none;background:#ff5f6d;color:#fff;font-size:1rem;">${t("error.reload")}</button>
    </div>`;
  }
}
function signedUnit(value) {
  return (value > 0 ? "+" : "") + formatWeight(value);
}
function renderWeeklySummaryCard() {
  const report = calcWeeklyReport(state.records);
  if (!report || report.avg === null || state.settings.logOnly) return "";
  const diff = report.diff === null ? t("weekly.noPrev") : signedUnit(report.diff);
  return `<button type="button" class="weekly-mini" data-action="goto-weekly">
    <span class="weekly-mini-title">\u{1F308} ${t("weekly.title")}\uFF08${report.startDate} \u2013 ${report.endDate}\uFF09</span>
    <span>${t("weekly.avg")} <strong>${formatWeight(report.avg)}</strong></span>
    <span>${t("weekly.prevDiff")} <strong>${diff}</strong></span>
    <span class="weekly-mini-open">${t("weekly.open")} \u203A</span>
  </button>`;
}
function renderWeeklyReport() {
  const report = calcWeeklyReport(state.records);
  if (!report) {
    return `<section class="panel weekly-report"><div class="section-header"><div>
      <h2>\u{1F308} ${t("weekly.title")}</h2><p>${t("weekly.subtitle")}</p></div></div>
      <p class="helper">${t("weekly.empty")}</p></section>`;
  }
  const signed = (v) => `${v > 0 ? "+" : ""}${v.toFixed(1)}`;
  const ribbon = report.days.map((d, i) => {
    const dow = t("day." + (/* @__PURE__ */ new Date(d.dt + "T00:00:00")).getDay());
    if (d.wt === null) return `<div class="ribbon-day missing"><span class="ribbon-dow">${dow}</span><span class="ribbon-bar" style="background:transparent;border:1px dashed var(--border,#ccc)"></span><span class="ribbon-val">\u2014</span><span class="ribbon-dev">${t("weekly.missing")}</span></div>`;
    const h = 14 + Math.min(34, Math.abs(d.deviation) * 22);
    return `<div class="ribbon-day"><span class="ribbon-dow">${dow}</span><span class="ribbon-bar" style="background:${RIBBON_COLORS[i]};height:${h}px"></span><span class="ribbon-val">${formatWeight(d.wt)}</span><span class="ribbon-dev">${t("weekly.deviation")} ${signedUnit(d.deviation)}</span></div>`;
  }).join("");
  const insights2 = [
    report.weekdayInsight ? t("weekly.weekday").replace("{day}", t("day." + report.weekdayInsight.dow)).replace("{dev}", signed(report.weekdayInsight.deviation)) : "",
    report.tagInsight ? t("weekly.tag").replace("{tag}", () => escapeAttr(report.tagInsight.tag.replace(/^#/, ""))).replace("{change}", signed(report.tagInsight.avgChange)) : "",
    report.streak >= 2 ? t("weekly.streak").replace("{days}", report.streak) : ""
  ].filter(Boolean);
  return `<section class="panel weekly-report" aria-label="${t("weekly.title")}">
    <div class="section-header"><div><h2>\u{1F308} ${t("weekly.title")}</h2><p>${t("weekly.subtitle")}\uFF08${report.startDate} \u2013 ${report.endDate}\uFF09</p></div></div>
    <div class="weekly-headline"><div><div class="label">${t("weekly.avg")}</div><div class="weekly-avg">${report.avg !== null ? formatWeight(report.avg) : "--"}</div></div>
    <div><div class="label">${t("weekly.prevDiff")}</div><div class="weekly-diff">${report.diff !== null ? signedUnit(report.diff) : t("weekly.noPrev")}</div></div></div>
    <div class="ribbon-row">${ribbon}</div>
    ${report.remainingDays > 0 ? `<p class="helper">${t("weekly.progress").replace("{days}", report.remainingDays).replace("{count}", report.count)}</p>` : ""}
    ${insights2.length ? `<ul class="weekly-insights">${insights2.map((x) => `<li>${x}</li>`).join("")}</ul>` : ""}
  </section>`;
}
function renderMonthlyStats() {
  const monthlyStats = calcMonthlyStats(state.records);
  if (!monthlyStats.length) return "";
  const visible = showMonthlyStats ? monthlyStats : monthlyStats.slice(0, 3);
  return `
    <section class="panel">
      <div class="section-header">
        <div>
          <h2>${t("monthly.title")}</h2>
          <p>${t("monthly.hint")}</p>
        </div>
      </div>
      <div class="monthly-stats-list">
        ${visible.map((m) => {
    const changeCls = m.change < 0 ? "loss" : m.change > 0 ? "gain" : "neutral";
    return `
            <div class="monthly-stats-row">
              <div class="monthly-label">${(/* @__PURE__ */ new Date(m.month + "-01")).toLocaleDateString(state.settings.language === "ja" ? "ja-JP" : "en-US", { year: "numeric", month: "short" })}</div>
              <div class="monthly-values">
                <span title="${t("summary.avg")}">${t("summary.avg")}: ${m.avg.toFixed(1)}kg</span>
                <span title="${t("summary.min")}">\u2193${m.min.toFixed(1)}</span>
                <span title="${t("summary.max")}">\u2191${m.max.toFixed(1)}</span>
                <span class="monthly-change ${changeCls}">${m.change > 0 ? "+" : ""}${m.change.toFixed(1)}kg</span>
                <span class="helper">${t("monthly.records").replace("{count}", m.count)}</span>
              </div>
            </div>`;
  }).join("")}
      </div>
      ${monthlyStats.length > 3 ? `
        <button type="button" class="btn secondary full-width-btn" data-action="toggle-monthly">
          ${showMonthlyStats ? t("records.showLess") : t("monthly.showAll").replace("{count}", monthlyStats.length)}
        </button>` : ""}
    </section>`;
}
function renderCalendar() {
  const data = buildCalendarMonth(state.records, calendarYear, calendarMonth);
  if (!data) return `<div class="helper">${t("chart.empty")}</div>`;
  const dayNames = ["calendar.sun", "calendar.mon", "calendar.tue", "calendar.wed", "calendar.thu", "calendar.fri", "calendar.sat"];
  const now = /* @__PURE__ */ new Date();
  const isCurrentMonthView = calendarYear === now.getFullYear() && calendarMonth === now.getMonth();
  let html = `<div class="calendar-nav">
    <button type="button" data-action="cal-prev" aria-label="${lang("\u524D\u306E\u6708", "Previous month")}">${t("calendar.prev")}</button>
    <span class="calendar-label">${new Date(calendarYear, calendarMonth).toLocaleDateString(state.settings.language === "ja" ? "ja-JP" : "en-US", { year: "numeric", month: "long" })}</span>
    <button type="button" ${isCurrentMonthView ? "disabled" : ""} data-action="cal-next" aria-label="${lang("\u6B21\u306E\u6708", "Next month")}">${t("calendar.next")}</button>
    ${!isCurrentMonthView ? `<button type="button" class="btn ghost" data-action="cal-today" style="margin-left:4px;font-size:0.72rem;">${t("diff.today")}</button>` : ""}
  </div>`;
  const ym = data.label;
  const missing = data.days.filter((d) => d.wt === null && d.dt <= todayLocal() && d.dt >= state.records[0]?.dt);
  html += `<div class="chart-tools">
    <input id="jumpMonth" type="month" max="${todayLocal().slice(0, 7)}" value="${ym}" aria-label="${lang("\u5E74\u6708\u3092\u6307\u5B9A", "Jump to month")}">
    ${state.records.length ? `<button type="button" class="chip" data-action="oldest">${lang("\u6700\u521D\u306E\u6708", "First month")}</button>` : ""}
    <button type="button" class="chip" data-action="month-records">${lang("\u6708\u306E\u5C65\u6B74", "Month history")}</button>
  </div>
  ${missing.length ? `<details><summary>${lang("\u672A\u8A18\u9332\u65E5", "Missing days")} \xB7 ${missing.length}</summary>
    <div class="chart-tools">${missing.map((d) => `<button class="chip" data-missing="${d.dt}">${d.dt}</button>`).join("")}</div></details>` : ""}`;
  const byDate = new Map(state.records.map((r) => [r.dt, r]));
  const monthRows = state.records.filter((r) => r.dt.startsWith(ym));
  if (monthRows.length > 1) html += `<p class="helper">${monthRows[0].dt} \u2192 ${monthRows.at(-1).dt} \xB7 ${signedWeight(monthRows.at(-1).wt - monthRows[0].wt)}</p>`;
  html += `<details class="options7"><summary>${lang("\u6708\u3092\u9078\u3076\u30FB\u8868\u793A\u8A2D\u5B9A", "Months and display")}</summary>
    <select id="monthList" aria-label="${lang("\u8A18\u9332\u306E\u3042\u308B\u6708", "Months with entries")}"><option value="">${lang("\u8A18\u9332\u306E\u3042\u308B\u6708", "Months with entries")}</option>
    ${[...new Set(state.records.map((r) => r.dt.slice(0, 7)))].reverse().map((k) => renderOption(k, ym, k)).join("")}</select>
    ${flag("mondayFirst", "\u6708\u66DC\u59CB\u307E\u308A", "Start Monday")}
    ${flag("calendarFat", "\u4F53\u8102\u80AA\u7387\u3092\u4F75\u8A18", "Show body fat")}
    ${flag("presence", "\u5897\u6E1B\u8272\u3092\u4F7F\u308F\u306A\u3044", "Color by entry only")}
    <p>\u270E ${lang("\u30E1\u30E2\u3042\u308A", "Note")} \xB7 \u2605 ${lang("\u6700\u521D\u306E\u8A18\u9332", "First record")}</p></details>`;
  if (state.settings.mondayFirst) dayNames.push(dayNames.shift());
  html += `<div class="calendar-grid">`;
  for (const key of dayNames) {
    html += `<div class="calendar-header">${t(key)}</div>`;
  }
  for (let i = 0; i < (state.settings.mondayFirst ? (data.startDow + 6) % 7 : data.startDow); i++) {
    html += `<div class="calendar-cell empty"></div>`;
  }
  const todayDate = /* @__PURE__ */ new Date();
  const isCurrentMonth = calendarYear === todayDate.getFullYear() && calendarMonth === todayDate.getMonth();
  const todayDay = todayDate.getDate();
  const changeMap = calcCalendarChangeMap(state.records);
  for (const d of data.days) {
    const hasRecord = d.wt !== null;
    const isToday = isCurrentMonth && d.day === todayDay;
    const change2 = changeMap[d.dt];
    let bg = "";
    let changeLabel = "";
    if (hasRecord && change2 !== void 0) {
      if (change2 < 0) {
        const alpha = Math.min(32, Math.round(Math.abs(change2) * 30 + 15));
        bg = `background: color-mix(in srgb, var(--ok, #10b981) ${alpha}%, transparent)`;
      } else if (change2 > 0) {
        const alpha = Math.min(32, Math.round(change2 * 30 + 15));
        bg = `background: color-mix(in srgb, var(--warn, #f59e0b) ${alpha}%, transparent)`;
      } else {
        bg = `background: color-mix(in srgb, var(--accent) 20%, transparent)`;
      }
      changeLabel = ` (${change2 > 0 ? "+" : ""}${change2.toFixed(1)})`;
    } else if (hasRecord) {
      const intensity = d.intensity !== null ? d.intensity : 0;
      bg = `background: color-mix(in srgb, var(--accent) ${Math.round(15 + intensity * 17)}%, transparent)`;
    }
    const entry = byDate.get(d.dt);
    const dayTags = entry && state.settings.tagColors ? tagsOf([entry.note, ...entry.tags || []].join(" ")) : [];
    if (entry && state.settings.presence) bg = "background:color-mix(in srgb,var(--accent) 24%,transparent)";
    if (dayTags.length) bg = `background:hsl(${Array.from(dayTags[0]).reduce((h, c) => (h * 31 + c.codePointAt(0)) % 360, 0)} 65% ${document.body.dataset.theme === "midnight" ? "23%" : "90%"})`;
    html += `<button type="button" data-day="${d.dt}" ${isToday ? 'aria-current="date"' : ""} ${d.dt > todayLocal() ? "disabled" : ""} class="calendar-cell${hasRecord ? " has-record" : ""}${isToday ? " today" : ""}" style="${bg}" title="${hasRecord ? `${d.wt}kg${changeLabel}` : ""}"${hasRecord ? ` aria-label="${d.day} ${d.wt}kg${changeLabel}"` : ` aria-label="${d.day} \xB7 ${d.dt} ${d.dt > todayLocal() ? "" : lang("\u8A18\u9332\u3092\u8FFD\u52A0", "Add record")}"`}>
      <span class="calendar-day">${d.day}${change2 > 0 ? "\u2191" : change2 < 0 ? "\u2193" : ""}</span>
      ${hasRecord ? `<span class="calendar-wt">${d.wt}</span>` : ""}
      ${state.settings.calendarFat && entry?.bf != null ? `<span class="calendar-wt">${entry.bf}%</span>` : ""}
      ${dayTags.length ? "#" + dayTags.length : ""}${entry?.note?.trim() ? "\u270E" : ""}${state.records[0]?.dt === d.dt ? "\u2605" : ""}
    </button>`;
  }
  html += `</div>`;
  html += `<div class="calendar-legend"><span class="cal-legend-item"><span class="cal-dot cal-dot-down"></span>${t("calendar.decreased")}</span><span class="cal-legend-item"><span class="cal-dot cal-dot-up"></span>${t("calendar.increased")}</span></div>`;
  html += `<div class="helper" style="margin-top:4px">${t("calendar.records").replace("{count}", data.recordCount)}</div>`;
  return html;
}
function renderStat(label, value) {
  return `<div class="stat-card"><div class="label">${label}</div><div class="value">${value}</div></div>`;
}
function renderOption(value, selectedValue, label) {
  return `<option value="${value}" ${String(value) === String(selectedValue) ? "selected" : ""}>${label}</option>`;
}
function renderTab(mode, label) {
  const isActive = activeEntryMode === mode;
  return `<button type="button" class="tab ${isActive ? "active" : ""}" data-mode="${mode}" role="tab" aria-selected="${isActive}" tabindex="${isActive ? "0" : "-1"}">${label}</button>`;
}
function renderRecord(record, prevRecord, badge) {
  const bmiText = state.settings.logOnly ? record.bmi ?? "\u2014" : record.bmi ? `${record.bmi.toFixed(1)} / ${t(getBMIStatus(record.bmi))}` : t("chart.none");
  let diffHtml = "";
  if (prevRecord) {
    const diff = Math.round((record.wt - prevRecord.wt) * 100) / 100;
    if (diff !== 0) {
      const cls = diff < 0 ? "negative" : "positive";
      diffHtml = `<span class="record-diff ${cls}">${signedWeight(diff)}</span>`;
    }
  }
  const badgeHtml = badge ? ` <span class="record-badge record-badge-${badge.type}" title="${badge.label}">${badge.icon}</span>` : "";
  return `
    <div data-origin="${escapeAttr(record.source || "manual")}" class="record-item${badge ? ` record-${badge.type}` : ""}">
      <div class="record-row">
        <div class="tag tag-${escapeAttr(record.source || "manual")}">${escapeAttr(t(`entry.source.${record.source || "manual"}`))}${badgeHtml}</div>
        <div>
          <div class="record-weight">${formatWeight(record.wt)} ${diffHtml}</div>
          ${prevRecord && (recordSearchQuery || recordDateFrom || recordDateTo) ? `<div class="helper">${lang("\u6BD4\u8F03\u5143", "Compared with")} ${prevRecord.dt} \xB7 ${prevRecord.wt}kg</div>` : ""}
          ${typeof record.editedAt === "string" ? `<div class="helper">${lang("\u7DE8\u96C6\u6E08\u307F", "Edited")} ${escapeAttr(record.editedAt.slice(0, 10))}</div>` : ""}
          <div class="helper">${displayDate(record.dt)} ${escapeAttr(record.measured)} ${escapeAttr(record.scale)}${record.imageName ? ` / ${escapeAttr(record.imageName)}` : ""}</div>
        </div>
        <div class="helper">${t("bmi.title")}: ${bmiText}${record.bf ? ` / ${t("bodyFat.label")}: ${Number(record.bf).toFixed(1)}%` : ""}</div>
        ${record.tags?.length ? `<div class="helper">${formatNote(record.tags.join(" "))}</div>` : ""}
        ${record.period ? `<div class="helper">${record.period === "pm" ? lang("\u591C", "PM") : lang("\u671D", "AM")}${record.alternate ? " \xB7 " + (record.period === "pm" ? lang("\u671D", "AM") : lang("\u591C", "PM")) + " " + Number(record.alternate.wt) + "kg" : ""}</div>` : ""}
        ${record.note ? `<div class="helper record-note">\u{1F4DD} ${record.note.length > 45 ? `<details><summary>${escapeAttr(Array.from(record.note).slice(0, 36).join(""))}\u2026</summary>${formatNote(record.note)}</details>` : formatNote(record.note)}</div>` : ""}
      </div>
      <div class="record-actions">
      <input type="checkbox" style="width:22px;height:22px" aria-label="${lang("\u9078\u629E", "Select")} ${record.dt}" data-choose="${record.dt}" ${chosenDays.has(record.dt) ? "checked" : ""}>
      <button type="button" class="chip" data-pair="${record.dt}">${lang("\u671D\u30FB\u591C", "AM / PM")}</button>
      <button type="button" class="chip" data-details="${record.dt}">${lang("\u8A73\u7D30", "Details")}</button>
      <button type="button" class="chip" aria-pressed="${!!record.pinned}" aria-label="${lang("\u30D4\u30F3\u7559\u3081", "Pin")}" data-pin="${record.dt}">${record.pinned ? "\u2605" : "\u2606"}</button>
      <button type="button" class="chip" data-edit-date="${escapeAttr(record.dt)}" aria-label="${t("records.edit")} ${escapeAttr(record.dt)}">${t("records.edit")}</button>
      <button type="button" class="record-delete" data-delete-date="${escapeAttr(record.dt)}" aria-label="${t("records.delete")} ${escapeAttr(record.dt)} ${record.wt.toFixed(1)}kg">${t("records.delete")}</button>
      </div>
    </div>
  `;
}
function renderSourceBreakdown() {
  const breakdown = calcSourceBreakdown(state.records);
  if (!breakdown) return "";
  const sourceIcons = { manual: "\u270F\uFE0F", voice: "\u{1F3A4}", photo: "\u{1F4F7}", quick: "\u26A1", import: "\u{1F4E5}" };
  const entries = Object.entries(breakdown).sort((a, b) => b[1] - a[1]);
  return `
    <div class="source-breakdown">
      <div class="helper">${t("source.breakdown")} \xB7 ${lang("\u5168\u671F\u9593\u30FB\u5168\u8A18\u9332", "All dates and records")}</div>
      <div class="source-breakdown-row">
        ${entries.map(([src, count]) => {
    const icon = sourceIcons[src] || "\u{1F4CA}";
    const pct2 = Math.round(count / state.records.length * 100);
    return `<span class="source-chip"><span class="source-icon">${icon}</span> ${escapeAttr(t("entry.source." + src))} <strong>${count}</strong> (${pct2}%)</span>`;
  }).join("")}
      </div>
    </div>
  `;
}
function renderWeekdayWeekend() {
  const wdwe = calcWeekdayVsWeekend(state.records);
  if (!wdwe) return "";
  const diffCls = wdwe.diff > 0 ? "positive" : wdwe.diff < 0 ? "negative" : "";
  return `
    <div class="wdwe-section">
      <div class="helper">${t("wdwe.title")}</div>
      <div class="wdwe-display">
        <div class="wdwe-col">
          <div class="wdwe-label">${t("wdwe.weekday")}</div>
          <div class="wdwe-value">${wdwe.weekdayAvg.toFixed(1)}kg</div>
          <div class="hint-small">${recordCount(wdwe.weekdayCount)}</div>
        </div>
        <div class="wdwe-vs">vs</div>
        <div class="wdwe-col">
          <div class="wdwe-label">${t("wdwe.weekend")}</div>
          <div class="wdwe-value">${wdwe.weekendAvg.toFixed(1)}kg</div>
          <div class="hint-small">${recordCount(wdwe.weekendCount)}</div>
        </div>
        <div class="wdwe-col">
          <div class="wdwe-label">${t("wdwe.diff")}</div>
          <div class="wdwe-value ${diffCls}">${wdwe.diff > 0 ? "+" : ""}${wdwe.diff.toFixed(1)}kg</div>
        </div>
      </div>
      <div class="helper hint-small" style="margin-top:4px;">${t("wdwe.heavier." + wdwe.heavier)}</div>
    </div>
  `;
}
function renderDataHealth() {
  const health = calcDataHealth(state.records);
  if (!health) return "";
  const level = health.score >= 80 ? "high" : health.score >= 50 ? "medium" : "low";
  const issueHtml = health.issues.length === 0 ? `<div class="helper hint-small" style="color:var(--ok,#10b981);font-weight:600;">${t("health.perfect")}</div>` : health.issues.slice(0, 3).map((issue) => {
    if (issue.type === "gap") return `<div class="health-issue">\u{1F4C5} ${t("health.gap").replace("{days}", issue.days).replace("{from}", issue.from).replace("{to}", issue.to)}</div>`;
    if (issue.type === "outlier") return `<div class="health-issue">\u{1F4CA} ${t("health.outlier").replace("{date}", issue.date).replace("{weight}", issue.weight).replace("{expected}", issue.expected)}</div>`;
    if (issue.type === "noBMI") return `<div class="health-issue">\u{1F4CF} ${t("health.noBMI")}</div>`;
    return "";
  }).join("");
  return `
    <div class="health-section">
      <div class="helper">${t("health.title")}</div>
      <div class="health-display">
        <div class="health-score ${level}" role="meter" aria-valuenow="${health.score}" aria-valuemin="0" aria-valuemax="100" aria-label="${t("health.title")}">${health.score}</div>
        <div class="health-details">
          <div class="helper hint-small">${t("health.score").replace("{score}", health.score)}</div>
          ${issueHtml}
        </div>
      </div>
    </div>
  `;
}
function renderWeightRange() {
  const range = calcWeightRangePosition(state.records);
  if (!range) return "";
  const zoneCls = range.zone === "low" ? "range-low" : range.zone === "high" ? "range-high" : "range-mid";
  return `
    <div class="range-section">
      <div class="helper">${t("range.title")}</div>
      <div class="range-bar-container">
        <div class="range-bar-track" role="meter" aria-valuenow="${range.position}" aria-valuemin="0" aria-valuemax="100" aria-label="${t("range.title")}">
          <div class="range-bar-fill" style="width:${range.position}%"></div>
          <div class="range-bar-marker" style="left:${range.position}%"></div>
        </div>
        <div class="range-labels">
          <span class="hint-small">${t("range.min").replace("{weight}", range.min.toFixed(1))}</span>
          <span class="hint-small">${t("range.max").replace("{weight}", range.max.toFixed(1))}</span>
        </div>
      </div>
      <div class="helper hint-small ${zoneCls}">${t("range.position").replace("{pct}", range.position)}</div>
      <div class="helper hint-small" style="margin-top:2px;">${t("range." + range.zone)}</div>
    </div>
  `;
}
function renderTagImpact() {
  const impact = calcTagImpact(state.records);
  if (!impact) return "";
  const rows = impact.map((item) => {
    const sign = item.avgChange > 0 ? "+" : "";
    const cls = item.avgChange > 0.05 ? "tag-gain" : item.avgChange < -0.05 ? "tag-loss" : "tag-neutral";
    return `
      <div class="tag-impact-row ${cls}">
        <span class="tag-impact-tag">#${t("note.tag." + item.tag)}</span>
        <span class="tag-impact-change">${sign}${item.avgChange.toFixed(2)}kg</span>
        <span class="hint-small">${t("tagImpact.count").replace("{count}", item.count)}</span>
      </div>`;
  }).join("");
  return `
    <div class="tag-impact-section">
      <div class="helper">${t("tagImpact.title")}</div>
      <div class="helper hint-small" style="margin-bottom:6px;">${t("tagImpact.hint")}</div>
      ${rows}
    </div>
  `;
}
function renderBestPeriod() {
  const best = calcBestPeriod(state.records);
  if (!best) return "";
  const renderRow = (key, data) => {
    if (!data || data.change >= 0) return "";
    return `
      <div class="best-period-row">
        <div class="best-period-label">${t("bestPeriod." + key)} \xB7 n=${data.count}</div>
        <div class="best-period-change">${t("bestPeriod.change").replace("{change}", data.change.toFixed(1))}</div>
        <div class="hint-small">${t("bestPeriod.range").replace("{from}", data.from).replace("{to}", data.to)}</div>
        <div class="hint-small">${t("bestPeriod.weight").replace("{start}", data.startWeight.toFixed(1)).replace("{end}", data.endWeight.toFixed(1))}</div>
      </div>`;
  };
  const weekRow = renderRow("week", best[7]);
  const monthRow = renderRow("month", best[30]);
  if (!weekRow && !monthRow) return "";
  return `
    <div class="best-period-section">
      <div class="helper">${t("bestPeriod.title")}</div>
      ${weekRow}${monthRow}
    </div>
  `;
}
function renderWeeklyFrequency() {
  const freq = calcWeeklyFrequency(state.records);
  if (!freq) return "";
  const hasPerfect = freq.buckets.some((b) => b.count >= 7);
  const bars = freq.buckets.map((b) => {
    const pct2 = Math.round(b.count / freq.maxCount * 100);
    return `<div class="freq-bar-col"><div class="freq-bar" style="height:${Math.max(pct2, 4)}%">${b.active ? b.count : "\u2014"}</div></div>`;
  }).join("");
  return `
    <div class="freq-section">
      <div class="helper">${t("freq.title")} \xB7 ${freq.buckets[0].startStr} \u2013 ${freq.buckets.at(-1).endStr}</div>
      <div class="freq-chart">${bars}</div>
      <div class="helper hint-small">${t("freq.avg").replace("{avg}", freq.avgPerWeek)} \xB7 ${t("freq.hint").replace("{weeks}", freq.activeWeeks)}</div>
      ${hasPerfect ? `<div class="helper hint-small" style="color:var(--ok,#10b981);font-weight:600;margin-top:2px;">${t("freq.perfect")}</div>` : ""}
    </div>
  `;
}
function renderWeightVelocity() {
  const vel = calcWeightVelocity(state.records);
  if (!vel) return "";
  const renderPeriod = (key, data) => {
    if (!data) return "";
    const status = data.dailyRate < -0.01 ? "losing" : data.dailyRate > 0.01 ? "gaining" : "stable";
    const statusCls = status === "losing" ? "vel-loss" : status === "gaining" ? "vel-gain" : "vel-stable";
    return `
      <div class="vel-period">
        <div class="vel-label">${t("velocity." + key)}</div>
        <div class="vel-rate ${statusCls}">${t("velocity.daily").replace("{rate}", (data.dailyRate > 0 ? "+" : "") + data.dailyRate.toFixed(2))}</div>
        <div class="hint-small">${t("velocity.projection").replace("{amount}", (data.monthlyProjection > 0 ? "+" : "") + data.monthlyProjection.toFixed(1))}</div>
        <div class="hint-small vel-status">${t("velocity." + status)}</div>
      </div>`;
  };
  return `
    <div class="vel-section">
      <div class="helper">${t("velocity.title")}</div>
      <div class="vel-display">
        ${renderPeriod("week", vel.week)}
        ${renderPeriod("month", vel.month)}
      </div>
    </div>
  `;
}
function renderWeightVariance() {
  const v = calcWeightVariance(state.records);
  if (!v) return "";
  const levelColor = v.level === "veryLow" || v.level === "low" ? "var(--ok, #10b981)" : v.level === "moderate" ? "var(--warn, #f59e0b)" : "var(--error, #ef4444)";
  return `
    <div class="variance-section">
      <div class="helper">${t("variance.title")}</div>
      <div class="variance-badge" style="color:${levelColor};font-weight:700;">${t("variance." + v.level)}</div>
      <div class="variance-stats">
        <span>${t("variance.cv").replace("{cv}", v.cv)}</span>
        <span>${t("variance.swing").replace("{swing}", v.maxSwing)}</span>
        <span>${t("variance.daily").replace("{avg}", v.avgDailySwing)}</span>
      </div>
      <div class="helper hint-small">${t("variance.hint").replace("{count}", v.count)}</div>
    </div>
  `;
}
function renderWeightPlateau() {
  const p = calcWeightPlateau(state.records);
  if (!p) return "";
  const statusColor = p.isPlateau ? "var(--warn, #f59e0b)" : "var(--ok, #10b981)";
  const statusIcon = p.isPlateau ? "\u23F8" : "\u{1F4C8}";
  return `
    <div class="plateau-section">
      <div class="helper">${t("plateau.title")} \xB7 ${state.records.at(-14).dt} \u2013 ${state.records.at(-1).dt}</div>
      <div class="plateau-status" style="color:${statusColor};font-weight:700;">
        ${statusIcon} ${p.isPlateau ? t("plateau.detected") : t("plateau.notDetected")}
      </div>
      <div class="plateau-stats">
        <span>${t("plateau.days").replace("{days}", p.days)}</span>
        <span>${t("plateau.range").replace("{range}", p.range)}</span>
        <span>${t("plateau.change").replace("{change}", p.recentChange)}</span>
      </div>
      ${p.previousRate !== null ? `<div class="plateau-prev">${t("plateau.prevRate").replace("{rate}", p.previousRate)}</div>` : ""}
      <div class="helper hint-small">${t("plateau.hint")}</div>
    </div>
  `;
}
function renderRecordGaps() {
  const g = calcRecordGaps(state.records);
  if (!g) return "";
  const gapsList = g.gaps.length ? g.gaps.map((gap) => `<div class="gaps-item">${t("gaps.period").replace("{from}", gap.from).replace("{to}", gap.to).replace("{days}", gap.days)}</div>`).join("") : `<div class="gaps-perfect">${t("gaps.perfect")}</div>`;
  return `
    <div class="gaps-section">
      <div class="helper">${t("gaps.title")}</div>
      <div class="gaps-summary">
        <span>${t("gaps.coverage").replace("{pct}", g.coverage)}</span>
        <span>${t("gaps.longest").replace("{days}", g.longestGap)}</span>
        <span>${t("gaps.total").replace("{count}", g.totalGaps)}</span>
      </div>
      <div class="gaps-list">${gapsList}</div>
      <div class="helper hint-small">${t("gaps.hint")}</div>
    </div>
  `;
}
function renderMomentumScore() {
  if (state.settings.goalMode === "maintain" || state.settings.quiet) return "";
  if (latestIsUnderweight()) return "";
  const m = calcMomentumScore(state.records, state.settings.goalWeight);
  if (!m) return "";
  const color = m.level === "great" ? "var(--ok, #10b981)" : m.level === "good" ? "var(--accent)" : m.level === "fair" ? "var(--warn, #f59e0b)" : "var(--error, #ef4444)";
  const pct2 = m.score;
  return `
    <div class="momentum-section">
      <div class="helper">${t("momentum.title")}</div><details><summary>${lang("\u70B9\u6570\u306E\u5185\u8A33", "Score details")}</summary>
      <p>${lang("\u57FA\u6E9650\u70B9\u3002\u76F4\u8FD17\u4EF6\u306E\u5909\u5316\u30017\u65E5\u9593\u306E\u8A18\u9332\u983B\u5EA6\u3001\u76F4\u8FD15\u4EF6\u306E\u3070\u3089\u3064\u304D\u3001\u76EE\u6A19\u3068\u306E\u5DEE\u3092\u5408\u8A08\u3057\u307E\u3059\u3002", "Base 50. Change over 7 readings, frequency over 7 days, variation over 5 readings and goal distance.")}</p>
      ${m.factors.map((k) => ({ trendGood: "+20", trendOk: "+10", trendBad: "\u221215", consistencyHigh: "+15", consistencyMed: "+5", consistencyLow: "\u221210", stable: "+10", volatile: "\u221210", nearGoal: "+5" })[k]).join(" \xB7 ")}</details>
      <div class="momentum-bar-track">
        <div class="momentum-bar-fill" style="width:${pct2}%;background:${color};"></div>
      </div>
      <div class="momentum-info">
        <span class="momentum-score" style="color:${color};font-weight:700;">${t("momentum.score").replace("{score}", m.score)}</span>
        <span class="momentum-label" style="color:${color};">${t("momentum." + m.level)}</span>
      </div>
      <div class="helper hint-small">${t("momentum.hint")}</div>
    </div>
  `;
}
function renderNextMilestones() {
  if (!state.settings.goalWeight || state.settings.goalWeight >= state.records.at(-1)?.wt) return "";
  if (latestIsUnderweight()) return "";
  const ms = calcNextMilestones(state.records, state.profile.heightCm);
  if (!ms) return "";
  const items = ms.map((m) => {
    const key = `milestone.next.${m.type}`;
    let text = t(key).replace("{target}", m.target).replace("{remaining}", m.remaining);
    if (m.bmiValue) text = text.replace("{bmi}", m.bmiValue);
    return `<div class="next-milestone-item">\u{1F3AF} ${text}</div>`;
  }).join("");
  return `
    <div class="next-milestone-section">
      <div class="helper">${t("milestone.next.title")}</div>
      ${items}
      <div class="helper hint-small">${t("milestone.next.hint")}</div>
    </div>
  `;
}
function renderSeasonality() {
  const s = calcSeasonality(state.records);
  if (!s) return "";
  const bars = s.monthAvgs.map((avg2, i) => {
    if (avg2 === null) return `<div class="season-bar-wrap"><div class="season-bar-label">${t("season.month." + (i + 1))}</div><div class="season-bar" style="height:0"></div></div>`;
    const diff = avg2 - s.overallAvg;
    const pct2 = Math.min(100, Math.max(5, 50 + diff * 10));
    const color = i === s.lightestMonth ? "var(--ok, #10b981)" : i === s.heaviestMonth ? "var(--warn, #f59e0b)" : "var(--accent)";
    return `<div class="season-bar-wrap"><div class="season-bar" style="height:${pct2}%;background:${color};" title="${avg2}kg"></div><div class="season-bar-label">${t("season.month." + (i + 1))}</div></div>`;
  }).join("");
  return `
    <div class="season-section">
      <div class="helper">${t("season.title")}</div>
      <div class="season-chart">${bars}</div>
      <div class="season-info">
        <div>${t("season.lightest").replace("{month}", s.lightestMonth + 1).replace("{avg}", s.monthAvgs[s.lightestMonth])}</div>
        <div>${t("season.heaviest").replace("{month}", s.heaviestMonth + 1).replace("{avg}", s.monthAvgs[s.heaviestMonth])}</div>
        <div>${t("season.range").replace("{range}", s.seasonalRange)}</div>
      </div>
      <div class="helper hint-small">${t("season.hint")}</div>
    </div>
  `;
}
function renderWeightDistribution() {
  const d = calcWeightDistribution(state.records);
  if (!d) return "";
  const bars = d.buckets.map((b, i) => {
    const pct2 = d.maxCount > 0 ? Math.round(b.count / d.maxCount * 100) : 0;
    const isCurrent = i === d.latestBucket;
    const isMode = i === d.modeBucket;
    const color = isCurrent ? "var(--accent)" : isMode ? "var(--ok, #10b981)" : "color-mix(in srgb, var(--accent) 40%, transparent)";
    return `<div class="dist-bar-wrap">
      ${isCurrent ? `<div class="dist-current-marker">${t("dist.current")}</div>` : ""}
      <div class="dist-bar" style="height:${Math.max(2, pct2)}%;background:${color};" title="${b.start}-${b.end}kg: ${b.count}"></div>
      <div class="dist-bar-label">${b.start}</div>
    </div>`;
  }).join("");
  return `
    <div class="dist-section">
      <div class="helper">${t("dist.title")}</div>
      <div class="dist-chart">${bars}</div>
      <div class="dist-info">${t("dist.mode").replace("{range}", d.modeRange).replace("{count}", d.buckets[d.modeBucket].count)}</div>
      <div class="helper hint-small">${t("dist.hint")}</div>
    </div>
  `;
}
function renderDayOfWeekChange() {
  const d = calcDayOfWeekChange(state.records);
  if (!d) return "";
  const dayKeys = [0, 1, 2, 3, 4, 5, 6];
  const maxAbs = Math.max(...d.avgs.filter((a) => a !== null).map((a) => Math.abs(a)), 0.1);
  const bars = dayKeys.map((i) => {
    const avg2 = d.avgs[i];
    if (avg2 === null) return `<div class="dow-change-col"><div class="dow-change-label">${t("day." + i)}</div></div>`;
    const pct2 = Math.round(Math.abs(avg2) / maxAbs * 50);
    const isGain = avg2 > 0.01;
    const isLoss = avg2 < -0.01;
    const color = isLoss ? "var(--ok, #10b981)" : isGain ? "var(--warn, #f59e0b)" : "var(--text)";
    const isBest = i === d.bestDay;
    const isWorst = i === d.worstDay;
    return `<div class="dow-change-col ${isBest ? "best" : ""} ${isWorst ? "worst" : ""}">
      <div class="dow-change-val" style="color:${color};">${avg2 > 0 ? "+" : ""}${avg2}</div>
      <div class="dow-change-bar-track"><div class="dow-change-bar" style="height:${pct2}%;background:${color};"></div></div>
      <div class="dow-change-label">${t("day." + i)}</div>
    </div>`;
  }).join("");
  return `
    <div class="dow-change-section">
      <div class="helper">${t("dowChange.title")}</div>
      <div class="dow-change-chart">${bars}</div>
      <div class="dow-change-info">
        ${d.bestDay !== null ? `<div>${t("dowChange.best").replace("{day}", t("day." + d.bestDay)).replace("{avg}", d.avgs[d.bestDay])}</div>` : ""}
        ${d.worstDay !== null ? `<div>${t("dowChange.worst").replace("{day}", t("day." + d.worstDay)).replace("{avg}", d.avgs[d.worstDay])}</div>` : ""}
      </div>
      <div class="helper hint-small">${t("dowChange.hint")}</div>
    </div>
  `;
}
function renderPersonalRecords() {
  const pr = calcPersonalRecords(state.records);
  if (!pr) return "";
  const items = [];
  items.push(`<div class="pr-item">\u{1F3C6} ${t("pr.allTimeLow").replace("{weight}", pr.allTimeLow).replace("{date}", pr.allTimeLowDate)}</div>`);
  if (pr.biggestDrop > 0) {
    items.push(`<div class="pr-item">\u2B07\uFE0F ${t("pr.biggestDrop").replace("{drop}", pr.biggestDrop).replace("{date}", pr.biggestDropDate)}</div>`);
  }
  if (pr.best7DayChange !== null) {
    items.push(`<div class="pr-item">\u{1F4C5} ${t("pr.best7").replace("{change}", pr.best7DayChange).replace("{from}", pr.best7DayFrom)}</div>`);
  }
  items.push(`<div class="pr-item">\u{1F4CA} ${t("pr.totalChange").replace("{change}", pr.totalChange > 0 ? "+" + pr.totalChange : pr.totalChange)}</div>`);
  items.push(`<div class="pr-item">\u{1F4DD} ${t("pr.totalRecords").replace("{count}", pr.totalRecords)}</div>`);
  return `
    <div class="pr-section">
      <div class="helper">${t("pr.title")}</div>
      ${items.join("")}
      <div class="helper hint-small">${t("pr.hint")}</div>
    </div>
  `;
}
function renderWeightRegression() {
  const reg = calcWeightRegression(state.records);
  if (!reg) return "";
  const dirColor = reg.direction === "losing" ? "var(--ok, #10b981)" : reg.direction === "gaining" ? "var(--warn, #f59e0b)" : "var(--text)";
  const fitColor = reg.fit === "strong" ? "var(--ok, #10b981)" : reg.fit === "moderate" ? "var(--warn, #f59e0b)" : "var(--text)";
  const r2Pct = Math.round(reg.r2 * 100);
  return `
    <div class="regression-section">
      <div class="helper">${t("regression.title")}</div>
      <div class="regression-main">
        <span class="regression-dir" style="color:${dirColor};font-weight:700;">${t("regression." + reg.direction)}</span>
        <span class="regression-rate">${t("regression.rate").replace("{rate}", reg.weeklyRate)}</span>
      </div>
      <div class="regression-r2">
        <div class="regression-r2-bar-track">
          <div class="regression-r2-bar-fill" style="width:${r2Pct}%;background:${fitColor};"></div>
        </div>
        <div class="regression-r2-info">
          <span>${t("regression.r2").replace("{r2}", reg.r2)}</span>
          <span style="color:${fitColor};">${t("regression." + reg.fit)}</span>
        </div>
      </div>
      <div class="helper hint-small">${t("regression.hint")}</div>
    </div>
  `;
}
function renderBMIHistory() {
  const bh = calcBMIHistory(state.records);
  if (!bh) return "";
  const zoneColors = { under: "#3b82f6", normal: "#10b981", over: "#f59e0b", obese: "#ef4444" };
  const zoneBar = ["under", "normal", "over", "obese"].filter((z) => bh.zones[z] > 0).map((z) => `<div class="bmi-hist-seg" style="width:${bh.zones[z]}%;background:${zoneColors[z]};" title="${t("bmi." + z)} ${bh.zones[z]}%"></div>`).join("");
  const changeStr = bh.change > 0 ? "+" + bh.change : String(bh.change);
  return `
    <div class="bmi-hist-section">
      <div class="helper">${t("bmiHist.title")}</div>
      <div class="bmi-hist-stats">
        <span>${t("bmiHist.first").replace("{bmi}", bh.first)}</span>
        <span>${t("bmiHist.latest").replace("{bmi}", bh.latest)}</span>
        <span>${t("bmiHist.change").replace("{change}", changeStr)}</span>
      </div>
      <div class="bmi-hist-bar">${zoneBar}</div>
      <div class="bmi-hist-detail">
        <span>${t("bmiHist.range").replace("{min}", bh.min).replace("{max}", bh.max)}</span>
        <span>${t("bmiHist.avg").replace("{avg}", bh.avg)}</span>
      </div>
      ${bh.improving ? `<div class="bmi-hist-improving">${t("bmiHist.improving")}</div>` : ""}
      ${renderBMINote()}
      <div class="helper hint-small">${t("bmiHist.hint")}</div>
    </div>
  `;
}
function renderWeightHeatmap() {
  const hm = calcWeightHeatmap(state.records, heatDate ? /* @__PURE__ */ new Date(heatDate + "T12:00:00") : /* @__PURE__ */ new Date());
  if (!hm) return "";
  const dayLabels = ["S", "M", "T", "W", "T", "F", "S"];
  const rows = dayLabels.map((label, dayIdx) => {
    const cells = hm.weeks.map((week) => {
      const day = week[dayIdx];
      if (day.isFuture) return `<div class="heatmap-cell" data-level="0"></div>`;
      const dir = day.direction || "";
      const title = day.weight != null ? `${day.date}: ${day.weight}kg${day.change != null ? ` (${day.change > 0 ? "+" : ""}${day.change}kg)` : ""}` : `${day.date}: ${t("heatmap.noData")}`;
      return `<div class="heatmap-cell ${dir}" data-level="${day.level}" title="${title}"></div>`;
    }).join("");
    return `<div class="heatmap-row"><span class="heatmap-label">${label}</span>${cells}</div>`;
  }).join("");
  return `
    <div class="heatmap-section"><label>${hm.weeks[0][0].date} \u2013 ${heatDate || todayLocal()}<input type="month" id="heat7" max="${todayLocal().slice(0, 7)}" value="${(heatDate || todayLocal()).slice(0, 7)}"></label>${cmd("todayHeat", "\u4ECA\u65E5\u306B\u623B\u308B", "Today")}
      <div class="helper">${t("heatmap.title")}</div>
      <div class="heatmap-grid">${rows}</div>
      <div class="heatmap-legend">
        <span class="heatmap-legend-text">${t("heatmap.low")}</span>
        <div class="heatmap-cell" data-level="1"></div>
        <div class="heatmap-cell" data-level="2"></div>
        <div class="heatmap-cell" data-level="3"></div>
        <div class="heatmap-cell" data-level="4"></div>
        <span class="heatmap-legend-text">${t("heatmap.high")}</span>
      </div>
      <div class="heatmap-legend" style="margin-top:2px;">
        <span class="heatmap-legend-text loss-text">${t("heatmap.loss")}</span>
        <span class="heatmap-legend-text gain-text">${t("heatmap.gain")}</span>
      </div>
      <div class="helper hint-small">${t("heatmap.hint").replace("{days}", hm.daysWithData)}</div>
    </div>
  `;
}
function renderStreakRewards() {
  const sr = calcStreakRewards(state.records);
  if (!sr || sr.streak < 1) return "";
  const icons = { starter: "\u{1F331}", beginner: "\u{1F33F}", steady: "\u{1F333}", committed: "\u{1F4AA}", dedicated: "\u{1F525}", expert: "\u2B50", master: "\u{1F451}", legend: "\u{1F3C6}" };
  const icon = icons[sr.level] || "\u{1F331}";
  const pct2 = sr.next ? Math.round(sr.streak / sr.next * 100) : 100;
  return `
    <div class="streak-reward-section">
      <div class="helper">${t("streakReward.title")}</div>
      <div class="streak-reward-main">
        <span class="streak-reward-icon">${icon}</span>
        <div class="streak-reward-info">
          <div class="streak-reward-badge">${t("streakReward." + sr.level)}</div>
          <div class="streak-reward-days">${t("streakReward.days").replace("{streak}", sr.streak)}</div>
        </div>
      </div>
      <div class="streak-reward-progress-track">
        <div class="streak-reward-progress-fill" style="width:${pct2}%"></div>
      </div>
      ${sr.next ? `<div class="streak-reward-next">${t("streakReward.next").replace("{next}", sr.next).replace("{remaining}", sr.nextRemaining)}</div>` : ""}
      <div class="helper hint-small">${t("streakReward.hint")}</div>
    </div>
  `;
}
function renderRecordingTime() {
  const timeStats = calcRecordingTimeStats(state.records);
  if (!timeStats) return "";
  const periods = ["morning", "afternoon", "evening", "night"];
  const icons = { morning: "\u{1F305}", afternoon: "\u2600\uFE0F", evening: "\u{1F306}", night: "\u{1F319}" };
  return `
    <div class="time-stats-section">
      <div class="helper">${t("timeStats.title")}</div>
      <div class="time-stats-bar">
        ${periods.filter((p) => timeStats[p].pct > 0).map((p) => `<div class="time-stats-segment time-${p}" style="width:${timeStats[p].pct}%" title="${t("timeStats." + p)}: ${timeStats[p].count} (${timeStats[p].pct}%)"></div>`).join("")}
      </div>
      <div class="time-stats-legend">
        ${periods.map((p) => `<span class="time-stats-item">${icons[p]} ${t("timeStats." + p)} ${timeStats[p].pct}%</span>`).join("")}
      </div>
      <div class="helper hint-small" style="margin-top:4px;">${t("timeStats.most").replace("{period}", t("timeStats." + timeStats.mostCommon))}</div>
    </div>
  `;
}
function renderStability() {
  const stability = calcWeightStability(state.records);
  if (!stability) return "";
  const level = stability.score >= 70 ? "high" : stability.score >= 40 ? "medium" : "low";
  return `
    <div class="stability-section">
      <div class="helper">${t("stability.title")}</div>
      <div class="stability-display">
        <div class="stability-score-ring ${level}">
          <span class="stability-score-value">${stability.score}</span>
        </div>
        <div class="stability-details">
          <div class="stability-label ${level}">${t("stability." + level)}</div>
          <div class="helper">${t("stability.stddev")}: ${stability.stdDev.toFixed(2)}kg</div>
          <div class="helper">${t("chart.avg")}: ${stability.avg.toFixed(1)}kg (${recordCount(stability.count)})</div>
        </div>
      </div>
    </div>
  `;
}
function renderConsistencyStreak() {
  const cs = calcConsistencyStreak(state.records);
  if (!cs || cs.streak < 2) return "";
  return `
    <div class="consistency-section">
      <div class="helper">${t("consistency.title")}</div>
      <div class="consistency-display">
        <span class="consistency-badge${cs.streak >= 5 ? " great" : ""}">${cs.streak >= 5 ? "\u{1F3AF}" : "\u{1F4CA}"} ${t("consistency.current").replace("{days}", cs.streak).replace("{tol}", cs.tolerance)}</span>
        ${cs.best > cs.streak ? `<span class="helper hint-small">${t("consistency.best").replace("{days}", cs.best)}</span>` : ""}
        ${cs.streak >= 5 ? `<span class="helper hint-small" style="color:var(--ok,#10b981);font-weight:600;">${t("consistency.great")}</span>` : ""}
      </div>
    </div>
  `;
}
function renderBMIDistribution() {
  const dist = calcBMIDistribution(state.records);
  if (!dist) return "";
  const zones = [
    { key: "under", color: "var(--accent-3, #3b82f6)" },
    { key: "normal", color: "var(--ok, #10b981)" },
    { key: "over", color: "var(--warn, #f59e0b)" },
    { key: "obese", color: "var(--error, #ef4444)" }
  ];
  const bars = zones.filter((z) => dist[z.key].pct > 0).map((z) => `<div class="bmi-dist-segment" style="width:${dist[z.key].pct}%;background:${z.color}" title="${t("bmiDist." + z.key)}: ${dist[z.key].count} (${dist[z.key].pct}%)"></div>`).join("");
  const legend = zones.map((z) => `<span class="bmi-dist-legend-item"><span class="bmi-dist-dot" style="background:${z.color}"></span>${t("bmiDist." + z.key)} ${dist[z.key].pct}%</span>`).join("");
  return `
    <div class="bmi-dist-section">
      <div class="helper">${t("bmiDist.title")}</div>
      <div class="bmi-dist-bar" role="img" aria-label="${zones.map((z) => `${t("bmiDist." + z.key)}: ${dist[z.key].pct}%`).join(", ")}">${bars}</div>
      <div class="bmi-dist-legend">${legend}</div>
      <div class="helper hint-small" style="margin-top:4px;">${t("bmiDist.total").replace("{count}", dist.total)}</div>
      ${renderBMINote()}
    </div>
  `;
}
function renderWeightPercentile() {
  const pctl = calcWeightPercentile(state.records);
  if (!pctl) return "";
  const level = "neutral";
  return `
    <div class="percentile-section">
      <div class="helper">${t("percentile.title")}</div>
      <div class="percentile-display">
        <div class="percentile-ring ${level}">
          <span class="percentile-value">${pctl.percentile}%</span>
        </div>
        <div class="percentile-details">
          <div class="percentile-label">${t("percentile.value").replace("{pct}", pctl.percentile)}</div>
          <div class="helper hint-small">${t("percentile.rank").replace("{rank}", pctl.rank).replace("{total}", pctl.total)}</div>
        </div>
      </div>
    </div>
  `;
}
function renderMovingAverages() {
  const ma = calcMovingAverages(state.records);
  if (!ma) return "";
  const signalCls = ma.signal === "below" ? "negative" : ma.signal === "above" ? "positive" : "";
  return `
    <div class="ma-section">
      <div class="helper">${t("ma.title")}</div>
      <div class="ma-display">
        <div class="ma-values">
          <span class="ma-value">${t("ma.short")}: <strong>${ma.shortAvg.toFixed(1)}kg</strong></span>
          <span class="ma-value">${t("ma.long")}: <strong>${ma.longAvg.toFixed(1)}kg</strong></span>
          <span class="ma-diff ${signalCls}">${ma.diff > 0 ? "+" : ""}${ma.diff.toFixed(2)}kg</span>
        </div>
        <div class="helper hint-small">${t("ma." + ma.signal)}</div>
        ${ma.crossing ? `<div class="ma-crossing">${t("ma." + ma.crossing)}</div>` : ""}
      </div>
    </div>
  `;
}
function renderBodyFatStats() {
  const bfStats = calcBodyFatStats(state.records);
  if (!bfStats) return "";
  const changeCls = bfStats.change < 0 ? "loss" : bfStats.change > 0 ? "gain" : "neutral";
  return `
    <div class="bodyfat-stats-section">
      <div class="helper">${t("bodyFat.stats")}</div>
      <div class="stat-grid">
        ${renderStat(t("bodyFat.latest"), `${bfStats.latest.toFixed(1)}%`)}
        ${renderStat(t("bodyFat.change"), `<span class="${changeCls}">${bfStats.change > 0 ? "+" : ""}${bfStats.change.toFixed(1)}%</span>`)}
        ${renderStat(t("bodyFat.min"), `${bfStats.min.toFixed(1)}%`)}
        ${renderStat(t("bodyFat.max"), `${bfStats.max.toFixed(1)}%`)}
      </div>
      <div class="helper hint-small" style="margin-top:4px;">${t("bodyFat.count").replace("{count}", bfStats.count)}</div>
    </div>
  `;
}
function renderDayOfWeekAvg() {
  const dowData = calcDayOfWeekAvg(state.records);
  if (!dowData) return "";
  return `
    <div class="dow-avg-section">
      <div class="helper">${t("dowAvg.title")}</div>
      <div class="dow-avg-row">
        ${dowData.avgs.map((avg2, i) => {
    if (avg2 === null) return "";
    const diff = Math.round((avg2 - dowData.overallAvg) * 10) / 10;
    const cls = diff < -0.1 ? "loss" : diff > 0.1 ? "gain" : "neutral";
    return `<div class="dow-avg-item" role="button" tabindex="0" data-dow7="${i}">
            <span class="dow-label">${t("day." + i)}</span>
            <span class="dow-value">${avg2.toFixed(1)}</span>
            <span class="dow-diff ${cls}">${diff > 0 ? "+" : ""}${diff.toFixed(1)}</span>
          </div>`;
  }).join("")}
      </div>
    </div>
  `;
}
function shareLines() {
  const goal = state.settings.logOnly ? 0 : Number(state.settings.goalWeight);
  const heightCm = state.profile?.heightCm || 0;
  const data = calcShareText(state.records, goal, heightCm);
  if (!data) return [];
  return [
    `${t("sht.current")}: ${data.currentWt}kg${daysBetween(state.records.at(-1).dt, todayLocal()) >= 7 ? " \xB7 " + state.records.at(-1).dt : ""}`,
    `${t("sht.change")}: ${data.sign}${data.change}kg (${data.days}${t("sht.days")})`,
    data.streak > 0 ? `${t("sht.streak")}: ${data.streak}${t("sht.days")}` : "",
    data.bmi ? `BMI: ${data.bmi}` : "",
    goal && goalRows().length ? `${t("sht.goal")}: ${calcGoalProgress(goalRows(), goal).percent}%` : "",
    goal && state.settings.goalMode ? { gain: lang("\u5897\u91CF", "Gain"), loss: lang("\u6E1B\u91CF", "Loss"), maintain: lang("\u7DAD\u6301", "Maintenance") }[state.settings.goalMode] : ""
  ].filter(Boolean);
}
function renderShareProgress() {
  const lines = shareLines();
  if (!lines.length) return "";
  return `
    <div class="sht-section">
      <div class="helper">${t("sht.title")}</div>
      <label class="toggle7"><input type="checkbox" id="relative7">${lang("\u5171\u6709\u6587\u3092\u5909\u5316\u91CF\u3068\u65E5\u6570\u3060\u3051\u306B\u3059\u308B\uFF08\u753B\u50CF\u306F\u5225\uFF09", "Share only change and days in text (images separate)")}</label>
      <details><summary>${lang("\u5171\u6709\u9805\u76EE\u3092\u9078\u629E", "Choose what to share")}</summary>
      ${lines.map((line) => `<label class="toggle7"><input type="checkbox" data-share-item checked value="${escapeAttr(line)}">${escapeAttr(line)}</label>`).join("")}</details>
      <div class="sht-preview" style="white-space:pre-line"></div>
      ${navigator.share ? cmd("shareText", "\u5171\u6709\u30B7\u30FC\u30C8\u3092\u958B\u304F", "Open share sheet") : ""}
      <button type="button" class="btn ghost sht-btn" data-action="copy-share">${t("sht.btn")}</button>
    </div>
  `;
}
function renderEntryCountByMonth() {
  const data = calcEntryCountByMonth(state.records);
  if (!data) return "";
  const bars = data.months.map((m) => {
    const pct2 = Math.round(m.count / data.maxCount * 100);
    const label = m.yearMonth.slice(5);
    return `<div class="ecm-col">
      <div class="ecm-bar-wrap"><div class="ecm-bar" style="height:${pct2}%"></div></div>
      <div class="ecm-count">${m.count}</div>
      <div class="ecm-label">${label}</div>
    </div>`;
  }).join("");
  return `
    <div class="ecm-section">
      <div class="helper">${t("ecm.title")}</div>
      <div class="ecm-chart">${bars}</div>
    </div>
  `;
}
function renderDailyFluctuation() {
  const data = calcDailyFluctuation(state.records);
  if (!data) return "";
  const barMax = data.maxFluctuation || 1;
  const bars = data.fluctuations.map((f) => {
    const pct2 = Math.round(f.change / barMax * 100);
    const color = f.change <= 0.3 ? "var(--accent)" : f.change <= 0.5 ? "var(--warning, orange)" : "var(--danger, #ef4444)";
    return `<div role="button" tabindex="0" data-fluctuation="${f.dt}" aria-label="${f.dt} \xB7 ${f.change} kg" class="dfl-bar" style="min-height:5px;height:${pct2}%;background:${color}" title="${f.dt}: ${f.change}kg"></div>`;
  }).join("");
  return `
    <div class="dfl-section">
      <div class="helper">${t("dfl.title")} \xB7 ${lang("\u7D71\u8A08\u306F\u5168\u671F\u9593\u3001\u68D2\u306F\u76F4\u8FD114\u7D44", "All-time stats \xB7 last 14 pairs shown")}</div>
      <div class="dfl-stats">
        <span>${t("dfl.avg")}: ${data.avgFluctuation}kg</span>
        <span>${t("dfl.max")}: ${data.maxFluctuation}kg</span>
        <span>${t("dfl.stable")}: ${data.stablePct}%</span>
      </div>
      <div class="dfl-chart">${bars}</div>
      <div class="helper" style="font-size:0.6rem;margin-top:4px">${t("dfl.hint")}</div>
    </div>
  `;
}
function renderGoalCountdown() {
  const goal = Number(state.settings.goalWeight);
  if (!goal || state.settings.goalMode === "maintain") return "";
  if (state.settings.goalMode === "maintain") return "";
  const data = calcGoalCountdown(goalRows(), goal);
  if (!data) return "";
  if (data.reached) {
    return `<div class="gcd-section"><div class="helper">${t("gcd.title")}</div><div class="gcd-reached">${t(latestIsUnderweight() ? "goal.reached" : "gcd.reached")}</div></div>`;
  }
  const arrow = data.direction === "lose" ? "\u2193" : "\u2191";
  let etaText;
  if (data.etaDays != null) {
    etaText = `${t("gcd.eta")}: ~${data.etaDays}${t("sht.days")}`;
  } else {
    etaText = t("gcd.notrend");
  }
  return `
    <div class="gcd-section">
      <div class="helper">${t("gcd.title")}</div>
      <div class="gcd-main">
        <span class="gcd-arrow">${arrow}</span>
        <span class="gcd-remaining">${t("gcd.remaining")} ${data.absRemaining}kg</span>
      </div>
      <div class="gcd-progress">
        <div class="gcd-bar" style="width:${data.pct}%"></div>
      </div>
      <div class="gcd-detail">
        <span>${data.latest}kg \u2192 ${data.goal}kg</span>
        <span>${etaText}</span>
      </div>
    </div>
  `;
}
function renderWeekOverWeek() {
  const data = calcWeekOverWeek(state.records);
  if (!data) return "";
  const sign = data.change > 0 ? "+" : "";
  const cls = data.direction === "down" ? "loss" : data.direction === "up" ? "gain" : "neutral";
  return `
    <div class="wow-section">
      <div class="helper">${t("wow.title")}</div>
      <div class="wow-grid">
        <div class="wow-col">
          <div class="wow-label">${data.lastMon} \u2013</div>
          <div class="wow-val">${data.lastWeekAvg}kg</div>
          <div class="wow-count">(${data.lastWeekCount})</div>
        </div>
        <div class="wow-arrow ${cls}">${sign}${data.change}kg</div>
        <div class="wow-col">
          <div class="wow-label">${data.thisMon} \u2013</div>
          <div class="wow-val">${data.thisWeekAvg}kg</div>
          <div class="wow-count">(${data.thisWeekCount})</div>
        </div>
      </div>
    </div>
  `;
}
function renderTrendSummary() {
  const data = calcTrendSummary(state.records);
  if (!data) return "";
  const status = data.status === "losing_fast" && latestIsUnderweight() ? "losing" : data.status;
  const icons = { losing_fast: "\u{1F4C9}", losing: "\u{1F4C9}", stable: "\u2696\uFE0F", gaining: "\u{1F4C8}", gaining_fast: "\u{1F4C8}", insufficient: "\u{1F4CA}" };
  const icon = icons[status] || "";
  const msg = t(`trs.${status}`);
  const detail = data.status !== "insufficient" ? `${t("trs.in")}${data.days}${t("trs.days")}: ${data.changeKg > 0 ? "+" : ""}${data.changeKg}kg` : "";
  return `
    <div class="trs-section">
      <div class="helper">${t("trs.title")}</div>
      <div class="trs-card trs-${status}">
        <span class="trs-icon">${icon}</span>
        <div class="trs-text">
          <div class="trs-msg">${msg}</div>
          ${detail ? `<div class="trs-detail">${detail}</div>` : ""}
        </div>
      </div>
    </div>
  `;
}
function renderTrackingAnniversary() {
  const data = calcTrackingAnniversary(state.records);
  if (!data || !data.milestone) return "";
  const badge = t(`tka.m${data.milestone}`);
  const nextText = data.nextMilestoneDays != null ? `${t("tka.next")} ${data.nextMilestoneDays}${lang("\u65E5", data.nextMilestoneDays === 1 ? " day" : " days")}` : "";
  return `
    <div class="tka-section">
      <div class="helper">${t("tka.title")}</div>
      <div class="tka-card">
        <div class="tka-days">${data.totalDays}${t("tka.days")}</div>
        <div class="tka-badge">${badge}</div>
        ${nextText ? `<div class="tka-next">${nextText}</div>` : ""}
      </div>
    </div>
  `;
}
function renderWeightConfidence() {
  const data = calcWeightConfidence(state.records);
  if (!data) return "";
  const f7 = data.forecasts[0];
  return `
    <div class="wcf-section">
      <div class="helper">${t("wcf.title")}</div>
      <div class="wcf-card">
        <div class="wcf-center">${data.latest}kg</div>
        <div class="wcf-range">${t("wcf.range")}: ${f7.low}kg ~ ${f7.high}kg</div>
        <div class="wcf-sd">${t("wcf.sd")}: \xB1${data.stdDev}kg</div>
      </div>
      <div class="helper" style="font-size:0.6rem;margin-top:4px">${t("wcf.hint")}</div>
    </div>
  `;
}
function renderMonthlyChange() {
  const data = calcMonthlyChange(state.records);
  if (!data) return "";
  const rows = data.months.map((m) => {
    const label = m.yearMonth.slice(5);
    if (m.change === null) return `<div class="mch-row"><span class="mch-label">${label}</span><span class="mch-val mch-na">${t("mch.nodata")}</span></div>`;
    const cls = m.change < 0 ? "loss" : m.change > 0 ? "gain" : "neutral";
    const sign = m.change > 0 ? "+" : "";
    return `<div class="mch-row"><span class="mch-label">${label}</span><span class="mch-val ${cls}">${sign}${m.change}kg</span></div>`;
  }).join("");
  return `
    <div class="mch-section">
      <div class="helper">${t("mch.title")}</div>
      <div class="mch-list">${rows}</div>
    </div>
  `;
}
function renderWeightSparkline() {
  const data = calcWeightSparkline(state.records);
  if (!data) return "";
  return `
    <div class="spk-section">
      <div class="helper">${t("spk.title")}</div>
      <div class="spk-line">${data.sparkline}</div>
      <div class="spk-range">${data.min}kg \u2014 ${data.max}kg</div>
    </div>
  `;
}
function renderDataCompleteness() {
  const data = calcDataCompleteness(state.records);
  if (!data) return "";
  const color = data.grade === "A" ? "var(--accent)" : data.grade === "B" ? "var(--accent)" : data.grade === "C" ? "var(--warning, orange)" : "var(--danger, #ef4444)";
  return `
    <div class="dcp-section">
      <div class="helper">${t("dcp.title")} \xB7 ${lang("\u6700\u7D42\u8A18\u9332\u65E5\u307E\u3067", "Through")} ${state.records.at(-1).dt}</div>
      <div class="dcp-card">
        <div class="dcp-grade" style="color:${color}">${data.grade}</div>
        <div class="dcp-info">
          <div class="dcp-pct">${data.pct}%</div>
          <div class="dcp-detail">${data.recordedDays}${t("dcp.of")}${data.totalDays}${t("dcp.days")}</div>
        </div>
        <div class="dcp-bar-wrap"><div class="dcp-bar" style="width:${data.pct}%;background:${color}"></div></div>
      </div>
    </div>
  `;
}
function renderPersonalBest() {
  const data = calcPersonalBest(state.records);
  if (!data) return "";
  return `
    <div class="pb-section">
      <div class="helper">${t("pb.title")}</div>
      <div class="pb-card">
        ${data.isNewLow && !latestIsUnderweight() ? `<div class="pb-new">${t("pb.newlow")}</div>` : ""}
        <div class="pb-row"><span>${t("pb.low")}</span><span class="pb-val">${data.allTimeLow}kg <span class="pb-dt">(${data.lowDt})</span></span></div>
        <div class="pb-row"><span>${t("pb.high")}</span><span class="pb-val">${data.allTimeHigh}kg</span></div>
        ${!data.isNewLow ? `<div class="pb-dist">${t("pb.from")}: +${data.distFromLow}kg</div>` : ""}
      </div>
    </div>
  `;
}
function readingLabels() {
  return {
    paired: lang("\u671D\u3068\u591C\u306E\u4E21\u65B9", "Both AM and PM"),
    amOnly: lang("\u671D\u306E\u307F", "AM only"),
    pmOnly: lang("\u591C\u306E\u307F", "PM only"),
    unassigned: lang("\u6642\u9593\u5E2F\u672A\u6307\u5B9A", "Unassigned")
  };
}
function historyFilters() {
  const f = extraFilters;
  const bounds = (key, label) => `<fieldset><legend>${label}</legend><div class="date-range-fields">
    ${["Min", "Max"].map((suffix, i) => `<label>${i ? lang("\u4E0A\u9650", "Max") : lang("\u4E0B\u9650", "Min")}
    <input type="number" inputmode="decimal" step="any" data-filter="${key + suffix}" value="${escapeAttr(f[key + suffix] || "")}" ${key === "b" && f.emptyFat ? "disabled" : ""}></label>`).join("")}
    </div></fieldset>`;
  return `<details id="advanced" ${Object.keys(f).length > 1 || f.sources.length ? "open" : ""}>
    <summary>${lang("\u8A73\u7D30\u6761\u4EF6\u3068\u4E26\u3079\u66FF\u3048", "Filters and sorting")}</summary>
    <label>${lang("\u671D\u30FB\u591C\u306E\u8A18\u9332", "AM / PM readings")}
      <select data-filter="readings">
        ${renderOption("", f.readings || "", lang("\u3059\u3079\u3066", "All"))}
        ${Object.entries(readingLabels()).map(([key, label]) => renderOption(key, f.readings, label)).join("")}
      </select>
    </label>
    <label>${lang("\u958B\u59CB\u6708\u304B\u30891\u5E74\u9593", "One year from")}<input type="month" id="yearFrom"></label>
    ${cmd("tagNotes", "\u6307\u5B9A\u30BF\u30B0\u306E\u30E1\u30E2\u3060\u3051\u51FA\u529B", "Export tagged notes only")}
    <label>${lang("\u4F53\u91CD\u8A08", "Scale")}<select data-filter="scale">${scaleOptions(f.scale, true)}</select></label>
    <label>${lang("\u6E2C\u5B9A\u6642\u523B", "Measurement hour")}<select data-filter="hour">${renderOption("", f.hour ?? "", "\u2014")}${Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0")).map((h) => renderOption(h, f.hour, h + ":00")).join("")}</select></label>
    ${tagOptions().map(({ key, label }) => `<button type="button" class="chip" data-tag-filter="${escapeAttr(key)}">${escapeAttr(label)}</button>`).join("")}
    ${bounds("bmi", "BMI")}
    <label>${lang("\u524D\u56DE\u3068\u306E\u5DEE\u306E\u7D76\u5BFE\u5024\uFF08kg\u4EE5\u4E0A\uFF09", "Minimum absolute change (kg)")}<input type="number" min="0" step="any" data-filter="delta" value="${escapeAttr(f.delta)}"></label>
    <label>${lang("\u66DC\u65E5", "Weekday")}<select data-filter="weekday">${renderOption("", f.weekday ?? "", lang("\u3059\u3079\u3066", "All"))}${Array.from({ length: 7 }, (_, i) => renderOption(i, f.weekday ?? "", t("day." + i))).join("")}</select></label>
    <label>${lang("\u30BF\u30B0\uFF08\u7A7A\u767D\u533A\u5207\u308A\uFF09", "Tags separated by spaces")}<input data-filter="tagQuery" value="${escapeAttr(f.tagQuery)}"></label>
    ${[["anyTag", "\u3044\u305A\u308C\u304B\u306B\u4E00\u81F4", "Any tag"], ["noTags", "\u30BF\u30B0\u306A\u3057", "No tags"], ["pinned", "\u30D4\u30F3\u7559\u3081\u306E\u307F", "Pinned"]].map(([k, j, e]) => `<label class="toggle7"><input type="checkbox" data-filter="${k}" ${f[k] ? "checked" : ""}>${lang(j, e)}</label>`).join("")}
    ${bounds("w", lang("\u4F53\u91CD", "Weight") + " (kg)")}${bounds("b", lang("\u4F53\u8102\u80AA\u7387", "Body fat") + " (%)")}
    <label class="replace-option"><input type="checkbox" data-filter="emptyFat" ${f.emptyFat ? "checked" : ""}>${lang("\u4F53\u8102\u80AA\u7387\u304C\u7A7A\u6B04\u306E\u307F", "Missing body fat only")}</label>
    <fieldset><legend>${lang("\u5165\u529B\u65B9\u6CD5\uFF08\u8907\u6570\u53EF\uFF09", "Sources")}</legend>
    ${["manual", "quick", "voice", "photo", "import"].map((k) => `<label class="replace-option"><input type="checkbox" data-source-choice="${k}" ${f.sources.includes(k) ? "checked" : ""}>${t("entry.source." + k)}</label>`).join("")}</fieldset>
    <label>${lang("\u30E1\u30E2", "Notes")}<select data-filter="note">${["", "yes", "no"].map((k, i) => renderOption(k, f.note || "", lang(["\u3059\u3079\u3066", "\u3042\u308A", "\u306A\u3057"][i], ["All", "With notes", "Without notes"][i]))).join("")}</select></label>
    <label>${lang("\u4E26\u3079\u66FF\u3048", "Sort")}<select data-filter="sort">${["", "old", "light", "heavy"].map((k, i) => renderOption(k, f.sort || "", lang(["\u65B0\u3057\u3044\u9806", "\u53E4\u3044\u9806", "\u8EFD\u3044\u9806", "\u91CD\u3044\u9806"][i], ["Newest", "Oldest", "Lightest", "Heaviest"][i]))).join("")}</select></label>
  </details>`;
}
function matchingRecords() {
  const matches = filterRecords(state.records, recordSearchQuery, (key) => String(t("entry.source." + key)));
  return refine(selectHistory(recordDateFrom || recordDateTo ? filterRecordsByDateRange(matches, recordDateFrom, recordDateTo) : matches, extraFilters), extraFilters, state.records);
}
function updateRecordList() {
  const list = app.querySelector(".record-list");
  if (!list) return;
  const filtered = matchingRecords();
  app.querySelector("#exportCount").textContent = t("export.count").replace("{count}", filtered.length);
  app.querySelectorAll('.export-grid [data-action^="export-"]').forEach((button) => {
    button.disabled = !filtered.length;
  });
  const hasFilter = Boolean(recordSearchQuery.trim() || recordDateFrom || recordDateTo || extraFilters.sources.length || Object.entries(extraFilters).some(([k, v]) => k !== "sources" && v));
  const toggle = app.querySelector('[data-action="toggle-records"]');
  if (toggle) toggle.style.display = hasFilter ? "none" : "";
  const count = t(hasFilter ? "records.searchResult" : "records.total").replace("{count}", filtered.length) + (hasFilter ? " / " + recordCount(state.records.length) + lang("\uFF08\u9664\u5916 ", " (excluded ") + (state.records.length - filtered.length) + ")" : "");
  const average2 = filtered.length ? filtered.reduce((sum, r) => sum + r.wt, 0) / filtered.length : null;
  app.querySelector("#recordSummary").textContent = (average2 === null ? count : count + " \xB7 " + t("chart.avg") + " " + formatWeight(average2)) + extraFilters.sources.map((k) => " \xB7 " + t("entry.source." + k)).join("");
  if (extraFilters.readings) app.querySelector("#recordSummary").textContent += " \xB7 " + readingLabels()[extraFilters.readings];
  app.querySelector("#matchPlot").innerHTML = filtered.length > 1 && hasFilter ? miniLine(filtered, "wt", lang("\u691C\u7D22\u7D50\u679C", "Matches") + " kg") : "";
  if (filtered.length > 1 && hasFilter) app.querySelector("#recordSummary").textContent += " \xB7 " + filtered[0].dt + " \u2192 " + filtered.at(-1).dt + " " + signedWeight(filtered.at(-1).wt - filtered[0].wt);
  if (!filtered.length) {
    list.innerHTML = `<div class="empty-state">${t(state.records.length ? "records.noMatch" : "records.empty")} ${hasFilter ? lang("\u671F\u9593\u3092\u5E83\u3052\u308B\u304B\u6761\u4EF6\u3092\u89E3\u9664\u3057\u3066\u304F\u3060\u3055\u3044\u3002", "Widen the dates or clear filters.") : ""}${state.records.length ? "" : ` <button type="button" class="btn secondary" data-action="goto-input">${t("empty.cta")}</button>`}</div>`;
    list.querySelector('[data-action="goto-input"]')?.addEventListener("click", () => {
      activeTab = "input";
      render();
    });
    return;
  }
  const size = showAllRecords || hasFilter ? 50 : 5;
  pageIndex = Math.min(pageIndex, Math.floor((filtered.length - 1) / size));
  const displayed = historyPage(filtered, pageIndex, size, extraFilters.sort);
  if (extraFilters.hour || extraFilters.scale || extraFilters.tagQuery) {
    const rank = /* @__PURE__ */ new Map();
    [...filtered].sort((a, b) => a.wt - b.wt).forEach((r, i) => {
      if (!rank.has(r.wt)) rank.set(r.wt, i + 1);
    });
    app.querySelector("#matchPlot").insertAdjacentHTML("beforeend", `<details><summary>${lang("\u6761\u4EF6\u5185\u3067\u8EFD\u3044\u9806\uFF08\u3053\u306E\u30DA\u30FC\u30B8\uFF09", "Ranks by weight, ascending (this page)")}</summary>${displayed.map((r) => `<p>${r.dt} \xB7 ${rank.get(r.wt)} / ${filtered.length}</p>`).join("")}</details>`);
  }
  if (indexed?.rows !== state.records) indexed = indexHistory(state.records);
  const { low, high, positions } = indexed;
  const renderRow = (record) => {
    const idx = positions.get(record) ?? -1;
    const prevRecord = idx > 0 ? state.records[idx - 1] : null;
    let badge = null;
    if (state.records.length >= 3 && low !== high && record.wt === low) badge = { type: "best", icon: "\u2193", label: lang("\u6700\u5C0F\u5024", "Minimum") };
    else if (state.records.length >= 3 && low !== high && record.wt === high) badge = { type: "highest", icon: "\u{1F4CD}", label: t("records.highest") };
    return renderRecord(record, prevRecord, badge);
  };
  list.innerHTML = state.settings.weekGroups ? [...groups(displayed, (r) => monday(r.dt))].map(([day, items]) => `<details><summary>${day} \xB7 ${recordCount(items.length)} \xB7 ${avg(items.map((r) => r.wt))}kg</summary>${items.map(renderRow).join("")}</details>`).join("") : displayed.map(renderRow).join("");
  if (size === 50 && filtered.length > size) {
    const pages = Math.ceil(filtered.length / size);
    list.insertAdjacentHTML("beforeend", `<div class="row"><button class="btn secondary" data-page="-1" ${pageIndex ? "" : "disabled"}>${lang("\u524D\u3078", "Previous")}</button>
      <span>${pageIndex + 1} / ${pages}</span><button class="btn secondary" data-page="1" ${pageIndex + 1 < pages ? "" : "disabled"}>${lang("\u6B21\u3078", "Next")}</button></div>`);
    list.querySelectorAll("[data-page]").forEach((button) => button.onclick = () => {
      pageIndex += Number(button.dataset.page);
      updateRecordList();
      list.scrollIntoView({ block: "start" });
    });
  }
}
function renderPickerIntOptions(selected) {
  let html = "";
  for (let i = 20; i <= 300; i++) {
    html += `<option value="${i}" ${i === selected ? "selected" : ""}>${i}</option>`;
  }
  return html;
}
function renderPickerDecOptions(selected) {
  let html = "";
  for (let i = 0; i <= 9; i++) {
    html += `<option value="${i}" ${i === selected ? "selected" : ""}>${i}</option>`;
  }
  return html;
}
function bindEvents() {
  const jump = (ym) => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym)) return;
    if (ym > todayLocal().slice(0, 7)) return render();
    calendarYear = Number(ym.slice(0, 4));
    calendarMonth = Number(ym.slice(5)) - 1;
    render();
  };
  const grid = app.querySelector(".calendar-grid");
  if (grid) {
    let start;
    grid.ontouchstart = (e) => {
      start = e.touches.length === 1 ? e.touches[0] : null;
    };
    grid.ontouchend = (e) => {
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start.clientX, dy = e.changedTouches[0].clientY - start.clientY;
      if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) {
        e.preventDefault();
        app.querySelector(dx > 0 ? '[data-action="cal-prev"]' : '[data-action="cal-next"]').click();
      }
      start = null;
    };
    app.querySelector("#monthList").onchange = (e) => jump(e.target.value);
  }
  app.querySelector("#jumpMonth")?.addEventListener("change", (e) => jump(e.target.value));
  app.querySelector('[data-action="oldest"]')?.addEventListener("click", () => jump(state.records[0].dt.slice(0, 7)));
  app.querySelector('[data-action="month-records"]')?.addEventListener("click", () => {
    const ym = app.querySelector("#jumpMonth").value;
    recordSearchQuery = "";
    extraFilters = { sources: [] };
    recordDateFrom = ym + "-01";
    recordDateTo = ym + "-" + new Date(calendarYear, calendarMonth + 1, 0).getDate();
    activeTab = "records";
    pageIndex = 0;
    render();
  });
  app.querySelectorAll("[data-missing]").forEach((b) => b.onclick = () => app.querySelector(`[data-day="${b.dataset.missing}"]`)?.click());
  app.querySelectorAll("[data-offset]").forEach((b) => b.onclick = () => {
    const dt = new Date(Date.parse(state.form.date || todayLocal()) + Number(b.dataset.offset) * 864e5).toISOString().slice(0, 10);
    if (!isValidISODate(dt) || dt > todayLocal()) return;
    explicitDate = dt !== todayLocal();
    state.form.date = dt;
    render();
  });
  app.querySelector('[data-action="clear-entry"]')?.addEventListener("click", () => {
    if (!window.confirm(lang("\u672A\u4FDD\u5B58\u306E\u5165\u529B\u3092\u30AF\u30EA\u30A2\u3057\u307E\u3059\u304B\uFF1F", "Clear the unsaved form?"))) return;
    stopCapture();
    weightSource = activeEntryMode = "manual";
    explicitDate = false;
    state.form = { ...pickerValue(65), weight: "", bodyFat: "", note: "", date: todayLocal(), imageName: "" };
    quickWeight = state.records.at(-1)?.wt ?? 65;
    render();
  });
  app.querySelector('[data-action="copy-last"]')?.addEventListener("click", () => {
    const last = state.records.at(-1);
    openSheet(
      last.dt,
      [["wt", t("entry.weight"), last.wt], ["bf", t("bodyFat.label"), last.bf], ["note", t("entry.note"), last.note]].filter(([, , v]) => v !== null && v !== void 0 && v !== "").map(([k, label, v]) => `<label class="replace-option"><input type="checkbox" name="${k}" ${k === "wt" ? "checked" : ""}>${label} \xB7 ${escapeAttr(v)}</label>`).join(""),
      lang("\u4ECA\u65E5\u306E\u4E0B\u66F8\u304D\u306B\u53CD\u6620", "Copy to today"),
      (fields) => {
        stopCapture();
        explicitDate = false;
        weightSource = activeEntryMode = "manual";
        state.form.date = todayLocal();
        if (fields.has("wt")) Object.assign(state.form, pickerValue(last.wt), { weight: String(last.wt) });
        if (fields.has("bf")) state.form.bodyFat = String(last.bf);
        if (fields.has("note")) state.form.note = last.note;
        render();
      }
    );
  });
  const direct = app.querySelector("#numberWeight");
  if (direct) {
    direct.oninput = (event) => {
      if (event.isComposing) return;
      state.form.weight = direct.value;
      weightSource = "manual";
      voiceTranscript = "";
      const weight = validateWeight(direct.value);
      if (weight.valid) {
        Object.assign(state.form, pickerValue(weight.weight), { weight: direct.value });
        app.querySelector("#pickerInt").value = state.form.pickerInt;
        app.querySelector("#pickerDec").value = state.form.pickerDec;
      }
      refreshWeight();
    };
    direct.oncompositionend = direct.oninput;
    direct.onkeydown = (event) => {
      if (event.key === "Enter" && !event.isComposing) saveRecordFromPicker();
    };
    refreshWeight();
  }
  app.querySelector("#skipRecorded")?.addEventListener("change", (e) => {
    reminderDraft.skipRecorded = e.target.checked;
  });
  app.querySelector('[data-action="reset-all"]')?.addEventListener("click", () => resetData(true));
  app.querySelector(".calendar-grid, #weekCalendar7")?.addEventListener("click", (event) => {
    const date = event.target.closest("[data-day]")?.dataset.day;
    if (!date || date > todayLocal()) return;
    if (state.records.some((r) => r.dt === date)) return editRecord(date);
    state.form.date = date;
    explicitDate = date !== todayLocal();
    activeTab = "input";
    activeEntryMode = weightSource = "manual";
    render();
    window.scrollTo(0, 0);
  });
  app.querySelector('[data-action="dismiss"]')?.addEventListener("click", () => {
    statusMessage = "";
    document.getElementById("feedback")?.remove();
  });
  app.querySelectorAll("[data-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!lastUndoState) statusMessage = "";
      if (activeTab === "input" && button.dataset.tab !== "input") stopCapture();
      simpleRevealed = false;
      activeTab = button.dataset.tab;
      render();
      window.scrollTo(0, 0);
    });
  });
  app.querySelectorAll("[data-mode]").forEach((button, index, buttons) => {
    button.addEventListener("keydown", (event) => {
      const keys = {
        ArrowLeft: (index + buttons.length - 1) % buttons.length,
        ArrowRight: (index + 1) % buttons.length,
        Home: 0,
        End: buttons.length - 1
      };
      if (!Object.prototype.hasOwnProperty.call(keys, event.key)) return;
      event.preventDefault();
      const next = buttons[keys[event.key]];
      next.click();
      app.querySelector(`[data-mode="${next.dataset.mode}"]`)?.focus();
    });
    button.addEventListener("click", () => {
      if (button.dataset.mode !== activeEntryMode) stopCapture();
      activeEntryMode = button.dataset.mode;
      render();
    });
  });
  app.querySelector('[data-action="enter-sample"]')?.addEventListener("click", enterSampleMode);
  app.querySelector('[data-action="exit-sample"]')?.addEventListener("click", exitSampleMode);
  app.querySelector('[data-action="goto-input"]')?.addEventListener("click", () => {
    activeTab = "input";
    render();
  });
  app.querySelector('[data-action="goto-weekly"]')?.addEventListener("click", () => {
    activeTab = "graph";
    render();
    window.scrollTo(0, 0);
  });
  app.querySelector('[data-action="save-profile"]')?.addEventListener("click", saveProfile);
  app.querySelector('[data-action="save-settings"]')?.addEventListener("click", saveSettings);
  app.querySelector('[data-action="save-record"]')?.addEventListener("click", saveRecordFromPicker);
  app.querySelector('[data-action="export-data"]')?.addEventListener("click", exportData);
  app.querySelector('[data-action="reset-data"]')?.addEventListener("click", resetData);
  app.querySelector('[data-action="pick-native-photo"]')?.addEventListener("click", () => pickNativePhoto(CameraSource.Photos));
  app.querySelector('[data-action="take-photo"]')?.addEventListener("click", () => pickNativePhoto(CameraSource.Camera));
  app.querySelector('[data-action="toggle-voice"]')?.addEventListener("click", toggleVoiceInput);
  app.querySelector('[data-action="voice-confirm"]')?.addEventListener("click", () => {
    if (voiceCandidate !== null) saveRecordWithWeight(voiceCandidate, "voice");
  });
  app.querySelector('[data-action="voice-fix"]')?.addEventListener("click", () => {
    const weight = voiceCandidate;
    stopVoice();
    activeEntryMode = "manual";
    voiceTranscript = "";
    voiceChoices = [];
    voiceCandidate = null;
    useWeight(weight);
    weightSource = "voice";
  });
  app.querySelector("#photoInput")?.addEventListener("change", handlePhotoSelection);
  app.querySelector("#importInput")?.addEventListener("change", (event) => readImport(event, false));
  app.querySelector('[data-action="quick-save"]')?.addEventListener("click", quickSaveRecord);
  app.querySelector('[data-action="toggle-records"]')?.addEventListener("click", () => {
    showAllRecords = !showAllRecords;
    pageIndex = 0;
    const toggle = app.querySelector('[data-action="toggle-records"]');
    toggle.textContent = t(showAllRecords ? "records.showLess" : "records.showAll");
    toggle.setAttribute("aria-expanded", String(showAllRecords));
    updateRecordList();
  });
  app.querySelector('[data-action="toggle-monthly"]')?.addEventListener("click", () => {
    showMonthlyStats = !showMonthlyStats;
    render();
  });
  app.querySelector('[data-action="toggle-analytics"]')?.addEventListener("click", () => {
    showAdvancedAnalytics = !showAdvancedAnalytics;
    render();
  });
  app.querySelector('[data-action="copy-share"]')?.addEventListener("click", () => {
    const txt = app.querySelector(".sht-preview").textContent;
    const fallback = () => openSheet(
      lang("\u624B\u52D5\u3067\u30B3\u30D4\u30FC", "Copy manually"),
      `<textarea readonly rows="6">${escapeAttr(txt)}</textarea>`,
      lang("\u9589\u3058\u308B", "Close"),
      () => {
      }
    );
    if (!navigator.clipboard?.writeText) return fallback();
    navigator.clipboard.writeText(txt).then(() => setStatus(t("sht.copied"))).catch(fallback);
  });
  app.querySelector("#recordSearch")?.addEventListener("input", (e) => {
    if (e.isComposing) return;
    recordSearchQuery = e.target.value;
    pageIndex = 0;
    updateRecordList();
  });
  app.querySelector("#recordSearch")?.addEventListener("compositionend", (e) => {
    recordSearchQuery = e.target.value;
    pageIndex = 0;
    updateRecordList();
  });
  app.querySelector("#advanced")?.addEventListener("input", ({ target }) => {
    const key = target.dataset.filter;
    if (key) extraFilters[key] = target.type === "checkbox" ? target.checked : target.value;
    else extraFilters.sources = Array.from(app.querySelectorAll("[data-source-choice]:checked"), (el) => el.dataset.sourceChoice);
    if (key === "emptyFat") app.querySelectorAll('[data-filter="bMin"],[data-filter="bMax"]').forEach((el) => el.disabled = extraFilters.emptyFat);
    pageIndex = 0;
    updateRecordList();
  });
  function applyRange(from, to) {
    pageIndex = 0;
    recordDateFrom = from;
    recordDateTo = to;
    app.querySelector("#dateRangeFrom").value = from;
    app.querySelector("#dateRangeTo").value = to;
    clearTimeout(rangeTimer);
    rangeTimer = setTimeout(updateRecordList, 140);
  }
  app.querySelector("#dateRangeFrom")?.addEventListener("change", ({ target: { value } }) => {
    if (recordDateTo && value > recordDateTo && !window.confirm(lang("\u7D42\u4E86\u65E5\u3082\u5909\u66F4\u3057\u307E\u3059\u304B\uFF1F", "Move the end date too?") + " " + value))
      return applyRange(recordDateFrom, recordDateTo);
    applyRange(value, recordDateTo && value > recordDateTo ? value : recordDateTo);
  });
  app.querySelector("#dateRangeTo")?.addEventListener("change", ({ target: { value } }) => {
    if (value && value < recordDateFrom && !window.confirm(lang("\u958B\u59CB\u65E5\u3082\u5909\u66F4\u3057\u307E\u3059\u304B\uFF1F", "Move the start date too?") + " " + value))
      return applyRange(recordDateFrom, recordDateTo);
    applyRange(value && value < recordDateFrom ? value : recordDateFrom, value);
  });
  app.querySelectorAll("[data-days]").forEach((button) => {
    button.addEventListener("click", () => {
      const { from, to } = recentRange(todayLocal(), Number(button.dataset.days));
      applyRange(from, to);
    });
  });
  app.querySelector('[data-action="reset-filters"]')?.addEventListener("click", () => {
    recordSearchQuery = "";
    extraFilters = { sources: [] };
    recordDateFrom = recordDateTo = "";
    pageIndex = 0;
    render();
  });
  app.querySelectorAll('[data-action="export-excel"]').forEach((b) => b.addEventListener("click", exportExcel));
  app.querySelectorAll('[data-action="export-csv"]').forEach((b) => b.addEventListener("click", exportCSV));
  app.querySelectorAll('[data-action="export-text"]').forEach((b) => b.addEventListener("click", exportText));
  app.querySelector('[data-action="import-csv"]')?.addEventListener("click", () => {
    document.getElementById("csvImportInput")?.click();
  });
  document.getElementById("csvImportInput")?.addEventListener("change", (event) => readImport(event, true));
  app.querySelector('[data-action="save-goal"]')?.addEventListener("click", saveGoal);
  app.querySelector('[data-action="save-reminder"]')?.addEventListener("click", saveReminder);
  if (savingReminder) app.querySelectorAll('#skipRecorded,#reminderEnabled,#reminderTime,[data-action="save-reminder"]').forEach((field) => field.disabled = true);
  app.querySelector('[data-action="undo"]')?.addEventListener("click", undoLastSave);
  app.querySelector('[data-action="detach-photo"]')?.addEventListener("click", () => {
    clearPhoto();
    activeEntryMode = "manual";
    render();
  });
  app.querySelector('[data-action="zoom-photo"]')?.addEventListener("click", handlePhotoZoom);
  app.querySelector('[data-action="cal-prev"]')?.addEventListener("click", () => {
    calendarMonth--;
    if (calendarMonth < 0) {
      calendarMonth = 11;
      calendarYear--;
    }
    render();
  });
  app.querySelector('[data-action="cal-next"]')?.addEventListener("click", () => {
    calendarMonth++;
    if (calendarMonth > 11) {
      calendarMonth = 0;
      calendarYear++;
    }
    render();
  });
  app.querySelector('[data-action="cal-today"]')?.addEventListener("click", () => {
    const now = /* @__PURE__ */ new Date();
    calendarYear = now.getFullYear();
    calendarMonth = now.getMonth();
    render();
  });
  app.querySelectorAll("[data-summary]").forEach((button) => {
    button.addEventListener("click", () => {
      summaryPeriod = button.dataset.summary;
      render();
    });
  });
  app.querySelectorAll("[data-quick-adj]").forEach((button) => {
    let timer, repeated;
    const end = () => {
      clearTimeout(timer);
      if (repeated) button.dataset.repeat = "done";
    };
    button.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      delete button.dataset.repeat;
      repeated = false;
      button.setPointerCapture(e.pointerId);
      const repeat = () => {
        if (!button.isConnected) return;
        repeated = true;
        button.click();
        timer = setTimeout(repeat, 140);
      };
      timer = setTimeout(repeat, 450);
    };
    button.onpointerup = button.onpointercancel = button.onlostpointercapture = end;
    button.onkeydown = () => delete button.dataset.repeat;
    button.addEventListener("click", () => {
      if (button.dataset.repeat === "done") {
        delete button.dataset.repeat;
        return;
      }
      const adj = parseFloat(button.dataset.quickAdj);
      quickWeight = Math.round((quickWeight + adj) * 100) / 100;
      quickWeight = Math.max(20, Math.min(300, quickWeight));
      weightSource = "quick";
      Object.assign(state.form, pickerValue(quickWeight), { weight: String(quickWeight) });
      app.querySelector("#numberWeight").value = state.form.weight;
      app.querySelector("#pickerInt").value = state.form.pickerInt;
      app.querySelector("#pickerDec").value = state.form.pickerDec;
      const display = document.getElementById("quickDisplay");
      if (display) display.textContent = `${quickWeight.toFixed(Number.isInteger(quickWeight * 10) ? 1 : 2)} kg`;
      refreshWeight();
    });
  });
  app.querySelectorAll("[data-pick-weight]").forEach((button) => {
    button.addEventListener("click", () => {
      const w = parseFloat(button.dataset.pickWeight);
      weightSource = "photo";
      ocrHighlight = ocrMarks.get(w);
      Object.assign(state.form, pickerValue(w), { weight: String(w) });
      render();
    });
  });
  bindChart();
  app.querySelectorAll("[data-date-shortcut]").forEach((button) => {
    button.addEventListener("click", () => {
      const key = button.dataset.dateShortcut;
      explicitDate = key === "yesterday";
      if (key === "yesterday") {
        const d = /* @__PURE__ */ new Date();
        d.setDate(d.getDate() - 1);
        state.form.date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      } else {
        state.form.date = todayLocal();
      }
      render();
    });
  });
  updateRecordList();
  app.querySelector(".record-list")?.addEventListener("click", (event) => {
    const edit = event.target.closest("[data-edit-date]");
    if (edit) return editRecord(edit.dataset.editDate);
    const button = event.target.closest("[data-delete-date]");
    const selected = button && state.records.find((r) => r.dt === button.dataset.deleteDate);
    if (!selected || !window.confirm(t("confirm.deleteRecord") + "\n" + selected.dt + " \xB7 " + selected.wt + "kg")) return;
    if (!removeWithTrash(state.records.filter((r) => r.dt !== button.dataset.deleteDate))) return;
    if (!state.records.length) recordSearchQuery = recordDateFrom = recordDateTo = "";
    showUndoSnackbar(t("records.deleted"));
  });
  document.getElementById("rainbowOverlay")?.addEventListener("click", () => {
    rainbowVisible = false;
    document.getElementById("rainbowOverlay")?.remove();
  });
  app.querySelectorAll("[data-theme-pick]").forEach((button, index, buttons) => {
    button.tabIndex = button.getAttribute("aria-checked") === "true" ? 0 : -1;
    button.onkeydown = (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const next = buttons[(index + buttons.length + step) % buttons.length];
      next.click();
      app.querySelector(`[data-theme-pick="${next.dataset.themePick}"]`)?.focus();
    };
    button.addEventListener("click", () => {
      if (blocked || conflict) return setStatus(t("status.storageError"), "error");
      const theme = button.dataset.themePick;
      const settings = { ...JSON.parse(snapshot.get(STORAGE_KEYS.settings) || "{}"), theme };
      if (!persist({ settings })) return setStatus(t("status.storageError"), "error");
      state.settings.theme = theme;
      render();
    });
  });
  app.querySelectorAll("[data-note-tag]").forEach((button) => {
    button.addEventListener("click", () => {
      const caret = app.querySelector("#entryNote").selectionStart;
      const next = toggleNoteTag(state.form.note, button.dataset.noteTag);
      if (next === state.form.note.trim()) {
        const left = 100 - state.form.note.length;
        return setStatus(lang("\u30BF\u30B0\u304C\u5165\u308A\u307E\u305B\u3093\u3002\u6B8B\u308A" + left + "\u6587\u5B57\u3067\u3059\u3002", "Tag does not fit. Characters left: " + left), "error");
      }
      state.form.note = next;
      render();
      const note = app.querySelector("#entryNote");
      note.focus({ preventScroll: true });
      note.setSelectionRange(caret, caret);
    });
  });
  app.querySelectorAll("input, select, textarea").forEach((element) => {
    element.addEventListener("input", handleFieldInput);
    element.addEventListener("change", handleFieldInput);
  });
  const bfInput = document.getElementById("bodyFat");
  const handleEnterSave = (e) => {
    if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      saveRecordFromPicker();
    }
  };
  bfInput?.addEventListener("keydown", handleEnterSave);
}
function handleFieldInput(event) {
  const { name, value } = event.target;
  if (["name", "heightCm", "age", "gender"].includes(name)) {
    profileDraft[name] = value;
    return;
  }
  if (name === "pickerInt" || name === "pickerDec") {
    weightSource = "manual";
    voiceTranscript = "";
    state.form[name] = Number(value);
    if (state.form.pickerInt === 300) state.form.pickerDec = 0;
    state.form.weight = `${state.form.pickerInt}.${state.form.pickerDec}`;
    app.querySelector("#pickerDec").value = state.form.pickerDec;
    app.querySelector("#numberWeight").value = state.form.weight;
    refreshWeight();
    return;
  }
  if (["weight", "date", "bodyFat", "note"].includes(name)) {
    state.form = { ...state.form, [name]: value };
    if (name === "note") app.querySelector("#noteLeft").textContent = 100 - value.length + "/100";
    if (name === "date") explicitDate = value !== todayLocal();
    if (name === "date" && event.type === "change") render();
    return;
  }
  if (name === "language" || name === "chartStyle") {
    settingsDraft[name] = value;
    return;
  }
  if (name === "adPreviewEnabled") {
    state.settings.adPreviewEnabled = value === "true";
    render();
    return;
  }
  if (name === "goalWeight") {
    goalDraft = value;
    return;
  }
  if (name === "reminderEnabled") {
    reminderDraft.reminderEnabled = value === "true";
    return;
  }
  if (name === "reminderTime") {
    reminderDraft.reminderTime = value;
    return;
  }
  if (name === "autoTheme") {
    const settings = { ...state.settings, autoTheme: value === "true" };
    delete settings._savedTheme;
    if (!persist({ settings })) return setStatus(t("status.storageError"), "error");
    state.settings = settings;
    render();
    return;
  }
}
function saveProfile() {
  const result = validateProfile(profileDraft);
  if (!result.valid) {
    setStatus(t(result.error), "error");
    return;
  }
  const profile = {
    ...result.profile,
    heightCm: result.profile.heightCm ?? "",
    age: result.profile.age ?? ""
  };
  if (app.querySelector("#recalcBMI")?.checked && profile.heightCm && state.records.length && state.profile.heightCm != profile.heightCm && confirm(recordCount(state.records.length) + " \xB7 " + lang("\u904E\u53BB\u306EBMI\u3082\u3053\u306E\u8EAB\u9577\u3067\u518D\u8A08\u7B97\u3057\u307E\u3059\u304B\uFF1F \u30AD\u30E3\u30F3\u30BB\u30EB\u3067\u904E\u53BB\u5206\u3092\u7DAD\u6301\u3057\u307E\u3059\u3002", "Recalculate past BMI using this height? Cancel to keep past values."))) {
    if (commitRecords(state.records.map((r) => ({ ...r, bmi: calculateBMI(r.wt, heightFor(r.dt, state.settings.heights, profile.heightCm)), ...r.alternate ? { alternate: { ...r.alternate, bmi: calculateBMI(r.alternate.wt, heightFor(r.dt, state.settings.heights, profile.heightCm)) } } : {} })), profile)) showUndoSnackbar(t("profile.saved"));
    return;
  }
  if (!persist({ profile }, ["profile"])) {
    setStatus(t("status.storageError"), "error");
    return;
  }
  applyRestored(profile);
  setStatus(t("profile.saved"));
}
function saveSettings() {
  const { language, chartStyle } = settingsDraft;
  const settings = { ...state.settings, language, chartStyle };
  if (!persist({ settings })) return setStatus(t("status.storageError"), "error");
  state.settings = settings;
  t = createTranslator(language);
  setStatus(t("settings.saved"));
  if (isNativePlatform && settings.reminderEnabled)
    queueReminder(true, settings.reminderTime, settings.skipRecorded, true).catch(() => setStatus(t("reminder.failed"), "error"));
}
function checkRainbow(newWeight, previous) {
  if (state.settings.quiet || state.settings.logOnly) return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const goal = validateWeight(state.settings.goalWeight).weight;
  if (!goal || !previous.length || Math.abs(newWeight - goal) >= Math.abs(previous.at(-1).wt - goal)) return;
  if (newWeight < previous.at(-1).wt && latestIsUnderweight()) return;
  const lastRecord = previous.at(-1);
  if (lastRecord && newWeight !== lastRecord.wt) {
    const diff = Math.round((lastRecord.wt - newWeight) * 10) / 10;
    rainbowDetail = `${diff < 0 ? "+" : "-"}${Math.abs(diff).toFixed(1)}kg (${lastRecord.wt.toFixed(1)} \u2192 ${newWeight.toFixed(1)})`;
    const milestone = diff > 0 && detectMilestone(previous, newWeight, state.profile.heightCm);
    if (milestone) {
      if (milestone.type === "allTimeLow") {
        rainbowDetail += ` \u2B50 ${t("milestone.allTimeLow").replace("{diff}", milestone.diff.toFixed(1))}`;
      } else if (milestone.type === "roundNumber") {
        rainbowDetail += ` \u{1F3AF} ${t("milestone.roundNumber").replace("{value}", milestone.value)}`;
      } else if (milestone.type === "bmiCrossing") {
        rainbowDetail += ` \u{1F4AA} ${t("milestone.bmiCrossing").replace("{threshold}", milestone.threshold)}`;
      }
    }
    rainbowVisible = true;
  }
}
function refreshWeight() {
  const { weight, pickerInt, pickerDec, date } = state.form;
  const result = validateWeight(weight || `${pickerInt}.${pickerDec}`);
  const value = result.weight;
  const precise = result.valid && !Number.isInteger(value * 10);
  app.querySelector("#pickerDec").disabled = pickerInt === 300;
  app.querySelector("#weightHint").textContent = !result.valid ? t(result.error) : precise ? lang("\u76F4\u63A5\u5165\u529B\u306E\u5C0F\u6570\u7B2C2\u4F4D\u307E\u3067\u4FDD\u5B58\u3057\u307E\u3059\u3002", "Both decimals will be saved.") : pickerInt === 300 ? lang("\u4E0A\u9650\u306F300.0kg\u3067\u3059", "Maximum 300.0kg") : "";
  const button = app.querySelector('[data-action="save-record"]');
  button.textContent = [t("entry.save"), date, result.valid ? value.toFixed(precise ? 2 : 1) + "kg" : "\u2014"].join(" \xB7 ");
  button.disabled = !result.valid;
  app.querySelector('[data-action="quick-save"]').textContent = [t("quick.save"), date, quickWeight.toFixed(Number.isInteger(quickWeight * 10) ? 1 : 2) + "kg"].join(" \xB7 ");
  const bmi = calculateBMI(value, heightFor(date));
  app.querySelector(".save-meta .helper").textContent = bmi ? t("entry.bmiReady") + " \xB7 " + formatBMI(bmi) : "";
  const diff = value - state.records.at(-1)?.wt;
  app.querySelector("#weightPreview").innerHTML = !Number.isFinite(diff) ? "" : `<div class="entry-preview">
    <span class="entry-preview-diff ${diff > 0 ? "positive" : diff < 0 ? "negative" : "zero"}">${signedWeight(diff)} ${t("entry.preview.vsLast")}</span>
    ${Math.abs(diff) >= 2 ? `<span class="entry-preview-warn">${t("entry.preview.large")}</span>` : ""}</div>`;
}
function saveRecordFromPicker() {
  if (activeEntryMode === "photo" && detectedWeights.length > 1 && weightSource !== "photo") return setStatus(lang("\u5019\u88DC\u3092\u9078\u3076\u304B\u624B\u5165\u529B\u306B\u5207\u308A\u66FF\u3048\u3066\u304F\u3060\u3055\u3044\u3002", "Select a candidate or return to manual."), "error");
  if (activeEntryMode === "voice" && voiceTranscript && voiceCandidate !== null)
    return setStatus(lang("\u805E\u304D\u53D6\u3063\u305F\u5024\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002", "Confirm the recognized weight first."), "error");
  if (activeEntryMode === "voice" && voiceTranscript && !parseVoiceWeight(voiceTranscript)) {
    setStatus(lang("kg\u5358\u4F4D\u3067\u518D\u5165\u529B\u3059\u308B\u304B\u3001\u624B\u5165\u529B\u306B\u5207\u308A\u66FF\u3048\u3066\u304F\u3060\u3055\u3044\u3002", "Retry in kilograms or switch to manual entry."), "error");
    return;
  }
  const result = validateWeight(state.form.weight || `${state.form.pickerInt}.${state.form.pickerDec}`);
  if (!result.valid) return setStatus(t(result.error), "error");
  saveRecordWithWeight(result.weight, weightSource);
}
function quickSaveRecord() {
  saveRecordWithWeight(quickWeight, "quick");
}
function saveRecordWithWeight(weight, source) {
  if (sampleReadonly()) return;
  if (!isValidISODate(state.form.date) || state.form.date > todayLocal()) {
    setStatus(t("entry.invalidDate"), "error");
    return;
  }
  const weightResult = validateWeight(String(weight));
  if (!weightResult.valid) {
    setStatus(t(weightResult.error || "entry.noWeight"), "error");
    return;
  }
  const bfResult = validateBodyFat(state.form.bodyFat);
  if (!bfResult.valid) {
    setStatus(t(bfResult.error), "error");
    return;
  }
  const profileResult = validateProfile(state.profile);
  const profileForRecord = profileResult.valid ? {
    ...profileResult.profile,
    heightCm: profileResult.profile.heightCm ?? "",
    age: profileResult.profile.age ?? ""
  } : createDefaultProfile();
  if (!state.records.length && weight === 65 && !window.confirm(lang("\u521D\u671F\u5024\u306E65.0kg\u3067\u8A18\u9332\u3057\u307E\u3059\u304B\uFF1F", "Save the default value of 65.0 kg?"))) return;
  const existing = state.records.find((r) => r.dt === state.form.date);
  if (existing && !window.confirm(t("entry.replace").replace("{date}", existing.dt).replace("{weight}", String(existing.wt)) + "\n" + existing.wt + "kg \xB7 " + (existing.bf ?? "\u2014") + "% \xB7 " + (existing.note || "") + "\n\u2192 " + weightResult.weight + "kg \xB7 " + ((state.settings.hideFat ? existing.bf : bfResult.bodyFat) ?? "\u2014") + "% \xB7 " + state.form.note)) return;
  const reference = state.records.filter((r) => r.dt < state.form.date).at(-1);
  if (!existing && reference && Math.abs(reference.wt - weightResult.weight) >= 2 && !confirm(reference.dt + " " + reference.wt + "kg \u2192 " + weightResult.weight + "kg\n" + lang("\u5DEE\u304C\u5927\u304D\u3044\u8A18\u9332\u3067\u3059\u3002\u3053\u306E\u307E\u307E\u4FDD\u5B58\u3057\u307E\u3059\u304B\uFF1F", "Large change. Save this value?"))) return;
  const previous = state.records;
  const record = buildRecord({
    date: state.form.date || todayLocal(),
    weight: weightResult.weight,
    profile: profileForRecord,
    source,
    imageName: source === "photo" ? state.form.imageName : "",
    bodyFat: bfResult.bodyFat,
    note: state.form.note
  });
  if (state.form.tags) record.tags = tagsOf(state.form.tags.split(/\s+/).filter(Boolean).map((k) => k.startsWith("#") ? k : "#" + k).join(" "));
  if (state.settings.hideFat) record.bf = existing?.bf ?? null;
  if (state.settings.noFilename) record.imageName = "";
  if (state.form.measured) record.measured = state.form.measured;
  if (state.form.scale) record.scale = state.form.scale;
  if (state.settings.heights?.length) record.bmi = calculateBMI(record.wt, heightFor(record.dt));
  const updated = upsertRecord(state.records, existing ? revision(existing, { ...existing, ...record }) : record);
  if (!commitRecords(updated)) return;
  explicitDate = false;
  if (!existing && record.dt > (previous.at(-1)?.dt ?? "")) checkRainbow(weightResult.weight, previous);
  stopCapture();
  activeEntryMode = weightSource = "manual";
  voiceTranscript = "";
  state.form = {
    ...state.form,
    date: todayLocal(),
    ...pickerValue(quickWeight),
    imageName: "",
    bodyFat: "",
    note: ""
  };
  haptic(true);
  if (state.settings.chain && record.dt < todayLocal()) {
    state.form.date = shift(record.dt, 1);
    explicitDate = true;
  }
  state.form.tags = "";
  state.form.measured = "";
  lastSavedDay = record.dt;
  showUndoSnackbar(`${t("entry.saved")} \xB7 ${record.dt} \xB7 ${record.wt}kg`);
}
function showUndoSnackbar(message) {
  clearTimeout(statusClearTimer);
  clearTimeout(undoTimer);
  statusMessage = message;
  statusKind = "ok";
  render();
  undoTimer = setTimeout(() => {
    lastUndoState = null;
    undoTimer = null;
    if (statusMessage === message || statusKind === "ok") {
      statusMessage = "";
      document.getElementById("feedback")?.remove();
    } else {
      document.querySelector("#feedback .undo-btn")?.remove();
    }
  }, 8e3);
}
function undoLastSave() {
  if (sampleReadonly()) return;
  if (!lastUndoState) return;
  clearTimeout(undoTimer);
  const { records, profile, settings: prior, transfer: oldTransfer, applied, quickWeight: oldWeight } = lastUndoState;
  const settings = prior ? { ...state.settings } : null;
  if (settings) for (const k of /* @__PURE__ */ new Set([...Object.keys(prior), ...Object.keys(applied)])) {
    if (applied[k] !== state.settings[k] || prior[k] === applied[k]) continue;
    if (Object.hasOwn(prior, k)) settings[k] = prior[k];
    else delete settings[k];
  }
  const transfer = oldTransfer ? { ...state.transfer, trash: oldTransfer.trash || [] } : null;
  if (!persist({ records, profile, settings, transfer }, ["records", ...transfer ? ["transfer"] : [], ...profile ? ["profile"] : [], ...settings ? ["settings"] : []])) {
    setStatus(t("status.storageError"), "error");
    return;
  }
  state.records = records;
  applyRestored(profile, settings);
  refreshReminder();
  if (transfer) state.transfer = transfer;
  quickWeight = oldWeight;
  Object.assign(state.form, pickerValue(quickWeight));
  weightSource = "manual";
  lastUndoState = null;
  clearTimeout(undoTimer);
  setStatus(t("undo.done"));
}
function clearPhoto() {
  if (oldImage.startsWith("blob:")) URL.revokeObjectURL(oldImage);
  oldImage = "";
  photoSession++;
  if (imagePreviewUrl.startsWith("blob:")) URL.revokeObjectURL(imagePreviewUrl);
  imagePreviewUrl = "";
  state.form.imageName = "";
  detectedWeights = [];
  ocrMarks.clear();
  ocrHighlight = null;
  if (weightSource === "photo") weightSource = "manual";
}
function updateChoices(matches) {
  lastSpoken = Date.now();
  if (state.settings.decimalSpeech) {
    const base = Math.floor(+state.form.weight || state.form.pickerInt);
    voiceChoices = [...new Set(matches.map((s) => String(s).normalize("NFKC").replace(/\s/g, "")).filter((s) => /^\d{1,2}$/.test(s)).map((s) => Number(base + "." + s)).filter((w) => validateWeight(w).valid))];
    return;
  }
  voiceChoices = [...new Set(matches.map((s) => parseVoiceWeight(s, state.records.at(-1)?.wt)).filter(Number.isFinite))];
}
function haptic(done) {
  if (state.settings.silent) return;
  if (isNativePlatform) RainbowDevice.haptic({ done }).catch(() => {
  });
  else navigator.vibrate?.(done ? [20, 40, 20] : 30);
}
function watchSpeech() {
  if (!voiceActive) {
    if (voiceClock) haptic(true);
    clearInterval(voiceClock);
    voiceClock = null;
    return;
  }
  if (voiceClock) return;
  lastSpoken = voiceStart = Date.now();
  haptic(false);
  voiceClock = setInterval(() => {
    const timer = app.querySelector("#voiceTime");
    if (timer) timer.textContent = Math.floor((Date.now() - voiceStart) / 1e3) + "s";
    if (!voiceActive) return watchSpeech();
    if (Date.now() - lastSpoken >= 15e3) {
      stopVoice();
      setStatus(lang("15\u79D2\u9593\u8A8D\u8B58\u304C\u306A\u304F\u505C\u6B62\u3057\u307E\u3057\u305F\u3002", "Stopped after 15 seconds without recognition."));
    }
  }, 500);
}
function stopVoice() {
  voiceSession++;
  listening = false;
  if (recognition) {
    recognition.onstart = recognition.onresult = recognition.onend = recognition.onerror = null;
    try {
      recognition.abort();
    } catch {
    }
    recognition = null;
  }
  if (voiceActive && isNativePlatform) NativeSpeechRecognition.stop().catch(() => {
  });
  voiceActive = false;
  watchSpeech();
}
function stopCapture() {
  voiceCandidate = null;
  voiceChoices = [];
  stopVoice();
  clearPhoto();
  voiceTranscript = "";
}
async function detectWeightsFromImage(blob) {
  const bitmap = await createImageBitmap(blob);
  try {
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    const detector = isNativePlatform ? null : new window.TextDetector();
    for (const filter of ["none", "grayscale(1) contrast(170%)"]) {
      ctx.filter = filter;
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blocks = detector ? await detector.detect(canvas) : (await RainbowDevice.recognize({ image: canvas.toDataURL("image/jpeg", 0.94).split(",")[1] })).items;
      const candidates = extractWeightCandidates(blocks.map((b) => b.rawValue).join(" "));
      if (candidates.length) {
        const marks = /* @__PURE__ */ new Map();
        for (const item of blocks) {
          const b = item.boundingBox;
          const box = b ? { x: b.x / canvas.width, y: b.y / canvas.height, width: b.width / canvas.width, height: b.height / canvas.height } : item;
          if ([box.x, box.y, box.width, box.height].every(Number.isFinite)) {
            for (const n of extractWeightCandidates(item.rawValue)) marks.set(n, box);
          }
        }
        return { candidates, marks };
      }
    }
    return { candidates: [], marks: /* @__PURE__ */ new Map() };
  } finally {
    bitmap.close();
  }
}
async function readPhoto(url, name, blob, transformed = false) {
  if (!transformed) recentRect = null;
  if (weightSource === "photo") Object.assign(state.form, pickerValue(quickWeight), { weight: "" });
  const prior = transformed ? imagePreviewUrl : "";
  if (prior) imagePreviewUrl = "";
  clearPhoto();
  oldImage = prior;
  const current = photoSession;
  imagePreviewUrl = url;
  state.form.imageName = name;
  render();
  if (!supportsTextDetection) return;
  try {
    const { candidates, marks } = await detectWeightsFromImage(blob || await (await fetch(url)).blob());
    if (current !== photoSession) return;
    ocrMarks = marks;
    detectedWeights = candidates;
    const picked = pickWeightCandidate(candidates, state.records.at(-1)?.wt);
    if (picked && candidates.length === 1) {
      weightSource = "photo";
      ocrHighlight = marks.get(picked);
      Object.assign(state.form, pickerValue(picked), { weight: String(picked) });
    }
    if (candidates.length > 1) return setStatus(lang("\u5019\u88DC\u304B\u3089\u6B63\u3057\u3044\u4F53\u91CD\u3092\u9078\u3093\u3067\u304F\u3060\u3055\u3044\u3002", "Select the correct weight from the candidates."));
    setStatus(t(picked ? "status.photoReady" : "status.photoNoDetection"));
  } catch {
    if (current === photoSession) setStatus(lang("\u753B\u50CF\u3092\u958B\u3051\u307E\u305B\u3093\u3002\u5225\u306E\u5199\u771F\u3092\u9078\u3093\u3067\u304F\u3060\u3055\u3044\u3002", "Unable to read this image. Try another photo."), "error");
  }
}
function handlePhotoSelection(event) {
  const file = event.target.files?.[0];
  if (file) readPhoto(URL.createObjectURL(file), file.name, file);
}
async function pickNativePhoto(source) {
  const token = ++photoSession;
  try {
    const photo = await Camera2.getPhoto({ resultType: CameraResultType.Uri, source, quality: 92, width: 1600, correctOrientation: true });
    if (token !== photoSession || !photo.webPath) return;
    await readPhoto(photo.webPath, photo.path?.split("/").pop() || "camera-photo.jpeg");
  } catch (error) {
    if (token === photoSession && !/cancel|キャンセル/i.test(error.message)) setStatus(t("status.permissionDenied"), "error");
  }
}
async function toggleVoiceInput() {
  if (isNativePlatform) {
    await toggleNativeVoiceInput();
    return;
  }
  if (!supportsSpeech) {
    setStatus(t("entry.voiceUnsupported"), "error");
    return;
  }
  if (voiceActive) {
    stopVoice();
    render();
    return;
  }
  try {
    recognition = new BrowserSpeechRecognition();
    recognition.processLocally = true;
    recognition.lang = state.settings.speechLocale || (state.settings.language === "ja" ? "ja-JP" : "en-US");
    recognition.interimResults = true;
    recognition.maxAlternatives = 5;
    recognition.onstart = () => {
      voiceActive = true;
      statusMessage = "";
      render();
    };
    recognition.onresult = (event) => {
      updateChoices(Array.from(event.results).flatMap((group) => Array.from(group, (item) => item.transcript)));
      voiceTranscript = Array.from(event.results).map((result) => result[0]?.transcript || "").join(" ");
      voiceCandidate = state.settings.decimalSpeech ? null : parseVoiceWeight(voiceTranscript, state.records.at(-1)?.wt ?? null) ?? null;
      render();
    };
    recognition.onerror = (event) => {
      stopVoice();
      setStatus(event.error === "not-allowed" ? t("status.permissionDenied") : lang("kg\u5358\u4F4D\u3067\u3082\u3046\u4E00\u5EA6\u8A71\u3057\u3066\u304F\u3060\u3055\u3044\u3002", "Try speaking again in kilograms."), "error");
    };
    recognition.onend = () => {
      voiceActive = false;
      render();
    };
    recognition.start();
  } catch {
    stopVoice();
    setStatus(t("status.voiceError"), "error");
  }
}
async function toggleNativeVoiceInput() {
  if (voiceActive || listening) {
    stopVoice();
    render();
    return;
  }
  const token = ++voiceSession;
  const language = state.settings.speechLocale || (state.settings.language === "ja" ? "ja-JP" : "en-US");
  listening = true;
  try {
    const available = await NativeSpeechRecognition.available({ language });
    if (token !== voiceSession) return;
    if (!available.available) return setStatus(t("entry.voiceUnsupported"), "error");
    const permissions = await NativeSpeechRecognition.requestPermissions();
    if (token !== voiceSession) return;
    if (permissions.speechRecognition !== "granted" || permissions.microphone !== "granted")
      return setStatus(t("status.permissionDenied"), "error");
    await NativeSpeechRecognition.removeAllListeners();
    if (token !== voiceSession) return;
    await NativeSpeechRecognition.addListener("partialResults", ({ matches }) => {
      if (token !== voiceSession) return;
      updateChoices(matches || []);
      voiceTranscript = matches?.find((text) => parseVoiceWeight(text, state.records.at(-1)?.wt)) || matches?.[0] || "";
      voiceCandidate = state.settings.decimalSpeech ? null : parseVoiceWeight(voiceTranscript, state.records.at(-1)?.wt ?? null) ?? null;
      render();
    });
    await NativeSpeechRecognition.addListener("listeningState", ({ status }) => {
      if (token !== voiceSession) return;
      voiceActive = status === "started";
      if (!voiceActive) {
        listening = false;
        voiceSession++;
      }
      if (status === "failed") return setStatus(lang("\u97F3\u58F0\u3092\u8A8D\u8B58\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F\u3002\u518D\u5EA6\u304A\u8A66\u3057\u304F\u3060\u3055\u3044\u3002", "Recognition failed. Please try again."), "error");
      render();
    });
    if (token !== voiceSession) return;
    voiceTranscript = "";
    voiceActive = true;
    await NativeSpeechRecognition.start({ language, maxResults: 5, partialResults: true });
    if (token === voiceSession) render();
  } catch {
    if (token !== voiceSession) return;
    stopVoice();
    setStatus(t("status.voiceError"), "error");
  } finally {
    if (token === voiceSession) listening = false;
  }
}
async function exportExcel() {
  if (sampleReadonly()) return;
  const records = matchingRecords();
  if (!records.length) {
    setStatus(t("records.empty"), "error");
    return;
  }
  try {
    const { headers, rows, fields } = exportTable(records);
    const XLSX = await import("./excel.js");
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    fields.forEach((k, c) => {
      if (!["weight", "bodyFat"].includes(k)) return;
      rows.forEach((_, i) => {
        const cell = ws[XLSX.utils.encode_cell({ c, r: i + 1 })];
        if (cell?.t === "n") cell.z = k === "weight" ? '0.0# "kg"' : '0.0"%"';
      });
    });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, t("chart.records"));
    if (app.querySelector("#monthSheet").checked) {
      const sheet = XLSX.utils.json_to_sheet(splitHistory(records));
      XLSX.utils.book_append_sheet(wb, sheet, lang("\u6708\u5225", "Monthly"));
    }
    await downloadFile(
      XLSX.freezeHeaders(XLSX.write(wb, { type: "array", bookType: "xlsx" })),
      `weight-rainbow-${todayLocal()}.xlsx`,
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    setStatus(t("export.excelDone"));
  } catch (error) {
    if (error.name === "AbortError") return;
    setStatus(t("export.error"), "error");
  }
}
async function exportCSV() {
  if (sampleReadonly()) return;
  const records = matchingRecords();
  if (!records.length) {
    setStatus(t("records.empty"), "error");
    return;
  }
  try {
    const { headers, rows } = exportTable(records);
    const header = headers.map(csvEscape).join(",");
    const lines = rows.map((row) => row.map(csvEscape).join(","));
    const csv = "\uFEFF" + [header, ...lines].join("\r\n");
    await downloadFile(csv, `weight-rainbow-${todayLocal()}.csv`, "text/csv;charset=utf-8");
    setStatus(t("export.csvDone"));
  } catch (error) {
    if (error.name === "AbortError") return;
    setStatus(t("export.error"), "error");
  }
}
function openSheet(title, fields, action, onSubmit) {
  const origin = document.activeElement;
  const selector = ["data-edit-date", "data-day", "data-action"].find((key) => origin?.hasAttribute(key));
  const dialog = document.createElement("dialog");
  dialog.className = "record-sheet";
  dialog.setAttribute("aria-labelledby", "sheetTitle");
  dialog.innerHTML = `<form>
    <h2 id="sheetTitle">${escapeAttr(title)}</h2>
    ${fields}
    <p id="sheetError" role="alert" class="sheet-error"></p>
    <button type="submit" class="btn save-btn-main">${action}</button>
    <button type="button" class="btn secondary" data-cancel>${t("camera.cancel")}</button>
  </form>`;
  document.body.append(dialog);
  const form = dialog.querySelector("form");
  form.oninput = (e) => {
    e.target.removeAttribute("aria-invalid");
    dialog.querySelector(".sheet-error").textContent = "";
  };
  const fallback = !dialog.showModal;
  const close = () => {
    if (fallback) {
      app.inert = false;
      app.removeAttribute("aria-hidden");
      app.style.pointerEvents = "";
    }
    dialog.remove();
    const replacement = selector && app.querySelector(`[${selector}="${CSS.escape(origin.getAttribute(selector))}"]`);
    (origin.isConnected ? origin : replacement || app.querySelector("[data-edit-date], #recordSearch, [data-tab]"))?.focus({ preventScroll: true });
  };
  dialog.querySelector("[data-cancel]").onclick = close;
  dialog.addEventListener("close", close);
  form.onsubmit = (event) => {
    event.preventDefault();
    const error = onSubmit(new FormData(form));
    if (error) {
      dialog.querySelector(".sheet-error").textContent = sampleMode && error === t("status.storageError") ? t("sample.readonly") : error;
      const field = form.elements.wt && (!validateWeight(form.elements.wt.value).valid ? form.elements.wt : !validateBodyFat(form.elements.bf.value).valid ? form.elements.bf : null);
      if (field) {
        field.setAttribute("aria-invalid", "true");
        field.setAttribute("aria-describedby", "sheetError");
        field.focus();
      }
    } else close();
  };
  if (dialog.showModal) dialog.showModal();
  else {
    app.inert = true;
    app.setAttribute("aria-hidden", "true");
    app.style.pointerEvents = "none";
    dialog.setAttribute("open", "");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.style.cssText = "position:fixed;inset:0;z-index:9999;display:block;margin:auto;height:fit-content;box-shadow:0 0 0 100vmax #0006";
    const focusable = [...dialog.querySelectorAll("input,textarea,button")];
    focusable[0].focus();
    dialog.onkeydown = (e) => {
      if (e.key === "Escape") close();
      if (e.key !== "Tab") return;
      e.preventDefault();
      focusable[(focusable.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1) + focusable.length) % focusable.length].focus();
    };
  }
}
function editRecord(date) {
  const record = state.records.find((r) => r.dt === date);
  if (!record) return;
  const oldTop = app.querySelector(`[data-edit-date="${date}"]`)?.getBoundingClientRect().top;
  const versions = Array.isArray(record.versions) ? record.versions.filter((v) => v?.before && inspectHistory([v.before]).records.length) : [];
  openSheet(t("records.edit") + " \xB7 " + date, `
    <label>${t("entry.date")}<input name="moveDate" type="date" required max="${todayLocal()}" value="${date}"></label>
    ${versions.length ? `<details><summary>${lang("\u7DE8\u96C6\u5C65\u6B74\uFF08\u6700\u65B010\u4EF6\uFF09", "Last ten edits")}</summary>
    <p>${escapeAttr(detailsText(record))}</p>
    ${versions.map((v, i) => `<label class="toggle7"><input type="radio" name="restoreVersion" value="${i}">${escapeAttr(v.at)} \xB7 ${escapeAttr(detailsText(v.before))}</label>`).join("")}
    <p>${lang("\u9078\u629E\u3057\u3066\u4FDD\u5B58\u3059\u308B\u3068\u73FE\u5728\u306E\u65E5\u4ED8\u3067\u5FA9\u5143\u3057\u307E\u3059\u3002", "Select and save to restore at the current date.")}</p></details>` : ""}
    <label>${t("entry.weight")}<input name="wt" inputmode="decimal" required value="${record.wt}"></label>
    <label>${t("bodyFat.label")}<input name="bf" inputmode="decimal" value="${escapeAttr(record.bf ?? "")}"></label>
    <label>${lang("\u30BF\u30B0\uFF08\u672C\u6587\u3068\u5225\u30FB\u7A7A\u767D\u533A\u5207\u308A\uFF09", "Tags separate from the note")}<input name="separateTags" maxlength="300" value="${escapeAttr((record.tags || []).join(" "))}"></label>
    <label>${t("entry.note")}<textarea name="note" maxlength="100" rows="3">${escapeAttr(record.note)}</textarea></label>
    <label>${lang("\u6E2C\u5B9A\u6642\u523B", "Measured at")}<input type="time" name="measured" value="${escapeAttr(record.measured)}"></label>
  `, t("records.update"), (fields) => {
    const move = fields.get("moveDate");
    if (!isValidISODate(move) || move > todayLocal()) return t("entry.invalidDate");
    if (fields.has("restoreVersion")) {
      const old = versions[+fields.get("restoreVersion")].before;
      if (!commitRecords(upsertRecord(state.records, revision(record, { ...old, dt: date })))) return t("status.storageError");
      showUndoSnackbar(t("records.updated"));
      return;
    }
    const weight = validateWeight(fields.get("wt"));
    const fat = validateBodyFat(fields.get("bf"));
    if (!weight.valid || !fat.valid) return t(weight.error || fat.error);
    const updated = buildRecord({
      date,
      profile: state.profile,
      weight: weight.weight,
      source: record.source || "manual",
      bodyFat: fat.bodyFat,
      note: fields.get("note"),
      imageName: record.imageName || ""
    });
    if (record.wt !== updated.wt) {
      updated.source = "manual";
      updated.imageName = "";
    }
    if (record.wt === updated.wt && move === date) updated.bmi = record.bmi;
    else if (heightFor(move)) updated.bmi = calculateBMI(updated.wt, heightFor(move));
    else if (record.bmi && !updated.bmi && !window.confirm(lang("\u8EAB\u9577\u304C\u306A\u3044\u306E\u3067BMI\u3092\u518D\u8A08\u7B97\u3067\u304D\u307E\u305B\u3093\u3002\u7A7A\u6B04\u3067\u4FDD\u5B58\u3057\u307E\u3059\u304B\uFF1F", "Height missing. Save without BMI?"))) return t("profile.height");
    updated.tags = tagsOf(fields.get("separateTags").split(/\s+/).filter(Boolean).map((k) => k.startsWith("#") ? k : "#" + k).join(" "));
    updated.createdAt = record.createdAt;
    updated.dt = move;
    const target = move !== date && state.records.find((r) => r.dt === move);
    if (target && !confirm(detailsText(target) + "\n\u2190 " + detailsText(updated) + "\n" + lang("\u79FB\u52D5\u5148\u3092\u4E0A\u66F8\u304D\u3057\u307E\u3059\u304B\uFF1F", "Overwrite destination?"))) return lang("\u65E5\u4ED8\u3092\u9078\u3073\u76F4\u3057\u3066\u304F\u3060\u3055\u3044", "Choose another date");
    const { versions: unused, ...previous } = record;
    const revised = revision(record, { ...previous, ...updated, measured: document.querySelector('dialog [name="measured"]').value, pinned: !!record.pinned });
    if (!commitRecords(upsertRecord(state.records.filter((r) => r.dt !== date && r.dt !== move), revised))) return t("status.storageError");
    const matches = matchingRecords();
    const visible = matches.some((r) => r.dt === move);
    if (visible && Number.isFinite(oldTop)) {
      const sorted = historyPage(matches, 0, matches.length, extraFilters.sort);
      const position = sorted.findIndex((r) => r.dt === move);
      if (position >= 5) showAllRecords = true;
      pageIndex = Math.floor(position / 50);
    }
    if (visible && Number.isFinite(oldTop)) requestAnimationFrame(() => {
      const row = app.querySelector(`[data-edit-date="${move}"]`);
      if (row) {
        const group = row.closest("details");
        if (group) group.open = true;
        window.scrollBy(0, row.getBoundingClientRect().top - oldTop);
      }
    });
    showUndoSnackbar(t("records.updated") + (visible ? "" : lang(" \xB7 \u7D5E\u308A\u8FBC\u307F\u5BFE\u8C61\u5916\u3067\u3059\u3002\u6761\u4EF6\u3092\u89E3\u9664\u3059\u308B\u3068\u8868\u793A\u3055\u308C\u307E\u3059\u3002", " \xB7 Outside current filters. Clear filters to show.")));
  });
}
function previewImport(rows, errors = [], profile, settings, format = "JSON", allRows = rows, range = {}) {
  const validated = profile && typeof profile === "object" && !Array.isArray(profile) ? validateProfile(profile) : null;
  const restored = validated?.valid ? { ...validated.profile, heightCm: validated.profile.heightCm ?? "", age: validated.profile.age ?? "" } : null;
  const original = state.records;
  const session = importSession;
  const heights = (Array.isArray(settings?.heights) ? settings.heights : restored ? [] : state.settings.heights || []).filter((item) => typeof item?.dt === "string" && Number(item.cm) > 0).sort((a, b) => a.dt.localeCompare(b.dt));
  const plan = planImport(
    state.records,
    rows,
    todayLocal(),
    errors.length,
    (date) => heightFor(date, heights, restored?.heightCm || state.profile.heightCm)
  );
  const options = {};
  if (settings && typeof settings === "object") {
    if (settings.goalWeight === null || validateWeight(settings.goalWeight).valid) options.goalWeight = validateWeight(settings.goalWeight).weight ?? null;
    if (THEME_LIST.some((item) => item.id === settings.theme)) options.theme = settings.theme;
    if (["ja", "en"].includes(settings.language)) options.language = settings.language;
    if (["compact", "detailed"].includes(settings.chartStyle)) options.chartStyle = settings.chartStyle;
  }
  const extras = restorableSettings(settings, todayLocal());
  const extraLabels = {
    goal: lang("\u76EE\u6A19\uFF08\u958B\u59CB\u65E5\u30FB\u57FA\u6E96\u4F53\u91CD\u30FB\u5C65\u6B74\u30FB\u4E2D\u9593\u76EE\u6A19\u3092\u542B\u3080\uFF09", "Goal, including baseline, history and milestones"),
    weekNotes: lang("\u9031\u30E1\u30E2", "Week notes"),
    heights: lang("\u65E5\u4ED8\u5225\u306E\u8EAB\u9577", "Height by date"),
    events7: lang("\u51FA\u6765\u4E8B\u306E\u7E26\u7DDA", "Event markers")
  };
  const labels = { goalWeight: t("goal.title"), theme: t("settings.theme"), language: t("settings.language"), chartStyle: t("settings.chartStyle") };
  const choice = (key, label) => `<label class="replace-option"><input type="checkbox" name="${key}">${escapeAttr(label)}</label>`;
  const warning = [
    ...errors.slice(0, 5).map((error) => error.split(' "')[0]),
    ...[...plan.reasons].map(([key, r]) => lang("\u884C ", "Row ") + r.first + " \xB7 " + key + " (" + r.count + ")")
  ].join(" \xB7 ");
  const profileFields = restored ? Object.keys(restored).filter((key) => profile[key] != null && profile[key] !== "") : [];
  const profileLabels = { name: t("profile.name"), heightCm: t("profile.height"), age: t("profile.age"), gender: t("profile.gender") };
  const repeated = [...plan.variants].filter(([, list]) => list.length > 1);
  if (!plan.added && !plan.duplicates && !restored && !Object.keys(options).length && !Object.keys(extras).length)
    return setStatus(t("import.empty") + " " + warning, "error");
  const summary = t("import.preview").replace("{new}", plan.added).replace("{same}", plan.duplicates).replace("{skip}", plan.skipped);
  const local = new Map(state.records.map((r) => [r.dt, r]));
  const kb = Math.ceil(new Blob([JSON.stringify(plan.merge(false))]).size / 1024);
  openSheet(t("import.button"), `
    <p>${summary} \xB7 \u2248${kb} KB</p><p class="helper">${lang("\u7A7A\u304D\u5BB9\u91CF\u304C\u4E0D\u8DB3\u3059\u308B\u5834\u5408\u306F\u3001\u4ECA\u306E\u8A18\u9332\u3092\u9000\u907F\u3057\u3066\u304B\u3089\u671F\u9593\u3092\u7D5E\u3063\u3066\u304F\u3060\u3055\u3044\u3002lb\u306Fkg\u306B\u63DB\u7B97\u3057\u5C0F\u6570\u7B2C2\u4F4D\u307E\u3067\u8868\u793A\u3057\u307E\u3059\u3002", "If storage is low, export current data and narrow the date range. Pounds are converted to kg rounded to two decimals.")}</p>
    <p class="helper">${lang("\u7A7A\u304D\u304C\u5C11\u306A\u3044\u5834\u5408\u306F\u5148\u306B\u5143\u30C7\u30FC\u30BF\u3092\u9000\u907F\u3057\u3001\u671F\u9593\u3092\u5206\u3051\u3066\u304F\u3060\u3055\u3044\u3002", "If space is low, back up and import smaller periods.")}</p>
    <button type="button" class="chip" id="backupBefore">${lang("\u53D6\u308A\u8FBC\u307F\u524D\u306E\u72B6\u614B\u3092JSON\u4FDD\u5B58", "Back up current data")}</button>
    <button type="button" class="chip" id="reportImport">${lang("\u4EF6\u6570\u3068\u30A8\u30E9\u30FC\u3092\u4FDD\u5B58", "Save counts and errors")}</button>
    <details><summary>${lang("\u53D6\u8FBC\u671F\u9593", "Import range")} ${range.from || ""} \u2013 ${range.to || ""}</summary>
      <label>${t("records.from")}<input type="date" id="importFrom" value="${range.from || ""}"></label>
      <label>${t("records.to")}<input type="date" id="importTo" value="${range.to || ""}"></label>
      <button class="chip" type="button" id="restrictDates">${lang("\u518D\u96C6\u8A08", "Recount")}</button></details>
    <details><summary>${lang("\u53D6\u8FBC\u5019\u88DC\u306E\u5148\u982D5\u884C\u3068\u91CD\u8907\u65E5\u306E\u6BD4\u8F03", "First five rows and duplicate comparisons")}</summary>
      <div class="scroll7"><table><thead><tr><th>${t("entry.date")}</th><th>kg</th><th>%</th><th>${t("entry.note")}</th></tr></thead><tbody>
      ${readingRows(rows.slice(0, 5).filter(Boolean)).filter((r) => typeof r.dt === "string" && typeof r.wt === "number").map((r) => `<tr><td>${format === "CSV" && r.original ? escapeAttr(r.original) + " \u2192 " : ""}${escapeAttr(r.dt)}${r.period === "am" ? lang(" \u671D", " AM") : r.period === "pm" ? lang(" \u591C", " PM") : ""}</td><td>${r.wt}</td><td>${escapeAttr(r.bf ?? "\u2014")}</td><td>${escapeAttr(r.note)}</td></tr>`).join("")}
      </tbody></table></div>
      ${[...plan.variants].filter(([dt]) => local.has(dt)).map(([dt, list]) => `<p>${escapeAttr(dayText(local.get(dt)))} \u2192 ${escapeAttr(dayText(list.at(-1)))}</p>`).join("")}
    </details>
    ${plan.skipped ? `<p class="helper">${t("import.skipped")} ${escapeAttr(warning)}</p>` : ""}
    ${plan.bmiWarnings.length ? `<p>${lang("BMI\u4E0D\u6574\u5408\u306E\u305F\u3081\u7A7A\u6B04\u306B\u3057\u307E\u3059", "Inconsistent BMI will be omitted")} (${plan.bmiWarnings.length}) ${plan.bmiWarnings.slice(0, 5).join(", ")}</p>` : ""}
    ${plan.longNotes.size ? `<p>${lang("\u30E1\u30E2\u306F100\u6587\u5B57\u307E\u3067\u3067\u3059\u3002\u4E2D\u6B62\u3057\u3066\u30D5\u30A1\u30A4\u30EB\u3092\u4FEE\u6B63\u3067\u304D\u307E\u3059\u3002", "Notes over 100 characters will be shortened. Cancel to edit the file.")} ${[...plan.longNotes].slice(0, 6).join(", ")} (${plan.longNotes.size})</p>` : ""}
    ${plan.skipped ? `<p>${lang("\u7121\u52B9\u884C", "Invalid")} ${plan.skipped - plan.repeated} \xB7 ${lang("\u30D5\u30A1\u30A4\u30EB\u5185\u91CD\u8907", "Repeated rows")} ${plan.repeated}</p>` : ""}
    ${repeated.map(([date, list]) => `<details><summary>${date} \xB7 ${lang("\u63A1\u7528\u3059\u308B\u8A18\u9332", "Choose entry")}</summary>
      ${list.map((r, i) => `<label class="replace-option"><input type="radio" name="${date}" value="${i}" ${i === list.length - 1 ? "checked" : ""}>${r.alternate ? escapeAttr(dayText(r)) : `${r.wt}kg \xB7 ${r.bf ?? "\u2014"}% ${escapeAttr(r.note)}`}</label>`).join("")}</details>`).join("")}
    ${plan.duplicates ? choice("replace", t("import.replace")) + `<label class="replace-option"><input type="checkbox" name="preserve" checked>${lang("\u30D5\u30A1\u30A4\u30EB\u306B\u306A\u3044\u9805\u76EE\u306F\u7AEF\u672B\u306E\u5024\u3092\u6B8B\u3059", "Keep existing values for omitted fields")}</label>` : ""}
    ${restored ? choice("profile", lang("\u30D7\u30ED\u30D5\u30A3\u30FC\u30EB\u3092\u5FA9\u5143 ", "Restore profile ") + [restored.name, restored.heightCm && restored.heightCm + "cm", restored.age].filter(Boolean).join(" \xB7 ")) : ""}
    ${profileFields.length ? `<details><summary>${lang("\u500B\u5225\u306B\u5FA9\u5143\uFF08\u4E0A\u306E\u4E00\u62EC\u9078\u629E\u3092\u5916\u3059\uFF09", "Restore individual fields (leave full restore off)")}</summary>
      ${profileFields.map((key) => choice("field-" + key, profileLabels[key] + " \u2192 " + restored[key])).join("")}</details>` : ""}
    ${Object.keys(options).map((key) => choice(key, labels[key] + " \u2192 " + (options[key] ?? "\u2014"))).join("")}
    ${Object.keys(extras).map((key) => choice("extra-" + key, extraLabels[key] + (key === "goal" ? "" : " \xB7 " + (Array.isArray(extras[key]) ? extras[key] : Object.keys(extras[key])).length + lang("\u4EF6", "")))).join("")}
    ${settings ? `<p class="helper">${lang("\u901A\u77E5\u8A2D\u5B9A\u306F\u5909\u66F4\u3057\u307E\u305B\u3093\u3002", "Notification settings stay unchanged.")}</p>` : ""}
  `, t("import.button"), (fields) => {
    if (session !== importSession || original !== state.records) return lang("\u5C65\u6B74\u304C\u5909\u308F\u308A\u307E\u3057\u305F\u3002\u518D\u5EA6\u8AAD\u307F\u8FBC\u3093\u3067\u304F\u3060\u3055\u3044\u3002", "History changed. Please import again.");
    const replace = fields.has("replace");
    const count = plan.added + (replace ? plan.duplicates : 0);
    const selected = Object.entries(options).filter(([key]) => fields.has(key));
    const restoredExtras = Object.fromEntries(Object.entries(extras).filter(([key]) => fields.has("extra-" + key)));
    const next = selected.length || Object.keys(restoredExtras).length ? {
      ...state.settings,
      ...Object.fromEntries(selected),
      ...restoredExtras.goal && "goalWeight" in options ? { goalWeight: options.goalWeight } : {},
      ...mergeSettings(state.settings, restoredExtras)
    } : null;
    const parts = profileFields.filter((key) => fields.has("field-" + key));
    const chosen = fields.has("profile") ? restored : parts.length ? { ...state.profile, ...Object.fromEntries(parts.map((k) => [k, restored[k]])) } : null;
    const selections = new Map(repeated.map(([date]) => [date, Number(fields.get(date))]));
    if (!count && !chosen && !next) return t("import.empty");
    if (!commitRecords(plan.merge(replace, selections, fields.has("preserve")), chosen, next)) return t("status.storageError");
    recordDateFrom = recordDateTo = recordSearchQuery = "";
    extraFilters = { sources: [] };
    pageIndex = 0;
    const result = [...plan.variants.keys()].map((dt) => [dt, !local.has(dt) ? 0 : replace ? 1 : 2]);
    const logged = updateTransfer({ log: [{ at: (/* @__PURE__ */ new Date()).toISOString(), count, type: format, result }, ...state.transfer.log || []].slice(0, 50) });
    showUndoSnackbar(!logged ? lang("\u5FA9\u5143\u6E08\u307F\u3002\u53D6\u8FBC\u5C65\u6B74\u306F\u4FDD\u5B58\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F\u3002", "Restored. Could not save log.") : count ? t("import.csv.success").replace("{count}", count) : t("settings.saved"));
  });
  bindImportTools(rows, errors, profile, settings, format, allRows, plan);
}
async function readImport(event, csv) {
  if (sampleReadonly()) {
    event.target.value = "";
    return;
  }
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  const current = ++importSession;
  if (file.size > 1024 * 1024 && !window.confirm(lang("\u5927\u304D\u306A\u30D5\u30A1\u30A4\u30EB\u3092\u8AAD\u307F\u8FBC\u307F\u307E\u3059\u304B\uFF1F", "Read large file?") + " " + Math.ceil(file.size / 1024) + " KB")) return;
  if (file.size > 16 * 1024 * 1024) return setStatus(lang("16MB\u4EE5\u4E0B\u306E\u30D5\u30A1\u30A4\u30EB\u306B\u5206\u5272\u3057\u3066\u304F\u3060\u3055\u3044\u3002", "Split the file into parts of 16 MB or less."), "error");
  try {
    const options = importOptions();
    const text = csv ? new TextDecoder(options.encoding, { fatal: true }).decode(await file.arrayBuffer()) : await file.text();
    if (current !== importSession) return;
    let data;
    if (csv) return previewDelimited(text, options);
    try {
      data = JSON.parse(text);
    } catch (error) {
      const position = Number(/position (\d+)/i.exec(error.message)?.[1]);
      const prefix = text.slice(0, Number.isInteger(position) ? position : text.length);
      const count = (prefix.match(/"dt"\s*:\s*"\d{4}-\d{2}-\d{2}"/g) || []).length;
      const location2 = Number.isInteger(position) ? lang("\u30A8\u30E9\u30FC\u4ED8\u8FD1\u306E\u884C", "Approximate error line") + " " + prefix.split("\n").length : "";
      return setStatus(t("import.invalid") + " " + location2 + " " + lang("\u65E5\u4ED8\u306E\u5019\u88DC\u6570\uFF08\u672A\u691C\u8A3C\uFF09", "Possible dates (unverified)") + " " + count + lang("\u3002\u9014\u4E2D\u3067\u6B20\u3051\u3066\u3044\u308B\u53EF\u80FD\u6027\u304C\u3042\u308A\u307E\u3059\u3002\u5909\u66F4\u306F\u3042\u308A\u307E\u305B\u3093\u3002", ". File may be incomplete. Nothing changed."), "error");
    }
    if (!csv && data?.rainbowEncrypted) {
      openSheet(lang("\u4FDD\u8B77\u3055\u308C\u305F\u30D0\u30C3\u30AF\u30A2\u30C3\u30D7", "Protected backup"), `<label>${lang("\u30D1\u30B9\u30D5\u30EC\u30FC\u30BA", "Passphrase")}<input type="password" autocomplete="off" name="password" required></label>`, lang("\u78BA\u8A8D", "Preview"), (fields) => {
        unlockBackup(data, fields.get("password")).then((payload) => {
          if (current !== importSession) return;
          if (inspectBackup(payload) !== "ok" || !Array.isArray(payload.records)) return setStatus(t("import.invalid"), "error");
          previewImport(payload.records, [], payload.profile, payload.settings, "JSON");
        }).catch(() => setStatus(lang("\u30D1\u30B9\u30D5\u30EC\u30FC\u30BA\u307E\u305F\u306F\u30D5\u30A1\u30A4\u30EB\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002\u5909\u66F4\u306F\u3042\u308A\u307E\u305B\u3093\u3002", "Check the passphrase or file. Nothing changed."), "error"));
      });
      return;
    }
    if (!csv) {
      const status = inspectBackup(data);
      if (status === "unsupported") return setStatus(lang("\u672A\u5BFE\u5FDC\u306E\u30D0\u30C3\u30AF\u30A2\u30C3\u30D7\u5F62\u5F0F\u3067\u3059\u3002\u30A2\u30D7\u30EA\u306E\u66F4\u65B0\u3092\u3054\u78BA\u8A8D\u304F\u3060\u3055\u3044\u3002", "Unsupported backup version. Check for an app update."), "error");
      if (status === "invalid") return setStatus(t("import.invalid"), "error");
      if (status === "mismatch" && !window.confirm(lang("\u8A18\u9332\u4EF6\u6570\u307E\u305F\u306F\u671F\u9593\u304C\u4E00\u81F4\u3057\u307E\u305B\u3093\u3002\u30D5\u30A1\u30A4\u30EB\u306E\u4E00\u90E8\u304C\u6B20\u3051\u3066\u3044\u308B\u53EF\u80FD\u6027\u304C\u3042\u308A\u307E\u3059\u3002\u8AAD\u307F\u53D6\u3063\u305F\u4EF6\u6570\u3067\u78BA\u8A8D\u3092\u7D9A\u3051\u307E\u3059\u304B\uFF1F", "Count or date range mismatch. Some records may be missing. Continue to preview?") + " " + data.records.length)) return;
    }
    if (!csv && data?.profile && data.records === void 0) data.records = [];
    if (!Array.isArray(data?.records)) return setStatus(t("import.invalid"), "error");
    previewImport(data.records, csv ? data.errors : [], csv ? void 0 : data.profile, csv ? void 0 : data.settings, csv ? "CSV" : "JSON");
  } catch {
    if (current === importSession) setStatus(t("import.invalid"), "error");
  }
}
async function exportText() {
  const records = matchingRecords();
  if (!records.length) {
    setStatus(t("records.empty"), "error");
    return;
  }
  try {
    const lines = records.map((r) => {
      const bmiStr = r.bmi ? ` / ${t("bmi.title")}: ${r.bmi.toFixed(1)}` : "";
      const bfStr = r.bf ? ` / ${t("bodyFat.label")}: ${Number(r.bf).toFixed(1)}%` : "";
      const noteStr = r.note ? `  [${r.note}]` : "";
      const dow = t("day." + (/* @__PURE__ */ new Date(r.dt + "T00:00:00")).getDay());
      return `${r.dt} (${dow})  ${r.wt}kg${bmiStr}${bfStr}  (${r.source})${noteStr}`;
    });
    const stats = calcStats(records, state.profile);
    const summaryLines = [];
    if (stats) {
      summaryLines.push("");
      summaryLines.push("=".repeat(48));
      summaryLines.push(`${t("chart.latest")}: ${stats.latestWeight.toFixed(1)}kg / ${t("chart.avg")}: ${stats.avgWeight.toFixed(1)}kg`);
      summaryLines.push(`${t("chart.min")}: ${stats.minWeight.toFixed(1)}kg / ${t("chart.max")}: ${stats.maxWeight.toFixed(1)}kg`);
      summaryLines.push(`${t("chart.change")}: ${stats.change > 0 ? "+" : ""}${stats.change.toFixed(1)}kg / ${t("summary.count")}: ${records.length}`);
      if (stats.latestBMI) summaryLines.push(`BMI: ${stats.latestBMI.toFixed(1)} (${t(getBMIStatus(stats.latestBMI))})`);
    }
    const text = `${t("app.title")} - ${todayLocal()}
${"=".repeat(48)}
${lines.join("\n")}${summaryLines.join("\n")}`;
    await downloadFile(text, `weight-rainbow-${todayLocal()}.txt`, "text/plain");
    setStatus(t("export.textDone"));
  } catch {
    setStatus(t("export.error"), "error");
  }
}
async function downloadFile(content, filename, mimeType) {
  if (sampleReadonly()) throw new DOMException("sample", "AbortError");
  filename = filename.replace(/(\.[^.]+)$/, "-" + Date.now() + "$1");
  if ((isNativePlatform || mimeType === "image/png") && navigator.share) {
    const file = new File([content], filename, { type: mimeType.split(";")[0] });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] });
      return;
    }
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  if (!("download" in anchor)) {
    URL.revokeObjectURL(url);
    throw Error("unsupported");
  }
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1e3);
}
async function shareChart() {
  const canvas = document.getElementById("chart");
  if (!canvas) return;
  try {
    const image = document.createElement("canvas");
    const scale = window.devicePixelRatio || 1;
    const offset = Math.ceil(60 * scale);
    image.width = canvas.width;
    const rows = graphRows();
    if (!rows.length) return;
    const shape = state.settings.imageShape;
    image.height = shape === "square" ? image.width : shape === "wide" ? Math.round(image.width * 0.625) : canvas.height + offset;
    const ctx = image.getContext("2d");
    const dark = state.settings.imageBackground ? state.settings.imageBackground === "dark" : document.body.dataset.theme === "midnight";
    ctx.fillStyle = dark ? "#151629" : "#fff";
    ctx.fillRect(0, 0, image.width, image.height);
    ctx.fillStyle = ctx.strokeStyle = dark ? "#fff" : "#17213c";
    ctx.font = `${14 * scale}px system-ui`;
    const w = image.width, h = image.height, border = 12 * scale;
    if (state.settings.relativeImage) {
      const list = rows.map((r) => r.wt - rows[0].wt), min = Math.min(...list), max = Math.max(...list);
      const days = daysBetween(rows[0].dt, rows.at(-1).dt);
      ctx.fillText(t("chart.change") + " \xB7 " + signedWeight(list.at(-1)) + " / " + days + t("sht.days"), border, 26 * scale, w - border * 2);
      ctx.lineWidth = 3 * scale;
      ctx.beginPath();
      rows.forEach((r, i) => ctx.lineTo(border + daysBetween(rows[0].dt, r.dt) * (w - 2 * border) / (days || 1), h - border - (list[i] - min) * (h - offset - border) / (max - min || 1)));
      ctx.stroke();
    } else {
      if (dark !== (document.body.dataset.theme === "midnight")) {
        ctx.fillStyle = dark ? "#fff" : "#151629";
        ctx.fillRect(0, offset, w, h - offset);
        ctx.fillStyle = dark ? "#fff" : "#17213c";
      }
      const factor = Math.min(w / canvas.width, (h - offset) / canvas.height);
      ctx.drawImage(canvas, (w - canvas.width * factor) / 2, offset + (h - offset - canvas.height * factor) / 2, canvas.width * factor, canvas.height * factor);
      ctx.fillText(t("section.chart") + " (kg) \xB7 " + rows[0].dt + " \u2013 " + rows.at(-1).dt, border, 22 * scale, w - border * 2);
      ctx.fillText(app.querySelector(".chart-legend")?.innerText.replace(/\s+/g, " ") || "", border, 45 * scale, w - border * 2);
    }
    const blob = await new Promise((resolve) => image.toBlob(resolve, "image/png"));
    if (!blob) {
      setStatus(t("share.error"), "error");
      return;
    }
    const preview = URL.createObjectURL(blob);
    openSheet(t("share.chart"), `<img style="width:100%" alt="${t("share.chart")}" src="${preview}">`, t("share.chart"), () => {
      downloadFile(blob, "weight-chart.png", "image/png").catch((e) => {
        if (e.name !== "AbortError") setStatus(t("share.error"), "error");
      });
    });
    const sheet = document.querySelector("dialog.record-sheet");
    const watcher = new MutationObserver(() => {
      if (!sheet.isConnected) {
        URL.revokeObjectURL(preview);
        watcher.disconnect();
      }
    });
    watcher.observe(document.body, { childList: true });
  } catch (error) {
    if (error.name === "AbortError") return;
    setStatus(t("share.error"), "error");
  }
}
function spawnConfetti() {
  const container = document.getElementById("confettiContainer");
  if (!container) return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const colors = ["#ff0000", "#ff9a00", "#d0de21", "#4fdc4a", "#3fdad8", "#2f6bec", "#8b45db", "#ec4899"];
  const shapes = ["circle", "square", "star"];
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < 80; i++) {
    const el = document.createElement("div");
    el.className = "confetti";
    const shape = shapes[Math.floor(Math.random() * shapes.length)];
    const size = 6 + Math.random() * 10;
    el.style.left = `${Math.random() * 100}%`;
    el.style.top = `${-10 + Math.random() * 20}%`;
    el.style.width = `${size}px`;
    el.style.height = `${size}px`;
    el.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
    el.style.setProperty("--confetti-delay", `${Math.random() * 1.2}s`);
    el.style.setProperty("--confetti-duration", `${1.5 + Math.random() * 2}s`);
    if (shape === "circle") el.style.borderRadius = "50%";
    else if (shape === "star") {
      el.style.borderRadius = "2px";
      el.style.transform = `rotate(${Math.random() * 360}deg)`;
    }
    el.style.opacity = `${0.7 + Math.random() * 0.3}`;
    fragment.appendChild(el);
  }
  container.appendChild(fragment);
  setTimeout(() => {
    container.innerHTML = "";
  }, 4e3);
}
async function exportData(password) {
  if (sampleReadonly()) return;
  const payload = backupPayload(state, app.querySelector("#backupMode").value);
  const protect = typeof password === "string";
  try {
    const content = protect ? JSON.stringify(await protectBackup(payload, password)) : JSON.stringify(payload, null, 2);
    if (new Blob([content]).size > 16 * 1024 * 1024) return setStatus(lang("\u5FA9\u5143\u3067\u304D\u308B\u30B5\u30A4\u30BA\u3092\u8D85\u3048\u307E\u3059\u3002\u5C65\u6B74\u304B\u3089\u5206\u5272\u4FDD\u5B58\u3057\u3066\u304F\u3060\u3055\u3044\u3002", "File exceeds restore limit. Export subsets from history."), "error");
    await downloadFile(content, `weight-rainbow-${todayLocal()}${protect ? "-protected" : ""}.json`, "application/json");
    if (!updateTransfer({ at: todayLocal(), dates: payload.records.map((r) => r.dt) })) return setStatus(lang("\u66F8\u304D\u51FA\u3057\u3092\u958B\u59CB\u3057\u307E\u3057\u305F\u304C\u65E5\u4ED8\u3092\u4FDD\u5B58\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F\u3002", "Export started. Could not save date."), "error");
    setStatus(t("status.exported"));
  } catch (error) {
    if (error.name !== "AbortError") setStatus(t("export.error"), "error");
  }
}
async function resetData(all = false) {
  if (sampleReadonly()) return;
  const msg = state.records.length ? `${t("confirm.reset")}

(${recordCount(state.records.length)})` : t("confirm.reset");
  if (all === true) {
    if (!window.confirm(lang("\u8A18\u9332\u3001\u30D7\u30ED\u30D5\u30A3\u30FC\u30EB\u3001\u76EE\u6A19\u3001\u901A\u77E5\u3001\u8A2D\u5B9A\u3092\u3059\u3079\u3066\u6D88\u53BB\u3057\u307E\u3059\u3002\u5143\u306B\u623B\u305B\u307E\u305B\u3093\u3002", "Erase all records, profile, goals, reminders and settings? This cannot be undone."))) return;
    if (blocked || conflict || savingReminder) return setStatus(t("status.storageError"), "error");
    try {
      stopCapture();
      if (isNativePlatform) {
        await queueReminder(false);
        await LocalNotifications.cancel({ notifications: [{ id: 90500 }] });
      }
      if (!persist({ records: [], draft: {}, transfer: {}, profile: createDefaultProfile(), settings: createDefaultSettings() }, ["records", "draft", "transfer", "profile", "settings"])) {
        if (isNativePlatform && state.settings.reminderEnabled) await queueReminder(true, state.settings.reminderTime, state.settings.skipRecorded, true);
        return setStatus(t("status.storageError"), "error");
      }
      localStorage.removeItem(STORAGE_KEYS.firstLaunchDone);
      location.reload();
    } catch {
      setStatus(t("reminder.failed"), "error");
    }
    return;
  }
  if (!window.confirm(msg + "\n" + lang("\u4E0B\u66F8\u304D\u30FB\u63A7\u3048\u30FB\u9031\u30E1\u30E2\u30FB\u8EAB\u9577\u5C65\u6B74\u30FB\u53D6\u8FBC\u5C65\u6B74\u30FB\u3054\u307F\u7BB1\u3082\u6D88\u53BB\u3057\u307E\u3059\u3002", "Drafts, local copies, weekly notes, height and import history and trash will also be cleared."))) return;
  stopCapture();
  const retained = { ...state.settings };
  for (const key of ["weekNotes", "heights", "events7", "filePresets", "columnPreset", "goalHistory", "goalSteps"]) delete retained[key];
  if (!persist({ records: [], draft: {}, transfer: {}, settings: retained, profile: createDefaultProfile() }, ["records", "draft", "transfer", "profile", "settings"])) {
    setStatus(t("status.storageError"), "error");
    return;
  }
  clearTimeout(undoTimer);
  lastUndoState = null;
  state = {
    ...loadState(),
    profile: createDefaultProfile(),
    settings: retained
  };
  applyRestored(null, retained);
  importSession++;
  chosenDays.clear();
  customRange = graphFilter = compareStart = null;
  heatDate = weekFocus = lastSavedDay = grouping = "";
  state.records = [];
  state.form = {
    weight: "",
    date: todayLocal(),
    imageName: "",
    pickerInt: 65,
    pickerDec: 0,
    bodyFat: "",
    note: ""
  };
  profileDraft = { ...state.profile };
  refreshReminder();
  calendarYear = (/* @__PURE__ */ new Date()).getFullYear();
  calendarMonth = (/* @__PURE__ */ new Date()).getMonth();
  pageIndex = 0;
  explicitDate = false;
  quickWeight = 65;
  voiceTranscript = "";
  detectedWeights = [];
  imagePreviewUrl = "";
  activeEntryMode = weightSource = "manual";
  showAllRecords = false;
  showMonthlyStats = false;
  showAdvancedAnalytics = false;
  recordSearchQuery = "";
  extraFilters = { sources: [] };
  recordDateFrom = "";
  recordDateTo = "";
  setStatus(t("status.reset"));
}
function drawChart(chartRecords = graphRows()) {
  const canvas = document.getElementById("chart");
  if (!canvas) return;
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const pixelWidth = Math.round(rect.width * dpr);
  const pixelHeight = Math.round(rect.height * dpr);
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, rect.width, rect.height);
  const width = rect.width;
  const height = rect.height;
  if (width < 1 || height < 1) return;
  const cs = getComputedStyle(document.body);
  const isMidnight = document.body.dataset.theme === "midnight";
  if (!chartRecords.length) {
    context.fillStyle = cs.getPropertyValue("--muted").trim() || "#7c7f9b";
    context.textAlign = "center";
    context.font = "32px sans-serif";
    context.fillText("\u{1F4CA}", width / 2, height / 2 - 16);
    context.font = "14px sans-serif";
    context.fillText(t("chart.empty"), width / 2, height / 2 + 16);
    return;
  }
  const weights = chartRecords.map((record) => record.wt);
  const trendForecast = state.settings.logOnly || state.settings.noForecast || grouping || state.settings.dotsOnly ? null : calcTrendForecast(chartRecords);
  const windowCount = Math.max(2, Math.min(90, parseInt(state.settings.averageWindow) || 7));
  const averageVisible = !state.settings.noAverage && !state.settings.dotsOnly && chartRecords.length > windowCount;
  const forecastWidth = trendForecast?.forecast.length > 1 ? (width - 80) * 0.24 : 0;
  if (forecastWidth) weights.push(...trendForecast.forecast.map((p) => p.weight));
  const historicalBand = priorRange(chartRecords);
  if (historicalBand) weights.push(historicalBand.low, historicalBand.high);
  const band = state.settings.logOnly ? null : state.settings.band;
  if (band) weights.push(band.low, band.high);
  const bounds = state.settings.fixedAxis;
  const min = Math.min(Math.min(...weights) - 1, bounds?.low ?? Infinity);
  const max = Math.max(Math.max(...weights) + 1, bounds?.high ?? -Infinity);
  const range = max - min || 2;
  const padX = 40;
  const padY = 28;
  const timestamps = chartRecords.map((r) => Date.parse(r.dt));
  const span = timestamps.at(-1) - timestamps[0];
  const toX = (index) => span ? padX + (timestamps[index] - timestamps[0]) / span * (width - padX * 2 - forecastWidth) : width / 2;
  const showLine = (name, visible) => {
    const item = app.querySelector(`[data-line="${name}"]`);
    if (item) item.style.display = visible ? "" : "none";
  };
  showLine("forecast", forecastWidth > 0);
  showLine("average", averageVisible);
  const toY = (weight) => height - padY - (weight - min) / range * (height - padY * 2);
  const gradient = context.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, cs.getPropertyValue("--accent").trim() || "#ff5f6d");
  gradient.addColorStop(0.5, cs.getPropertyValue("--accent-2").trim() || "#7c3aed");
  gradient.addColorStop(1, cs.getPropertyValue("--accent-3").trim() || "#0ea5e9");
  context.save();
  if (historicalBand) {
    context.fillStyle = "rgba(103,108,218,.18)";
    context.fillRect(padX, toY(historicalBand.high), width - padX * 2, Math.max(1, toY(historicalBand.low) - toY(historicalBand.high)));
  }
  if (band) {
    context.fillStyle = "rgba(22,165,119,.19)";
    context.fillRect(padX, toY(band.high), width - padX * 2, toY(band.low) - toY(band.high));
  }
  if (state.settings.gridDays && span) {
    context.strokeStyle = isMidnight ? "#ffffff33" : "#1a2f5529";
    const days = span / 864e5;
    for (let i = 0; i <= days; i++) {
      const d = new Date(timestamps[0] + i * 864e5);
      if (days < 46 ? d.getUTCDay() !== 6 : d.getUTCDate() !== 1 || days > 550 && d.getUTCMonth() !== 0) continue;
      const x = padX + i / days * (width - padX * 2 - forecastWidth);
      context.beginPath();
      context.moveTo(x, padY);
      context.lineTo(x, height - padY);
      context.stroke();
    }
  }
  context.restore();
  context.strokeStyle = isMidnight ? "rgba(139,146,176,0.14)" : "rgba(120,130,180,0.18)";
  context.lineWidth = 1;
  for (let index = 0; index < 5; index += 1) {
    const y = padY + index / 4 * (height - padY * 2);
    context.beginPath();
    context.moveTo(padX, y);
    context.lineTo(width - padX, y);
    context.stroke();
    const weightLabel = (max - index / 4 * range).toFixed(1);
    context.fillStyle = cs.getPropertyValue("--muted").trim() || "#6b7280";
    context.font = "11px sans-serif";
    context.textAlign = "right";
    context.fillText(weightLabel, padX - 6, y + 4);
  }
  const bmiZones = state.settings.logOnly ? null : calcBMIZoneWeights(state.profile.heightCm);
  if (bmiZones) {
    const zoneAlpha = isMidnight ? 0.12 : 0.08;
    const zones = [
      { from: min, to: Math.min(bmiZones.underMax, max), color: `rgba(59, 130, 246, ${zoneAlpha})`, label: t("bmi.under") },
      { from: Math.max(bmiZones.underMax, min), to: Math.min(bmiZones.normalMax, max), color: `rgba(16, 185, 129, ${zoneAlpha})`, label: t("bmi.normal") },
      { from: Math.max(bmiZones.normalMax, min), to: Math.min(bmiZones.overMax, max), color: `rgba(245, 158, 11, ${zoneAlpha})`, label: t("bmi.over") },
      { from: Math.max(bmiZones.overMax, min), to: max, color: `rgba(239, 68, 68, ${zoneAlpha})`, label: t("bmi.obese") }
    ];
    context.save();
    for (const zone of zones) {
      if (zone.from >= zone.to) continue;
      const y1 = toY(zone.to);
      const y2 = toY(zone.from);
      context.fillStyle = zone.color;
      context.fillRect(padX, y1, width - padX * 2, y2 - y1);
      context.fillStyle = isMidnight ? "rgba(139,146,176,0.6)" : "rgba(120,130,180,0.5)";
      context.font = "9px sans-serif";
      context.textAlign = "right";
      const labelY = (y1 + y2) / 2 + 3;
      if (y2 - y1 > 14) {
        context.fillText(zone.label, width - padX - 4, labelY);
      }
    }
    context.restore();
  }
  context.strokeStyle = gradient;
  context.lineWidth = chartRecords.length > 60 ? 1.5 : chartRecords.length > 30 ? 2 : 3;
  context.lineJoin = "round";
  context.lineCap = "round";
  if (!state.settings.dotsOnly) {
    context.save();
    for (const gap of [false, true]) {
      context.setLineDash(gap ? [1, 5] : state.settings.lineStyle === "dash" ? [9, 5] : []);
      context.beginPath();
      for (let i = 1; i < chartRecords.length; i++) {
        if (timestamps[i] - timestamps[i - 1] > (grouping === "week" ? 7 : grouping === "month" ? 31 : 1) * 864e5 !== gap) continue;
        context.moveTo(toX(i - 1), toY(chartRecords[i - 1].wt));
        context.lineTo(toX(i), toY(chartRecords[i].wt));
      }
      context.stroke();
    }
    context.restore();
  }
  const dotOuter = chartRecords.length > 60 ? 3 : chartRecords.length > 30 ? 4.5 : 6;
  const dotInner = chartRecords.length > 60 ? 2 : chartRecords.length > 30 ? 3 : 4;
  context.fillStyle = gradient;
  chartRecords.forEach((record, index) => {
    const x = toX(index);
    const y = toY(record.wt);
    context.beginPath();
    context.arc(x, y, dotOuter, 0, Math.PI * 2);
    context.fillStyle = cs.getPropertyValue("--surface-strong").trim() || "white";
    context.fill();
    context.beginPath();
    context.arc(x, y, dotInner, 0, Math.PI * 2);
    context.fillStyle = gradient;
    context.fill();
  });
  if (state.settings.annotate) {
    context.save();
    context.fillStyle = cs.getPropertyValue("--ink");
    context.font = "11px system-ui";
    const values = chartRecords.map((r) => r.wt), low = values.indexOf(Math.min(...values)), high = values.indexOf(Math.max(...values));
    chartRecords.forEach((r, i) => {
      if (i === high || i === low || r.note) context.fillText((r.note ? "\u270E " : "") + (i === high || i === low ? r.wt : ""), toX(i), toY(r.wt) - 10);
    });
    context.restore();
  }
  if (averageVisible) {
    const movingAvg = [];
    for (let i = 0; i < chartRecords.length; i++) {
      const windowSize = Math.min(windowCount, i + 1);
      let sum = 0;
      for (let j = i - windowSize + 1; j <= i; j++) sum += chartRecords[j].wt;
      movingAvg.push(sum / windowSize);
    }
    context.save();
    context.setLineDash([4, 4]);
    context.strokeStyle = cs.getPropertyValue("--accent-3").trim() || "#0ea5e9";
    context.lineWidth = 1.5;
    context.globalAlpha = 0.6;
    context.beginPath();
    movingAvg.forEach((avg2, i) => {
      if (i < windowCount - 1) return;
      const x = toX(i);
      const y = toY(avg2);
      if (i === windowCount - 1) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.stroke();
    context.restore();
  }
  const goalWeight = validateWeight(state.settings.goalWeight).weight;
  const goalVisible = !state.settings.logOnly && !state.settings.noLineGoal && !state.settings.dotsOnly && Number.isFinite(goalWeight) && goalWeight >= min && goalWeight <= max;
  showLine("goal", goalVisible);
  if (goalVisible) {
    const goalY = toY(goalWeight);
    context.save();
    context.setLineDash([8, 6]);
    context.strokeStyle = cs.getPropertyValue("--ok").trim() || "#10b981";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(padX, goalY);
    context.lineTo(width - padX, goalY);
    context.stroke();
    context.setLineDash([]);
    context.fillStyle = cs.getPropertyValue("--ok").trim() || "#10b981";
    context.font = "bold 11px sans-serif";
    context.textAlign = "left";
    context.fillText(`${t("goal.title")} ${goalWeight.toFixed(1)}`, padX + 4, goalY - 6);
    context.restore();
  }
  if (trendForecast && trendForecast.forecast.length >= 2) {
    context.save();
    context.setLineDash([3, 5]);
    context.strokeStyle = cs.getPropertyValue("--accent-2").trim() || "#ff9a00";
    context.lineWidth = 1.5;
    context.globalAlpha = 0.5;
    context.beginPath();
    const lastX = toX(chartRecords.length - 1);
    const lastY = toY(chartRecords[chartRecords.length - 1].wt);
    context.moveTo(lastX, lastY);
    const totalDays = trendForecast.forecast[trendForecast.forecast.length - 1].dayOffset;
    const pxPerDay = totalDays > 0 ? (width - padX - lastX) * 0.8 / totalDays : 0;
    for (const pt of trendForecast.forecast) {
      if (pt.dayOffset === 0) continue;
      const fx = lastX + pt.dayOffset * pxPerDay;
      const fy = toY(Math.max(min, Math.min(max, pt.weight)));
      if (fx > width - padX) break;
      context.lineTo(fx, fy);
    }
    context.stroke();
    const lastPt = trendForecast.forecast[Math.min(trendForecast.forecast.length - 1, 7)];
    if (lastPt) {
      const labelX = Math.min(lastX + lastPt.dayOffset * pxPerDay, width - padX - 40);
      const labelY = toY(Math.max(min, Math.min(max, lastPt.weight)));
      context.setLineDash([]);
      context.globalAlpha = 0.7;
      context.fillStyle = cs.getPropertyValue("--accent-2").trim() || "#ff9a00";
      context.font = "9px sans-serif";
      context.textAlign = "left";
      context.fillText(t("chart.forecast"), labelX + 4, labelY - 4);
    }
    context.restore();
  }
  const todayStr = todayLocal();
  const todayIdx = chartRecords.findIndex((r) => r.dt === todayStr);
  if (todayIdx >= 0) {
    const tx = toX(todayIdx);
    context.save();
    context.setLineDash([2, 3]);
    context.strokeStyle = cs.getPropertyValue("--accent").trim() || "#ff5f6d";
    context.lineWidth = 1;
    context.globalAlpha = 0.4;
    context.beginPath();
    context.moveTo(tx, padY);
    context.lineTo(tx, height - padY);
    context.stroke();
    context.restore();
  }
  context.save();
  if (span) for (const item of state.settings.events7 || []) {
    const ratio = (Date.parse(item.dt) - timestamps[0]) / span;
    if (!(ratio >= 0 && ratio <= 1)) continue;
    const x = padX + ratio * (width - padX * 2 - forecastWidth);
    context.fillStyle = context.strokeStyle = isMidnight ? "white" : "#624ca7";
    context.beginPath();
    context.moveTo(x, padY);
    context.lineTo(x, height - padY);
    context.stroke();
    context.textAlign = "center";
    context.fillText(item.name, Math.min(width - 44, Math.max(44, x)), 16, 84);
  }
  const alpha = +state.settings.smooth7;
  if (alpha > 0 && alpha < 1 && !state.settings.dotsOnly) {
    let previous = chartRecords[0].wt;
    context.strokeStyle = isMidnight ? "white" : "#624ca7";
    context.lineWidth = 2;
    context.beginPath();
    chartRecords.forEach((r, i) => {
      previous += alpha * (r.wt - previous);
      context.lineTo(toX(i), toY(previous));
    });
    context.stroke();
  }
  context.restore();
  if (state.settings.highlightMatches && !grouping) {
    const dates = new Set(matchingRecords().map((r) => r.dt));
    context.save();
    context.strokeStyle = isMidnight ? "white" : "#12255f";
    context.lineWidth = 2;
    chartRecords.forEach((r, i) => {
      if (dates.has(r.dt)) {
        context.beginPath();
        context.arc(toX(i), toY(r.wt), 7, 0, Math.PI * 2);
        context.stroke();
      }
    });
    context.restore();
  }
  context.fillStyle = cs.getPropertyValue("--muted").trim() || "#6b7280";
  context.font = "12px sans-serif";
  context.textAlign = "center";
  [0, Math.floor((chartRecords.length - 1) / 2), chartRecords.length - 1].filter((value, index, array) => array.indexOf(value) === index).forEach((index) => {
    const record = chartRecords[index];
    const showYear = chartRecords[0].dt.slice(0, 4) !== chartRecords.at(-1).dt.slice(0, 4);
    if (index && index !== chartRecords.length - 1 && Math.min(toX(index) - toX(0), toX(chartRecords.length - 1) - toX(index)) < (showYear ? 76 : 48)) return;
    context.fillText(showYear ? record.dt : record.dt.slice(5), toX(index), height - 8);
  });
  if (canvas._chartClickHandler) {
    canvas.removeEventListener("click", canvas._chartClickHandler);
  }
  if (canvas._chartMoveHandler) {
    canvas.removeEventListener("mousemove", canvas._chartMoveHandler);
  }
  if (canvas._chartLeaveHandler) {
    canvas.removeEventListener("mouseleave", canvas._chartLeaveHandler);
  }
  const tip = document.getElementById("chartTooltip");
  let selected = chartRecords.length - 1;
  const mark = document.createElement("span");
  mark.style.cssText = "position:absolute;border:3px solid var(--accent);background:white;width:13px;height:13px;transform:translate(-50%,-50%);border-radius:50%;pointer-events:none";
  canvas.parentElement.style.position = "relative";
  canvas.parentElement.querySelector("[data-point]")?.remove();
  mark.dataset.point = "";
  canvas.after(mark);
  const hide = () => {
    mark.hidden = true;
    tip.style.display = "none";
  };
  hide();
  const show = (i) => {
    clearTimeout(canvas._tooltipTimer);
    selected = Math.max(0, Math.min(chartRecords.length - 1, i));
    const r = chartRecords[selected];
    const edit = app.querySelector("#editPoint");
    if (edit) {
      edit.hidden = false;
      edit.dataset.date = r.dt;
      edit.textContent = r.dt + " \xB7 " + t("records.edit");
    }
    mark.hidden = false;
    mark.style.left = canvas.offsetLeft + toX(selected) + "px";
    mark.style.top = canvas.offsetTop + toY(r.wt) + "px";
    tip.textContent = `${r.count ? r.start + " \u2013 " + r.dt + " (" + r.count + ")" : r.dt} \xB7 ${r.wt}kg${r.bmi ? ` \xB7 BMI ${r.bmi}` : ""}${r.bf ? ` \xB7 ${t("bodyFat.label")} ${r.bf}%` : ""}${r.note ? " \xB7 " + Array.from(r.note).slice(0, 42).join("") + (Array.from(r.note).length > 42 ? "\u2026" : "") : ""}`;
    const base = compareStart || (state.settings.percentage ? chartRecords[0] : null);
    if (base) {
      const change2 = r.wt - base.wt;
      tip.textContent += " \xB7 " + base.dt + " \u2192 " + r.dt + " \xB7 " + daysBetween(base.dt, r.dt) + t("sht.days") + " \xB7 " + (state.settings.percentage ? (100 * change2 / base.wt).toFixed(2) + "%" : signedWeight(change2));
    }
    tip.style.display = "block";
  };
  canvas.onkeydown = (event) => {
    const keys = { ArrowLeft: selected - 1, ArrowRight: selected + 1, Home: 0, End: chartRecords.length - 1 };
    if (event.key === "Escape") return hide();
    if (!Object.prototype.hasOwnProperty.call(keys, event.key)) return;
    event.preventDefault();
    show(keys[event.key]);
  };
  canvas.onblur = hide;
  const showTooltipForEvent = (e) => {
    const point = e.touches?.[0] || e, box = canvas.getBoundingClientRect();
    const cx = point.clientX - box.left;
    const cy = point.clientY - box.top;
    let left = 0, right = timestamps.length - 1;
    while (left < right) {
      const mid = left + right >> 1;
      if (toX(mid) < cx - 30) left = mid + 1;
      else right = mid;
    }
    let nearest = -1, distance = 30;
    for (let i = left; i < timestamps.length && toX(i) <= cx + 30; i++) {
      const d = Math.hypot(toX(i) - cx, toY(chartRecords[i].wt) - cy);
      if (d <= distance) {
        nearest = i;
        distance = d;
      }
    }
    if (nearest >= 0) show(nearest);
    else hide();
  };
  canvas._chartClickHandler = (e) => {
    showTooltipForEvent(e);
    canvas._tooltipTimer = setTimeout(hide, 3e3);
  };
  canvas._chartMoveHandler = showTooltipForEvent;
  canvas._chartLeaveHandler = hide;
  canvas.addEventListener("click", canvas._chartClickHandler);
  canvas.addEventListener("mousemove", canvas._chartMoveHandler);
  canvas.addEventListener("mouseleave", canvas._chartLeaveHandler);
  if (canvas._chartTouchHandler) canvas.removeEventListener("touchmove", canvas._chartTouchHandler);
  canvas._chartTouchHandler = showTooltipForEvent;
  canvas.addEventListener("touchmove", showTooltipForEvent, { passive: true });
  canvas.ontouchend = () => {
    canvas._tooltipTimer = setTimeout(hide, 2e3);
  };
}
function signedWeight(weight) {
  const value = Math.round(weight * 100) / 100;
  return `${value > 0 ? "+" : ""}${value.toFixed(Number.isInteger(value * 10) ? 1 : 2)}kg`;
}
function escapeAttr(value) {
  return String(value ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function saveGoal() {
  goalDraft = app.querySelector("#goalWeight").value;
  storeGoal();
}
function queueReminder(enabled, time, skipRecorded, background = false, prefs = state.settings) {
  if (sampleMode) return Promise.resolve();
  const run = async () => {
    const ids = await configureReminder(LocalNotifications, enabled, time, prefs.neutralReminder ? lang("\u304A\u77E5\u3089\u305B", "Reminder") : t("app.title"), prefs.neutralReminder ? lang("\u4ECA\u65E5\u306E\u8A18\u9332\u3092\u78BA\u8A8D\u3057\u307E\u3057\u3087\u3046", "Check today's entry") : t("reminder.body"), {
      snoozeAt: prefs.snoozeAt,
      snoozeDay: prefs.snoozeDay,
      retryTime: prefs.retryTime,
      fixedOffset: prefs.fixedOffset,
      soundOn: prefs.soundOn,
      reminderDays: prefs.reminderDays,
      weekendTime: prefs.weekendTime,
      pauseThrough: prefs.pauseThrough,
      skipRecorded,
      background,
      recorded: state.records.some((r) => r.dt === todayLocal())
    });
    if (ids) await verifyReminders(LocalNotifications, enabled, skipRecorded, ids);
  };
  reminderQueue = reminderQueue.then(run, run);
  return reminderQueue;
}
async function checkReminderPermission() {
  const settings = state.settings;
  if (sampleMode || !settings.reminderEnabled || savingReminder || blocked || conflict) return;
  try {
    const granted = isNativePlatform ? (await LocalNotifications.checkPermissions()).display === "granted" : "Notification" in window && Notification.permission === "granted";
    if (state.settings !== settings || savingReminder) return;
    if (granted) {
      if (isNativePlatform) {
        await reminderQueue.catch(() => {
        });
        if (state.settings !== settings || savingReminder) return;
        await verifyReminders(LocalNotifications, true, usesSlots(settings));
      }
      return;
    }
    const updated = { ...settings, reminderEnabled: false };
    if (!persist({ settings: updated }, ["settings"])) return setStatus(t("status.storageError"), "error");
    state.settings = updated;
    reminderDraft.reminderEnabled = false;
    initReminder();
    if (isNativePlatform) await queueReminder(false);
    setStatus(t("status.permissionDenied"), "error");
  } catch {
    setStatus(t("reminder.failed"), "error");
  }
}
function refreshReminder() {
  if (!blocked && !conflict && !savingReminder && isNativePlatform && state.settings.reminderEnabled && usesSlots(state.settings))
    queueReminder(true, state.settings.reminderTime, state.settings.skipRecorded, true).catch(() => setStatus(t("reminder.failed"), "error"));
}
async function restoreReminder() {
  const { reminderEnabled, reminderTime, skipRecorded } = state.settings;
  try {
    await queueReminder(reminderEnabled, reminderTime, skipRecorded);
  } catch {
    throw Error("rollback");
  }
}
async function saveReminder() {
  if (sampleReadonly()) return;
  if (savingReminder) return;
  if (reminderDraft.reminderEnabled && !reminderDraft.reminderTime)
    return setStatus(lang("\u901A\u77E5\u6642\u523B\u3092\u5165\u529B\u3057\u3066\u304F\u3060\u3055\u3044\u3002", "Choose a reminder time."), "error");
  const reminderDays = Array.from(app.querySelectorAll("[data-weekday]:checked"), (e) => +e.dataset.weekday);
  if (reminderDraft.reminderEnabled && !reminderDays.length) return setStatus(lang("\u66DC\u65E5\u3092\u9078\u3093\u3067\u304F\u3060\u3055\u3044", "Select at least one day"), "error");
  const retryTime = app.querySelector("#retryTime")?.value || "";
  if (reminderDraft.reminderEnabled && retryTime && (retryTime <= reminderDraft.reminderTime || retryTime <= app.querySelector("#weekendTime").value)) return setStatus(lang("\u4E88\u5099\u901A\u77E5\u306F\u901A\u5E38\u901A\u77E5\u3088\u308A\u5F8C\u306B\u8A2D\u5B9A\u3057\u3066\u304F\u3060\u3055\u3044\u3002", "Choose a fallback after the normal reminder."), "error");
  const schedule = { snoozeAt: null, snoozeDay: null, retryTime, soundOn: !!app.querySelector("#soundOn")?.checked, fixedOffset: app.querySelector("#fixedOffset")?.checked ? (/* @__PURE__ */ new Date()).getTimezoneOffset() : null, reminderDays, weekendTime: app.querySelector("#weekendTime").value, pauseThrough: app.querySelector("#pauseThrough").value, neutralReminder: app.querySelector("#neutralReminder").checked };
  savingReminder = true;
  const button = app.querySelector('[data-action="save-reminder"]');
  if (button) button.disabled = true;
  const controls = app.querySelectorAll("#skipRecorded, #reminderEnabled, #reminderTime");
  controls.forEach((field) => field.disabled = true);
  const enabled = reminderDraft.reminderEnabled;
  const time = reminderDraft.reminderTime || "21:00";
  const skipRecorded = Boolean(reminderDraft.skipRecorded);
  try {
    if (isNativePlatform) {
      try {
        await queueReminder(enabled, time, skipRecorded, false, schedule);
      } catch (error) {
        if (error.message !== "denied") await restoreReminder();
        throw error;
      }
    } else if (enabled) {
      if (!("Notification" in window)) throw new Error("unsupported");
      const permission = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
      if (permission !== "granted") throw new Error("denied");
    }
    const settings = { ...state.settings, ...schedule, reminderEnabled: enabled, reminderTime: time, skipRecorded };
    if (!persist({ settings }, ["settings"])) {
      if (isNativePlatform) await restoreReminder();
      setStatus(t("status.storageError"), "error");
      return;
    }
    state.settings = settings;
    reminderDraft = { ...settings };
    initReminder();
    setStatus(t("reminder.saved"));
  } catch (error) {
    reminderDraft = { ...state.settings };
    setStatus(error.message === "rollback" ? lang("\u5143\u306E\u901A\u77E5\u4E88\u7D04\u3092\u5FA9\u5143\u3067\u304D\u307E\u305B\u3093\u3002\u6642\u523B\u3092\u78BA\u8A8D\u3057\u3066\u518D\u4FDD\u5B58\u3057\u3066\u304F\u3060\u3055\u3044\u3002", "Could not restore reminders. Check the time and save again.") : error.message === "unsupported" ? lang("\u3053\u306E\u30D6\u30E9\u30A6\u30B6\u306F\u901A\u77E5\u306B\u5BFE\u5FDC\u3057\u3066\u3044\u307E\u305B\u3093\u3002", "Notifications are unavailable in this browser.") : error.message === "denied" ? t("status.permissionDenied") : t("reminder.failed"), "error");
  } finally {
    savingReminder = false;
    if (activeTab === "settings") render();
  }
}
function initReminder() {
  if (isNativePlatform) return refreshReminder();
  if (reminderTimer) {
    clearInterval(reminderTimer);
    reminderTimer = null;
  }
  if (!state.settings.reminderEnabled || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  let previous = /* @__PURE__ */ new Date();
  previous.setSeconds(0, 0);
  reminderTimer = setInterval(() => {
    const now = /* @__PURE__ */ new Date();
    const todayStr = todayLocal();
    const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const prefs = state.settings, weekday = now.getDay();
    if (prefs.pauseThrough && todayStr <= prefs.pauseThrough || prefs.reminderDays && !prefs.reminderDays.includes(weekday)) return;
    const targetTime = (weekday === 0 || weekday === 6) && prefs.weekendTime || prefs.reminderTime || "21:00";
    const target = /* @__PURE__ */ new Date(todayStr + "T" + targetTime);
    const due = previous <= target && now >= target || currentTime === targetTime;
    previous = now;
    if (due && reminderNotified !== todayStr && Notification.permission === "granted") {
      reminderNotified = todayStr;
      const hasRecordToday = state.records.some((r) => r.dt === todayStr);
      if (!hasRecordToday) {
        new Notification(prefs.neutralReminder ? lang("\u304A\u77E5\u3089\u305B", "Reminder") : t("app.title"), {
          body: prefs.neutralReminder ? lang("\u4ECA\u65E5\u306E\u8A18\u9332\u3092\u78BA\u8A8D\u3057\u307E\u3057\u3087\u3046", "Check today\u2019s entry") : t("reminder.body"),
          icon: "./assets/icon.svg"
        });
      }
    }
  }, 15e3);
}
function handlePhotoZoom() {
  if (!imagePreviewUrl) return;
  const ov = document.createElement("div");
  ov.style.cssText = "position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;cursor:zoom-out";
  ov.setAttribute("role", "dialog");
  ov.setAttribute("aria-label", t("photo.zoomHint"));
  const im = document.createElement("img");
  im.src = imagePreviewUrl;
  im.alt = t("entry.photoPreview");
  im.style.cssText = "max-width:95vw;max-height:95vh;object-fit:contain;border-radius:12px";
  ov.appendChild(im);
  ov.tabIndex = -1;
  const dismiss = () => {
    ov.remove();
    document.removeEventListener("keydown", onKey);
  };
  const onKey = (e) => {
    if (e.key === "Escape") dismiss();
  };
  ov.addEventListener("click", dismiss);
  document.addEventListener("keydown", onKey);
  document.body.appendChild(ov);
  ov.focus();
}
var resizeTimer;
window.addEventListener("resize", () => {
  if (activeTab !== "graph") return;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (activeTab === "graph") drawChart();
  }, 150);
});
window.addEventListener("beforeunload", () => {
  stopCapture();
  if (reminderTimer) clearInterval(reminderTimer);
});
window.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
    event.preventDefault();
    saveRecordFromPicker();
  }
  if (event.key === "Escape" && voiceActive) {
    event.preventDefault();
    void toggleVoiceInput();
  }
  if (event.key === "Escape" && rainbowVisible) {
    rainbowVisible = false;
    document.getElementById("rainbowOverlay")?.remove();
  }
  if ((event.metaKey || event.ctrlKey) && event.key === "k") {
    event.preventDefault();
    const searchInput = document.getElementById("recordSearch");
    if (searchInput) {
      searchInput.focus();
      searchInput.select();
    }
  }
});
function optionSave(changes, redraw = true) {
  const settings = { ...state.settings, ...changes };
  if (!persist({ settings })) {
    setStatus(t("status.storageError"), "error");
    return false;
  }
  state.settings = settings;
  Object.assign(settingsDraft, changes);
  if (redraw) render();
  return true;
}
function choice7(key, ja, en, options) {
  const selected = state.settings[key] ?? options[0][0];
  return `<label>${lang(ja, en)}<select data-pref="${key}">${options.map(([k, j, e]) => renderOption(k, selected, lang(j, e))).join("")}</select></label>`;
}
function flag(key, ja, en) {
  return `<label class="toggle7"><input type="checkbox" data-pref="${key}" ${state.settings[key] ? "checked" : ""}>${lang(ja, en)}</label>`;
}
function cmd(key, ja, en) {
  return `<button type="button" class="chip" data-do="${key}">${lang(ja, en)}</button>`;
}
function displayOptions() {
  const s = state.settings;
  return `<section class="panel options7"><h2>${lang("\u8868\u793A\u3068\u5165\u529B", "Display and entry")}</h2>
  ${choice7(
    "displayUnit",
    "\u6700\u65B0\u5024\u30FB\u5C65\u6B74\u30FB\u96C6\u8A08\u306E\u4F53\u91CD\uFF08\u5165\u529B\u30FB\u5DEE\u5206\u30FB\u8EF8\u306Fkg\uFF09",
    "Latest, history and summary weights (entry, changes and axes use kg)",
    [
      ["kg", "kg", "kg"],
      ["lb", "lb", "lb"]
    ]
  )}
  ${choice7("fontScale", "\u6587\u5B57\u30B5\u30A4\u30BA", "Text size", [
    ["100", "\u6A19\u6E96", "Default"],
    ["115", "\u5927", "Large"],
    ["130", "\u7279\u5927", "Larger"]
  ])}
  ${choice7("fieldFirst", "\u5148\u982D\u306B\u7F6E\u304F\u9805\u76EE", "First entry field", [
    ["", "\u4F53\u91CD", "Weight"],
    ["date", "\u65E5\u4ED8\u3068\u4F53\u8102\u80AA", "Date and body fat"],
    ["note", "\u30E1\u30E2", "Note"]
  ])}
  ${choice7("dateLocale", "\u5C65\u6B74\u306E\u65E5\u4ED8\u3068\u66DC\u65E5", "History date and weekday", [
    ["", "\u6A19\u6E96", "Default"],
    ["ja-JP", "\u65E5\u672C", "Japan"],
    ["en-US", "\u7C73\u56FD", "US"],
    ["en-GB", "\u82F1\u56FD", "UK"]
  ])}
  ${choice7("startTab", "\u8D77\u52D5\u753B\u9762", "Open on", [
    ["input", "\u5165\u529B", "Entry"],
    ["calendar", "\u30AB\u30EC\u30F3\u30C0\u30FC", "Calendar"],
    ["graph", "\u30B0\u30E9\u30D5", "Graph"],
    ["records", "\u5C65\u6B74", "History"],
    ["settings", "\u8A2D\u5B9A", "Settings"]
  ])}
  ${choice7("speechLocale", "\u97F3\u58F0\u8A8D\u8B58\u306E\u8A00\u8A9E", "Speech language", [
    ["", "\u753B\u9762\u3068\u540C\u3058", "Use app language"],
    ["ja-JP", "\u65E5\u672C\u8A9E", "Japanese"],
    ["en-US", "\u82F1\u8A9E", "English"]
  ])}
  ${choice7("startMode", "\u5165\u529B\u65B9\u6CD5", "Entry method", [
    ["manual", "\u624B\u5165\u529B", "Manual"],
    ["photo", "\u5199\u771F", "Photo"],
    ["voice", "\u97F3\u58F0", "Voice"]
  ])}
  ${choice7(
    "step",
    "\u5897\u6E1B\u5E45\uFF08kg\uFF09",
    "Step (kg)",
    ["0.1", "0.05", "0.2", "0.25", "0.5"].map((n) => [n, n, n])
  )}
  ${choice7("weeklyTarget", "\u6BCE\u9031\u306E\u8A18\u9332\u76EE\u6A19\uFF08\u6708\u66DC\u59CB\u307E\u308A\uFF09", "Weekly goal (Monday start)", [
    ["0", "\u8A2D\u5B9A\u306A\u3057", "Off"],
    ...Array.from({ length: 7 }, (_, i) => [String(i + 1), i + 1 + "\u65E5", i + 1 + " days"])
  ])}
  ${releaseNotes(false)}${cmd("previewTheme", "\u30C6\u30FC\u30DE\u3092\u8A66\u3059", "Preview theme")}
  ${flag(
    "logOnly",
    "\u8A18\u9332\u5C02\u7528\u30E2\u30FC\u30C9\uFF08\u8A55\u4FA1\u30FB\u76EE\u6A19\u30FB\u4E88\u6E2C\u3092\u975E\u8868\u793A\uFF09",
    "Log only: hide evaluations, goals and forecasts"
  )}
  ${flag("contrast", "\u9AD8\u30B3\u30F3\u30C8\u30E9\u30B9\u30C8", "High contrast")}
  ${flag("hideFat", "\u4F53\u8102\u80AA\u7387\u306E\u5165\u529B\u6B04\u3092\u96A0\u3059", "Hide body fat input")}
  ${flag("quiet", "\u52B1\u307E\u3057\u3068\u9054\u6210\u6F14\u51FA\u3092\u30AA\u30D5\uFF08\u7D99\u7D9A\u65E5\u6570\u306E\u307F\uFF09", "Disable encouragement and celebrations, keep streak")}
  ${flag("silent", "\u632F\u52D5\u3092\u30AA\u30D5", "Disable vibration")}
  ${flag("noForecast", "\u4E88\u6E2C\u3092\u96A0\u3059", "Hide forecasts")}
  ${flag("ring", "\u30DB\u30FC\u30E0\u306E\u76EE\u6A19\u3092\u30EA\u30F3\u30B0\u3067\u8868\u793A", "Goal ring on home")}
  ${flag("noGoal", "\u30DB\u30FC\u30E0\u3067\u76EE\u6A19\u3092\u96A0\u3059", "Hide goal on home")}
  ${flag("compact", "\u5C65\u6B74\u3092\u30B3\u30F3\u30D1\u30AF\u30C8\u306B\u8868\u793A", "Compact history")}
  ${flag("colorSource", "\u5165\u529B\u65B9\u6CD5\u3054\u3068\u306B\u5C65\u6B74\u3092\u8272\u5206\u3051", "Color history by source")}
  ${flag("noFilename", "\u4ECA\u5F8C\u306F\u5199\u771F\u540D\u3092\u4FDD\u5B58\u3057\u306A\u3044", "Do not save new photo filenames")}
  ${flag("weekGroups", "\u5C65\u6B74\u3092\u30DA\u30FC\u30B8\u5185\u3067\u9031\u3054\u3068\u306B\u307E\u3068\u3081\u308B", "Group each history page by week")}
  ${flag("chain", "\u904E\u53BB\u5206\u306E\u4FDD\u5B58\u5F8C\u306B\u7FCC\u65E5\u3078\u79FB\u52D5", "Advance one day after saving past entries")}
  ${flag("stickySave", "\u4FDD\u5B58\u30DC\u30BF\u30F3\u3092\u4E0B\u90E8\u306B\u56FA\u5B9A", "Sticky save button")}
  ${flag("simpleHome", "\u30DB\u30FC\u30E0\u3092\u8A18\u9332\u6E08\u307F\u8868\u793A\u3060\u3051\u306B\u3059\u308B", "Show only completion on home")}
  ${flag("hideNumbers", "\u8868\u793A\u3092\u8986\u3046\uFF08\u30BF\u30C3\u30D7\u3067\u89E3\u9664\uFF09", "Cover screen until tapped")}
  <label>${lang(
    "\u81EA\u5206\u306E\u30BF\u30B0\uFF08\u7A7A\u767D\u533A\u5207\u308A\uFF09",
    "Custom tags, separated by spaces"
  )}<input id="customTags" maxlength="150" value="${escapeAttr(s.customTags)}"></label>
  <label>${lang(
    "\u5B9A\u578B\u30E1\u30E2\uFF081\u884C\u306B1\u4EF6\uFF09",
    "Note templates, one per line"
  )}<textarea id="templates" maxlength="600">${escapeAttr(s.templates)}</textarea></label>
  <label>${lang(
    "\u4F53\u91CD\u8A08\u306E\u540D\u524D\uFF081\u884C1\u53F0\uFF09",
    "Scale names (one per line)"
  )}<textarea id="scales" maxlength="300">${escapeAttr(s.scales)}</textarea></label>
  ${cmd("templates", "\u30BF\u30B0\u30FB\u4F53\u91CD\u8A08\u30FB\u5B9A\u578B\u30E1\u30E2\u3092\u4FDD\u5B58", "Save tags, scales and templates")}
  ${cmd("tagPrefs", "\u30BF\u30B0\u306E\u8868\u793A\u30FB\u9806\u5E8F", "Tag labels and order")}</section>
  <section class="panel options7"><h2>${lang("\u30D8\u30EB\u30D7\u3068\u7BA1\u7406", "Help and data")}</h2>
  <input type="search" id="helpQuery" aria-label="${lang("\u30D8\u30EB\u30D7\u691C\u7D22", "Search help")}" placeholder="${lang(
    "\u30D8\u30EB\u30D7\u3092\u691C\u7D22",
    "Search help"
  )}">
  ${[
    [
      "\u901A\u77E5",
      "Reminders",
      "\u8A2D\u5B9A\u306E\u901A\u77E5\u3067\u6642\u523B\u3068\u66DC\u65E5\u3092\u9078\u3073\u3001\u901A\u77E5\u3092\u4FDD\u5B58\u3057\u307E\u3059\u3002\u7AEF\u672B\u306E\u8A31\u53EF\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
      "Set a time and days in Settings, save reminders and check device permissions."
    ],
    [
      "\u624B\u5165\u529B",
      "Manual entry",
      "\u65E5\u4ED8\u3068\u4F53\u91CD\u3092\u5165\u529B\u3057\u3001\u4FDD\u5B58\u3057\u3066\u304B\u3089\u5C65\u6B74\u3067\u78BA\u8A8D\u3057\u307E\u3059\u3002\u8EAB\u9577\u30FB\u540D\u524D\u30FB\u5E74\u9F62\u30FB\u5199\u771F\u306F\u4EFB\u610F\u3067\u3059\u3002",
      "Only date and weight are needed. Height, name, age and photos are optional."
    ],
    [
      "\u6A5F\u7A2E\u5909\u66F4\u30FB\u30D0\u30C3\u30AF\u30A2\u30C3\u30D7",
      "Move devices and back up",
      "\u8A18\u9332\u306F\u3053\u306E\u7AEF\u672B\u306E\u30A2\u30D7\u30EA\u5185\u306B\u4FDD\u5B58\u3055\u308C\u307E\u3059\u3002\u8A2D\u5B9A\u304B\u3089\u5168\u8A18\u9332\u306EJSON\u3092\u66F8\u304D\u51FA\u3057\u3001\u30D5\u30A1\u30A4\u30EB\u3092\u65B0\u7AEF\u672B\u3078\u79FB\u3057\u3066\u53D6\u308A\u8FBC\u307F\u307E\u3059\u3002\u4EF6\u6570\u30FB\u671F\u9593\u30FB\u91CD\u8907\u3092\u78BA\u8A8D\u3057\u3001\u79FB\u884C\u5148\u3067\u8A18\u9332\u3092\u78BA\u8A8D\u3059\u308B\u307E\u3067\u65E7\u7AEF\u672B\u3092\u6D88\u53BB\u3057\u306A\u3044\u3067\u304F\u3060\u3055\u3044\u3002\u901A\u77E5\u306F\u518D\u8A2D\u5B9A\u304C\u5FC5\u8981\u3067\u3059\u3002",
      "Records stay on this device. Export all data as JSON, transfer the file, import and compare counts, dates and duplicates before erasing the old device. Set up reminders again."
    ],
    [
      "\u30C7\u30FC\u30BF\u306E\u7BA1\u7406",
      "Data controls",
      "\u8A18\u9332\u30FB\u4E0B\u66F8\u304D\u30FB\u63A7\u3048\u306F\u7AEF\u672B\u5185\u3067\u3059\u3002\u66F8\u304D\u51FA\u3057\u305F\u30D5\u30A1\u30A4\u30EB\u306F\u4FDD\u5B58\u5148\u3067\u5225\u306B\u7BA1\u7406\u3057\u3066\u304F\u3060\u3055\u3044\u3002\u5171\u6709\u5148\u306F\u5171\u6709\u6642\u306B\u9078\u629E\u3057\u307E\u3059\u3002\u97F3\u58F0\u5165\u529B\u306F\u7AEF\u672B\u306E\u97F3\u58F0\u8A8D\u8B58\u30B5\u30FC\u30D3\u30B9\u3092\u4F7F\u3044\u307E\u3059\u3002",
      "Entries, drafts and local copies stay here. Manage exported files separately at the destination. Choose recipients when sharing. Speech input uses the device speech service."
    ],
    [
      "\u5C65\u6B74\u30FB\u524A\u9664",
      "History and deletion",
      "\u8A73\u7D30\u6761\u4EF6\u3067\u7D5E\u308A\u8FBC\u307F\u3001\u7DE8\u96C6\u3067\u65E5\u4ED8\u3084\u30E1\u30E2\u3092\u5909\u66F4\u3067\u304D\u307E\u3059\u3002\u524A\u9664\u5F8C\u306E\u53D6\u308A\u6D88\u3057\u306F8\u79D2\u9593\u3067\u3059\u3002",
      "Filter records and edit dates or notes. Undo is available for eight seconds after deletion."
    ],
    [
      "\u5199\u771F\u30FB\u97F3\u58F0",
      "Photo and voice",
      "\u64AE\u5F71\u6642\u306E\u307F\u30AB\u30E1\u30E9\u3092\u4F7F\u3044\u3001\u97F3\u58F0\u5165\u529B\u306B\u306F\u30DE\u30A4\u30AF\u3068\u97F3\u58F0\u8A8D\u8B58\u306E\u8A31\u53EF\u304C\u5FC5\u8981\u3067\u3059\u3002\u8868\u793A\u5024\u3092\u78BA\u8A8D\u3057\u3066\u4FDD\u5B58\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
      "Camera is needed only to take pictures. Speech requires microphone and recognition permission. Verify values before saving."
    ],
    [
      "\u30B0\u30E9\u30D5",
      "Chart",
      "\u671F\u9593\u3092\u9078\u629E\u3059\u308B\u3068\u305D\u306E\u671F\u9593\u306E\u96C6\u8A08\u304C\u5909\u308F\u308A\u307E\u3059\u3002\u70B9\u3092\u30BF\u30C3\u30D7\u3059\u308B\u3068\u8A73\u7D30\u304C\u51FA\u307E\u3059\u3002",
      "Select a date range to recalculate chart statistics. Tap a point for details."
    ]
  ].map(([a, b, c, d]) => `<details data-help><summary>${lang(a, b)}</summary><p>${lang(c, d)}</p></details>`).join("")}
  ${cmd("demo", "\u30B5\u30F3\u30D7\u30EB\u3067\u8A66\u3059", "Try sample records")}
  ${cmd("diagnostics", "\u500B\u4EBA\u60C5\u5831\u3092\u542B\u307E\u306A\u3044\u52D5\u4F5C\u60C5\u5831", "View anonymous diagnostics")}
  ${cmd("height7", "\u8EAB\u9577\u306E\u5909\u66F4\u65E5\u3092\u7BA1\u7406", "Height history")}
  ${cmd("eraseProfile", "\u30D7\u30ED\u30D5\u30A3\u30FC\u30EB\u306E\u307F\u6D88\u53BB", "Clear profile only")}
  ${cmd("defaults", "\u8868\u793A\u30FB\u5165\u529B\u8A2D\u5B9A\u3092\u521D\u671F\u5316", "Reset display and entry preferences")}</section>`;
}
function entryExtras() {
  const s = state.settings, recent = state.records.slice(-10).reverse();
  const notes = [
    ...new Set([...String(s.templates || "").split("\n"), ...recent.map((r) => r.note)].filter(Boolean))
  ];
  const count = state.records.filter((r) => r.dt >= monday(todayLocal()) && r.dt <= todayLocal()).length;
  return `${+s.weeklyTarget ? `<p>${lang("\u4ECA\u9031\u306E\u8A18\u9332", "This week")} \xB7 ${count} / ${s.weeklyTarget} (${Math.round(
    count / s.weeklyTarget * 100
  )}%)</p>` : ""}
  <details class="options7"><summary>${lang(
    "\u6700\u8FD1\u306E\u8A18\u9332\u30FB\u4E0B\u66F8\u304D\u30FB\u5B9A\u578B\u30E1\u30E2",
    "Recent entries, draft and templates"
  )}</summary>
  ${recent.length ? cmd("delta7", "\u524D\u56DE\u304B\u3089\u306E\u5897\u6E1B\u3092\u5165\u529B", "Enter change from latest") : ""}
  ${cmd("draft", "\u4E0B\u66F8\u304D\u3092\u7AEF\u672B\u306B\u4FDD\u5B58", "Save draft on device")}
  ${state.records.some((r) => r.dt === state.form.date) ? cmd("append", "\u30E1\u30E2\u3060\u3051\u8FFD\u8A18", "Append note only") : ""}
  ${state.draft?.date ? cmd("resume", "\u518D\u958B", "Resume") + cmd("discard", "\u7834\u68C4", "Discard") + `<p>${escapeAttr(state.draft.date)} \xB7 ${escapeAttr(state.draft.weight)}kg \xB7 ${escapeAttr(
    state.draft.note
  )}</p>` : ""}
  ${recent.map((r) => `<button type="button" class="chip" data-use-wt="${r.wt}">${r.dt} \xB7 ${r.wt}kg</button>`).join("")}
  ${notes.map((n) => `<button type="button" class="chip" data-use-note="${escapeAttr(n)}">${escapeAttr(n)}</button>`).join("")}
  </details>`;
}
function saveDraft(value) {
  if (!persist({ draft: value }, ["draft"])) return setStatus(t("status.storageError"), "error");
  state.draft = value;
  render();
}
function useWeight(w) {
  if (!validateWeight(w).valid) return;
  Object.assign(state.form, pickerValue(w), { weight: String(w) });
  weightSource = "manual";
  quickWeight = w;
  render();
}
function showHistoryDay(dt) {
  showHistoryRange(dt, dt);
}
function showHistoryRange(from, to, readings = "") {
  activeTab = "records";
  pageIndex = 0;
  extraFilters = readings ? { sources: [], readings } : { sources: [] };
  recordSearchQuery = "";
  recordDateFrom = from;
  recordDateTo = to;
  render();
  const advanced = app.querySelector("#advanced");
  if (readings && advanced) advanced.open = false;
  window.scrollTo(0, 0);
}
function bindOptions() {
  const s = state.settings;
  app.querySelectorAll(".tab-settings [data-pref], .tab-calendar [data-pref]").forEach(
    (el) => el.onchange = () => {
      const key = el.dataset.pref;
      optionSave({ [key]: el.type === "checkbox" ? el.checked : el.value });
    }
  );
  app.querySelectorAll("[data-recover]").forEach(
    (el) => el.onclick = () => {
      const index = +el.dataset.recover, item = state.transfer.trash[index];
      if (!item || item.expires <= todayLocal() || !inspectHistory([item.row]).records.length)
        return setStatus(t("import.invalid"), "error");
      const existing = state.records.find((r) => r.dt === item.row.dt);
      if (existing && !confirm(detailsText(existing) + "\n\u2192 " + detailsText(item.row))) return;
      const transfer = { ...state.transfer, trash: state.transfer.trash.filter((_, i) => i !== index) };
      if (commitRecords(upsertRecord(state.records, item.row), null, null, transfer))
        showUndoSnackbar(t("records.updated"));
    }
  );
  const scale7 = app.querySelector("#scale7");
  if (scale7) scale7.onchange = () => state.form.scale = scale7.value;
  const measured = app.querySelector("#measured7");
  if (measured) measured.oninput = () => state.form.measured = measured.value;
  const tagField = app.querySelector("#tags7");
  if (tagField)
    tagField.oninput = () => {
      state.form.tags = tagField.value;
    };
  const query = app.querySelector("#helpQuery");
  if (query)
    query.oninput = () => app.querySelectorAll("[data-help]").forEach((el) => {
      el.hidden = !el.textContent.toLowerCase().includes(query.value.trim().toLowerCase());
      el.open = !!query.value && !el.hidden;
    });
  app.querySelectorAll("[data-voice-wt]").forEach(
    (el) => el.onclick = () => {
      stopVoice();
      activeEntryMode = "manual";
      voiceTranscript = "";
      voiceChoices = [];
      useWeight(+el.dataset.voiceWt);
      weightSource = "voice";
    }
  );
  app.querySelectorAll("[data-use-wt]").forEach((el) => el.onclick = () => useWeight(+el.dataset.useWt));
  app.querySelectorAll("[data-use-note]").forEach(
    (el) => el.onclick = () => {
      const note = [state.form.note, el.dataset.useNote].filter(Boolean).join(" ");
      if (note.length > 100) return setStatus(lang("100\u6587\u5B57\u3092\u8D85\u3048\u307E\u3059", "Over 100 characters"), "error");
      state.form.note = note;
      render();
    }
  );
  app.querySelectorAll("[data-do]").forEach(
    (el) => el.onclick ??= () => {
      switch (el.dataset.do) {
        case "delta7": {
          const last = state.records.at(-1);
          openSheet(
            lang("\u524D\u56DE\u304B\u3089\u306E\u5909\u5316", "Change since latest"),
            `<p>${last.dt} \xB7 ${last.wt}kg</p><label>\xB1 kg<input required type="number" step=".01" name="delta"></label>`,
            lang("\u5165\u529B\u6B04\u306B\u53CD\u6620", "Use value"),
            (form) => {
              const value = Math.round((last.wt + Number(form.get("delta"))) * 100) / 100;
              if (!validateWeight(value).valid) return t("weight.range");
              if (!confirm(last.wt + "kg \u2192 " + value + "kg")) return t("camera.cancel");
              useWeight(value);
            }
          );
          return;
        }
        case "append": {
          const old = state.records.find((r) => r.dt === state.form.date);
          if (!old) return setStatus(t("records.empty"), "error");
          const note = [old.note, state.form.note.trim()].filter(Boolean).join("\n");
          if (note.length > 100 || !state.form.note.trim())
            return setStatus(
              lang("\u8FFD\u8A18\u3059\u308B\u5185\u5BB9\u3068\u6587\u5B57\u6570\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002", "Check note and length."),
              "error"
            );
          if (!confirm(old.dt + "\n" + note)) return;
          if (commitRecords(upsertRecord(state.records, revision(old, { ...old, note })))) {
            state.form.note = "";
            showUndoSnackbar(t("records.updated"));
          }
          return;
        }
        case "manual":
          stopCapture();
          activeEntryMode = weightSource = "manual";
          return render();
        case "log7":
          return optionSave({ logOnly: true });
        case "newGoal7":
          app.querySelector("#goalWeight").select();
          return;
        case "maintain7":
          app.querySelector("#goalMode").value = "maintain";
          app.querySelector("#goalStart").value = state.records.at(-1).dt;
          app.querySelector("#goalBase").value = "";
          goalDraft = String(s.goalWeight);
          return storeGoal();
        case "pauseGoal":
        case "resumeGoal": {
          const settings = { ...s, pausedGoal: s.goalWeight || null, goalWeight: s.pausedGoal || null };
          if (commitRecords(state.records, null, settings)) showUndoSnackbar(t("goal.saved"));
          return;
        }
        case "emptyTrash": {
          if (confirm(
            lang(
              "\u4FDD\u7BA1\u4E2D\u306E\u5168\u8A18\u9332\u3092\u5B8C\u5168\u6D88\u53BB\u3057\u307E\u3059\u3002\u5143\u306B\u623B\u305B\u307E\u305B\u3093\u3002",
              "Permanently delete all retained records? This cannot be undone."
            )
          )) {
            if (!updateTransfer({ trash: [] })) return setStatus(t("status.storageError"), "error");
            lastUndoState = null;
            clearTimeout(undoTimer);
            setStatus(t("records.deleted"));
          }
          return;
        }
        case "previewTheme":
          return previewTheme();
        case "templates":
          return optionSave({
            scales: app.querySelector("#scales").value,
            templates: app.querySelector("#templates").value,
            customTags: app.querySelector("#customTags").value
          });
        case "draft": {
          const { date, weight, bodyFat, note, pickerInt, pickerDec, tags, scale, measured: measured2 } = state.form;
          if (!isValidISODate(date)) return setStatus(t("entry.invalidDate"), "error");
          return saveDraft({ date, weight, bodyFat, note, pickerInt, pickerDec, tags, scale, measured: measured2 });
        }
        case "resume": {
          const d = state.draft;
          if (!isValidISODate(d.date) || d.date > todayLocal())
            return setStatus(t("entry.invalidDate"), "error");
          stopCapture();
          explicitDate = true;
          weightSource = activeEntryMode = "manual";
          state.form = {
            ...pickerValue(validateWeight(d.weight).weight ?? 65),
            date: d.date,
            scale: String(d.scale ?? ""),
            measured: String(d.measured ?? ""),
            tags: String(d.tags ?? ""),
            weight: String(d.weight ?? ""),
            bodyFat: String(d.bodyFat ?? ""),
            note: String(d.note ?? "").slice(0, 100),
            imageName: ""
          };
          return render();
        }
        case "discard":
          if (confirm(lang("\u4E0B\u66F8\u304D\u3092\u7834\u68C4\u3057\u307E\u3059\u304B\uFF1F", "Discard draft?"))) saveDraft({});
          return;
        case "reveal7":
          simpleRevealed = true;
          render();
          return;
        case "uncover":
          if (!optionSave({ hideNumbers: false })) {
            state.settings.hideNumbers = false;
            render();
          }
          return;
        case "saved":
          return showHistoryDay(lastSavedDay);
        case "demo": {
          const sample = [65, 65.5, 65.2, 65, 64.8, 65.2, 65].map((wt, i) => ({
            dt: shift(todayLocal(), i - 6),
            wt
          }));
          openSheet(
            lang("\u30C7\u30E2\u30FB\u4FDD\u5B58\u3055\u308C\u307E\u305B\u3093", "Demo \xB7 no data saved"),
            `<div id="demoPlot"></div><label>kg<input id="demoWt" type="range" min="60" max="70" step="0.1" value="65"></label>`,
            lang("\u7D42\u4E86", "Done"),
            () => {
            }
          );
          const slider = document.querySelector("#demoWt");
          slider.oninput = () => {
            sample.at(-1).wt = +slider.value;
            document.querySelector("#demoPlot").innerHTML = miniLine(sample, "wt", lang("\u4F8B", "Example")) + sample.map((r) => `<p>${r.dt} \xB7 ${r.wt}kg</p>`).join("");
          };
          slider.oninput();
          return;
        }
        case "diagnostics":
          openSheet(
            lang("\u52D5\u4F5C\u60C5\u5831", "Diagnostics"),
            `<textarea id="diag7" readonly>${APP_VERSION} \xB7 ${isNativePlatform ? "iOS" : "Web"} \xB7 ${supportsTextDetection ? "OCR" : "No OCR"} \xB7 ${supportsSpeech ? "Speech" : "No speech"}</textarea><button type="button" class="chip" id="copyDiag">${lang("\u30B3\u30D4\u30FC", "Copy")}</button>`,
            lang("\u9589\u3058\u308B", "Close"),
            () => {
            }
          );
          document.querySelector("#copyDiag").onclick = async (e) => {
            const field = document.querySelector("#diag7"), button = e.currentTarget;
            try {
              await navigator.clipboard.writeText(field.value);
              button.textContent = t("sht.copied");
            } catch {
              field.focus();
              field.select();
              button.textContent = lang("\u9078\u629E\u90E8\u5206\u3092\u30B3\u30D4\u30FC\u3057\u3066\u304F\u3060\u3055\u3044", "Copy selected text");
            }
          };
          return;
        case "eraseProfile":
          if (confirm(
            lang(
              "\u8A18\u9332\u3068\u4FDD\u5B58\u6E08\u307FBMI\u3092\u6B8B\u3057\u3001\u30D7\u30ED\u30D5\u30A3\u30FC\u30EB\u3060\u3051\u6D88\u53BB\u3057\u307E\u3059\u304B\uFF1F",
              "Clear profile and keep records and saved BMI?"
            )
          ) && commitRecords(state.records, createDefaultProfile(), { ...state.settings, heights: [] }))
            showUndoSnackbar(t("profile.saved"));
          return;
        case "defaults": {
          if (!confirm(
            lang(
              "\u8A18\u9332\u30FB\u901A\u77E5\u30FB\u76EE\u6A19\u3092\u6B8B\u3057\u3066\u8868\u793A\u3068\u5165\u529B\u306E\u8A2D\u5B9A\u3092\u623B\u3057\u307E\u3059\u304B\uFF1F",
              "Reset display and input, keeping records, reminders and goals?"
            )
          ))
            return;
          const settings = {
            ...s,
            ...createDefaultSettings(),
            goalWeight: s.goalWeight,
            reminderTime: s.reminderTime,
            reminderEnabled: s.reminderEnabled,
            skipRecorded: s.skipRecorded,
            language: s.language
          };
          for (const key of [
            "cards",
            "decimalSpeech",
            "tagPrefs",
            "lineStyle",
            "averageWindow",
            "percentage",
            "annotate",
            "dotsOnly",
            "gridDays",
            "highlightMatches",
            "showBand7",
            "smooth7",
            "fixedAxis",
            "noLineGoal",
            "noAverage",
            "presence",
            "calendarFat",
            "mondayFirst",
            "tagColors"
          ])
            delete settings[key];
          for (const k of [...app.querySelectorAll("[data-pref]")].map((e) => e.dataset.pref))
            delete settings[k];
          if (!persist({ settings })) return setStatus(t("status.storageError"), "error");
          applyRestored(null, settings);
          render();
          return;
        }
      }
    }
  );
}
function detailsText(r) {
  return [r.dt, r.wt + "kg", r.bf == null ? "" : r.bf + "%", r.note].filter(Boolean).join(" \xB7 ");
}
function dayText(r) {
  return readingRows([r]).map((row) => [row.period === "pm" ? lang("\u591C", "PM") : row.period === "am" ? lang("\u671D", "AM") : "", detailsText(row)].filter(Boolean).join(" ")).join(" / ");
}
function historyTools() {
  return `<details class="options7" id="bulk"><summary>${lang(
    "\u9078\u629E\u30FB\u6BD4\u8F03\u30FB\u4E00\u62EC\u64CD\u4F5C",
    "Select, compare and manage"
  )} <span id="picked">${chosenDays.size}</span></summary>
    <div class="range-actions">${cmd("pickAll", "\u7D5E\u308A\u8FBC\u307F\u5168\u4EF6", "All matches")}${cmd(
    "pickNone",
    "\u9078\u629E\u89E3\u9664",
    "None"
  )}
    ${cmd("compare", "2\u65E5\u3092\u6BD4\u8F03", "Compare two dates")}${cmd("tag", "\u30BF\u30B0\u8FFD\u52A0", "Tag")}
    ${cmd("subset", "\u9078\u629E\u5206JSON", "Selected JSON")}${cmd("remove", "\u9078\u629E\u5206\u3092\u524A\u9664", "Delete selected")}${cmd(
    "clear",
    "\u30E1\u30E2\u3092\u6D88\u53BB",
    "Clear notes"
  )}</div>
    <p class="helper">${lang(
    "\u64CD\u4F5C\u306F\u7D5E\u308A\u8FBC\u307F\u3068\u9078\u629E\u306E\u4E21\u65B9\u306B\u4E00\u81F4\u3059\u308B\u8A18\u9332\u304C\u5BFE\u8C61\u3067\u3059\u3002",
    "Actions apply to selected matching rows."
  )}</p>
  </details>`;
}
function bindHistory() {
  const list = app.querySelector(".record-list");
  if (!list) return;
  list.onchange = (e) => {
    if (!e.target.dataset.choose) return;
    chosenDays[e.target.checked ? "add" : "delete"](e.target.dataset.choose);
    app.querySelector("#picked").textContent = chosenDays.size;
  };
  list.onclick = (e) => {
    const pair = e.target.closest("[data-pair]");
    if (pair) return dailyReadings(pair.dataset.pair);
    const tag = e.target.closest("[data-find-tag]");
    if (tag) {
      extraFilters.tagQuery = extraFilters.tagQuery === tag.dataset.findTag ? "" : tag.dataset.findTag;
      extraFilters.noTags = false;
      pageIndex = 0;
      render();
      return;
    }
    const detail = e.target.closest("[data-details]");
    if (detail) {
      const r = state.records.find((row) => row.dt === detail.dataset.details);
      openSheet(
        r.dt,
        `<p>${escapeAttr(detailsText(r))}</p><p>BMI ${r.bmi ?? "\u2014"} \xB7 ${escapeAttr(
          t("entry.source." + (r.source || "manual"))
        )}</p>`,
        t("records.edit"),
        () => {
          queueMicrotask(() => editRecord(r.dt));
        }
      );
    }
    const pin = e.target.closest("[data-pin]");
    if (pin && commitRecords(state.records.map((r) => r.dt === pin.dataset.pin ? { ...r, pinned: !r.pinned } : r)))
      showUndoSnackbar(lang("\u30D4\u30F3\u7559\u3081\u3092\u5909\u66F4", "Pin updated"));
  };
  app.querySelector("#bulk")?.addEventListener("click", async (e) => {
    const action = e.target.dataset.do;
    if (!action) return;
    const rows = matchingRecords();
    if (["pickAll", "pickNone"].includes(action)) {
      chosenDays = new Set(action === "pickAll" ? rows.map((r) => r.dt) : []);
      app.querySelector("#picked").textContent = chosenDays.size;
      updateRecordList();
      return;
    }
    const picked = rows.filter((r) => chosenDays.has(r.dt));
    if (!picked.length) return setStatus(lang("\u5BFE\u8C61\u306E\u8A18\u9332\u3092\u9078\u629E\u3057\u3066\u304F\u3060\u3055\u3044\u3002", "Select records first."), "error");
    const range = recordCount(picked.length) + " \xB7 " + picked[0].dt + " \u2013 " + picked.at(-1).dt;
    if (action === "compare") {
      if (picked.length !== 2) return setStatus(lang("2\u65E5\u5206\u3092\u9078\u3093\u3067\u304F\u3060\u3055\u3044", "Select two records"), "error");
      return openSheet(
        range,
        `<p>${picked.map((r) => escapeAttr(detailsText(r))).join("<br>")}</p><strong>${signedWeight(
          picked[1].wt - picked[0].wt
        )} \xB7 ${daysBetween(picked[0].dt, picked[1].dt)}${lang("\u65E5", " days")}</strong>`,
        lang("\u9589\u3058\u308B", "Close"),
        () => {
        }
      );
    }
    if (action === "subset") {
      if (!confirm(
        range + "\n" + lang("\u30E1\u30E2\u3068\u5199\u771F\u540D\u3092\u542B\u3080\u8A18\u9332\u3092\u4FDD\u5B58\u3057\u307E\u3059\u304B\uFF1F", "Save records including notes and filenames?")
      ))
        return;
      try {
        await downloadFile(
          JSON.stringify(backupPayload({ records: picked }, "records")),
          "selected.json",
          "application/json"
        );
      } catch (err) {
        if (err.name !== "AbortError") setStatus(t("export.error"), "error");
      }
      return;
    }
    if (!["tag", "remove", "clear"].includes(action)) return;
    const removing = new Set(picked.map((r) => r.dt));
    const remain = state.records.filter((r) => !removing.has(r.dt));
    openSheet(
      e.target.textContent,
      `<p>${range}</p>${action === "remove" ? `<p>${lang("\u6B8B\u308B\u8A18\u9332", "Remaining")} \xB7 ${recordCount(remain.length)} \xB7 ${remain[0]?.dt ?? "\u2014"} \u2192 ${remain.at(-1)?.dt ?? "\u2014"}</p>` : ""}${action === "tag" ? `<input name="tag" required maxlength="40" placeholder="#tag" aria-label="Tag">` : `<p>${lang("\u5BFE\u8C61\u306E\u7DE8\u96C6\u5C65\u6B74\u3082\u6D88\u3048\u307E\u3059\u3002", "This also removes revision history for these records.")}</p>`}`,
      lang("\u78BA\u5B9A", "Confirm"),
      (fields) => {
        const tag = "#" + String(fields.get("tag") || "").trim().replace(/^#/, "");
        if (action === "tag" && !/^#[^\s#]+$/u.test(tag))
          return lang("\u30BF\u30B0\u306F1\u3064\u6307\u5B9A\u3057\u3066\u304F\u3060\u3055\u3044\u3002", "Enter a single tag.");
        let next;
        try {
          next = bulkChange(state.records, new Set(picked.map((r) => r.dt)), action, tag);
        } catch {
          return lang("100\u6587\u5B57\u3092\u8D85\u3048\u308B\u305F\u3081\u3001\u5909\u66F4\u3057\u3066\u3044\u307E\u305B\u3093\u3002", "Would exceed 100 characters. Nothing changed.");
        }
        if (!(action === "remove" ? removeWithTrash(next) : commitRecords(next))) return t("status.storageError");
        showUndoSnackbar(range);
      }
    );
  });
  app.querySelectorAll("[data-month-filter]").forEach(
    (el) => el.onclick = () => {
      const today = todayLocal(), start = today.slice(0, 7) + "-01", prev = shift(start, -1);
      recordDateFrom = el.dataset.monthFilter ? prev.slice(0, 7) + "-01" : start;
      recordDateTo = el.dataset.monthFilter ? prev : today;
      pageIndex = 0;
      render();
    }
  );
}
function graphBounds() {
  return customRange || (chartPeriod === "all" ? { from: state.records[0]?.dt || todayLocal(), to: todayLocal() } : recentRange(todayLocal(), +chartPeriod));
}
function graphRows() {
  const { from, to } = graphBounds();
  const raw = filterRecordsByDateRange(state.records, from, to);
  return aggregate(
    graphFilter ? raw.filter((r) => r.wt >= graphFilter.low && r.wt <= graphFilter.high) : raw,
    grouping
  );
}
function graphControls(rows) {
  const { from, to } = graphBounds();
  const ordered = rows.map((r) => r.wt).sort((a, b) => a - b);
  const median = avg(ordered.slice(Math.floor((ordered.length - 1) / 2), Math.floor(ordered.length / 2) + 1));
  return `<details class="options7" id="rangeTools" ${customRange || grouping ? "open" : ""}>
    <summary>${lang("\u671F\u9593\u3068\u8868\u793A", "Range and display")} \xB7 ${from || "\u2026"} \u2013 ${to || "\u2026"}</summary>
    <form id="dates7"><div class="date-range-fields">
    <label>${t("records.from")}<input name="from" type="date" max="${todayLocal()}" value="${from}"></label>
    <label>${t("records.to")}<input name="to" type="date" max="${todayLocal()}" value="${to}"></label></div>
    <button class="chip" type="submit">${lang("\u671F\u9593\u3092\u9069\u7528", "Apply dates")}</button></form>
    <label>${lang("\u96C6\u8A08\uFF08\u5E73\u5747\u30FB\u6700\u7D42\u8A18\u9332\u65E5\u3067\u8868\u793A\uFF09", "Group by mean at last recorded date")}<select id="group7">
    ${[
    ["", "\u5B9F\u6E2C", "Raw"],
    ["week", "\u9031\u5E73\u5747", "Weekly mean"],
    ["month", "\u6708\u5E73\u5747", "Monthly mean"]
  ].map(([k, j, e]) => renderOption(k, grouping, lang(j, e))).join("")}</select></label>
    ${priorRange(rows) ? `<p>${priorRange(rows).from} \u2013 ${priorRange(rows).to} \xB7 ${priorRange(rows).low} \u2013 ${priorRange(rows).high} kg</p>` : ""}
    ${cmd("event7", "\u51FA\u6765\u4E8B\u306E\u7E26\u7DDA", "Event markers")}
    ${flag("showBand7", "\u76F4\u524D30\u65E5\u306E\u6700\u5C0F\u30FB\u6700\u5927\u3092\u5E2F\u3067\u8868\u793A", "Show preceding 30-day range")}
    ${choice7(
    "smooth7",
    "\u6307\u6570\u5E73\u6ED1\uFF08\u8868\u793A\u306E\u307F\u30FB\u5B9F\u6E2C\u70B9\u306F\u7DAD\u6301\uFF09",
    "Exponential smoothing (visual only, keeps points)",
    [
      ["", "\u306A\u3057", "Off"],
      ["0.2", "\u5F37", "High"],
      ["0.5", "\u4E2D", "Medium"],
      ["0.8", "\u5F31", "Low"]
    ]
  )}
    ${flag("gridDays", "\u9031\u672B\u30FB\u6708\u521D\u306E\u533A\u5207\u308A\uFF08\u9577\u671F\u306F\u5E74\u521D\uFF09", "Weekend, month or year guides")}
    ${flag("highlightMatches", "\u5C65\u6B74\u306E\u691C\u7D22\u7D50\u679C\u3092\u56F2\u3080\uFF08\u5B9F\u6E2C\uFF09", "Circle history matches on raw data")}
    ${flag("percentage", "\u57FA\u6E96\u304B\u3089\u306E\u5DEE\u3092\u5272\u5408\u3067\u8868\u793A", "Show % change from reference")}
    ${cmd("comparePoints", "\u9078\u629E\u70B9\u3092\u57FA\u6E96\u306B\u3059\u308B\u30FB\u89E3\u9664", "Set or clear reference point")}
    ${[
    ["fixedAxis", "\u7E26\u8EF8\u306E\u7BC4\u56F2\uFF08\u7BC4\u56F2\u5916\u306F\u81EA\u52D5\u62E1\u5F35\uFF09", "Axis range (expands for exceptions)"],
    ["band", "\u672C\u4EBA\u6307\u5B9A\u306E\u7BC4\u56F2", "Personal band"],
    ["omit", "\u7BC4\u56F2\u5916\u3092\u4E00\u6642\u9664\u5916", "Temporarily exclude values outside range"]
  ].map(([key, j, e]) => {
    const range = key === "omit" ? graphFilter : state.settings[key];
    if (key === "band" && state.settings.logOnly) return "";
    return `<details><summary>${lang(j, e)} ${range ? Number(range.low) + " \u2013 " + Number(range.high) + "kg" : ""}</summary>
      <form data-bounds="${key}"><label>${lang(
      "\u4E0B\u9650",
      "Lower"
    )} kg<input name="low" required type="number" min="1" max="500" step=".01" value="${escapeAttr(
      range?.low
    )}"></label><label>${lang(
      "\u4E0A\u9650",
      "Upper"
    )} kg<input name="high" required type="number" min="1" max="500" step=".01" value="${escapeAttr(
      range?.high
    )}"></label>
      <button type="submit" class="chip">${lang("\u9069\u7528", "Apply")}</button><button type="reset" class="chip">${lang(
      "\u89E3\u9664",
      "Clear"
    )}</button></form></details>`;
  }).join("")}
    ${flag("noAverage", "\u5E73\u5747\u7DDA\u3092\u96A0\u3059", "Hide average")}
    ${flag("noLineGoal", "\u76EE\u6A19\u7DDA\u3092\u96A0\u3059", "Hide goal")}
    ${flag("noForecast", "\u4E88\u6E2C\u3092\u96A0\u3059", "Hide forecasts")}
    ${choice7("imageBackground", "\u5171\u6709\u753B\u50CF\u306E\u80CC\u666F", "Image background", [
    ["", "\u30C6\u30FC\u30DE", "Theme"],
    ["white", "\u767D", "White"],
    ["dark", "\u6697\u8272", "Dark"]
  ])}
    ${choice7("imageShape", "\u5171\u6709\u753B\u50CF\u306E\u6BD4\u7387", "Image shape", [
    ["", "\u5143\u306E\u6BD4\u7387", "Original"],
    ["square", "\u6B63\u65B9\u5F62", "Square"],
    ["wide", "\u6A2A\u9577", "Landscape"]
  ])}
    ${flag("relativeImage", "\u5171\u6709\u753B\u50CF\u3092\u65E5\u6570\u3068\u5909\u5316\u91CF\u3060\u3051\u306B\u3059\u308B", "Only elapsed days and changes in image")}
    ${flag("dotsOnly", "\u5B9F\u6E2C\u70B9\u306E\u307F\uFF08\u7DDA\u306A\u3057\uFF09", "Points only")}
    ${flag("annotate", "\u30E1\u30E2\u3068\u6700\u9AD8\u30FB\u6700\u4F4E\u5024\u3092\u8868\u793A", "Mark notes and extrema")}
    ${choice7(
    "averageWindow",
    "\u79FB\u52D5\u5E73\u5747\u306E\u4EF6\u6570",
    "Moving average entries",
    ["7", "3", "14", "30"].map((v) => [v, v, v])
  )}
    ${choice7("lineStyle", "\u7DDA\u7A2E", "Line style", [
    ["", "\u5B9F\u7DDA", "Solid"],
    ["dash", "\u9577\u3044\u7834\u7DDA", "Long dash"]
  ])}
    <p>${lang("\u4E2D\u592E\u5024", "Median")} ${median ?? "\u2014"} kg \xB7 ${recordCount(
    rows.reduce((v, r) => v + (r.count || 1), 0)
  )}</p>
  </details>
          ${graphFilter ? `<p>${lang("\u4E00\u6642\u9664\u5916", "Temporarily excluded")} \xB7 ${filterRecordsByDateRange(state.records, from, to).length - rows.reduce((v, r) => v + (r.count || 1), 0)}</p>` : ""}
  ${!state.settings.noForecast && !state.settings.logOnly && !grouping && !state.settings.dotsOnly ? `<p class="helper">${lang(
    "\u4E88\u6E2C\u306F\u76F4\u8FD114\u65E5\u306E\u76F4\u7DDA\u8FD1\u4F3C\u304B\u3089\u6700\u957714\u65E5\u3002\u78BA\u5B9A\u5024\u3067\u306F\u3042\u308A\u307E\u305B\u3093\u3002\u5BFE\u8C61\u4EF6\u6570",
    "Forecast up to 14 days using a linear fit over the last 14 days. Estimates only. Sample size"
  )} \xB7 ${rows.filter((r) => r.dt >= shift(todayLocal(), -13)).length}</p>` : ""}
  <div class="range-actions">${cmd("earlier", "\u2190 \u524D\u306E\u671F\u9593", "\u2190 Earlier")}${cmd(
    "current",
    "\u4ECA\u65E5\u307E\u3067",
    "To today"
  )}${cmd("later", "\u6B21\u306E\u671F\u9593 \u2192", "Later \u2192")}${cmd("expand", "\u62E1\u5927\u30FB\u623B\u308B", "Expand / close")}</div>
  ${grouping ? `<p class="helper">${grouping === "week" ? lang("\u9031\u5E73\u5747", "Weekly mean") : lang("\u6708\u5E73\u5747", "Monthly mean")} \xB7 ${lang("\u4EF6\u6570\u306F\u671F\u9593\u3054\u3068\u306E\u5E73\u5747\u5024\u306E\u6570\u3067\u3059\u3002", "Count represents grouped means.")}</p>` : ""}`;
}
function graphTable(rows) {
  return `<table><thead><tr><th>${t(
    "entry.date"
  )}</th><th>kg</th><th>\xB1 kg</th><th>BMI</th><th>%</th></tr></thead><tbody>${rows.map(
    (r, i) => `<tr><td>${r.dt}${r.count ? " (" + r.count + ")" : ""}</td><td>${r.wt}</td><td>${i ? Math.round((r.wt - rows[i - 1].wt) * 100) / 100 : "\u2014"}</td><td>${r.bmi ?? "\u2014"}</td><td>${r.bf ?? "\u2014"}</td></tr>`
  ).join("")}</tbody></table>`;
}
function graphEvents(panel) {
  const redraw = () => {
    const rows = graphRows();
    panel.outerHTML = chartPanel(rows);
    bindChart();
    drawChart(rows);
  };
  const canvas = panel.querySelector("#chart");
  panel.querySelector('[data-do="event7"]').onclick = editEvents;
  compareStart = null;
  panel.querySelector('[data-do="comparePoints"]').onclick = (e) => {
    compareStart = compareStart ? null : graphRows().find((r) => r.dt === panel.querySelector("#editPoint")?.dataset.date) || graphRows()[0];
    e.currentTarget.textContent = compareStart ? compareStart.dt + " \xB7 " + lang("\u6BD4\u8F03\u89E3\u9664", "Clear reference") : lang("\u57FA\u6E96\u3092\u6307\u5B9A", "Set reference");
    canvas.focus();
  };
  for (const form of panel.querySelectorAll("[data-bounds]")) {
    const apply = (range) => {
      const key = form.dataset.bounds;
      if (key === "omit") graphFilter = range;
      else if (!optionSave({ [key]: range }, false)) return;
      redraw();
      app.querySelector("#rangeTools").open = true;
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      const fields = new FormData(form), low = +fields.get("low"), high = +fields.get("high");
      if (low >= high) return alert(lang("\u4E0A\u4E0B\u9650\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044", "Check bounds"));
      apply({ low, high });
    };
    form.onreset = (e) => {
      e.preventDefault();
      apply(null);
    };
  }
  let pinch;
  canvas.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 2) return;
    const [a, b] = e.touches, box = canvas.getBoundingClientRect();
    pinch = {
      distance: Math.abs(a.clientX - b.clientX),
      ratio: Math.min(1, Math.max(0, ((a.clientX + b.clientX) / 2 - box.left - 40) / Math.max(1, box.width - 80)))
    };
  });
  canvas.addEventListener(
    "touchmove",
    (e) => {
      if (!pinch || e.touches.length !== 2) return;
      if (e.cancelable) e.preventDefault();
      pinch.end = Math.abs(e.touches[0].clientX - e.touches[1].clientX);
    },
    { passive: false }
  );
  canvas.addEventListener("touchcancel", () => pinch = null);
  canvas.addEventListener("touchend", () => {
    const p = pinch;
    pinch = null;
    if (!p?.end || Math.abs(p.distance - p.end) < 10) return;
    const list = graphRows();
    if (list.length < 2) return;
    const start = list[0].dt, days = daysBetween(start, list.at(-1).dt), width = Math.max(2, Math.min(36500, Math.round(days * p.distance / p.end)));
    const from = shift(start, Math.round(p.ratio * (days - width)));
    customRange = { from, to: shift(from, width) > todayLocal() ? todayLocal() : shift(from, width) };
    redraw();
  });
  panel.querySelector("#dates7").onsubmit = (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget), from = form.get("from"), to = form.get("to");
    if (from && to && from > to) return alert(lang("\u958B\u59CB\u65E5\u3068\u7D42\u4E86\u65E5\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044", "Check the date order"));
    customRange = { from, to };
    redraw();
  };
  panel.querySelector("#group7").onchange = (e) => {
    grouping = e.target.value;
    redraw();
  };
  for (const [key, n] of [
    ["earlier", -1],
    ["later", 1],
    ["current", 0]
  ]) {
    panel.querySelector(`[data-do="${key}"]`).onclick = () => {
      const { from, to } = graphBounds(), end = to || todayLocal();
      const width = Math.max(1, daysBetween(from || state.records[0]?.dt || end, end) + 1);
      const next = n ? shift(end, width * n) : todayLocal();
      if (!next || next > todayLocal()) return;
      customRange = { from: shift(next, 1 - width), to: next };
      redraw();
    };
  }
  panel.querySelector('[data-do="expand"]').onclick = () => {
    panel.classList.toggle("expanded7");
    drawChart();
  };
  panel.querySelectorAll("[data-pref]").forEach(
    (el) => el.onchange = () => {
      if (optionSave({ [el.dataset.pref]: el.type === "checkbox" ? el.checked : el.value }, false)) {
        if (el.dataset.pref === "noForecast") render();
        else {
          redraw();
          app.querySelector("#rangeTools").open = true;
        }
      }
    }
  );
  panel.querySelectorAll("[data-line]").forEach((el) => {
    const key = { average: "noAverage", goal: "noLineGoal", forecast: "noForecast" }[el.dataset.line];
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    el.onclick = () => optionSave({ [key]: true });
    el.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        el.click();
      }
    };
  });
  const table = panel.querySelector("#table7");
  table.ontoggle = () => {
    table.lastElementChild.innerHTML = table.open ? graphTable(graphRows()) : "";
  };
  const edit = panel.querySelector("#editPoint");
  if (edit) edit.onclick = () => editRecord(edit.dataset.date);
}
function miniLine(rows, key, label) {
  const points = rows.map((r, i) => [i, r[key]]).filter(([, v]) => Number.isFinite(v));
  if (!points.length) return "";
  const a = points.map((p) => p[1]), min = Math.min(...a), max = Math.max(...a);
  const path = points.map(
    ([i, v]) => [5 + i * 290 / Math.max(1, rows.length - 1), 55 - (v - min) * 48 / (max - min || 1)].join(",")
  ).join(" ");
  return `<figure class="mini7"><figcaption>${label} \xB7 ${min} \u2013 ${max}</figcaption><svg viewBox="0 0 300 62" role="img" aria-label="${label}"><polyline points="${path}" stroke="currentColor" fill="none" stroke-width="2"/>${points.length === 1 ? `<circle cx="${path.split(",")[0]}" cy="55" r="3" fill="currentColor"/>` : ""}</svg></figure>`;
}
function bodyCharts() {
  const list = graphRows().map((r) => ({
    ...r,
    fat: r.bf == null ? null : +(r.bf * r.wt / 100).toFixed(2),
    lean: r.bf == null ? null : +(r.wt * (1 - r.bf / 100)).toFixed(2)
  }));
  if (!list.length) return t("summary.noData");
  return `<output id="bodyValue" aria-live="polite"></output><input type="range" aria-label="${lang(
    "\u6E2C\u5B9A\u65E5",
    "Measurement date"
  )}" min="0" max="${list.length - 1}" value="${list.length - 1}" id="bodyIndex"><p>${lang(
    "\u8A18\u9332\u9806\u3002\u672A\u5165\u529B\u3092\u9664\u3044\u305F\u63A8\u79FB",
    "In entry order, excluding missing values"
  )}</p>` + [
    ["wt", lang("\u4F53\u91CD", "Weight") + " kg"],
    ["bmi", "BMI"],
    ["bf", lang("\u4F53\u8102\u80AA\u7387", "Body fat") + " %"],
    ["fat", lang("\u4F53\u8102\u80AA\u91CF", "Fat mass") + " kg"],
    ["lean", lang("\u9664\u8102\u80AA\u91CF", "Lean mass") + " kg"]
  ].map(([k, l]) => miniLine(list, k, l)).join("");
}
function bindBodyCharts(section) {
  const rows = graphRows(), slider = section.querySelector("#bodyIndex");
  if (!slider) return;
  const charts = section.querySelectorAll("svg");
  slider.oninput = () => {
    const i = +slider.value, r = rows[i], x = 5 + i * 290 / Math.max(1, rows.length - 1);
    const fat = r.bf == null ? null : r.wt * r.bf / 100;
    section.querySelector("output").textContent = `${r.dt} \xB7 ${r.wt} kg \xB7 ${r.bf ?? "\u2014"} %` + (fat == null ? "" : " \xB7 " + lang("\u8102\u80AA\u91CF", "Fat") + " " + fat.toFixed(2) + " kg \xB7 " + lang("\u9664\u8102\u80AA\u91CF", "Lean") + " " + (r.wt - fat).toFixed(2) + " kg");
    charts.forEach((svg) => {
      svg.querySelector("line")?.remove();
      svg.insertAdjacentHTML(
        "beforeend",
        `<line x1="${x}" x2="${x}" y1="0" y2="62" stroke="currentColor" stroke-dasharray="3 2"/>`
      );
    });
  };
  charts.forEach(
    (svg) => svg.onclick = (e) => {
      const x = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()).x;
      slider.value = Math.round((x - 5) / 290 * (rows.length - 1));
      slider.oninput();
    }
  );
  slider.oninput();
}
function insightCards() {
  return [
    [lang("\u52E2\u3044", "Momentum Score"), renderMomentumScore, 0],
    [lang("\u7D99\u7D9A\u30D0\u30C3\u30B8", "Streak Rewards"), renderStreakRewards, 0],
    [lang("\u5909\u5316\u30DA\u30FC\u30B9", "Weight Velocity"), renderWeightVelocity, 0],
    [],
    [lang("\u4F53\u8102\u80AA\u7387", "Body Fat Stats"), renderBodyFatStats, 0],
    [lang("\u5171\u6709", "Share Progress"), renderShareProgress, 0],
    [lang("\u6708\u5225\u4EF6\u6570", "Entry Count By Month"), renderEntryCountByMonth, 0],
    [lang("\u65E5\u3005\u306E\u5909\u52D5", "Daily Fluctuation"), renderDailyFluctuation, 0],
    [lang("\u76EE\u6A19\u65E5", "Goal Countdown"), renderGoalCountdown, 0],
    [lang("\u524D\u9031\u6BD4", "Week Over Week"), renderWeekOverWeek, 0],
    [lang("\u50BE\u5411", "Trend Summary"), renderTrendSummary, 0],
    [lang("\u8A18\u9332\u671F\u9593", "Tracking Anniversary"), renderTrackingAnniversary, 0],
    [lang("\u4E88\u6E2C\u5E45", "Weight Confidence"), renderWeightConfidence, 0],
    [lang("\u6708\u5225\u5909\u5316", "Monthly Change"), renderMonthlyChange, 0],
    [lang("\u76F4\u8FD1\u306E\u4F53\u91CD", "Weight Sparkline"), renderWeightSparkline, 0],
    [lang("\u5165\u529B\u72B6\u6CC1", "Data Completeness"), renderDataCompleteness, 0],
    [lang("\u81EA\u5DF1\u8A18\u9332", "Personal Best"), renderPersonalBest, 0],
    [lang("\u66DC\u65E5\u5E73\u5747", "Day Of Week Avg"), renderDayOfWeekAvg, 1],
    [lang("\u5B89\u5B9A\u5EA6", "Stability"), renderStability, 1],
    [lang("BMI\u5206\u5E03", "BMIDistribution"), renderBMIDistribution, 1],
    [lang("\u6B21\u306E\u7BC0\u76EE", "Next Milestones"), renderNextMilestones, 1],
    [lang("\u5E73\u65E5\u3068\u9031\u672B", "Weekday Weekend"), renderWeekdayWeekend, 1],
    [lang("\u9023\u7D9A\u8A18\u9332", "Consistency Streak"), renderConsistencyStreak, 1],
    [lang("\u9806\u4F4D", "Weight Percentile"), renderWeightPercentile, 1],
    [lang("\u79FB\u52D5\u5E73\u5747", "Moving Averages"), renderMovingAverages, 1],
    [lang("\u4F53\u91CD\u7BC4\u56F2", "Weight Range"), renderWeightRange, 1],
    [lang("\u30BF\u30B0\u5225", "Tag Impact"), renderTagImpact, 1],
    [lang("\u671F\u9593\u8A18\u9332", "Best Period"), renderBestPeriod, 1],
    [lang("\u8A18\u9332\u983B\u5EA6", "Weekly Frequency"), renderWeeklyFrequency, 1],
    [lang("\u3070\u3089\u3064\u304D", "Weight Variance"), renderWeightVariance, 1],
    [lang("\u6A2A\u3070\u3044\u306E\u671F\u9593", "Weight Plateau"), renderWeightPlateau, 1],
    [lang("\u672A\u8A18\u9332\u671F\u9593", "Record Gaps"), renderRecordGaps, 1],
    [lang("\u5B63\u7BC0", "Seasonality"), renderSeasonality, 1],
    [lang("\u4F53\u91CD\u5206\u5E03", "Weight Distribution"), renderWeightDistribution, 1],
    [lang("\u66DC\u65E5\u5225\u5909\u5316", "Day Of Week Change"), renderDayOfWeekChange, 1],
    [lang("\u904E\u53BB\u306E\u8A18\u9332", "Personal Records"), renderPersonalRecords, 1],
    [lang("\u56DE\u5E30\u5206\u6790", "Weight Regression"), renderWeightRegression, 1],
    [lang("BMI\u5C65\u6B74", "BMIHistory"), renderBMIHistory, 1],
    [lang("\u30D2\u30FC\u30C8\u30DE\u30C3\u30D7", "Weight Heatmap"), renderWeightHeatmap, 1]
  ];
}
function insights(section) {
  if (state.settings.logOnly) return "";
  const prefs = state.settings.cards || {};
  const cards = insightCards();
  if (section === "menu") {
    return `<details class="panel options7"><summary>${lang(
      "\u5206\u6790\u306E\u76EE\u6B21\u30FB\u4E26\u3079\u66FF\u3048",
      "Analytics index and layout"
    )}</summary>
      ${cmd("resetCards", "\u521D\u671F\u8868\u793A\u306B\u623B\u3059", "Restore defaults")}
      ${cards.map(
      ([name, fn, detail], i) => fn ? `<div class="card-choice">
      <button type="button" data-jump="${i}" class="chip">${name}${needed(i)}</button>
      <select aria-label="${name}" data-card="${i}">${[
        ["", "\u6A19\u6E96", "Default"],
        ["pin", "\u5148\u982D", "Pin"],
        ["hide", "\u975E\u8868\u793A", "Hide"]
      ].map(([k, j, e]) => renderOption(k, prefs[i] || "", lang(j, e))).join("")}</select></div>` : ""
    ).join("")}</details>`;
  }
  return cards.map(([name, fn, detail], i) => {
    if (!fn || prefs[i] === "hide" || section !== (prefs[i] === "pin" ? "top" : detail ? "detail" : "main")) return "";
    if (state.settings.noForecast && [2, 8, 10, 12, 36].includes(i)) return "";
    const html = fn();
    return html ? `<div id="insight-${i}" tabindex="-1">${html}${cardGuide(i)}</div>` : "";
  }).join("");
}
function bindInsights() {
  app.querySelectorAll("[data-card]").forEach(
    (el) => el.onchange = () => {
      if (optionSave({ cards: { ...state.settings.cards, [el.dataset.card]: el.value } })) {
        const current = app.querySelector(`[data-card="${el.dataset.card}"]`);
        current.closest("details").open = true;
        current.focus();
      }
    }
  );
  app.querySelector('[data-do="resetCards"]')?.addEventListener("click", () => optionSave({ cards: {} }));
  app.querySelectorAll("[data-jump]").forEach(
    (el) => el.onclick = () => {
      const i = el.dataset.jump;
      if (insightCards()[i][2] && !showAdvancedAnalytics) {
        showAdvancedAnalytics = true;
        render();
      }
      const dest = document.getElementById("insight-" + i);
      if (dest) {
        dest.focus();
        dest.scrollIntoView({ block: "center" });
      } else
        setStatus(
          lang("\u30C7\u30FC\u30BF\u4E0D\u8DB3\u307E\u305F\u306F\u975E\u8868\u793A\u306E\u9805\u76EE\u3067\u3059\u3002", "Not enough data or this item is hidden."),
          "error"
        );
    }
  );
  const preview = app.querySelector(".sht-preview");
  if (preview) {
    const update = () => {
      const lines = [...app.querySelectorAll("[data-share-item]:checked")].map((el) => el.value);
      const relative = app.querySelector("#relative7");
      const fields = app.querySelectorAll("[data-share-item]");
      fields.forEach((el) => el.disabled = relative.checked);
      relative.onchange = update;
      if (relative.checked) lines.splice(0, lines.length, fields[1].value);
      preview.textContent = lines.join("\n");
      app.querySelectorAll('[data-action="copy-share"],[data-do="shareText"]').forEach((b) => b.disabled = !lines.length);
    };
    app.querySelectorAll("[data-share-item]").forEach((el) => el.onchange = update);
    app.querySelector('[data-do="shareText"]')?.addEventListener("click", async () => {
      try {
        if (sampleReadonly()) return;
        await navigator.share({ text: preview.textContent });
      } catch (e) {
        if (e.name !== "AbortError") setStatus(t("share.error"), "error");
      }
    });
    update();
  }
}
function fileControls() {
  const fields = ["date", "weight", "bmi", "bodyFat", "source", "note"];
  return `<details id="file7" class="options7"><summary>${lang(
    "CSV\u30FBExcel\u306E\u8A2D\u5B9A",
    "CSV and Excel options"
  )}</summary>
    <p>${lang("\u51FA\u529B\u3059\u308B\u5217\uFF08\u65E5\u4ED8\u3068\u4F53\u91CD\u306F\u5FC5\u9808\uFF09", "Export columns. Date and weight are required.")}</p>
    ${fields.map(
    (k, i) => `<label class="toggle7"><input type="checkbox" data-column="${k}" checked ${i < 2 ? "disabled" : ""}>${t(
      "export.header." + k
    )}</label>`
  ).join("")}
    <p class="helper">${lang(
    "\u671D\u3068\u591C\u3092\u5206\u3051\u305F\u8A18\u9332\u304C\u3042\u308B\u3068\u3001\u671D\u3068\u591C\u3092\u5225\u306E\u884C\u306B\u3057\u3066\u300C\u6642\u9593\u5E2F\u300D\u3068\u300C\u4EE3\u8868\u5024\u300D\u306E\u5217\u3092\u4ED8\u3051\u307E\u3059\u3002\u4EE3\u8868\u5024\u306F\u30B0\u30E9\u30D5\u306B\u4F7F\u3046\u8A18\u9332\u3067\u3059\u3002",
    "Morning and evening readings are written as separate rows, with Time of day and Daily value columns. The daily value is the reading used for charts."
  )}</p>
    <label>${lang("\u898B\u51FA\u3057", "Headers")}<select id="fileLang">${renderOption(
    "ja",
    state.settings.language,
    "\u65E5\u672C\u8A9E"
  )}${renderOption("en", state.settings.language, "English")}</select></label>
    <label>${lang(
    "\u65E5\u4ED8\uFF08\u4E21\u5F62\u5F0F\u3068\u3082\u518D\u53D6\u8FBC\u53EF\uFF09",
    "Date, both formats supported"
  )}<select id="fileDate"><option value="">2026-04-03</option><option value="ja">2026\u5E7404\u670803\u65E5</option></select></label>
    <label class="toggle7"><input type="checkbox" id="newFirst">${lang(
    "\u65B0\u3057\u3044\u9806\u3067\u51FA\u529B",
    "Export newest first"
  )}</label>
    <label class="toggle7"><input type="checkbox" id="monthSheet">${lang(
    "Excel\u306B\u6708\u5225\u96C6\u8A08\u3092\u8FFD\u52A0",
    "Add monthly sheet to Excel"
  )}</label>
    <hr><strong>${lang("CSV\u30FBExcel\u8AAD\u8FBC\u306E\u8A2D\u5B9A", "CSV and Excel input")}</strong>
    <label class="toggle7"><input type="checkbox" id="mapColumns">${lang(
    "\u898B\u51FA\u3057\u884C\u304B\u3089\u5217\u3092\u624B\u52D5\u6307\u5B9A",
    "Map header row manually"
  )}</label>
    <label>${lang(
    "Excel\u8AAD\u8FBC\uFF08\u6570\u5F0F\u3092\u9664\u304F\u5148\u982D128\u5217\uFF09",
    "Import Excel (first 128 columns, excluding formulas)"
  )}<input type="file" id="book7" accept=".xlsx"></label>
    <label>${lang(
    "\u8907\u6570CSV\u3092\u307E\u3068\u3081\u3066\u7167\u5408\uFF08\u540C\u3058\u5217\u8A2D\u5B9A\uFF09",
    "Compare CSV files with the same settings"
  )}<input type="file" multiple id="multi7" accept=".csv"></label>
    ${cmd("year7", "\u5E74\u5225\u306BJSON\u3092\u4FDD\u5B58", "Export JSON by year")}
    ${cmd("presets7", "\u691C\u7D22\u3068\u51FA\u529B\u306E\u8A2D\u5B9A\u3092\u4FDD\u5B58\u30FB\u9069\u7528", "Save and apply search and export presets")}
    <label>${lang(
    "\u6587\u5B57\u30B3\u30FC\u30C9",
    "Encoding"
  )}<select id="fileEncoding"><option value="utf-8">UTF-8</option><option value="shift_jis">Shift JIS</option></select></label>
    <label>${lang(
    "\u65E5\u4ED8\u306E\u9806\u5E8F",
    "Date order"
  )}<select id="fileOrder"><option value="">YYYY-MM-DD</option><option value="mdy">03/04/2026 \u2192 2026-03-04</option><option value="dmy">03/04/2026 \u2192 2026-04-03</option></select></label>
    <label>${lang(
    "\u4F53\u91CD\u5358\u4F4D",
    "Weight unit"
  )}<select id="fileUnit"><option>kg</option><option>lb</option></select></label>
    <label class="toggle7"><input type="checkbox" id="fileBlanks">${lang(
    "BMI\u30FB\u4F53\u8102\u80AA\u306E\u300C-\u300D\u300C\u672A\u6E2C\u5B9A\u300D\u300CN/A\u300D\u3092\u7A7A\u6B04\u306B\u3059\u308B",
    "Treat -, \u672A\u6E2C\u5B9A and N/A as missing BMI or fat"
  )}</label>
  </details>`;
}
function exportTable(records) {
  const local = createTranslator(app.querySelector("#fileLang").value);
  const fields = Array.from(app.querySelectorAll("[data-column]:checked"), (el) => el.dataset.column);
  const keys = { date: "dt", weight: "wt", bodyFat: "bf", bmi: "bmi", note: "note", source: "source" };
  if (records.some((r) => r.period)) fields.push("period", "daily");
  const headers = fields.map((k) => local("export.header." + k));
  const japanese = app.querySelector("#fileDate").value;
  const readings = readingRows(records);
  const ordered = app.querySelector("#newFirst").checked ? readings.reverse() : readings;
  const rows = ordered.map(
    (r) => fields.map((k) => {
      if (k === "weight") return Math.round(r.wt * 100) / 100;
      if (k === "period") return r.period ? local("export.period." + r.period) : "";
      if (k === "daily") return r.daily ? local("export.daily.yes") : "";
      if (k === "date" && japanese) return r.dt.replace("-", "\u5E74").replace("-", "\u6708") + "\u65E5";
      return r[keys[k]] ?? (k === "source" ? "manual" : "");
    })
  );
  return { rows, headers, fields };
}
function importOptions() {
  return {
    order: app.querySelector("#fileOrder")?.value,
    unit: app.querySelector("#fileUnit")?.value,
    blanks: app.querySelector("#fileBlanks")?.checked,
    encoding: app.querySelector("#fileEncoding")?.value || "utf-8"
  };
}
function backupInfo() {
  const meta = state.transfer || {};
  const dates = new Set(meta.dates || []);
  const added = meta.dates ? state.records.filter((r) => !dates.has(r.dt)).length : 0;
  return `<div class="options7">
    ${meta.at ? `<p>${lang("\u524D\u56DE\u306E\u66F8\u304D\u51FA\u3057\u958B\u59CB", "Last export started")} \xB7 ${escapeAttr(meta.at)} \xB7 ${meta.dates?.length ?? 0} \uFF0B ${added}${lang("\u4EF6\u8FFD\u52A0", " new")}</p>` : ""}
    ${choice7("backupDays", "\u30A2\u30D7\u30EA\u5185\u306E\u30D0\u30C3\u30AF\u30A2\u30C3\u30D7\u6848\u5185", "In-app backup reminder", [
    ["0", "\u306A\u3057", "Off"],
    ["7", "7\u65E5", "7 days"],
    ["30", "30\u65E5", "30 days"],
    ["90", "90\u65E5", "90 days"]
  ])}
    ${meta.log?.length ? `<details><summary>${lang("\u53D6\u8FBC\u5C65\u6B74", "Import history")}</summary>${meta.log.map(
    (r, i) => `<p>${escapeAttr(r.at)} \xB7 ${escapeAttr(r.type)} \xB7 ${Number(r.count)} ${Array.isArray(r.result) ? `<button type="button" class="chip" data-diff7="${i}">${lang("\u5DEE\u5206", "Changes")}</button>` : ""} <button type="button" class="chip" data-forget="${i}">${lang(
      "\u5C65\u6B74\u3092\u6D88\u3059",
      "Forget"
    )}</button></p>`
  ).join("")}</details>` : ""}</div>`;
}
function updateTransfer(data) {
  const transfer = { ...state.transfer, ...data };
  if (!persist({ transfer }, ["transfer"])) return false;
  state.transfer = transfer;
  return true;
}
function backupDue() {
  if (!state.records.length || !+state.settings.backupDays) return "";
  const last = state.transfer.at?.slice(0, 10) || state.records[0].dt;
  return daysBetween(last, todayLocal()) >= +state.settings.backupDays ? `<p class="panel">${lang(
    "\u8A2D\u5B9A\u306EJSON\u304B\u3089\u8A18\u9332\u3092\u30D0\u30C3\u30AF\u30A2\u30C3\u30D7\u3067\u304D\u307E\u3059\u3002",
    "Back up your data with JSON in Settings."
  )}</p>` : "";
}
function bindImportTools(rows, errors, profile, settings, format, original, plan) {
  const sheet = document.querySelector("dialog.record-sheet");
  if (!sheet) return;
  sheet.querySelector("#backupBefore").onclick = async () => {
    try {
      await downloadFile(JSON.stringify(backupPayload(state, "all")), "before-import.json", "application/json");
      sheet.querySelector("#backupBefore").textContent = t("status.exported");
    } catch (e) {
      if (e.name !== "AbortError") sheet.querySelector(".sheet-error").textContent = t("export.error");
    }
  };
  sheet.querySelector("#restrictDates").onclick = () => {
    const from = sheet.querySelector("#importFrom").value, to = sheet.querySelector("#importTo").value;
    if (from && to && from > to) {
      sheet.querySelector(".sheet-error").textContent = t("entry.invalidDate");
      return;
    }
    const subset = original.filter((r) => r?.dt && (!from || r.dt >= from) && (!to || r.dt <= to));
    if (!subset.length) {
      sheet.querySelector(".sheet-error").textContent = t("import.empty");
      return;
    }
    sheet.querySelector("[data-cancel]").click();
    previewImport(subset, errors, profile, settings, format, original, { from, to });
  };
  sheet.querySelector("#reportImport").onclick = async () => {
    const report = {
      format,
      added: plan.added,
      duplicates: plan.duplicates,
      skipped: plan.skipped,
      errors: errors.map((e) => e.split(' "')[0].replace(/[^A-Za-z0-9 :/]/g, "")),
      reasons: Object.fromEntries(plan.reasons)
    };
    try {
      await downloadFile(JSON.stringify(report, null, 2), "import-report.json", "application/json");
    } catch (e) {
      if (e.name !== "AbortError") sheet.querySelector(".sheet-error").textContent = t("export.error");
    }
  };
}
function goalRows() {
  const s = state.settings;
  const rows = s.goalStart ? state.records.filter((r) => r.dt >= s.goalStart) : state.records;
  if (!rows.length) return rows;
  const base = s.goalMode === "maintain" ? s.goalWeight : s.goalBase;
  if (!base) return rows;
  return [{ ...rows[0], wt: base, synthetic: true }, ...rows];
}
function goalControls() {
  const s = state.settings;
  const previous = Array.isArray(s.goalHistory) ? s.goalHistory : [];
  const baseline = goalRows()[0]?.wt, latest = state.records.at(-1)?.wt;
  const reached = s.goalWeight && baseline && (baseline === s.goalWeight ? latest === baseline : baseline > s.goalWeight ? latest <= s.goalWeight : latest >= s.goalWeight);
  return `${reached ? `<p>${lang("\u76EE\u6A19\u306B\u5230\u9054\u3057\u307E\u3057\u305F\u3002\u6B21\u306E\u8A2D\u5B9A\u3092\u9078\u3079\u307E\u3059\u3002", "Goal reached. Choose what comes next.")}</p>${cmd(
    "maintain7",
    "\u7DAD\u6301",
    "Maintain"
  )}${cmd("newGoal7", "\u65B0\u3057\u3044\u76EE\u6A19", "New goal")}${cmd("log7", "\u8A18\u9332\u306E\u307F", "Log only")}` : ""}<details class="options7"><summary>${lang("\u76EE\u6A19\u306E\u57FA\u6E96\u30FB\u5C65\u6B74", "Goal baseline and history")}</summary>
    <label>${lang("\u76EE\u7684", "Purpose")}<select id="goalMode">${[
    ["", "\u81EA\u52D5", "Automatic"],
    ["loss", "\u6E1B\u91CF", "Loss"],
    ["maintain", "\u7DAD\u6301", "Maintain"],
    ["gain", "\u5897\u91CF", "Gain"]
  ].map(([k, j, e]) => renderOption(k, s.goalMode || "", lang(j, e))).join("")}</select></label>
    <label>${lang(
    "\u958B\u59CB\u65E5\uFF08\u4EFB\u610F\uFF09",
    "Start date (optional)"
  )}<input type="date" id="goalStart" max="${todayLocal()}" value="${escapeAttr(s.goalStart)}"></label>
    <label>${lang(
    "\u57FA\u6E96\u4F53\u91CD\uFF08\u4EFB\u610F\u3001kg\uFF09",
    "Baseline (optional, kg)"
  )}<input id="goalBase" inputmode="decimal" value="${escapeAttr(s.goalBase)}"></label>
    ${s.goalWeight ? cmd("steps7", "\u4E2D\u9593\u76EE\u6A19", "Milestones") : ""}${s.goalWeight ? cmd("pauseGoal", "\u76EE\u6A19\u3092\u4F11\u6B62", "Pause goal") : s.pausedGoal ? cmd("resumeGoal", "\u76EE\u6A19\u3092\u518D\u958B", "Resume goal") : ""}
    ${previous.length ? `<p>${lang("\u904E\u53BB\u306E\u76EE\u6A19\u3068\u5230\u9054\u65E5", "Past goals and dates reached")}</p>${previous.map(
    (row) => `<p>${escapeAttr(row.start)} \u2192 ${escapeAttr(row.end)} \xB7 ${Number(row.target)}kg \xB7 ${lang(
      "\u5B9F\u6E2C",
      "Actual"
    )} ${state.records.filter((r) => r.dt >= row.start && r.dt <= row.end).at(-1)?.wt ?? "\u2014"}kg \xB7 ${escapeAttr(row.reached || "\u2014")}</p>`
  ).join("")}` : ""}
  </details>`;
}
function storeGoal() {
  const raw = goalDraft.toString().trim();
  const goalWeight = raw ? validateWeight(raw).weight : null;
  if (raw && !goalWeight) return setStatus(t("weight.range"), "error");
  const goalStart = app.querySelector("#goalStart").value;
  const base = app.querySelector("#goalBase").value.trim();
  const goalBase = base ? validateWeight(base).weight : null;
  if (base && !goalBase) return setStatus(t("weight.range"), "error");
  if (goalStart && (!isValidISODate(goalStart) || goalStart > todayLocal()))
    return setStatus(t("entry.invalidDate"), "error");
  const goalMode = app.querySelector("#goalMode").value;
  const start = goalBase ?? state.records.find((r) => r.dt >= goalStart)?.wt;
  if (goalWeight && (goalMode === "gain" && !(goalWeight > start) || goalMode === "loss" && !(goalWeight < start)))
    return setStatus(
      lang("\u57FA\u6E96\u4F53\u91CD\u3068\u76EE\u6A19\u306E\u65B9\u5411\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002", "Check baseline and goal direction."),
      "error"
    );
  const old = state.settings;
  const history = [...old.goalHistory || []];
  const target = old.goalWeight || old.pausedGoal;
  if (target && (target !== goalWeight || goalStart !== (old.goalStart || "") || goalMode !== (old.goalMode || "") || goalBase !== (old.goalBase ?? null))) {
    const list = state.records.filter((r) => r.dt >= (old.goalStart || ""));
    const first = old.goalBase ?? list[0]?.wt;
    const reached = list.find(
      (r) => old.goalMode === "maintain" || first === target ? r.wt === target : first > target ? r.wt <= target : r.wt >= target
    );
    history.unshift({
      start: old.goalStart || list[0]?.dt || todayLocal(),
      end: todayLocal(),
      target,
      reached: reached?.dt
    });
  }
  const settings = { ...old, goalWeight, goalStart, goalMode, goalBase, goalHistory: history, pausedGoal: null };
  if (commitRecords(state.records, null, settings)) showUndoSnackbar(t("goal.saved"));
}
async function consumeEntry() {
  if (document.querySelector("dialog") || !app.querySelector("[data-tab]")) return;
  try {
    const request = await RainbowDevice.consumeEntry();
    if (!request.open) return;
    if (sampleMode) exitSampleMode();
    if (request.weight && !validateWeight(request.weight).valid) return;
    const existing = state.records.find((r) => r.dt === todayLocal());
    if (request.weight && !confirm(
      [
        todayLocal(),
        existing ? detailsText(existing) + " \u2192 " : "",
        request.weight + " kg",
        lang("\u4E0B\u66F8\u304D\u306B\u53CD\u6620\u3057\u307E\u3059\u304B\uFF1F \u4FDD\u5B58\u524D\u306B\u5185\u5BB9\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002", "Use as draft? Review before saving.")
      ].join(" ")
    ))
      return;
    if ((state.form.note || state.form.bodyFat || state.form.tags || state.form.date !== todayLocal()) && !confirm(lang("\u5165\u529B\u9014\u4E2D\u306E\u5185\u5BB9\u3092\u7834\u68C4\u3057\u3066\u4ECA\u65E5\u306E\u5165\u529B\u3078\u9032\u307F\u307E\u3059\u304B\uFF1F", "Discard unsaved fields and open today?")))
      return;
    stopCapture();
    explicitDate = false;
    activeTab = "input";
    activeEntryMode = weightSource = "manual";
    state.form = {
      ...pickerValue(request.weight || quickWeight),
      weight: request.weight ? String(request.weight) : "",
      date: todayLocal(),
      bodyFat: "",
      note: "",
      imageName: ""
    };
    render();
    window.scrollTo(0, 0);
  } catch {
    setStatus(t("status.storageError"), "error");
  }
}
function bindHealth() {
  const day = app.querySelector("#healthDay");
  if (!day) return;
  const buttons = app.querySelectorAll('[data-do="healthRead"],[data-do="healthWrite"]');
  for (const button of buttons)
    button.onclick = async () => {
      const date = day.value, write = button.dataset.do === "healthWrite", entry = state.records.find((r) => r.dt === date);
      if (sampleReadonly()) return;
      if (!isValidISODate(date) || date > todayLocal()) return setStatus(t("entry.invalidDate"), "error");
      if (write && (!entry || blocked || conflict)) return setStatus(t("records.noMatch"), "error");
      if (write && !confirm(
        date + " \xB7 " + entry.wt + "kg\n" + lang(
          "\u30D8\u30EB\u30B9\u30B1\u30A2\u306B\u4FDD\u5B58\u3057\u307E\u3059\u304B\uFF1F\u30A2\u30D7\u30EA\u5185\u306E\u524A\u9664\u306F\u30D8\u30EB\u30B9\u30B1\u30A2\u306B\u53CD\u6620\u3055\u308C\u307E\u305B\u3093\u3002",
          "Save to Health? Deletions here will not remove Health samples."
        )
      ))
        return;
      buttons.forEach((b) => b.disabled = true);
      try {
        const result = await RainbowDevice.health({ date, write, weight: entry?.wt });
        if (write)
          return setStatus(
            result.duplicate ? lang("\u540C\u3058\u65E5\u306E\u540C\u3058\u4F53\u91CD\u306F\u767B\u9332\u6E08\u307F\u3067\u3059\u3002", "Already recorded on this date.") : lang("\u30D8\u30EB\u30B9\u30B1\u30A2\u306B\u4FDD\u5B58\u3057\u307E\u3057\u305F\u3002", "Saved to Health.")
          );
        if (!day.isConnected) return;
        if (!result.values?.length)
          return setStatus(
            lang(
              "\u30C7\u30FC\u30BF\u304C\u306A\u3044\u304B\u3001\u8A31\u53EF\u3055\u308C\u3066\u3044\u307E\u305B\u3093\u3002\u624B\u5165\u529B\u3092\u4F7F\u3048\u307E\u3059\u3002",
              "No data or access. Manual entry is available."
            )
          );
        importSession++;
        previewImport(
          result.values.slice().reverse().map((wt) => ({ dt: date, wt })),
          [],
          void 0,
          void 0,
          "Health"
        );
      } catch {
        setStatus(
          lang(
            "\u30D8\u30EB\u30B9\u30B1\u30A2\u306E\u5229\u7528\u53EF\u5426\u3068\u8A31\u53EF\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002\u624B\u5165\u529B\u3092\u4F7F\u3048\u307E\u3059\u3002",
            "Check Health availability and permission. Manual entry is available."
          ),
          "error"
        );
      } finally {
        buttons.forEach((b) => b.disabled = false);
      }
    };
}
function deviceControls() {
  if (!isNativePlatform) return "";
  return `<section class="panel options7"><h2>${lang("\u30D8\u30EB\u30B9\u30B1\u30A2", "Apple Health")}</h2>
    <p>${lang(
    "\u672C\u4EBA\u304C\u9078\u3093\u3060\u65E5\u3060\u3051\u4F53\u91CD\u3092\u8AAD\u307F\u8FBC\u307F\u307E\u3059\u3002\u66F8\u8FBC\u306F\u5225\u64CD\u4F5C\u3067\u3059\u3002\u91CD\u8907\u78BA\u8A8D\u306E\u305F\u3081\u8AAD\u8FBC\u3082\u8981\u6C42\u3057\u307E\u3059\u3002\u8A31\u53EF\u3055\u308C\u306A\u3044\u5834\u5408\u3001\u4ED6\u306E\u30A2\u30D7\u30EA\u306E\u91CD\u8907\u306F\u78BA\u8A8D\u3067\u304D\u307E\u305B\u3093\u3002\u6642\u523B\u306F\u6B63\u5348\uFF08\u4ECA\u65E5\u306E\u6B63\u5348\u524D\u306F\u73FE\u5728\u6642\u523B\uFF09\u3067\u3059\u3002\u81EA\u52D5\u540C\u671F\u306F\u3042\u308A\u307E\u305B\u3093\u3002",
    "Read body mass for one day. Export is separate and requests read access for duplicate checking. Without it, duplicates from other apps may be invisible. Entries use noon or the current time if earlier today. No automatic sync."
  )}</p>
    <label>${t(
    "entry.date"
  )}<input type="date" id="healthDay" value="${todayLocal()}" max="${todayLocal()}"></label>
    ${cmd("healthRead", "\u8AAD\u8FBC\u3068\u78BA\u8A8D", "Read and preview")}${cmd(
    "healthWrite",
    "\u3053\u306E\u65E5\u306E\u4EE3\u8868\u5024\u3092\u66F8\u304D\u51FA\u3059",
    "Export this day\u2019s reading"
  )}
    </section><section class="panel options7"><h2>${lang("\u30A2\u30D7\u30EA\u306E\u30ED\u30C3\u30AF", "App lock")}</h2>
    <p>${lang(
    "\u7AEF\u672B\u306E\u8A8D\u8A3C\u3092\u4F7F\u3044\u307E\u3059\u3002\u89E3\u9664\u306B\u306FFace ID\u3001Touch ID\u307E\u305F\u306F\u7AEF\u672B\u306E\u30D1\u30B9\u30B3\u30FC\u30C9\u304C\u5FC5\u8981\u3067\u3059\u3002\u30ED\u30C3\u30AF\u3057\u3066\u3082\u66F8\u304D\u51FA\u3057\u305F\u30D5\u30A1\u30A4\u30EB\u306F\u4FDD\u8B77\u3055\u308C\u307E\u305B\u3093\u3002",
    "Requires device authentication with Face ID, Touch ID or passcode. Does not protect exported files."
  )}</p>
    <label>${lang("\u518D\u8A8D\u8A3C", "Lock again")}<select id="lock7" disabled>
      ${[
    [-1, "\u30AA\u30D5", "Off"],
    [0, "\u3059\u3050\u306B", "Immediately"],
    [60, "1\u5206\u5F8C", "After 1 minute"],
    [300, "5\u5206\u5F8C", "After 5 minutes"]
  ].map(([n, j, e]) => renderOption(n, -1, lang(j, e))).join("")}
    </select></label></section>`;
}
function bindDevice() {
  const lock = app.querySelector("#lock7");
  if (lock)
    RainbowDevice.lockState().then((x) => {
      lock.value = String(x.enabled ? x.delay : -1);
      lock.disabled = false;
      lock.onchange = async () => {
        if (sampleReadonly()) return;
        lock.disabled = true;
        try {
          const delay = +lock.value;
          await RainbowDevice.setLock({ enabled: delay >= 0, delay: Math.max(0, delay) });
          setStatus(t("settings.saved"));
        } catch {
          setStatus(
            lang("\u8A8D\u8A3C\u3067\u304D\u305A\u3001\u8A2D\u5B9A\u3092\u7DAD\u6301\u3057\u307E\u3057\u305F\u3002", "Authentication cancelled. Lock unchanged."),
            "error"
          );
        }
      };
    }).catch(() => lock.disabled = true);
  app.querySelector("#deviceSettings")?.addEventListener(
    "click",
    () => RainbowDevice.openSettings().catch(() => setStatus(t("reminder.failed"), "error"))
  );
  app.querySelector("#testReminder")?.addEventListener("click", async (e) => {
    e.target.disabled = true;
    try {
      const permission = await LocalNotifications.requestPermissions();
      if (permission.display !== "granted") return setStatus(t("status.permissionDenied"), "error");
      await LocalNotifications.schedule({
        notifications: [
          {
            id: 90500,
            title: lang("\u30C6\u30B9\u30C8\u901A\u77E5", "Test reminder"),
            body: lang("\u901A\u77E5\u306E\u78BA\u8A8D\u3067\u3059\u3002", "Notification check."),
            schedule: { at: new Date(Date.now() + 1e4) }
          }
        ]
      });
      setStatus(lang("10\u79D2\u5F8C\u306E\u30C6\u30B9\u30C8\u901A\u77E5\u30921\u4EF6\u4E88\u7D04\u3057\u307E\u3057\u305F\u3002", "Test reminder scheduled in 10 seconds."));
    } catch {
      setStatus(t("reminder.failed"), "error");
    }
  });
  const img = app.querySelector("#ocrImage");
  if (!img) return;
  const undo = app.querySelector("#restoreImage7");
  if (undo)
    undo.onclick = () => {
      const original = oldImage;
      oldImage = "";
      void readPhoto(original, state.form.imageName);
    };
  app.querySelector("#saveArea7")?.addEventListener("click", () => {
    const name = app.querySelector("#cropName").value.trim();
    if (!name || !recentRect) return;
    const { x, y, width, height } = recentRect;
    optionSave({
      areas: [{ name, x, y, width, height }, ...(state.settings.areas || []).filter((a) => a.name !== name)].slice(
        0,
        10
      )
    });
  });
  app.querySelectorAll("[data-area7]").forEach((b) => b.onclick = () => transformPhoto(state.settings.areas[+b.dataset.area7]));
  const overlay = app.querySelector("#ocrBox");
  let origin;
  const at = (e) => {
    const box = img.getBoundingClientRect();
    return [
      Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)),
      Math.max(0, Math.min(1, (e.clientY - box.top) / box.height))
    ];
  };
  img.onpointerdown = (e) => {
    e.preventDefault();
    origin = at(e);
    img.setPointerCapture(e.pointerId);
  };
  img.onpointermove = (e) => {
    if (!origin) return;
    const [x, y] = at(e);
    const rect = {
      x: Math.min(origin[0], x),
      y: Math.min(origin[1], y),
      width: Math.abs(origin[0] - x),
      height: Math.abs(origin[1] - y)
    };
    overlay.style.cssText = boxStyle(rect);
    overlay.hidden = false;
  };
  img.onpointercancel = () => {
    origin = null;
    render();
  };
  img.onpointerup = (e) => {
    if (!origin) return;
    const [x, y] = at(e), [a, b] = origin;
    origin = null;
    if (Math.abs(a - x) < 0.03 || Math.abs(b - y) < 0.03) return render();
    void transformPhoto({ x: Math.min(a, x), y: Math.min(b, y), width: Math.abs(x - a), height: Math.abs(y - b) });
  };
  app.querySelector("#rotate7").onclick = () => transformPhoto(null);
}
function boxStyle(b) {
  return `left:${100 * b.x}%;top:${100 * b.y}%;width:${100 * b.width}%;height:${100 * b.height}%`;
}
async function transformPhoto(rect) {
  const img = app.querySelector("#ocrImage");
  if (!img?.naturalWidth) return;
  const token = ++photoSession;
  const { naturalWidth: w, naturalHeight: h } = img;
  const scale = Math.min(1, 1600 / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round((rect ? rect.width * w : h) * scale));
  canvas.height = Math.max(1, Math.round((rect ? rect.height * h : w) * scale));
  const ctx = canvas.getContext("2d");
  if (rect)
    ctx.drawImage(img, rect.x * w, rect.y * h, rect.width * w, rect.height * h, 0, 0, canvas.width, canvas.height);
  else {
    ctx.translate(canvas.width, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(img, 0, 0, canvas.height, canvas.width);
  }
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.95));
  if (token !== photoSession) return;
  if (!blob) return setStatus(t("status.photoNoDetection"), "error");
  recentRect = rect;
  await readPhoto(URL.createObjectURL(blob), state.form.imageName, blob, true);
}
function dailyReadings(day) {
  const r = state.records.find((row) => row.dt === day);
  if (!r) return;
  const am = r.period === "pm" ? r.alternate : r;
  const pm = r.period === "pm" ? r : r.alternate;
  const fields = (k, name, row) => `<fieldset><legend>${name}</legend>
    <label>kg<input inputmode="decimal" name="${k}Weight" value="${escapeAttr(row?.wt)}"></label>
    <label>${t("bodyFat.label")}<input inputmode="decimal" name="${k}Fat" value="${escapeAttr(row?.bf)}"></label>
    <label>${t("entry.note")}<textarea name="${k}Note" maxlength="100">${escapeAttr(row?.note)}</textarea></label>
    ${row ? `<label class="toggle7"><input type="checkbox" name="${k}Delete">${lang(
    "\u3053\u306E\u6E2C\u5B9A\u3060\u3051\u524A\u9664",
    "Remove only this reading"
  )}</label>` : ""}
    <label class="toggle7"><input type="radio" name="main" value="${k}" ${k === (r.period || "am") ? "checked" : ""}>${lang("\u30B0\u30E9\u30D5\u3068\u96C6\u8A08\u306E\u4EE3\u8868\u5024", "Use for charts and totals")}</label></fieldset>`;
  openSheet(
    day,
    `<p>${lang(
      "\u6642\u523B\u672A\u8A2D\u5B9A\u306E\u8A18\u9332\u306F\u671D\u6B04\u306B\u8868\u793A\u3057\u307E\u3059\u3002\u30B0\u30E9\u30D5\u3068\u96C6\u8A08\u306B\u4F7F\u3046\u4EE3\u8868\u5024\u3092\u65E5\u4ED8\u3054\u3068\u306B1\u4EF6\u9078\u3073\u307E\u3059\u3002CSV\u30FBExcel\u306B\u306F\u671D\u3068\u591C\u306E\u4E21\u65B9\u3092\u66F8\u304D\u51FA\u3057\u307E\u3059\u3002",
      "Unassigned entries start in the morning field. Choose one daily reading for charts and totals. CSV and Excel include both."
    )}</p>` + fields("am", lang("\u671D", "Morning"), am) + fields("pm", lang("\u591C", "Evening"), pm),
    t("records.update"),
    (data) => {
      if (!state.records.includes(r)) return t("status.storageError");
      const readings = {};
      for (const [k, old] of [
        ["am", am],
        ["pm", pm]
      ]) {
        if (data.has(k + "Delete")) continue;
        const raw = data.get(k + "Weight"), note = data.get(k + "Note"), bf = data.get(k + "Fat");
        if (!raw && !old && !note && !bf) continue;
        const weight = validateWeight(raw), fat = validateBodyFat(bf);
        if (!weight.valid || !fat.valid) return t(weight.error || fat.error);
        const same = old?.wt === weight.weight;
        readings[k] = {
          wt: weight.weight,
          bf: fat.bodyFat,
          note,
          source: same ? old.source : "manual",
          bmi: same ? old.bmi : calculateBMI(weight.weight, heightFor(day)),
          imageName: same ? old.imageName : "",
          createdAt: old?.createdAt ?? null
        };
      }
      const main = data.get("main");
      if (!readings[main])
        return lang("\u6B8B\u3059\u6E2C\u5B9A\u3092\u4EE3\u8868\u5024\u306B\u3057\u3066\u304F\u3060\u3055\u3044\u3002", "Select a remaining reading as the daily value.");
      if ((data.has("amDelete") || data.has("pmDelete")) && !confirm(lang("\u6307\u5B9A\u3057\u305F\u6E2C\u5B9A\u3092\u524A\u9664\u3057\u307E\u3059\u304B\uFF1F", "Remove the selected reading?")))
        return t("camera.cancel");
      const next = {
        ...r,
        ...readings[main],
        period: main,
        alternate: readings[main === "am" ? "pm" : "am"] ?? null
      };
      delete next.versions;
      if (!commitRecords(state.records.map((row) => row === r ? revision(r, next) : row)))
        return t("status.storageError");
      showUndoSnackbar(t("records.updated"));
    }
  );
}
function trashPanel() {
  const trash = (state.transfer.trash || []).filter((item) => item.expires > todayLocal());
  return `<details class="options7"><summary>${lang("\u524A\u9664\u6E08\u307F\u306E\u8A18\u9332", "Recently deleted")} (${trash.length})</summary>
  ${flag("keepTrash", "\u524A\u9664\u3057\u305F\u8A18\u9332\u30927\u65E5\u9593\u4FDD\u7BA1", "Keep deleted entries for seven days")}
  <p class="helper">${lang(
    "\u671F\u9650\u3092\u904E\u304E\u305F\u8A18\u9332\u306F\u6B21\u56DE\u8D77\u52D5\u6642\u306B\u6D88\u53BB\u3057\u307E\u3059\u3002\u8A2D\u5B9A\u3092\u30AA\u30D5\u306B\u3057\u3066\u3082\u4FDD\u7BA1\u4E2D\u306E\u5206\u306F\u671F\u9650\u307E\u3067\u6B8B\u308A\u307E\u3059\u3002",
    "Expired items are removed at next launch. Turning this off does not erase previously retained items."
  )}</p>
  ${trash.map(
    (item) => `<p>${escapeAttr(detailsText(item.row))} \xB7 ${lang("\u671F\u9650", "Expires")} ${escapeAttr(item.expires)}
  <button class="chip" type="button" data-recover="${state.transfer.trash.indexOf(item)}">${lang(
      "\u5FA9\u5143",
      "Restore"
    )}</button></p>`
  ).join("")}
  ${trash.length ? cmd("emptyTrash", "\u4FDD\u7BA1\u5206\u3092\u5B8C\u5168\u6D88\u53BB", "Permanently delete retained records") : ""}</details>`;
}
function removeWithTrash(next) {
  if (!state.settings.keepTrash) return commitRecords(next);
  const keep = new Set(next.map((r) => r.dt));
  const removed = state.records.filter((r) => !keep.has(r.dt)).map((row) => ({ row, expires: shift(todayLocal(), 7) }));
  return commitRecords(next, null, null, {
    ...state.transfer,
    trash: [...removed, ...state.transfer.trash || []]
  });
}
function removeExpired() {
  const trash = state.transfer.trash;
  if (!Array.isArray(trash)) return;
  const keep = trash.filter((item) => item.expires > todayLocal());
  if (keep.length !== trash.length) updateTransfer({ trash: keep });
}
function bindPairedReport() {
  const section = app.querySelector("#pairedReport");
  if (!section) return;
  const period = section.querySelector("select");
  const summary = section.querySelector("[role=status]");
  const shortcuts = section.querySelector("[data-pair-shortcuts]");
  const list = section.querySelector("[data-pair-list]");
  const more = section.querySelector("[data-more-pairs]");
  const am = lang("\u671D", "AM");
  const pm = lang("\u591C", "PM");
  const dayCount = (n) => lang(n + "\u65E5", n + (n === 1 ? " day" : " days"));
  const pageSize = 7;
  let pairs = [], shown = 0;
  function appendPage() {
    const next = pairs.slice(shown, shown + pageSize);
    const nextHTML = next.map((row) => `
      <li><button type="button" data-review-day="${row.dt}">
        <span>${escapeAttr(displayDate(row.dt))}</span>
        <strong>${signedWeight(row.delta)}</strong>
        <span>${am} ${formatWeight(row.am)} \xB7 ${pm} ${formatWeight(row.pm)}</span>
      </button></li>`).join("");
    list.insertAdjacentHTML("beforeend", nextHTML);
    if (shown) list.children[shown]?.firstElementChild.focus({ preventScroll: true });
    shown += next.length;
    more.hidden = shown >= pairs.length;
    more.textContent = lang("\u3055\u3089\u306B\u8868\u793A", "Show more") + ` (${shown}/${pairs.length})`;
  }
  function update() {
    list.replaceChildren();
    shortcuts.replaceChildren();
    more.hidden = true;
    shown = 0;
    pairs = [];
    if (!section.open) {
      summary.replaceChildren();
      return;
    }
    const report = pairedReadingReport(state.records, todayLocal(), period.value);
    const { from, to, means, excluded } = report;
    pairs = report.pairs;
    const dates = from ? `${from} \u2013 ${to}` : lang(`${to} \u307E\u3067\u306E\u5168\u671F\u9593`, `All dates through ${to}`);
    const labels = readingLabels();
    for (const key of ["amOnly", "pmOnly", "unassigned"]) {
      if (!report[key]) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "chip";
      button.textContent = labels[key] + " " + dayCount(report[key]);
      button.setAttribute("aria-label", lang("\u5C65\u6B74\u3067\u898B\u308B ", "Show in Records ") + button.textContent);
      button.onclick = () => showHistoryRange(from, to, key);
      shortcuts.append(button);
    }
    summary.innerHTML = `
      <p class="helper">${dates}</p>
      ${means ? `
        <div class="pair-stats">
          <span>${lang("\u5E73\u5747\u5DEE\uFF08\u591C \u2212 \u671D\uFF09", "Mean difference (PM \u2212 AM)")} \xB7 ${dayCount(pairs.length)}</span>
          <strong>${signedWeight(means.delta)}</strong>
          <span>${lang("\u671D\u306E\u5E73\u5747", "AM mean")} ${formatWeight(means.am)}</span>
          <span>${lang("\u591C\u306E\u5E73\u5747", "PM mean")} ${formatWeight(means.pm)}</span>
        </div>` : `<p>${lang("\u3053\u306E\u671F\u9593\u306B\u671D\u3068\u591C\u306E\u4E21\u65B9\u3092\u8A18\u9332\u3057\u305F\u65E5\u306F\u3042\u308A\u307E\u305B\u3093\u3002", "No days with both readings in this period.")}</p>`}
      ${excluded ? `<p class="helper">${lang("\u91CD\u8907\u30FB\u7121\u52B9\u3067\u9664\u5916", "Duplicate or invalid")} ${dayCount(excluded)}</p>` : ""}`;
    if (pairs.length) appendPage();
  }
  section.ontoggle = update;
  period.onchange = update;
  more.onclick = appendPage;
  list.onclick = (event) => {
    const day = event.target.closest("[data-review-day]")?.dataset.reviewDay;
    if (day) showHistoryDay(day);
  };
}
function reportMenu() {
  if (!state.records.length) return "";
  return `<section class="panel options7"><h2>${lang("\u632F\u308A\u8FD4\u308A", "Review")}</h2>
    <p class="helper">${lang(
    "\u5168\u8A18\u9332\u3092\u96C6\u8A08 \xB7 \u65E5\u4ED8\u3092\u62BC\u3059\u3068\u5C65\u6B74\u3078\u79FB\u52D5\u3057\u307E\u3059\u3002",
    "All records. Tap a date to open history."
  )}</p>
    ${cmd("rest7", "\u4F11\u307F\u306E\u4E88\u5B9A\u3068\u7D99\u7D9A\u8A18\u9332", "Planned rest and streaks")}${cmd(
    "periods",
    "2\u671F\u9593\u306E\u6BD4\u8F03\u30FB\u6A2A\u3070\u3044\u306E\u691C\u7D22",
    "Compare intervals and find stable periods"
  )}
    ${cmd("recap", "\u671F\u9593\u306E\u307E\u3068\u3081\u30FB\u9031\u30E1\u30E2", "Period summary and weekly notes")}
    <details id="pairedReport">
      <summary>${lang("\u671D\u3068\u591C\u306E\u4F53\u91CD\u3092\u6BD4\u3079\u308B", "Compare morning and evening readings")}</summary>
      <label>${lang("\u96C6\u8A08\u671F\u9593", "Time range")}
        <select>${["7", "30", "90", "all"].map((key) => renderOption(key, "30", t("chart.period." + key))).join("")}</select>
      </label>
      <p class="helper">${lang(
    "\u671D\u3068\u591C\u306E\u8A18\u9332\u304C\u305D\u308D\u3063\u305F\u65E5\u3060\u3051\u3092\u96C6\u8A08\u3057\u307E\u3059\u3002\u5C65\u6B74\u306E\u300C\u671D\u30FB\u591C\u300D\u3067\u5165\u529B\u3067\u304D\u307E\u3059\u3002",
    "Only days with both readings count. Use AM / PM in Records to enter them."
  )}</p>
      <div role="status" aria-atomic="true"></div>
      <div data-pair-shortcuts></div>
      <ul data-pair-list aria-label="${lang("\u65E5\u5225\u306E\u5DEE\uFF08\u591C \u2212 \u671D\uFF09", "Daily difference (PM \u2212 AM)")}"></ul>
      <button type="button" class="chip" data-more-pairs hidden></button>
    </details>
    ${[
    ["details", "\u6E2C\u5B9A\u6642\u523B\u30FB\u76EE\u6A19\u30FB\u5E73\u5747\u306E\u4EA4\u5DEE", "Time, goals and crossings"],
    ["month", "\u6708\u30FB\u56DB\u534A\u671F\u30FB\u5E74\u5225", "Months and quarters"],
    ["week", "\u9031\u30FB\u66DC\u65E5", "Weeks and weekdays"],
    ["changes", "\u5909\u5316\u91CF\u3068\u3070\u3089\u3064\u304D", "Changes and variation"],
    ["notes", "\u30E1\u30E2\u30FB\u30BF\u30B0\u30FB\u5165\u529B\u6642\u523B", "Notes, tags and times"],
    ["habits", "\u7D99\u7D9A\u3068\u7BC0\u76EE", "Habits and milestones"]
  ].map(([k, j, e]) => `<details data-report="${k}"><summary>${lang(j, e)}</summary><div></div></details>`).join("")}
  </section>`;
}
function bindReports() {
  bindPairedReport();
  app.querySelectorAll("[data-report]").forEach(
    (el) => el.ontoggle = () => {
      const where = el.lastElementChild;
      if (!el.open) {
        where.replaceChildren();
        return;
      }
      const tables = reportTables(
        state.records,
        el.dataset.report,
        todayLocal(),
        lang,
        (i) => t("day." + i),
        state.settings
      );
      const available = new Set(state.records.map((r) => r.dt));
      const cell = (x) => available.has(x) ? `<button type="button" class="chip" data-review-day="${x}">${x}</button>` : escapeAttr(x);
      where.innerHTML = tables.map(
        ({ title, labels, data }) => `<div class="scroll7"><table>
      <caption>${escapeAttr(title)}</caption>
      <thead><tr>${labels.map((k) => `<th scope="col">${escapeAttr(k)}</th>`).join("")}</tr></thead>
      <tbody>${data.map((row) => `<tr>${row.map((v) => `<td>${cell(v)}</td>`).join("")}</tr>`).join("")}</tbody>
    </table></div>`
      ).join("") || `<p>${t("summary.noData")}</p>`;
      if (el.dataset.report === "month") {
        const months = splitHistory(state.records);
        const maximum = Math.max(...months.map((m) => m.avg));
        where.insertAdjacentHTML(
          "afterbegin",
          `<details><summary>${lang("\u6708\u5E73\u5747\u3068\u7BC4\u56F2", "Monthly means and ranges")}</summary>${months.map(
            (m) => `<p>${m.month} \xB7 ${m.avg} kg <meter max="${maximum}" value="${m.avg}"></meter> ${m.min} \u2013 ${m.max}</p>`
          ).join("")}</details>`
        );
      }
      if (el.dataset.report === "habits") {
        const timeline = where.querySelector("table"), years = [...new Set(state.records.map((r) => r.dt.slice(0, 4)))];
        timeline.insertAdjacentHTML(
          "beforebegin",
          `<label>${lang("\u7BC0\u76EE\u306E\u5E74", "Year")}<select>${renderOption("", "", lang("\u3059\u3079\u3066", "All"))}${years.map((y) => renderOption(y, "", y)).join("")}</select></label>`
        );
        where.querySelector("select").onchange = (e) => timeline.querySelectorAll("tbody tr").forEach((tr) => tr.hidden = !tr.cells[1].textContent.startsWith(e.target.value));
      }
      if (el.dataset.report === "changes") {
        const bins = [...where.querySelectorAll("table")].filter(
          (table) => table.caption.textContent.startsWith(lang("\u4F53\u91CD\u5206\u5E03", "Distribution"))
        );
        if (bins.length === 2) {
          bins[1].hidden = true;
          const button = document.createElement("button");
          button.type = "button";
          button.className = "chip";
          button.textContent = "0.5 \u2194 1 kg";
          bins[0].before(button);
          button.onclick = () => bins.forEach((table) => table.hidden = !table.hidden);
        }
      }
      if (el.dataset.report === "notes") where.insertAdjacentHTML("beforeend", renderRecordingTime());
      if (el.dataset.report === "changes") where.insertAdjacentHTML("beforeend", renderDataHealth());
      where.onclick = (e) => {
        if (e.target.dataset.reviewDay) showHistoryDay(e.target.dataset.reviewDay);
      };
    }
  );
}
function previewTheme() {
  const old = document.body.dataset.theme;
  openSheet(
    lang("\u914D\u8272\u30D7\u30EC\u30D3\u30E5\u30FC", "Theme preview"),
    `<select id="previewTheme">${THEME_LIST.map(({ id }) => renderOption(id, old, t("settings.theme." + id))).join(
      ""
    )}</select>
  <div class="panel">${lang("\u6587\u5B57\u306E\u898B\u3048\u65B9", "Text preview")} \xB7 65.0 kg
  ${miniLine([{ wt: 66 }, { wt: 65 }, { wt: 65.5 }, { wt: 65 }], "wt", t("section.chart"))}</div>`,
    lang("\u9069\u7528", "Apply"),
    () => {
      const theme = document.querySelector("#previewTheme").value;
      if (!optionSave({ theme, autoTheme: false })) return t("status.storageError");
    }
  );
  const select = document.querySelector("#previewTheme");
  select.onchange = () => document.body.dataset.theme = select.value;
  const watch = new MutationObserver(() => {
    if (select.isConnected) return;
    document.body.dataset.theme = state.settings.theme;
    applySystemTheme();
    watch.disconnect();
  });
  watch.observe(document.body, { childList: true });
}
function homeReview() {
  const rows = state.records, last = rows.at(-1), prev = rows.at(-2), today = todayLocal();
  const week = new Map(rows.slice(-7).map((r) => [r.dt, r.wt]));
  const goal = state.settings.logOnly || state.settings.noGoal ? null : validateWeight(state.settings.goalWeight).weight;
  const cm = Number(state.profile.heightCm);
  const missing = lang("\u672A\u8A08\u6E2C", "No reading");
  return `<details class="options7"><summary>${lang("\u8A18\u9332\u306E\u6982\u8981", "Overview")} \xB7 ${recordCount(
    rows.length
  )}</summary>
    <p>${last ? last.dt + " \xB7 " + formatWeight(last.wt) : missing} \xB7 \xB1 ${prev ? signedWeight(last.wt - prev.wt) : missing}</p>
    ${Array.from({ length: 7 }, (_, i) => {
    const date = shift(today, i - 6), w = week.get(date);
    return `<div>${date} \xB7 ${w ? formatWeight(w) : missing} ${w ? `<meter max="${Math.max(...week.values())}" value="${w}"></meter>` : ""}</div>`;
  }).join("")}
    ${cm && !state.settings.logOnly ? `<p>BMI \xD7 (${cm} cm / 100)\xB2 \xB7 ${[18.5, 25, 30].map((k) => k + " \u2192 " + (k * (cm / 100) ** 2).toFixed(2) + "kg").join(" / ")}</p>` : ""}
    ${goal && last ? `<p>${last.wt}kg \u2192 ${Number(goal)}kg \xB7 ${signedWeight(goal - last.wt)} \xB7 ${goal === last.wt ? lang("\u540C\u3058", "Equal") : goal > last.wt ? lang("\u5897\u91CF\u65B9\u5411", "Higher") : lang("\u6E1B\u91CF\u65B9\u5411", "Lower")}</p>` : ""}
    ${last && !state.settings.logOnly ? cmd("plans", "\u76EE\u6A19\u6848\u3068\u671F\u9650\u3092\u8A66\u7B97", "Compare goal scenarios") : ""}
  </details>`;
}
function comparePlans() {
  const today = todayLocal(), weight = state.records.at(-1).wt;
  openSheet(
    lang("\u76EE\u6A19\u6848\u306E\u6BD4\u8F03", "Compare goals"),
    `<p>${weight} kg \xB7 ${lang(
      "\u4ECA\u65E5\u304B\u3089\u306E\u5358\u7D14\u8A08\u7B97\u3067\u3059\u3002\u4E88\u6E2C\u3084\u63A8\u5968\u3067\u306F\u3042\u308A\u307E\u305B\u3093\u3002\u4FDD\u5B58\u3055\u308C\u307E\u305B\u3093\u3002",
      "Arithmetic from today only. No prediction or recommendation. Not saved."
    )}</p>${["A", "B"].map(
      (k) => `<fieldset><legend>${k}</legend><label>kg<input type="number" step=".01" min="20" max="300"></label><label>${lang(
        "\u671F\u9650",
        "Deadline"
      )}<input type="date" min="${shift(today, 1)}"></label><output></output></fieldset>`
    ).join("")}`,
    lang("\u9589\u3058\u308B", "Close"),
    () => {
    }
  );
  document.querySelectorAll("dialog fieldset").forEach(
    (f) => f.oninput = () => {
      const [target, end] = f.querySelectorAll("input"), days = daysBetween(today, end.value), difference = +target.value - weight;
      f.querySelector("output").textContent = target.value && target.validity.valid && days > 0 ? signedWeight(difference) + " / " + days + t("sht.days") + " \xB7 " + (difference / days).toFixed(3) + " kg/" + lang("\u65E5", "day") : "\u2014";
    }
  );
}
function calendarTools() {
  const months = splitHistory(state.records).reverse();
  if (!months.length) return "";
  return `<details class="options7"><summary>${lang(
    "\u8A18\u9332\u306E\u3042\u308B\u6708\u30FB\u753B\u50CF\u4FDD\u5B58",
    "Recorded months and images"
  )}</summary>
    ${[...groups(months, (r) => r.month.slice(0, 4))].map(
    ([year, list]) => `<details><summary>${year}</summary>${list.map(
      (m) => `<button type="button" class="chip" data-month7="${m.month}">${m.month} \xB7 ${recordCount(
        m.n
      )}</button>`
    ).join("")}</details>`
  ).join("")}
    ${cmd("monthPNG", "\u3053\u306E\u6708\u306E\u8A18\u9332\u65E5\u3092\u753B\u50CF\u4FDD\u5B58\uFF08\u4F53\u91CD\u306A\u3057\uFF09", "Save month without weight")}
    ${cmd("yearPNG", "\u3053\u306E\u5E74\u306E\u8A18\u9332\u65E5\u3092\u753B\u50CF\u4FDD\u5B58\uFF08\u4F53\u91CD\u306A\u3057\uFF09", "Save year without weight")}
    ${flag("tagColors", "\u5148\u982D\u306E\u30BF\u30B0\u3067\u8272\u5206\u3051\u30FB\u500B\u6570\u8868\u793A", "Color by first tag and show count")}
  </details>`;
}
function calendarImage(yearly) {
  const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
  const recorded = new Set(state.records.map((r) => r.dt));
  canvas.width = yearly ? 1404 : 468;
  canvas.height = yearly ? 1760 : 440;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = "center";
  ctx.font = "bold 22px system-ui";
  for (let i = 0; i < (yearly ? 12 : 1); i++) {
    const m = yearly ? i : calendarMonth, month = calendarYear + "-" + String(m + 1).padStart(2, "0");
    const x = i % 3 * 468 + 42, y = Math.floor(i / 3) * 440 + 42, start = +!!state.settings.mondayFirst;
    ctx.fillStyle = "#223145";
    ctx.fillText(month, x + 192, y);
    for (let j = 0; j < 7; j++) ctx.fillText(t("day." + (j + start) % 7), x + j * 64, y + 46, 60);
    const offset = (new Date(calendarYear, m, 1).getDay() + 7 - start) % 7;
    for (let d = 1; d <= new Date(calendarYear, m + 1, 0).getDate(); d++) {
      const pos = offset + d - 1, left = x + pos % 7 * 64, top = y + 96 + Math.floor(pos / 7) * 54;
      const hit = recorded.has(month + "-" + String(d).padStart(2, "0"));
      ctx.fillStyle = hit ? "#3844ab" : "#eeeeff";
      ctx.fillRect(left - 27, top - 32, 54, 46);
      ctx.fillStyle = hit ? "#fff" : "#333";
      ctx.fillText(d, left, top);
    }
  }
  canvas.toBlob((blob) => {
    if (blob)
      downloadFile(blob, "calendar.png", "image/png").catch((e) => {
        if (e.name !== "AbortError") setStatus(t("share.error"), "error");
      });
  });
}
function bindExtras() {
  const on = (key, fn) => {
    const button = app.querySelector(`[data-do="${key}"]`);
    if (button) button.onclick = fn;
  };
  on("snooze7", async () => {
    if (savingReminder) return;
    const s = state.settings, at = new Date(Date.now() + 18e5);
    const day = (d) => Number.isFinite(s.fixedOffset) ? new Date(d.getTime() - s.fixedOffset * 6e4).toISOString().slice(0, 10) : [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join(
      "-"
    );
    const prefs = { ...s, snoozeDay: day(at), snoozeAt: at.toISOString() };
    if (day(at) !== day(/* @__PURE__ */ new Date()) || upcoming(s.reminderTime, {
      ...prefs,
      recorded: state.records.at(-1)?.dt === todayLocal()
    })[0]?.at.getTime() !== at.getTime())
      return setStatus(lang("\u4ECA\u65E5\u306F\u4E88\u7D04\u3067\u304D\u307E\u305B\u3093\u3002", "No eligible slot today."), "error");
    savingReminder = true;
    try {
      await queueReminder(true, s.reminderTime, s.skipRecorded, false, prefs);
      if (!optionSave({ snoozeDay: prefs.snoozeDay, snoozeAt: prefs.snoozeAt }, false)) throw Error("storage");
    } catch {
      await restoreReminder().catch(() => {
      });
      setStatus(t("reminder.failed"), "error");
    } finally {
      savingReminder = false;
      render();
    }
  });
  on("protected7", () => {
    openSheet(
      lang("\u6697\u53F7\u5316\u3057\u3066\u4FDD\u5B58", "Export protected JSON"),
      `<label>${lang(
        "\u30D1\u30B9\u30D5\u30EC\u30FC\u30BA\uFF0812\u6587\u5B57\u4EE5\u4E0A\uFF09",
        "Passphrase (12 or more characters)"
      )}<input required type="password" autocomplete="new-password" name="phrase" minlength="12"></label><label>${lang(
        "\u3082\u3046\u4E00\u5EA6\u5165\u529B",
        "Repeat"
      )}<input required type="password" name="repeat" autocomplete="new-password"></label>`,
      lang("\u4FDD\u5B58", "Save"),
      (fields) => {
        if (fields.get("phrase") !== fields.get("repeat")) return lang("\u5165\u529B\u304C\u4E00\u81F4\u3057\u307E\u305B\u3093", "Values must match");
        void exportData(fields.get("phrase"));
      }
    );
  });
  app.querySelectorAll("[data-diff7]").forEach(
    (b) => b.onclick = () => {
      const entries = state.transfer.log[+b.dataset.diff7].result;
      const existing = new Set(state.records.map((r) => r.dt));
      openSheet(
        lang("\u53D6\u8FBC\u7D50\u679C", "Import result"),
        [lang("\u8FFD\u52A0", "Added"), lang("\u7F6E\u63DB", "Replaced"), lang("\u7DAD\u6301", "Kept")].map((name, i) => {
          const dates = entries.filter((v) => Array.isArray(v) && v[1] === i && isValidISODate(v[0])).map((v) => v[0]);
          return `<details><summary>${name} \xB7 ${dates.length}</summary>${dates.map(
            (d) => `<button class="chip" type="button" data-jump7="${d}" ${existing.has(d) ? "" : "disabled"}>${d}</button>`
          ).join("")}</details>`;
        }).join(""),
        lang("\u9589\u3058\u308B", "Close"),
        () => {
        }
      );
      document.querySelectorAll("dialog [data-jump7]").forEach(
        (el) => el.onclick = () => {
          document.querySelector("dialog [data-cancel]").click();
          showHistoryDay(el.dataset.jump7);
        }
      );
    }
  );
  on("snapshot7", () => {
    const copies = state.transfer.copies || [];
    if (!state.records.length) return setStatus(t("records.empty"), "error");
    if (copies.length >= Number(state.settings.copyLimit || 1))
      return setStatus(
        lang("\u4E0A\u9650\u3067\u3059\u3002\u4E0D\u8981\u306A\u63A7\u3048\u3092\u9078\u3093\u3067\u524A\u9664\u3057\u3066\u304F\u3060\u3055\u3044\u3002", "Limit reached. Delete an unwanted copy first."),
        "error"
      );
    if (!updateTransfer({ copies: [backupPayload(state, "records"), ...copies] }))
      return setStatus(t("status.storageError"), "error");
    render();
  });
  app.querySelectorAll("[data-copy7]").forEach(
    (b) => b.onclick = () => {
      const entry = state.transfer.copies[+b.dataset.copy7];
      if (inspectBackup(entry) !== "ok") return setStatus(t("import.invalid"), "error");
      previewImport(entry.records, [], void 0, void 0, "JSON");
    }
  );
  app.querySelectorAll("[data-remove-copy]").forEach(
    (b) => b.onclick = () => {
      if (!confirm(lang("\u9078\u3093\u3060\u63A7\u3048\u3092\u524A\u9664\u3057\u307E\u3059\u304B\uFF1F", "Delete this local copy?"))) return;
      if (!updateTransfer({ copies: state.transfer.copies.filter((_, i) => i !== +b.dataset.removeCopy) }))
        return setStatus(t("status.storageError"), "error");
      render();
    }
  );
  bindFiles7(on);
  on("plans", comparePlans);
  on("periods", openIntervals);
  on("recap", openRecap);
  on("monthPNG", () => calendarImage(false));
  on("yearPNG", () => calendarImage(true));
  app.querySelectorAll("[data-month7]").forEach(
    (b) => b.onclick = () => {
      const [year, month] = b.dataset.month7.split("-");
      calendarYear = +year;
      calendarMonth = +month - 1;
      render();
    }
  );
  const yearFrom = app.querySelector("#yearFrom");
  if (yearFrom)
    yearFrom.onchange = () => {
      if (!yearFrom.value) return;
      recordDateFrom = yearFrom.value + "-01";
      recordDateTo = shift(+yearFrom.value.slice(0, 4) + 1 + recordDateFrom.slice(4), -1);
      pageIndex = 0;
      render();
    };
  on("tagNotes", () => {
    if (!extraFilters.tagQuery?.trim())
      return setStatus(lang("\u30BF\u30B0\u3092\u6307\u5B9A\u3057\u3066\u304F\u3060\u3055\u3044\u3002", "Specify a tag."), "error");
    const text = matchingRecords().map((r) => r.dt + "	" + (r.note || "")).join("\n");
    if (!text) return setStatus(t("records.noMatch"), "error");
    openSheet(
      lang("\u65E5\u4ED8\u3068\u30E1\u30E2\u306E\u307F", "Dates and notes only"),
      `<textarea readonly rows="8">${escapeAttr(text)}</textarea>`,
      lang("\u4FDD\u5B58", "Save"),
      () => {
        downloadFile(text, "notes.txt", "text/plain").catch(() => setStatus(t("share.error"), "error"));
      }
    );
  });
}
function openIntervals() {
  const today = todayLocal();
  openSheet(
    lang("2\u671F\u9593\u306E\u6BD4\u8F03", "Compare two intervals"),
    `<fieldset id="interval7">
    ${["A", "B"].map((k, i) => `<label>${k}<input type="date" max="${today}" value="${shift(today, -13 + 7 * i)}"></label>`).join("")}
    <label>${lang("\u65E5\u6570", "Days")}<input type="number" min="2" max="365" value="7"></label>
    <label>${lang(
      "\u6700\u5927\u5909\u52D5\u5E45",
      "Max spread"
    )} kg<input type="number" step=".01" min="0" value="0.5"></label></fieldset>
    <div id="intervalResult" aria-live="polite"></div>`,
    lang("\u9589\u3058\u308B", "Close"),
    () => {
    }
  );
  const box = document.querySelector("#interval7"), result = document.querySelector("#intervalResult");
  box.onchange = () => {
    const [a, b, n, limit] = Array.from(box.querySelectorAll("input"), (el) => el.value);
    if (!a || !b || !n || !limit || box.querySelector(":invalid")) {
      result.textContent = "\u2014";
      return;
    }
    const ranges = periodComparison(state.records, a, b, +n);
    const stable = stableRanges(state.records, +n, +limit);
    result.innerHTML = (Math.abs(daysBetween(a, b)) < +n ? lang("\u671F\u9593\u304C\u91CD\u306A\u3063\u3066\u3044\u307E\u3059", "Intervals overlap") : "") + ranges.map(
      ({ from, to, count, mean, delta }) => `<p>${from} \u2192 ${to} \xB7 ${recordCount(count)} \xB7 ${t("chart.avg")} ${mean ?? "\u2014"} kg \xB7 \u0394 ${delta} kg</p>`
    ).join("") + `<details><summary>${lang("\u5168\u8A18\u9332\u306E\u3046\u3061\u6B20\u6E2C\u304C\u306A\u304F\u6307\u5B9A\u5E45\u4EE5\u5185", "All complete intervals within spread")} \xB7 ${stable.length}</summary>${stable.map(([start, end, value]) => `<p>${start} \u2192 ${end} \xB7 ${value} kg</p>`).join("")}</details>`;
  };
  box.onchange();
}
function openRecap() {
  const rows = matchingRecords(), months = groups(rows, (r) => r.dt.slice(0, 7)), weeks = groups(state.records, (r) => monday(r.dt));
  const notes = state.settings.weekNotes || {};
  openSheet(
    lang("\u632F\u308A\u8FD4\u308A", "Review"),
    `<label>${lang("\u5C65\u6B74\u306E\u7D5E\u308A\u8FBC\u307F\u7BC4\u56F2", "History selection")}<select id="recapPeriod">${renderOption(
      "",
      "",
      lang("\u5168\u671F\u9593", "Full range")
    )}${[...months.keys()].reverse().map((m) => renderOption(m, "", m)).join("")}</select></label>
    <label>${lang("\u5171\u6709\u6587\uFF08\u7DE8\u96C6\u53EF\uFF09", "Editable summary")}<textarea id="recapText" rows="5"></textarea></label>
    <button class="chip" id="saveRecap" type="button">${lang("\u30C6\u30AD\u30B9\u30C8\u3092\u4FDD\u5B58", "Save text")}</button>
    <hr><label>${lang("\u9031\u306E\u958B\u59CB\u65E5\uFF08\u6708\u66DC\uFF09", "Week starting Monday")}<select id="week7" name="week">${[
      ...weeks.keys()
    ].reverse().map((d) => renderOption(d, "", d)).join("")}</select></label>
    <p id="weekInfo"></p><label>${lang(
      "\u9031\u30E1\u30E2",
      "Week note"
    )}<textarea id="weeklyNote" name="note" maxlength="400"></textarea></label>`,
    lang("\u9031\u30E1\u30E2\u3092\u4FDD\u5B58", "Save week note"),
    (fields) => {
      const next = { ...notes }, day = fields.get("week"), text2 = fields.get("note").trim();
      if (text2) next[day] = text2;
      else delete next[day];
      if (!optionSave({ weekNotes: next }, false)) return t("status.storageError");
    }
  );
  const select = document.querySelector("#recapPeriod"), text = document.querySelector("#recapText"), week = document.querySelector("#week7"), note = document.querySelector("#weeklyNote");
  const summary = (list) => list?.length ? `${list[0].dt} \u2192 ${list.at(-1).dt}
${recordCount(list.length)} \xB7 ${list[0].wt} kg \u2192 ${list.at(-1).wt} kg
${t("chart.avg")} ${avg(list.map((r) => r.wt))} kg` : "";
  select.onchange = () => text.value = summary(select.value ? months.get(select.value) : rows);
  week.onchange = () => {
    note.value = notes[week.value] || "";
    document.querySelector("#weekInfo").textContent = summary(weeks.get(week.value));
  };
  document.querySelector("#saveRecap").onclick = () => {
    if (text.value)
      downloadFile(text.value, "summary.txt", "text/plain").catch(() => setStatus(t("share.error"), "error"));
  };
  select.onchange();
  week.onchange();
}
function previewDelimited(text, options, kind = "CSV") {
  const parse = (mapping) => {
    const data = parseCSVImport(text, { ...options, mapping });
    previewImport(data.records, data.errors, void 0, void 0, kind);
  };
  if (!app.querySelector("#mapColumns")?.checked) return parse();
  const header = parseCSVImport(text, { headerOnly: true });
  if (!Array.isArray(header) || header.length > 128) return setStatus(t("import.invalid"), "error");
  const previous = state.settings.columnPreset;
  const match = previous && JSON.stringify(previous.header) === JSON.stringify(header);
  const fields = ["date", "weight", "bmi", "bodyFat", "source", "note", "period", "daily"];
  const labels = fields.map((k) => k.toLowerCase());
  const all = header.map((h, i) => {
    const selected = match ? previous.mapping[i] : labels.find((v, j) => v === h.toLowerCase() || t("export.header." + fields[j]) === h);
    return `<label>${i + 1} \xB7 ${escapeAttr(h)}<select name="map">${renderOption(
      "-",
      selected,
      lang("\u7121\u8996", "Ignore")
    )}${labels.map((v, j) => renderOption(v, selected, t("export.header." + fields[j]))).join("")}</select></label>`;
  }).join("");
  openSheet(
    lang("\u5217\u306E\u5BFE\u5FDC", "Map columns"),
    (previous && !match ? lang("\u4FDD\u5B58\u6E08\u307F\u3068\u898B\u51FA\u3057\u304C\u7570\u306A\u308A\u307E\u3059\u3002", "Headers differ from the saved mapping.") : "") + all + `<label class="toggle7"><input name="save" type="checkbox">${lang(
      "\u898B\u51FA\u3057\u3068\u5BFE\u5FDC\u3092\u7AEF\u672B\u306B\u4FDD\u5B58",
      "Save headers and mapping locally"
    )}</label>`,
    lang("\u78BA\u8A8D", "Preview"),
    (data) => {
      const mapping = data.getAll("map");
      if (!mapping.includes("date") || !mapping.includes("weight") || labels.some((v) => mapping.filter((x) => v === x).length > 1))
        return t("import.invalid");
      options.headerPounds = /\(lb\)/i.test(header[mapping.indexOf("weight")]);
      if (data.has("save") && !optionSave({ columnPreset: { header, mapping } }, false))
        return t("status.storageError");
      queueMicrotask(() => parse(mapping));
    }
  );
}
function bindFiles7(on) {
  const book = app.querySelector("#book7"), multi = app.querySelector("#multi7");
  if (!book) return;
  book.onchange = async () => {
    const file = book.files[0];
    book.value = "";
    if (!file) return;
    const session = ++importSession;
    try {
      if (file.size > 16 * 1024 * 1024) throw Error("size");
      const { workbookSheets } = await import("./excel.js");
      const sheets = workbookSheets(await file.arrayBuffer());
      if (session !== importSession || !book.isConnected) return;
      if (!sheets.length) throw Error("empty");
      openSheet(
        lang("\u30B7\u30FC\u30C8\u3092\u9078\u629E", "Select worksheet"),
        `<select name="sheet" aria-label="Sheet">${sheets.map((s, i) => renderOption(i, 0, escapeAttr(s.name))).join("")}</select>`,
        lang("\u78BA\u8A8D", "Preview"),
        (data) => {
          try {
            const csv = sheets[+data.get("sheet")].csv();
            if (!csv) return t("import.empty");
            queueMicrotask(() => previewDelimited(csv, importOptions(), "Excel"));
          } catch {
            return t("import.invalid");
          }
        }
      );
    } catch {
      setStatus(t("import.invalid"), "error");
    }
  };
  multi.onchange = async () => {
    const files = Array.from(multi.files);
    multi.value = "";
    if (!files.length) return;
    const session = ++importSession;
    try {
      if (files.reduce((a, b) => a + b.size, 0) > 16 * 1024 * 1024) throw Error("size");
      const options = importOptions(), records = [], errors = [];
      for (const [i, file] of files.entries()) {
        const data = parseCSVImport(
          new TextDecoder(options.encoding, { fatal: true }).decode(await file.arrayBuffer()),
          options
        );
        records.push(...data.records);
        errors.push(...data.errors.map((s) => i + 1 + " " + s));
      }
      if (session === importSession && multi.isConnected)
        previewImport(records, errors, void 0, void 0, "CSV");
    } catch {
      setStatus(t("import.invalid"), "error");
    }
  };
  on("year7", () => {
    const years = groups(matchingRecords(), (r) => r.dt.slice(0, 4));
    if (!years.size) return setStatus(t("records.empty"), "error");
    openSheet(
      lang("\u5E74\u5225\u30FB\u30E1\u30E2\u3068\u5199\u771F\u540D\u3092\u542B\u307F\u307E\u3059", "By year, including notes and filenames"),
      [...years].map(
        ([year, list]) => `<button type="button" data-year7="${year}" class="chip">${year} \xB7 ${recordCount(
          list.length
        )}</button>`
      ).join(""),
      lang("\u9589\u3058\u308B", "Close"),
      () => {
      }
    );
    document.querySelectorAll("[data-year7]").forEach(
      (el) => el.onclick = () => {
        const year = el.dataset.year7;
        downloadFile(
          JSON.stringify(backupPayload({ records: years.get(year) }, "records")),
          year + ".json",
          "application/json"
        ).catch(() => setStatus(t("export.error"), "error"));
      }
    );
  });
  on("presets7", () => {
    const presets = state.settings.filePresets || [];
    openSheet(
      lang("\u691C\u7D22\u30FB\u51FA\u529B\u8A2D\u5B9A", "Search and export presets"),
      `<label>${lang("\u540D\u524D", "Name")}<input name="title" required maxlength="32"></label>
      <label>${lang(
        "\u76F4\u8FD1\u306E\u65E5\u6570\uFF08\u7A7A\u6B04\u3067\u65E5\u4ED8\u3092\u56FA\u5B9A\uFF09",
        "Rolling days (blank for fixed dates)"
      )}<input name="days" type="number" min="1" max="3650"></label>
      ${presets.map(
        (p, i) => `<p>${escapeAttr(p.title)} <button type="button" class="chip" data-load7="${i}">${lang(
          "\u9069\u7528",
          "Apply"
        )}</button> <button type="button" class="chip" data-delete7="${i}">${lang(
          "\u524A\u9664",
          "Delete"
        )}</button></p>`
      ).join("")}`,
      lang("\u4FDD\u5B58", "Save"),
      (data) => {
        const title = data.get("title").trim();
        if (!title || presets.some((p) => p.title === title))
          return lang("\u5225\u306E\u540D\u524D\u3092\u5165\u529B\u3057\u3066\u304F\u3060\u3055\u3044", "Choose a different name");
        const preset = {
          title,
          days: +data.get("days"),
          from: recordDateFrom,
          to: recordDateTo,
          query: recordSearchQuery,
          filters: structuredClone(extraFilters),
          columns: Array.from(app.querySelectorAll("[data-column]:checked"), (el) => el.dataset.column),
          lang: app.querySelector("#fileLang").value,
          date: app.querySelector("#fileDate").value,
          newFirst: app.querySelector("#newFirst").checked,
          monthSheet: app.querySelector("#monthSheet").checked
        };
        if (!optionSave({ filePresets: [...presets, preset] }, false)) return t("status.storageError");
      }
    );
    document.querySelectorAll("[data-delete7]").forEach(
      (b) => b.onclick = () => {
        if (optionSave({ filePresets: presets.filter((_, i) => i !== +b.dataset.delete7) }, false))
          document.querySelector("dialog [data-cancel]").click();
      }
    );
    document.querySelectorAll("[data-load7]").forEach(
      (b) => b.onclick = () => {
        const p = presets[+b.dataset.load7];
        document.querySelector("dialog [data-cancel]").click();
        recordDateFrom = p.days ? shift(todayLocal(), 1 - p.days) : p.from;
        recordDateTo = p.days ? todayLocal() : p.to;
        recordSearchQuery = p.query;
        extraFilters = structuredClone(p.filters);
        pageIndex = 0;
        render();
        app.querySelectorAll("[data-column]").forEach((el) => el.checked = p.columns.includes(el.dataset.column));
        app.querySelector("#fileLang").value = p.lang;
        app.querySelector("#fileDate").value = p.date;
        for (const k of ["monthSheet", "newFirst"]) app.querySelector("#" + k).checked = p[k];
        app.querySelector("#file7").open = true;
      }
    );
  });
}
function tagOptions(all = false) {
  const base = [
    .../* @__PURE__ */ new Set([
      ...NOTE_TAGS,
      "beforeMeal",
      "clothed",
      ...String(state.settings.customTags || "").split(/\s+/).map((s) => s.replace(/^#/, "")).filter(Boolean)
    ])
  ];
  const prefs = state.settings.tagPrefs || [];
  return base.map((key, i) => {
    const p = prefs.find((x) => x.key === key);
    const name = NOTE_TAGS.includes(key) ? t("note.tag." + key) : key === "beforeMeal" ? lang("\u98DF\u524D", "Before meal") : key === "clothed" ? lang("\u7740\u8863", "Clothed") : "#" + key;
    return { key, label: p?.name || name, order: p?.order ?? i, hidden: p?.hidden, name: p?.name || "" };
  }).filter((x) => all || !x.hidden).sort((a, b) => a.order - b.order);
}
function scaleOptions(selected, history = false) {
  const names = /* @__PURE__ */ new Set([
    selected,
    ...String(state.settings.scales || "").split(/\n/).map((v) => v.trim().slice(0, 32))
  ]);
  if (history) state.records.forEach((r) => names.add(r.scale));
  return renderOption("", selected || "", "\u2014") + [...names].filter(Boolean).map((k) => `<option value="${escapeAttr(k)}" ${k === selected ? "selected" : ""}>${escapeAttr(k)}</option>`).join("");
}
function displayDate(day) {
  const locale = state.settings.dateLocale;
  return ["en-US", "en-GB", "ja-JP"].includes(locale) ? (/* @__PURE__ */ new Date(day + "T12:00:00")).toLocaleDateString(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    weekday: "short"
  }) : day + " (" + t("day." + new Date(day).getUTCDay()) + ")";
}
function releaseNotes(initial) {
  if (initial && (!state.records.length || state.settings.seenVersion === APP_VERSION)) return "";
  return `<details class="options7" ${initial ? "open" : ""}><summary>${lang(
    "\u5909\u66F4\u70B9",
    "What's new"
  )} \xB7 ${APP_VERSION}</summary>
    <p>${lang(
    "\u5C65\u6B74\u3067\u671D\u3068\u591C\u3092\u5206\u3051\u3066\u8A18\u9332\u3002\u30B0\u30E9\u30D5\u3067\u306F\u671F\u9593\u3092\u6307\u5B9A\u3057\u3001\u4F53\u7D44\u6210\u3084\u9031\u306E\u8A18\u9332\u3092\u78BA\u8A8D\u3067\u304D\u307E\u3059\u3002\u8A2D\u5B9A\u3067\u30D0\u30C3\u30AF\u30A2\u30C3\u30D7\u3092\u4FDD\u8B77\u3067\u304D\u307E\u3059\u3002",
    "Save AM and PM from History. Choose graph dates, compare body composition and review weeks. Protect JSON backups in Settings."
  )}</p>
    ${initial ? cmd("seen7", "\u6B21\u56DE\u304B\u3089\u9589\u3058\u308B", "Dismiss") : ""}</details>`;
}
function bindCustom() {
  bindFinishing();
  const layout = app.querySelector(".entry-layout");
  if (layout) {
    const first = state.settings.fieldFirst === "note" ? layout.querySelector("#entryNote")?.closest(".field") : state.settings.fieldFirst === "date" ? layout.querySelector(".input-grid") : null;
    if (first) layout.prepend(first);
  }
  const seen = app.querySelector("[data-do=seen7]");
  if (seen) {
    seen.onclick = () => optionSave({ seenVersion: APP_VERSION });
    if (!document.hidden && !state.settings.hideNumbers && !state.settings.simpleHome && !blocked && !conflict) {
      const timer = setTimeout(() => {
        if (seen.isConnected) optionSave({ seenVersion: APP_VERSION }, false);
      }, 4e3);
      seen.closest("details").ontoggle = (e) => {
        if (!e.target.open) {
          clearTimeout(timer);
          optionSave({ seenVersion: APP_VERSION }, false);
        }
      };
    }
  }
  const pref = app.querySelector("[data-do=tagPrefs]");
  if (pref)
    pref.onclick = () => {
      const items = tagOptions(true);
      openSheet(
        lang("\u30BF\u30B0\u306E\u8868\u793A\u540D\u3068\u9806\u5E8F", "Tag labels and order"),
        items.map(
          (p, i) => `<fieldset><legend>${escapeAttr("#" + p.key)}</legend>
    <label>${lang("\u8868\u793A\u540D", "Label")}<input maxlength="30" name="tag${i}" value="${escapeAttr(p.name)}"></label>
    <label>${lang("\u9806\u756A", "Order")}<input type="number" name="order${i}" min="0" value="${+p.order}"></label>
    <label class="toggle7"><input type="checkbox" name="hide${i}" ${p.hidden ? "checked" : ""}>${lang(
            "\u5019\u88DC\u304B\u3089\u5916\u3059",
            "Hide suggestion"
          )}</label></fieldset>`
        ).join(""),
        lang("\u4FDD\u5B58", "Save"),
        (fields) => {
          const tagPrefs = items.map((x, i) => ({
            key: x.key,
            order: +fields.get("order" + i),
            name: fields.get("tag" + i).trim(),
            hidden: fields.has("hide" + i)
          }));
          if (!optionSave({ tagPrefs })) return t("status.storageError");
        }
      );
    };
  app.querySelectorAll("[data-tag-filter]").forEach(
    (el) => el.onclick = () => {
      const field = app.querySelector('[data-filter="tagQuery"]');
      const list = new Set(field.value.split(/\s+/).filter(Boolean)), key = "#" + el.dataset.tagFilter;
      list[list.has(key) ? "delete" : "add"](key);
      field.value = [...list].join(" ");
      field.dispatchEvent(new Event("input", { bubbles: true }));
    }
  );
}
function priorRange(rows) {
  if (!state.settings.showBand7 || !rows.length) return null;
  const from = shift(rows[0].dt, -30), to = shift(rows[0].dt, -1);
  const values = state.records.filter((r) => r.dt >= from && r.dt <= to).map((r) => r.wt);
  return values.length ? { from, to, low: Math.min(...values), high: Math.max(...values) } : null;
}
function weeklyCalendar() {
  const first = state.settings.mondayFirst ? monday(weekFocus) : shift(monday(shift(weekFocus, 1)), -1);
  return `<div class="options7" id="weekCalendar7"><div class="range-actions">${cmd(
    "weekBack",
    "\u2190 \u524D\u306E\u9031",
    "\u2190 Previous week"
  )}${cmd("weekNext", "\u6B21\u306E\u9031 \u2192", "Next week \u2192")}</div>
  ${Array.from({ length: 7 }, (_, i) => {
    const d = shift(first, i), row = state.records.find((r) => r.dt === d);
    return `<p><button class="chip" type="button" data-day="${d}" ${d > todayLocal() ? "disabled" : ""}>${displayDate(d)} \xB7 ${row ? formatWeight(row.wt) : "\u2014"}</button></p>`;
  }).join("")}</div>`;
}
function heightFor(date, history = state.settings.heights || [], fallback = state.profile.heightCm) {
  return history.filter((item) => item.dt <= date).at(-1)?.cm ?? fallback;
}
function editEvents() {
  const items = state.settings.events7 || [];
  openSheet(
    lang("\u51FA\u6765\u4E8B\u306E\u7E26\u7DDA", "Event markers"),
    `<p>${lang(
      "\u7A7A\u6B04\u3067\u524A\u9664\u3002\u540D\u524D\u306F\u5171\u6709\u753B\u50CF\u306B\u3082\u8868\u793A\u3055\u308C\u307E\u3059\u3002",
      "Clear a name to delete it. Labels appear in shared charts."
    )}</p>
    ${[...items, { dt: todayLocal(), name: "" }].map(
      (item, i) => `<fieldset><legend>${i + 1}</legend><label>${t(
        "entry.date"
      )}<input type="date" name="date" value="${escapeAttr(
        item.dt
      )}" required max="${todayLocal()}"></label><label>${lang(
        "\u540D\u524D",
        "Name"
      )}<input name="label" maxlength="24" value="${escapeAttr(item.name)}"></label></fieldset>`
    ).join("")}`,
    lang("\u4FDD\u5B58", "Save"),
    (fields) => {
      const labels = fields.getAll("label");
      const events7 = fields.getAll("date").map((dt, i) => ({ dt, name: labels[i].trim() })).filter((r) => r.name);
      if (!optionSave({ events7 })) return t("status.storageError");
    }
  );
}
function bindFinishing() {
  const bind = (action, handler) => {
    const button = app.querySelector(`[data-do="${action}"]`);
    if (button) button.onclick = handler;
  };
  const heat = app.querySelector("#heat7");
  if (heat)
    heat.onchange = () => {
      if (!heat.value || !heat.validity.valid) return;
      const [year, month] = heat.value.split("-").map(Number);
      heatDate = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
      if (heatDate > todayLocal()) heatDate = todayLocal();
      render();
      app.querySelector("#heat7")?.focus();
    };
  bind("todayHeat", () => {
    heatDate = "";
    render();
  });
  bind("week7view", () => {
    weekFocus = weekFocus ? "" : todayLocal();
    render();
  });
  bind("weekBack", () => {
    weekFocus = shift(weekFocus, -7);
    render();
  });
  bind("weekNext", () => {
    const next = shift(weekFocus, 7);
    if (next <= todayLocal()) {
      weekFocus = next;
      render();
    }
  });
  const decimal = app.querySelector("#decimalSpeech");
  if (decimal)
    decimal.onchange = () => {
      stopVoice();
      voiceTranscript = "";
      voiceChoices = [];
      optionSave({ decimalSpeech: decimal.checked });
    };
  app.querySelectorAll("[data-dow7],[data-fluctuation]").forEach((el) => {
    el.onkeydown = (e) => {
      if (["Enter", " "].includes(e.key)) {
        e.preventDefault();
        el.click();
      }
    };
    el.onclick = () => {
      if (el.dataset.dow7 != null) {
        extraFilters = { weekday: el.dataset.dow7, sources: [] };
        recordDateFrom = recordDateTo = recordSearchQuery = "";
        activeTab = "records";
        pageIndex = 0;
        render();
        window.scrollTo(0, 0);
        return;
      }
      const i = state.records.findIndex((r) => r.dt === el.dataset.fluctuation);
      if (i < 1) return;
      const a = state.records[i - 1], b = state.records[i];
      openSheet(
        t("dfl.title"),
        `<p>${a.dt} \xB7 ${a.wt} kg \u2192 ${b.dt} \xB7 ${b.wt} kg</p><p>${daysBetween(a.dt, b.dt)}${t(
          "sht.days"
        )} \xB7 ${signedWeight(b.wt - a.wt)}</p>`,
        t("tab.records"),
        () => {
          showHistoryDay(b.dt);
        }
      );
    };
  });
  bind("rest7", () => {
    const { restFrom, restTo } = state.settings;
    openSheet(
      lang("\u4F11\u307F\u306E\u4E88\u5B9A", "Planned rest"),
      `<p>${lang(
        "\u4ECA\u65E5\u304C\u672A\u5165\u529B\u306A\u3089\u6628\u65E5\u307E\u3067\u3002\u4E21\u65B9\u306E\u6B04\u3092\u7A7A\u306B\u3059\u308B\u3068\u89E3\u9664\u3057\u307E\u3059\u3002",
        "Through yesterday if today is blank. Clear both dates to reset."
      )}</p>
      <fieldset id="restDates"><label>${t("records.from")}<input type="date" name="from" value="${escapeAttr(
        restFrom
      )}"></label>
      <label>${t("records.to")}<input type="date" name="to" value="${escapeAttr(
        restTo
      )}"></label></fieldset><output id="restOutput"></output>`,
      t("entry.save"),
      (fields) => {
        const restFrom2 = fields.get("from"), restTo2 = fields.get("to");
        if (!!restFrom2 !== !!restTo2 || restFrom2 > restTo2) return t("entry.invalidDate");
        if (!optionSave({ restFrom: restFrom2, restTo: restTo2 })) return t("status.storageError");
      }
    );
    const box = document.querySelector("#restDates");
    box.onchange = () => {
      const [from, to] = box.querySelectorAll("input");
      const counts = restAdjusted(state.records, from.value, to.value, todayLocal());
      document.querySelector("#restOutput").textContent = lang("\u5B9F\u969B\u306E\u9023\u7D9A\u65E5\u6570", "Actual streak") + " " + counts.actual + " \xB7 " + lang("\u4F11\u307F\u3092\u9664\u304F\u8A18\u9332\u65E5\u6570", "Recorded days across rest") + " " + counts.adjusted + " \xB7 " + lang("\u4F11\u307F", "Skipped") + " " + counts.skipped;
    };
    box.onchange();
  });
  bind("height7", () => {
    const history = state.settings.heights || [];
    openSheet(
      lang("\u65E5\u4ED8\u5225\u306E\u8EAB\u9577", "Height by date"),
      `<p>${lang(
        "\u958B\u59CB\u65E5\u3088\u308A\u524D\u306F\u30D7\u30ED\u30D5\u30A3\u30FC\u30EB\u306E\u8EAB\u9577\u3092\u4F7F\u7528\u3002\u7A7A\u6B04\u3067\u524A\u9664\u3002",
        "Dates before the first change use profile height. Clear to delete."
      )}</p>
      ${[...history, { dt: todayLocal(), cm: "" }].map(
        (item) => `<label>${t(
          "entry.date"
        )}<input type="date" required max="${todayLocal()}" name="date" value="${escapeAttr(
          item.dt
        )}"></label><label>cm<input type="number" step="0.1" name="cm" value="${escapeAttr(item.cm)}"></label>`
      ).join("")}
      <label class="toggle7"><input type="checkbox" name="recalc">${lang(
        "\u65E5\u4ED8\u306B\u5408\u308F\u305B\u3066BMI\u3092\u518D\u8A08\u7B97",
        "Recalculate BMI by date"
      )} \xB7 ${recordCount(state.records.length)}</label>`,
      lang("\u4FDD\u5B58", "Save"),
      (fields) => {
        const values = fields.getAll("cm");
        const heights = fields.getAll("date").map((dt, i) => ({ dt, cm: values[i] })).filter((r) => r.cm).sort((a, b) => a.dt.localeCompare(b.dt));
        if (heights.some((r) => !validateProfile({ ...state.profile, heightCm: r.cm }).valid) || new Set(heights.map((r) => r.dt)).size !== heights.length)
          return lang("\u5165\u529B\u5024\u3068\u65E5\u4ED8\u306E\u91CD\u8907\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002", "Check heights and duplicate dates.");
        const rows = fields.has("recalc") ? state.records.map((r) => {
          const cm = heightFor(r.dt, heights);
          return cm ? {
            ...r,
            bmi: calculateBMI(r.wt, cm),
            ...r.alternate ? { alternate: { ...r.alternate, bmi: calculateBMI(r.alternate.wt, cm) } } : {}
          } : r;
        }) : state.records;
        if (!commitRecords(rows, null, { ...state.settings, heights })) return t("status.storageError");
        showUndoSnackbar(t("profile.saved"));
      }
    );
  });
  bind("steps7", () => {
    const s = state.settings, rows = goalRows(), start = rows[0]?.wt, target = s.goalWeight;
    if (!start || start === target)
      return setStatus(
        lang("\u958B\u59CB\u3068\u76EE\u6A19\u306B\u7570\u306A\u308B\u5024\u304C\u5FC5\u8981\u3067\u3059\u3002", "Choose different starting and goal values."),
        "error"
      );
    const steps = (s.goalSteps || []).filter(
      (r) => r.start === start && r.target === target && r.date === (s.goalStart || "")
    );
    openSheet(
      lang("\u4E2D\u9593\u76EE\u6A19", "Milestones"),
      `<p>${start} \u2192 ${target} kg</p>
      ${steps.map((item) => {
        const reached = rows.find((r) => target > start ? r.wt >= item.wt : r.wt <= item.wt);
        return `<p>${escapeAttr(item.name)} \xB7 ${Number(item.wt)} kg \xB7 ${reached?.dt ?? "\u2014"}</p>`;
      }).join("")}
      <label>${lang("\u540D\u524D", "Name")}<input required name="title" maxlength="24"></label>
      <label>kg<input required name="value" type="number" step=".01"></label>`,
      lang("\u8FFD\u52A0", "Add"),
      (fields) => {
        const wt = +fields.get("value"), name = fields.get("title").trim();
        if (!name || !(wt > Math.min(start, target) && wt < Math.max(start, target)))
          return lang("\u958B\u59CB\u3068\u76EE\u6A19\u306E\u9593\u3067\u6307\u5B9A\u3057\u3066\u304F\u3060\u3055\u3044\u3002", "Use a value between start and target.");
        if (!optionSave({ goalSteps: [...steps, { name, wt, start, target, date: s.goalStart || "" }] }))
          return t("status.storageError");
      }
    );
  });
}
function needed(i) {
  const minimum = [
    7,
    1,
    3,
    3,
    2,
    1,
    1,
    3,
    3,
    2,
    2,
    2,
    7,
    2,
    3,
    1,
    2,
    7,
    3,
    1,
    1,
    5,
    2,
    3,
    30,
    3,
    5,
    7,
    1,
    5,
    14,
    2,
    30,
    5,
    7,
    3,
    5,
    3,
    7
  ][i];
  const n = minimum - (i === 4 ? state.records.filter((r) => r.bf != null).length : [19, 37].includes(i) ? state.records.filter((r) => r.bmi != null).length : state.records.length);
  return n > 0 ? " \xB7 " + lang("\u6700\u4F4E\u3042\u3068", "At least ") + n + ([19, 37].includes(i) ? " BMI" : i === 4 ? " %" : "") : "";
}
function cardGuide(i) {
  const periods = [
    "7 / 5",
    "\u221E",
    "7D / 30D",
    "7D / 30D",
    "\u221E",
    "\u221E",
    "6M",
    "14",
    "\u221E",
    "7D + 7D",
    "7D",
    "\u221E",
    "30",
    "3M",
    "10",
    "30D",
    "\u221E",
    "\u221E",
    "7D",
    "\u221E",
    "\u221E",
    "\u221E",
    "\u221E",
    "\u221E",
    "7 / 30",
    "\u221E",
    "\u221E",
    "\u221E",
    "8W",
    "14",
    "14",
    "\u221E",
    "\u221E",
    "\u221E",
    "\u221E",
    "\u221E",
    "\u221E",
    "\u221E",
    "12W"
  ];
  const methods = [
    ["\u5909\u5316\u30FB\u983B\u5EA6\u30FB\u3070\u3089\u3064\u304D\u30FB\u76EE\u6A19\u3068\u306E\u5DEE\u306E\u52A0\u70B9", "Trend, frequency, spread and goal points"],
    ["\u8A18\u9332\u65E5\u306E\u9023\u7D9A\u6570", "Consecutive recorded dates"],
    ["\u521D\u56DE\u3068\u6700\u7D42\u306E\u5DEE \xF7 \u7D4C\u904E\u65E5\u6570", "First to last change divided by elapsed days"],
    ["\u671F\u9593\u306E\u5DEE\u304B\u3089\u6C42\u3081\u305F\u63A8\u5B9A\u5024", "Estimate from change over the interval"],
    ["\u4F53\u8102\u80AA\u7387\u3092\u5165\u529B\u3057\u305F\u65E5\u306E\u307F", "Only days with body fat"],
    ["\u6700\u65B0\u5024\u3001\u521D\u56DE\u3068\u306E\u5DEE\u3001\u9023\u7D9A\u8A18\u9332", "Latest, change since first entry and streak"],
    ["\u66A6\u6708\u5225\u306E\u8A18\u9332\u4EF6\u6570", "Entries by calendar month"],
    ["\u9023\u7D9A\u65E5\u306E\u5DEE\u306E\u7D76\u5BFE\u5024\u3002\u68D2\u306F\u6700\u65B014\u7D44", "Absolute changes on consecutive days, latest 14 pairs shown"],
    ["\u76EE\u6A19\u958B\u59CB\u65E5\u304B\u3089\u306E\u5909\u5316\u3068\u6B8B\u308A\u306E\u5DEE", "Change since goal start and remaining gap"],
    ["\u524D\u5F8C\u306E\u9031\u306E\u5E73\u5747\u306E\u5DEE", "Difference between weekly means"],
    ["\u6700\u7D42\u65E5\u3092\u542B\u30807\u65E5\u9593\u306E\u521D\u56DE\u3068\u6700\u7D42\u306E\u5DEE", "First to last change over seven days ending at last entry"],
    ["\u6700\u521D\u306E\u6E2C\u5B9A\u65E5\u304B\u3089\u306E\u7D4C\u904E\u671F\u9593", "Elapsed time since first entry"],
    ["\u76F4\u8FD1\u306E\u8A18\u9332\u304B\u3089\u6C42\u3081\u305F\u63A8\u5B9A\u5E45", "Interval estimated from recent readings"],
    ["\u6708\u3054\u3068\u306E\u8A18\u9332\u3092\u6BD4\u8F03", "Compare entries by month"],
    ["\u76F4\u8FD110\u4EF6\u306E\u63A8\u79FB", "Last ten measurements"],
    ["30\u65E5\u4E2D\u306E\u8A18\u9332\u72B6\u6CC1", "Coverage across 30 days"],
    ["\u904E\u53BB\u306E\u6700\u5C0F\u5024\u30FB\u6700\u5927\u5024\u3068\u6BD4\u8F03", "Compare with historical extremes"],
    ["\u540C\u3058\u66DC\u65E5\u306E\u5408\u8A08 \xF7 \u305D\u306E\u66DC\u65E5\u306E\u4EF6\u6570", "Sum per weekday divided by its count"],
    ["\u76F4\u8FD1\u306E\u6E2C\u5B9A\u5024\u306E\u3070\u3089\u3064\u304D", "Variation in recent readings"],
    ["\u4FDD\u5B58\u3055\u308C\u305FBMI\u3092\u533A\u5206\u5225\u306B\u96C6\u8A08", "Count saved BMI by category"],
    ["\u6B21\u306E\u7BC0\u76EE\u307E\u3067\u306E\u5DEE", "Gap to the next milestone"],
    ["\u5E73\u65E5\u3068\u571F\u65E5\u306E\u5E73\u5747\u5024", "Weekday and weekend means"],
    ["\u9023\u7D9A\u3057\u305F\u8A18\u9332\u65E5\u306E\u96C6\u8A08", "Runs of recorded days"],
    ["\u5168\u6E2C\u5B9A\u5024\u306E\u4E2D\u306E\u76F8\u5BFE\u4F4D\u7F6E", "Relative position among all readings"],
    ["\u76F4\u8FD17\u4EF6\u306830\u4EF6\u306E\u7B97\u8853\u5E73\u5747", "Mean of the latest 7 and 30 entries"],
    ["\u6700\u5927\u5024\u3068\u6700\u5C0F\u5024\u306E\u5DEE", "Maximum minus minimum"],
    ["\u30BF\u30B0\u3054\u3068\u306E\u8A18\u9332\u306E\u6BD4\u8F03", "Compare entries by tag"],
    ["\u904E\u53BB\u306E\u5404\u671F\u9593\u306E\u5909\u5316\u3092\u6BD4\u8F03", "Compare changes across past intervals"],
    ["\u9031\u3054\u3068\u306E\u8A18\u9332\u4EF6\u6570", "Counts by week"],
    ["\u5E73\u5747\u304B\u3089\u306E\u3070\u3089\u3064\u304D", "Dispersion about the mean"],
    ["\u76F4\u8FD1\u306E\u4F53\u91CD\u306E\u5909\u52D5\u5E45", "Variation among recent weights"],
    ["\u96A3\u63A5\u3059\u308B\u65E5\u4ED8\u306E\u9593\u306E\u7A7A\u767D\u65E5\u6570", "Missing dates between entries"],
    ["\u5B63\u7BC0\u3054\u3068\u306E\u5E73\u5747", "Means by season"],
    ["\u4E00\u5B9A\u5E45\u306B\u533A\u5207\u3063\u305F\u4F53\u91CD\u306E\u5EA6\u6570", "Counts in weight bins"],
    ["\u9023\u7D9A\u65E5\u3068\u306E\u5DEE\u3092\u66DC\u65E5\u5225\u306B\u5E73\u5747", "Average consecutive changes by weekday"],
    ["\u8A18\u9332\u4E2D\u306E\u6975\u5024\u3068\u65E5\u4ED8", "Extremes and dates"],
    ["\u6E2C\u5B9A\u65E5\u3068\u4F53\u91CD\u306E\u76F4\u7DDA\u8FD1\u4F3C", "Linear regression on date and weight"],
    ["BMI\u304C\u3042\u308B\u65E5\u306E\u63A8\u79FB", "Days with recorded BMI"],
    ["\u5F53\u65E5\u3068\u524D\u65E5\u306E\u5DEE", "Difference from the previous day"]
  ];
  return `<details class="helper"><summary>${lang("\u96C6\u8A08\u306E\u898B\u65B9", "Calculation notes")}</summary>
  <p>${lang(...methods[i])} \xB7 ${lang("\u5BFE\u8C61", "Window")} \xB7 ${periods[i]} \xB7 ${lang(
    "\u221E \u306F\u5168\u5C65\u6B74\u3001\u6570\u5B57\u306F\u76F4\u8FD1\u306E\u4EF6\u6570\u3001D \u306F\u65E5\u3001W \u306F\u9031\u3001M \u306F\u6708\u3002\u4F53\u91CD\u306E\u6B20\u6E2C\u306F0\u3068\u3057\u3066\u88DC\u3044\u307E\u305B\u3093\u3002\u8868\u793A\u306F\u5404\u6B04\u306E\u6841\u6570\u306B\u4E38\u3081\u307E\u3059\u3002\u5143\u306E\u6E2C\u5B9A\u5024\u306F\u5909\u66F4\u3057\u307E\u305B\u3093\u3002",
    "\u221E means full history, numbers count latest entries, D days, W weeks, M months. Missing weights are never filled with zero. Display rounding leaves measurements unchanged."
  )}</p></details>`;
}
/*! Bundled license information:

@capacitor/core/dist/index.js:
  (*! Capacitor: https://capacitorjs.com/ - MIT License *)
*/
