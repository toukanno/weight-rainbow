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
var ExceptionCode, CapacitorException, getPlatformId, createCapacitor, initCapacitorGlobal, Capacitor, registerPlugin, WebPlugin, encode, decode, CapacitorCookiesPluginWeb, CapacitorCookies, readBlobAsBase64, normalizeHttpHeaders, buildUrlParams, buildRequestInit, CapacitorHttpPluginWeb, CapacitorHttp, SystemBarsStyle, SystemBarType, SystemBarsPluginWeb, SystemBars;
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
    encode = (str) => encodeURIComponent(str).replace(/%(2[346B]|5E|60|7C)/g, decodeURIComponent).replace(/[()]/g, escape);
    decode = (str) => str.replace(/(%[\dA-F]{2})+/gi, decodeURIComponent);
    CapacitorCookiesPluginWeb = class extends WebPlugin {
      async getCookies() {
        const cookies = document.cookie;
        const cookieMap = {};
        cookies.split(";").forEach((cookie) => {
          if (cookie.length <= 0)
            return;
          let [key, value] = cookie.replace(/=/, "CAP_COOKIE").split("CAP_COOKIE");
          key = decode(key).trim();
          value = decode(value).trim();
          cookieMap[key] = value;
        });
        return cookieMap;
      }
      async setCookie(options) {
        try {
          const encodedKey = encode(options.key);
          const encodedValue = encode(options.value);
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

// src/reminder.js
var notificationId = 90401;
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
  const [hour, minute] = time.split(":").map(Number);
  if (options.skipRecorded) {
    const now = options.now || /* @__PURE__ */ new Date();
    const notifications = [];
    for (const [index, slot] of slots.entries()) {
      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + index, hour, minute);
      if (at <= now || index === 0 && options.recorded) continue;
      notifications.push({ ...slot, title, body, schedule: { at } });
    }
    await plugin.schedule({ notifications });
    await plugin.cancel({ notifications: [{ id: notificationId }, ...notifications.length < slots.length ? [slots[0]] : []] });
    return notifications.map((n) => n.id);
  }
  await plugin.schedule({ notifications: [{
    id: notificationId,
    title,
    body,
    schedule: { on: { hour, minute }, repeats: true }
  }] });
  await plugin.cancel({ notifications: slots });
  return [notificationId];
}
async function verifyReminders(plugin, enabled, skipRecorded, expectedIds) {
  const { notifications } = await plugin.getPending();
  const ids = new Set(notifications.map((n) => n.id).filter((id) => id >= notificationId && id <= notificationId + 48));
  const correct = expectedIds ? ids.size === expectedIds.length && expectedIds.every((id) => ids.has(id)) : !enabled ? !ids.size : skipRecorded ? ids.size > 0 && !ids.has(notificationId) : ids.size === 1 && ids.has(notificationId);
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

// src/logic.js
var STORAGE_KEYS = {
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
  return checkpoints.map((pct) => {
    const targetWeight = firstWeight - totalToLose * pct / 100;
    const reached = totalToLose > 0 ? latestWeight <= targetWeight : latestWeight >= targetWeight;
    return { pct, targetWeight: Math.round(targetWeight * 10) / 10, reached };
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
  const recent = records.filter((r) => r.dt >= cutoff);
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
  const avg = Math.round(weights.reduce((s, w) => s + w, 0) / weights.length * 10) / 10;
  return {
    count: filtered.length,
    avg,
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
    const avg = Math.round(weights.reduce((a, b) => a + b, 0) / weights.length * 10) / 10;
    const min = Math.round(Math.min(...weights) * 10) / 10;
    const max = Math.round(Math.max(...weights) * 10) / 10;
    const change = Math.round((weights[weights.length - 1] - weights[0]) * 10) / 10;
    return { month: key, count: weights.length, avg, min, max, change };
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
  const avg = weights.reduce((s, w) => s + w, 0) / weights.length;
  const variance = weights.reduce((s, w) => s + (w - avg) ** 2, 0) / weights.length;
  const stdDev = Math.round(Math.sqrt(variance) * 100) / 100;
  const score = Math.max(0, Math.min(100, Math.round((1 - stdDev / 2) * 100)));
  return { stdDev, score, count: recent.length, avg: Math.round(avg * 10) / 10 };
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
function parseCSVImport(csvText) {
  if (!csvText || !csvText.trim()) return { records: [], errors: [] };
  const text = csvText.replace(/^\uFEFF/, "").trim();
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
    } else if (ch === ",") {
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
  const names = allRows[0].map((v) => v.trim().toLowerCase().replace(/[\s_]/g, ""));
  const aliases = [
    ["date", "dt", "\u65E5\u4ED8"],
    ["weight", "wt", "weight(kg)", "\u4F53\u91CD", "\u4F53\u91CD(kg)"],
    ["bmi"],
    ["bf", "bodyfat", "bodyfat(%)", "\u4F53\u8102\u80AA\u7387", "\u4F53\u8102\u80AA\u7387(%)"],
    ["source", "\u5165\u529B\u65B9\u6CD5", "\u8A18\u9332\u5143"],
    ["note", "\u30E1\u30E2"]
  ];
  const header = aliases.map((group) => names.findIndex((v) => group.includes(v)));
  const start = header.some((index) => index >= 0) && !/^\d{4}-/.test(names[0]) ? 1 : 0;
  if (start && (header[0] < 0 || header[1] < 0 || aliases.some((group) => names.filter((v) => group.includes(v)).length > 1))) {
    return { records: [], errors: ["Row 1: date / weight / duplicate column"] };
  }
  if (allRows.length <= start) return { records: [], errors: ["No data rows found"] };
  const records = [];
  const errors = [];
  for (let i = start; i < allRows.length; i++) {
    if (allRows[i].every((v) => !v.trim())) continue;
    const row = start ? header.map((index) => allRows[i][index]) : allRows[i];
    const dt = row[0]?.trim();
    const wt = validateWeight(row[1]).weight;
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
    if (row[3] !== void 0) record.bf = bf;
    if (row[4] !== void 0) record.source = source;
    if (row[5] !== void 0) record.note = note;
    records.push(record);
  }
  return { records, errors };
}
function calcBodyFatStats(records) {
  const withBF = records.filter((r) => r.bf != null && Number.isFinite(Number(r.bf)));
  if (withBF.length < 2) return null;
  const values = withBF.map((r) => Number(r.bf));
  const latest = values[values.length - 1];
  const first = values[0];
  const min = Math.round(Math.min(...values) * 10) / 10;
  const max = Math.round(Math.max(...values) * 10) / 10;
  const avg = Math.round(values.reduce((s, v) => s + v, 0) / values.length * 10) / 10;
  const change = Math.round((latest - first) * 10) / 10;
  return { latest, first, min, max, avg, change, count: withBF.length };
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
function calcTrendForecast(records, forecastDays = 14) {
  if (records.length < 7) return null;
  const cutoff = daysAgoStr(13);
  const recent = records.filter((r) => r.dt >= cutoff);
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
    const note = records[i - 1].note || "";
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
    const avg = Math.round(data.diffs.reduce((s, d) => s + d, 0) / data.count * 100) / 100;
    results.push({ tag, avgChange: avg, count: data.count });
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
      const change = records[i + window2 - 1].wt - records[i].wt;
      if (change < bestChange) {
        bestChange = change;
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
  const avg = weights.reduce((s, w) => s + w, 0) / weights.length;
  if (avg === 0) return null;
  const variance = weights.reduce((s, w) => s + (w - avg) ** 2, 0) / weights.length;
  const stdDev = Math.sqrt(variance);
  const cv = stdDev / avg * 100;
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
    avg: Math.round(avg * 10) / 10,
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
  const avg = Math.round(weights.reduce((s, w) => s + w, 0) / weights.length * 10) / 10;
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
    avg,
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
function calcCalorieEstimate(records) {
  if (records.length < 3) return null;
  const KCAL_PER_KG = 7700;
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
    const weightChange = last.wt - first.wt;
    const totalKcal = Math.round(weightChange * KCAL_PER_KG);
    const dailyKcal = Math.round(totalKcal / daySpan);
    return { weightChange: Math.round(weightChange * 10) / 10, totalKcal, dailyKcal, days: Math.round(daySpan) };
  };
  const week = calc(7);
  const month = calc(30);
  if (!week && !month) return null;
  return { week, month };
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
  const change = Math.round((latest - first) * 10) / 10;
  const avg = Math.round(bmis.reduce((s, b) => s + b, 0) / bmis.length * 10) / 10;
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
  const improving = change < 0 && first > 18.5;
  return { first, latest, min, max, change, avg, zones: zonePcts, currentZone, improving, count: total };
}
function calcWeightHeatmap(records) {
  if (records.length < 7) return null;
  const sorted = [...records].sort((a, b) => a.dt.localeCompare(b.dt));
  const byDate = new Map(sorted.map((r) => [r.dt, r.wt]));
  const today = /* @__PURE__ */ new Date();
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
      let change = null;
      if (wt != null && prevWt != null) {
        change = Math.round((wt - prevWt) * 100) / 100;
        totalChanges += Math.abs(change);
        changeCount++;
      }
      week.push({ date: ds, weight: wt, change, isFuture: daysBack < 0 });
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
  const pct = totalToLose !== 0 ? Math.max(0, Math.min(100, Math.round(lost / totalToLose * 100))) : 0;
  const recent = sorted.slice(-14);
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
    pct,
    etaDays,
    direction: remaining > 0 ? "lose" : "gain"
  };
}
function calcShareText(records, goalWeight, heightCm) {
  if (!records || records.length < 2) return null;
  const sorted = [...records].sort((a, b) => a.dt.localeCompare(b.dt));
  const first = sorted[0];
  const latest = sorted[sorted.length - 1];
  const change = +(latest.wt - first.wt).toFixed(1);
  const days = Math.max(1, Math.round((new Date(latest.dt) - new Date(first.dt)) / 864e5));
  const sign = change > 0 ? "+" : "";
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
    change,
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
  const avg = Math.round(values.reduce((a, b) => a + b, 0) / values.length * 100) / 100;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const stableDays = values.filter((v) => v <= 0.3).length;
  const stablePct = Math.round(stableDays / values.length * 100);
  return {
    avgFluctuation: avg,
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
  const avg = (arr) => Math.round(arr.reduce((s, r) => s + r.wt, 0) / arr.length * 10) / 10;
  const thisWeekAvg = avg(thisWeek);
  const lastWeekAvg = avg(lastWeek);
  const change = Math.round((thisWeekAvg - lastWeekAvg) * 10) / 10;
  const direction = change < 0 ? "down" : change > 0 ? "up" : "flat";
  return { thisMon, lastMon, thisWeekAvg, lastWeekAvg, change, direction, thisWeekCount: thisWeek.length, lastWeekCount: lastWeek.length };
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
    const change = Math.round((endWt - startWt) * 10) / 10;
    months.push({ yearMonth: ym, startWt, endWt, change });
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
  const pct = Math.round(recordedDays / totalDays * 100);
  let grade;
  if (pct >= 90) grade = "A";
  else if (pct >= 70) grade = "B";
  else if (pct >= 50) grade = "C";
  else if (pct >= 30) grade = "D";
  else grade = "F";
  return { recordedDays, totalDays, pct, grade };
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

// src/history.js
function chartWindow(records, period, today) {
  if (period === "all") return records;
  const { from, to } = recentRange(today, Number(period));
  return filterRecordsByDateRange(records, from, to);
}
function validStoredWeight(value) {
  if (!Number.isFinite(value)) return false;
  const rounded = Math.round(value * 100) / 100;
  return Math.abs(value - rounded) <= Number.EPSILON * Math.abs(value) * 2 && validateWeight(rounded).valid;
}
function planImport(current, rows, today, parseErrors = 0, heightCm = null) {
  const local = new Map(current.map((r) => [r.dt, r]));
  const incoming = /* @__PURE__ */ new Map();
  const bmiWarnings = [];
  const variants = /* @__PURE__ */ new Map(), missing = /* @__PURE__ */ new WeakMap(), longNotes = /* @__PURE__ */ new Set();
  const reasons = /* @__PURE__ */ new Map();
  let skipped = parseErrors;
  for (const [index, row] of rows.entries()) {
    const fat = validateBodyFat(row?.bf);
    const invalid = typeof row?.dt !== "string" || !isValidISODate(row.dt) || row.dt > today ? "date" : !validStoredWeight(row.wt) ? "weight" : row.bf != null && !["string", "number"].includes(typeof row.bf) || !fat.valid ? "bodyFat" : row.note != null && typeof row.note !== "string" ? "note" : null;
    if (invalid) {
      skipped++;
      if (!reasons.has(invalid)) reasons.set(invalid, { first: index + 1, count: 0 });
      reasons.get(invalid).count++;
      continue;
    }
    if (incoming.has(row.dt)) skipped++;
    const expected = calculateBMI(row.wt, heightCm);
    const bmi = validBMI(row.wt, row.bmi);
    const mismatch = row.bmi != null && (!bmi || expected && Math.abs(expected - bmi) > 0.11);
    if (mismatch) bmiWarnings.push(row.dt);
    const record = {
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
    if (row.note?.length > 100) longNotes.add(row.dt);
    const absent = ["bf", "note", "imageName", "source", "createdAt"].filter((k) => !Object.prototype.hasOwnProperty.call(row, k));
    missing.set(record, absent);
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
        const next = { ...chosen };
        if (preserveMissing && local.has(date)) {
          for (const key of missing.get(chosen)) {
            if (Object.prototype.hasOwnProperty.call(local.get(date), key)) next[key] = local.get(date)[key];
          }
        }
        result.set(date, next);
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
    const clean = { ...row };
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
  const payload = { formatVersion: 1, exportedAt: (/* @__PURE__ */ new Date()).toISOString(), ...recordSpan(records), records };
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
    "privacy.body": "\u5165\u529B\u3057\u305F\u500B\u4EBA\u60C5\u5831\u3068\u8A18\u9332\u306F localStorage \u306B\u4FDD\u5B58\u3057\u3001\u5916\u90E8\u30B5\u30FC\u30D0\u30FC\u3078\u9001\u4FE1\u3057\u306A\u3044\u69CB\u6210\u3067\u3059\u3002",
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
    "status.storageError": "\u7AEF\u672B\u5185\u4FDD\u5B58\u306B\u5931\u6557\u3057\u307E\u3057\u305F\u3002\u30D6\u30E9\u30A6\u30B6\u306E\u4FDD\u5B58\u8A2D\u5B9A\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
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
    "export.error": "\u4FDD\u5B58\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F\u3002\u4FDD\u5B58\u5148\u3092\u9078\u3079\u306A\u3044\u5834\u5408\u306F\u5225\u306E\u30D6\u30E9\u30A6\u30B6\u3067\u304A\u8A66\u3057\u304F\u3060\u3055\u3044\u3002",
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
    "calorie.title": "\u63A8\u5B9A\u30AB\u30ED\u30EA\u30FC\u53CE\u652F",
    "calorie.week": "\u76F4\u8FD17\u65E5\u9593",
    "calorie.month": "\u76F4\u8FD130\u65E5\u9593",
    "calorie.daily": "1\u65E5\u3042\u305F\u308A\u7D04{kcal}kcal",
    "calorie.total": "\u5408\u8A08 \u7D04{kcal}kcal",
    "calorie.surplus": "\u4F59\u5270",
    "calorie.deficit": "\u4E0D\u8DB3",
    "calorie.balanced": "\u5747\u8861",
    "calorie.hint": "\u4F53\u91CD\u5909\u5316\u304B\u3089\u63A8\u5B9A\uFF081kg \u2248 7,700kcal\uFF09",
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
    "pb.from": "\u6700\u8EFD\u91CF\u307E\u3067"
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
    "privacy.body": "Your personal data and records are stored in localStorage and are not sent to external servers.",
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
    "status.storageError": "Saving on this device failed. Check browser storage settings.",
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
    "export.error": "Export failed. If no destination is available, try another browser.",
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
    "calorie.title": "Estimated Calorie Balance",
    "calorie.week": "Last 7 days",
    "calorie.month": "Last 30 days",
    "calorie.daily": "~{kcal}kcal/day",
    "calorie.total": "Total ~{kcal}kcal",
    "calorie.surplus": "Surplus",
    "calorie.deficit": "Deficit",
    "calorie.balanced": "Balanced",
    "calorie.hint": "Estimated from weight change (1kg \u2248 7,700kcal)",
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
    "pb.from": "From lowest"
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

// src/app.js
var app = document.getElementById("app");
var APP_VERSION = "1.1.0";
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
var supportsTextDetection = "TextDetector" in window;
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
{
  const lastRecord = state.records[state.records.length - 1];
  if (lastRecord) {
    quickWeight = lastRecord.wt;
    const tenths = Math.round(lastRecord.wt * 10);
    state.form.pickerInt = Math.floor(tenths / 10);
    state.form.pickerDec = tenths % 10;
    state.form.weight = (tenths / 10).toFixed(1);
  }
}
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
initReminder();
checkReminderPermission();
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopVoice();
  else {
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
  return {
    records: history.records,
    profile: { ...createDefaultProfile(), ...profile },
    settings: { ...createDefaultSettings(), ...safeParse(STORAGE_KEYS.settings, {}) },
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
  if (conflict || snapshot.size !== 3) return;
  const repairs = {};
  const choices = [];
  for (const key of ["profile", "settings", "records"]) {
    const raw = snapshot.get(STORAGE_KEYS[key]);
    if (raw === null) continue;
    let value;
    try {
      value = JSON.parse(raw);
    } catch {
      value = null;
    }
    if (!value || typeof value !== "object" || Array.isArray(value) !== (key === "records")) {
      repairs[key] = key === "records" ? [] : key === "profile" ? createDefaultProfile() : createDefaultSettings();
      continue;
    }
    if (key !== "records") continue;
    const { records, invalid, duplicates } = inspectHistory(value);
    if (!invalid && !duplicates) continue;
    repairs.records = records;
    const groups = /* @__PURE__ */ new Map();
    for (const [index, row] of records.entries()) {
      if (!groups.has(row.dt)) groups.set(row.dt, []);
      groups.get(row.dt).push(index);
    }
    for (const [date, indices] of groups) {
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
function commitRecords(records, profile, settings) {
  const keys = ["records"];
  if (profile) keys.push("profile");
  if (settings) keys.push("settings");
  if (!persist({ records, profile, settings }, keys)) {
    setStatus(t("status.storageError"), "error");
    return false;
  }
  lastUndoState = { records: state.records, quickWeight, settings: settings ? state.settings : null, profile: profile ? state.profile : null };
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
        <div class="lang-modal-buttons">
          <button type="button" data-lang="ja">\u{1F1EF}\u{1F1F5} \u65E5\u672C\u8A9E</button>
          <button type="button" data-lang="en">\u{1F1EC}\u{1F1E7} English</button>
        </div>
      </div>
    </div>
  `;
  app.querySelector("[data-lang]")?.focus();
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
      render();
    });
  });
}
var statusClearTimer = null;
function setStatus(message, kind = "ok") {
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
  return `${Number(weight).toFixed(1)}kg`;
}
function formatBMI(bmi) {
  return bmi ? bmi.toFixed(1) : t("chart.none");
}
function formatNote(note) {
  return escapeAttr(note).replace(/#([\w\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF\uFF66-\uFF9F]+)/g, '<span class="note-hashtag">#$1</span>');
}
function getMotivationalMessage(streak, trend, records, goalProgress) {
  if (records.length === 1) return t("motivation.firstRecord");
  if (goalProgress && goalProgress.remaining > 0 && goalProgress.remaining <= 2) return t("motivation.goalClose");
  const lossGoal = state.settings.goalWeight != null && state.settings.goalWeight < records[0]?.wt;
  if (lossGoal && records.length >= 2) {
    const weights = records.map((r) => r.wt);
    const latest = weights[weights.length - 1];
    const allTimeMin = Math.min(...weights.slice(0, -1));
    if (latest < allTimeMin) return t("motivation.newRecord");
  }
  if (streak >= 30) return t("motivation.streak30");
  if (streak >= 14) return t("motivation.streak14");
  if (streak >= 7) return t("motivation.streak7");
  if (streak >= 3) return t("motivation.streak3");
  if (lossGoal && trend === "down") return t("motivation.trendDown");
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
            <button type="button" class="summary-tab ${chartPeriod === "7" ? "active" : ""}" data-chart-period="7" role="tab" aria-selected="${chartPeriod === "7"}">${t("chart.period.7")}</button>
            <button type="button" class="summary-tab ${chartPeriod === "30" ? "active" : ""}" data-chart-period="30" role="tab" aria-selected="${chartPeriod === "30"}">${t("chart.period.30")}</button>
            <button type="button" class="summary-tab ${chartPeriod === "90" ? "active" : ""}" data-chart-period="90" role="tab" aria-selected="${chartPeriod === "90"}">${t("chart.period.90")}</button>
            <button type="button" class="summary-tab ${chartPeriod === "all" ? "active" : ""}" data-chart-period="all" role="tab" aria-selected="${chartPeriod === "all"}">${t("chart.period.all")}</button>
          </div>
          <canvas id="chart" tabindex="0" aria-describedby="chartHelp chartTooltip" width="960" height="${state.settings.chartStyle === "compact" ? 220 : 320}" role="img" aria-label="${t("section.chart")} \xB7 ${t("chart.period." + chartPeriod)}${chartStats ? ` \u2014 ${chartStats.latestWeight.toFixed(1)}kg, ${t("chart.change")}: ${chartStats.change > 0 ? "+" : ""}${chartStats.change.toFixed(1)}kg, ${recordCount(plotted.length)}` : ""}"></canvas>
          <p id="chartHelp" class="helper">${lang("\u70B9\u304B\u308930px\u4EE5\u5185\u3092\u30BF\u30C3\u30D7\u3001\u307E\u305F\u306F\u5DE6\u53F3\u30AD\u30FC\u3067\u8A18\u9332\u3092\u78BA\u8A8D\u3067\u304D\u307E\u3059\u3002", "Tap within 30 px of a point or use the arrow keys to inspect records.")}</p>
          <div id="chartTooltip" class="chart-tooltip" role="tooltip" aria-live="polite" style="display:none;"></div>
          ${plotted.length ? `<div class="chart-legend">
            <span class="chart-legend-item"><span class="chart-legend-line gradient"></span>${t("chart.legend.weight")}</span>
            <span data-line="average" class="chart-legend-item"><span class="chart-legend-line dashed accent3"></span>${t("chart.legend.movingAvg")}</span>
            ${Number.isFinite(goalWeight) ? `<span data-line="goal" class="chart-legend-item"><span class="chart-legend-line dashed ok"></span>${t("chart.legend.goal")}</span>` : ""}
            <span data-line="forecast" class="chart-legend-item"><span class="chart-legend-line dashed accent2"></span>${t("chart.legend.forecast")}</span>
          </div>` : ""}
          <div class="stat-grid">
            ${renderStat(t("chart.latest"), chartStats ? formatWeight(chartStats.latestWeight) : "--")}
            ${renderStat(t("chart.min"), chartStats ? formatWeight(chartStats.minWeight) : "--")}
            ${renderStat(t("chart.max"), chartStats ? formatWeight(chartStats.maxWeight) : "--")}
            ${renderStat(t("chart.avg"), chartStats ? formatWeight(chartStats.avgWeight) : "--")}
          </div>
        </section>`;
}
function bindChart() {
  const panel = app.querySelector("#historyChart");
  if (!panel) return;
  panel.querySelector('[data-action="share-chart"]')?.addEventListener("click", shareChart);
  panel.querySelectorAll("[data-chart-period]").forEach((button) => {
    button.onclick = () => {
      chartPeriod = button.dataset.chartPeriod;
      const plotted = chartWindow(state.records, chartPeriod, todayLocal());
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
    document.title = t("app.title");
    const description = document.querySelector('meta[name="description"]');
    if (description) description.setAttribute("content", t("app.description"));
    document.body.dataset.theme = state.settings.theme;
    applySystemTheme();
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) {
      const accent = getComputedStyle(document.body).getPropertyValue("--accent").trim();
      if (accent) themeColor.setAttribute("content", accent);
    }
    const plotted = activeTab === "graph" ? chartWindow(state.records, chartPeriod, todayLocal()) : [];
    const stats = activeTab === "input" ? calcStats(state.records, state.profile) : null;
    const dailyDiff = calcDailyDiff(state.records);
    const goalWeight = validateWeight(state.settings.goalWeight).weight;
    const goalProgress = calcGoalProgress(state.records, goalWeight);
    const goalPrediction = calcGoalPrediction(state.records, goalWeight);
    const goalMilestones = calcGoalMilestones(state.records, goalWeight);
    const periodDays = summaryPeriod === "week" ? 7 : 30;
    const periodSummary = calcPeriodSummary(state.records, periodDays);
    const streak = calcStreak(state.records);
    const trend = calcWeightTrend(state.records);
    const weeklyRate = calcWeeklyRate(state.records);
    const motivation = getMotivationalMessage(streak, trend, state.records, goalProgress);
    const daysSinceLast = calcDaysSinceLastRecord(state.records);
    const selectedDate = state.form.date || todayLocal();
    const existingRecord = state.records.find((r) => r.dt === selectedDate);
    app.innerHTML = `
    <main class="app-shell tab-layout">
      ${activeTab === "input" ? "" : `<h1 style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)">${t("tab." + activeTab)}</h1>`}
      <!-- Tab Content -->
      ${activeTab === "input" ? `
      <div class="tab-page tab-input">
        <!-- Mini status header -->
        <div class="input-header">
          <h1 class="input-title">${t("app.title")}</h1>
          ${stats ? `<div class="input-current-weight">${formatWeight(stats.latestWeight)}</div>` : ""}
          ${dailyDiff ? `<div class="input-diff ${dailyDiff.diff > 0 ? "positive" : dailyDiff.diff < 0 ? "negative" : "zero"}">${dailyDiff.diff > 0 ? "+" : ""}${dailyDiff.diff.toFixed(1)} kg</div>` : ""}
          <div class="input-meta-row">
            ${streak > 0 ? `<span class="streak-badge-sm${streak >= 7 ? " rainbow" : ""}">${streak >= 7 ? "\u{1F308}" : "\u{1F525}"} ${streak}${t("streak.days")}</span>` : ""}
            ${trend ? `<span class="trend-sm ${trend}">${trend === "down" ? "\u{1F4C9}" : trend === "up" ? "\u{1F4C8}" : "\u27A1\uFE0F"}</span>` : ""}
            ${daysSinceLast !== null && daysSinceLast >= 1 ? `<span class="freshness-sm">${daysSinceLast === 1 ? t("freshness.yesterday") : t("freshness.days").replace("{days}", daysSinceLast)}</span>` : ""}
          </div>
          ${motivation ? `<p class="motivation-sm">${motivation}</p>` : ""}
        </div>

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
              <div class="field">
                <label for="bodyFat">${t("bodyFat.label")}</label>
                <input id="bodyFat" name="bodyFat" inputmode="decimal" autocomplete="off" placeholder="${escapeAttr(t("bodyFat.hint"))}" value="${escapeAttr(state.form.bodyFat)}" />
              </div>
            </div>
            <div class="field">
              <label for="entryNote">${t("entry.note")} <small id="noteLeft">${100 - state.form.note.length}/100</small></label>
              <input id="entryNote" name="note" type="text" maxlength="100" placeholder="${escapeAttr(t("entry.noteHint"))}" value="${escapeAttr(state.form.note)}" />
              <div class="note-tags-row" role="group" aria-label="${t("note.tags")}">
                ${NOTE_TAGS.map((tag) => {
      const active = (state.form.note || "").split(/\s+/).includes(`#${tag}`);
      return `<button type="button" class="note-tag${active ? " active" : ""}" data-note-tag="${tag}" aria-pressed="${active}">${t("note.tag." + tag)}</button>`;
    }).join("")}
              </div>
            </div>

            <div class="voice-box ${activeEntryMode === "voice" ? "" : "hidden"}">
              <h2>${t("entry.voice")}</h2>
              <p>${supportsSpeech ? isNativePlatform ? t("entry.voiceHint") : lang("\u97F3\u58F0\u306E\u51E6\u7406\u5148\u306F\u30D6\u30E9\u30A6\u30B6\u306B\u3088\u3063\u3066\u7570\u306A\u308A\u3001\u5916\u90E8\u30B5\u30FC\u30D3\u30B9\u306B\u9001\u4FE1\u3055\u308C\u308B\u3053\u3068\u304C\u3042\u308A\u307E\u3059\u3002", "Your browser may send audio to an external speech service.") : t("entry.voiceUnsupported")}</p>
              <div class="row" style="margin-top: 12px;">
                <button type="button" class="btn secondary" data-action="toggle-voice" ${supportsSpeech ? "" : "disabled"}>
                  ${voiceActive ? t("entry.voiceStop") : t("entry.voiceStart")}
                </button>
                ${voiceActive ? `<span class="voice-active-indicator">${t("status.listening")}</span>` : ""}
              </div>
              <div class="voice-transcript">${escapeAttr(voiceTranscript || t("entry.lastVoice"))}</div>
            </div>

            <div class="photo-box ${activeEntryMode === "photo" ? "" : "hidden"}">
              <h2>${t("entry.photo")}</h2>
              <p class="helper">${lang("\u53CD\u5C04\u3092\u907F\u3051\u3001\u4F53\u91CD\u8A08\u306E\u6570\u5B57\u306B\u30D4\u30F3\u30C8\u3092\u5408\u308F\u305B\u3066\u304F\u3060\u3055\u3044\u3002", "Avoid reflections and focus on the digits on the scale.")}</p>
              <p>${supportsTextDetection ? t("entry.photoHint") : t("photo.manualHint")}</p>
              <div class="row" style="margin-top: 12px;">
                ${isNativePlatform ? `<button type="button" class="btn secondary" data-action="pick-native-photo">${t("camera.photo")}</button>
                    <button type="button" class="btn secondary" data-action="take-photo">${t("camera.picture")}</button>` : `<label class="btn secondary" for="photoInput">${t("entry.photoSelect")}</label>
                <input id="photoInput" type="file" accept="image/*" capture="environment" class="hidden" />`}
              </div>
              ${imagePreviewUrl ? `
                <button type="button" class="chip" data-action="detach-photo">${lang("\u5199\u771F\u3092\u5916\u3057\u3066\u624B\u5165\u529B", "Remove photo and enter manually")}</button>
                <img class="photo-preview" src="${imagePreviewUrl}" alt="${t("entry.photoPreview")}" data-action="zoom-photo" />
                <p class="helper hint-small" style="margin-top: 4px; text-align: center;">${t("photo.zoomHint")}</p>
                ${!supportsTextDetection && !detectedWeights.length ? `<p class="helper" style="margin-top: 8px; text-align: center;">${t("photo.manualHint")}</p>` : ""}
              ` : ""}
              ${detectedWeights.length ? `<div style="margin-top: 12px;"><div class="helper">${t("entry.photoDetected")}</div><div class="chip-row" style="margin-top: 8px;">${detectedWeights.map((weight) => `<button type="button" class="chip" data-pick-weight="${weight}">${formatWeight(weight)}</button>`).join("")}</div></div>` : ""}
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

            <div class="chart-tools">
              ${state.records.length ? `<button type="button" class="chip" data-action="copy-last">${lang("\u524D\u56DE\u304B\u3089\u30B3\u30D4\u30FC", "Copy last entry")}</button>` : ""}
              <button type="button" class="chip" data-action="clear-entry">${lang("\u5165\u529B\u3092\u30AF\u30EA\u30A2", "Clear form")}</button>
            </div>
            <!-- Quick Record Section -->
            <div class="quick-section">
              <h2>${t("quick.title")}</h2>
              <p class="helper">${t("quick.hint")}</p>
              <div class="quick-display" id="quickDisplay">${quickWeight.toFixed(1)} kg</div>
              <div class="quick-buttons" role="group" aria-label="${t("quick.title")}">
                <button type="button" data-quick-adj="-1.0" aria-label="-1.0 kg">-1.0</button>
                <button type="button" data-quick-adj="-0.5" aria-label="-0.5 kg">-0.5</button>
                <button type="button" data-quick-adj="-0.1" aria-label="-0.1 kg">-0.1</button>
                <button type="button" data-quick-adj="+0.1" aria-label="+0.1 kg">+0.1</button>
                <button type="button" data-quick-adj="+0.5" aria-label="+0.5 kg">+0.5</button>
                <button type="button" data-quick-adj="+1.0" aria-label="+1.0 kg">+1.0</button>
              </div>
              <div class="quick-buttons" style="margin-top:10px;">
                <button type="button" class="quick-save" data-action="quick-save">${t("quick.save")} \xB7 ${quickWeight.toFixed(1)}kg</button>
              </div>
            </div>
          </div>

        </section>

        <!-- Goal progress on input tab -->
        ${goalProgress ? `
        <div class="goal-mini">
          <div class="goal-mini-label">${t("goal.title")}: ${Number.isFinite(goalWeight) ? formatWeight(goalWeight) : ""}</div>
          <div class="progress-bar-track" role="progressbar" aria-label="${t("goal.title")}" aria-valuenow="${goalProgress.percent}" aria-valuemin="0" aria-valuemax="100">
            <div class="progress-bar-fill" style="width: ${goalProgress.percent}%"></div>
          </div>
          <div class="goal-mini-text">${goalProgress.delta ? lang("\u76EE\u6A19\u3068\u306E\u5DEE ", "Difference ") + (goalProgress.delta > 0 ? "+" : "") + goalProgress.delta + "kg" : goalProgress.remaining <= 0 ? t("goal.achieved") : `${t("goal.remaining")}: ${goalProgress.remaining.toFixed(1)}kg (${goalProgress.percent}%)`}</div>
        </div>
        ` : ""}
      </div>
      ` : ""}

      ${activeTab === "graph" ? `
      <div class="tab-page tab-graph">
        ${chartPanel(plotted)}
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
          <div class="rate-box">
            <div class="label">${t("rate.title")}</div>
            ${weeklyRate ? `<div class="rate-value ${weeklyRate.weeklyRate < 0 ? "loss" : weeklyRate.weeklyRate > 0 ? "gain" : "neutral"}">${weeklyRate.weeklyRate > 0 ? "+" : ""}${t("rate.value").replace("{rate}", weeklyRate.weeklyRate.toFixed(2))}</div>
                <div class="helper">${t("rate.period").replace("{days}", weeklyRate.totalDays).replace("{change}", (weeklyRate.totalChange > 0 ? "+" : "") + weeklyRate.totalChange.toFixed(1))}</div>` : `<div class="helper">${t("rate.insufficient")}</div>`}
          </div>
          ${renderMomentumScore()}
          ${renderStreakRewards()}
          ${renderWeightVelocity()}
          ${renderCalorieEstimate()}
          ${renderBodyFatStats()}
          ${renderShareProgress()}
          ${renderEntryCountByMonth()}
          ${renderDailyFluctuation()}
          ${renderGoalCountdown()}
          ${renderWeekOverWeek()}
          ${renderTrendSummary()}
          ${renderTrackingAnniversary()}
          ${renderWeightConfidence()}
          ${renderMonthlyChange()}
          ${renderWeightSparkline()}
          ${renderDataCompleteness()}
          ${renderPersonalBest()}
          ${state.records.length >= 3 ? `
          <div class="analytics-toggle-section">
            <button type="button" class="btn ghost full-width-btn" data-action="toggle-analytics" aria-expanded="${showAdvancedAnalytics}">
              ${showAdvancedAnalytics ? t("analytics.showLess") : t("analytics.showMore")}
            </button>
            ${showAdvancedAnalytics ? `
            <div class="advanced-analytics">
              ${renderDayOfWeekAvg()}
              ${renderStability()}
              ${renderBMIDistribution()}
              ${renderNextMilestones()}
              ${renderWeekdayWeekend()}
              ${renderConsistencyStreak()}
              ${renderWeightPercentile()}
              ${renderMovingAverages()}
              ${renderWeightRange()}
              ${renderTagImpact()}
              ${renderBestPeriod()}
              ${renderWeeklyFrequency()}
              ${renderWeightVariance()}
              ${renderWeightPlateau()}
              ${renderRecordGaps()}
              ${renderSeasonality()}
              ${renderWeightDistribution()}
              ${renderDayOfWeekChange()}
              ${renderPersonalRecords()}
              ${renderWeightRegression()}
              ${renderBMIHistory()}
              ${renderWeightHeatmap()}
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
          ${renderCalendar()}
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
        <section class="panel">
          <div class="section-header">
            <div><h2>${t("goal.title")}</h2></div>
            <button type="button" class="btn secondary" data-action="save-goal">${t("goal.save")}</button>
          </div>
          <div class="field">
            <label for="goalWeight">${t("goal.set")}</label>
            <input id="goalWeight" name="goalWeight" inputmode="decimal" autocomplete="off" value="${escapeAttr(goalDraft)}" />
          </div>
          ${goalProgress ? `
          <div class="goal-detail" style="margin-top:12px;">
            <div class="progress-bar-track" role="progressbar" aria-label="${t("goal.title")}" aria-valuenow="${goalProgress.percent}" aria-valuemin="0" aria-valuemax="100">
              <div class="progress-bar-fill" style="width: ${goalProgress.percent}%"></div>
              ${goalMilestones ? goalMilestones.filter((m) => m.pct < 100).map((m) => `<div class="goal-milestone-marker${m.reached ? " reached" : ""}" style="left:${m.pct}%" title="${t("goal.milestone").replace("{pct}", m.pct)}"></div>`).join("") : ""}
            </div>
            <div class="progress-text">
              <span>${t("goal.progress")}</span>
              <span>${goalProgress.delta ? lang("\u76EE\u6A19\u3068\u306E\u5DEE ", "Difference ") + (goalProgress.delta > 0 ? "+" : "") + goalProgress.delta + "kg" : goalProgress.remaining <= 0 ? t("goal.achieved") : `${t("goal.remaining")}: ${goalProgress.remaining.toFixed(1)}kg`}</span>
            </div>
            ${goalPrediction ? `<div class="prediction-text">${t("goal.prediction")}: ${goalPrediction.achieved ? t("goal.predictionAchieved") : goalPrediction.insufficient ? t("goal.predictionInsufficient") : goalPrediction.noTrend ? t("goal.predictionNoTrend") : `${t("goal.predictionDays").replace("{days}", goalPrediction.days)} (${goalPrediction.predictedDate})`}</div>` : ""}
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

        <!-- Data management -->
        <section class="panel">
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
              <p id="recordSummary" role="status"></p>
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
              <button class="chip" type="button" data-days="7">${t("velocity.week")}</button>
              <button class="chip" type="button" data-days="30">${t("velocity.month")}</button>
              <button class="chip" type="button" data-action="reset-filters">${t("records.clearRange")}</button>
            </div>
          </div>` : ""}
          <div class="record-list"></div>
          ${renderSourceBreakdown()}
          <p class="helper" id="exportCount"></p>
          <div class="export-grid">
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
    drawChart(plotted);
    if (rainbowVisible) {
      spawnConfetti();
      if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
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
    <button type="button" data-action="cal-next" aria-label="${lang("\u6B21\u306E\u6708", "Next month")}">${t("calendar.next")}</button>
    ${!isCurrentMonthView ? `<button type="button" class="btn ghost" data-action="cal-today" style="margin-left:4px;font-size:0.72rem;">${t("diff.today")}</button>` : ""}
  </div>`;
  const ym = data.label;
  const missing = data.days.filter((d) => d.wt === null && d.dt <= todayLocal() && d.dt >= state.records[0]?.dt);
  html += `<div class="chart-tools">
    <input id="jumpMonth" type="month" value="${ym}" aria-label="${lang("\u5E74\u6708\u3092\u6307\u5B9A", "Jump to month")}">
    ${state.records.length ? `<button type="button" class="chip" data-action="oldest">${lang("\u6700\u521D\u306E\u6708", "First month")}</button>` : ""}
    <button type="button" class="chip" data-action="month-records">${lang("\u6708\u306E\u5C65\u6B74", "Month history")}</button>
  </div>
  ${missing.length ? `<details><summary>${lang("\u672A\u8A18\u9332\u65E5", "Missing days")} \xB7 ${missing.length}</summary>
    <div class="chart-tools">${missing.map((d) => `<button class="chip" data-missing="${d.dt}">${d.dt}</button>`).join("")}</div></details>` : ""}`;
  html += `<div class="calendar-grid">`;
  for (const key of dayNames) {
    html += `<div class="calendar-header">${t(key)}</div>`;
  }
  for (let i = 0; i < data.startDow; i++) {
    html += `<div class="calendar-cell empty"></div>`;
  }
  const todayDate = /* @__PURE__ */ new Date();
  const isCurrentMonth = calendarYear === todayDate.getFullYear() && calendarMonth === todayDate.getMonth();
  const todayDay = todayDate.getDate();
  const changeMap = calcCalendarChangeMap(state.records);
  for (const d of data.days) {
    const hasRecord = d.wt !== null;
    const isToday = isCurrentMonth && d.day === todayDay;
    const change = changeMap[d.dt];
    let bg = "";
    let changeLabel = "";
    if (hasRecord && change !== void 0) {
      if (change < 0) {
        const alpha = Math.min(50, Math.round(Math.abs(change) * 30 + 15));
        bg = `background: color-mix(in srgb, var(--ok, #10b981) ${alpha}%, transparent)`;
      } else if (change > 0) {
        const alpha = Math.min(50, Math.round(change * 30 + 15));
        bg = `background: color-mix(in srgb, var(--warn, #f59e0b) ${alpha}%, transparent)`;
      } else {
        bg = `background: color-mix(in srgb, var(--accent) 20%, transparent)`;
      }
      changeLabel = ` (${change > 0 ? "+" : ""}${change.toFixed(1)})`;
    } else if (hasRecord) {
      const intensity = d.intensity !== null ? d.intensity : 0;
      bg = `background: color-mix(in srgb, var(--accent) ${Math.round(20 + intensity * 60)}%, transparent)`;
    }
    html += `<button type="button" data-day="${d.dt}" ${isToday ? 'aria-current="date"' : ""} ${d.dt > todayLocal() ? "disabled" : ""} class="calendar-cell${hasRecord ? " has-record" : ""}${isToday ? " today" : ""}" style="${bg}" title="${hasRecord ? `${d.wt}kg${changeLabel}` : ""}"${hasRecord ? ` aria-label="${d.day} ${d.wt}kg${changeLabel}"` : ` aria-label="${d.day} \xB7 ${d.dt} ${d.dt > todayLocal() ? "" : lang("\u8A18\u9332\u3092\u8FFD\u52A0", "Add record")}"`}>
      <span class="calendar-day">${d.day}${change > 0 ? "\u2191" : change < 0 ? "\u2193" : ""}</span>
      ${hasRecord ? `<span class="calendar-wt">${d.wt}</span>` : ""}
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
  const bmiText = record.bmi ? `${record.bmi.toFixed(1)} / ${t(getBMIStatus(record.bmi))}` : t("chart.none");
  let diffHtml = "";
  if (prevRecord) {
    const diff = Math.round((record.wt - prevRecord.wt) * 10) / 10;
    if (diff !== 0) {
      const cls = diff < 0 ? "negative" : "positive";
      diffHtml = `<span class="record-diff ${cls}">${diff > 0 ? "+" : ""}${diff.toFixed(1)}</span>`;
    }
  }
  const badgeHtml = badge ? ` <span class="record-badge record-badge-${badge.type}" title="${badge.label}">${badge.icon}</span>` : "";
  return `
    <div class="record-item${badge ? ` record-${badge.type}` : ""}">
      <div class="record-row">
        <div class="tag tag-${escapeAttr(record.source || "manual")}">${escapeAttr(t(`entry.source.${record.source || "manual"}`))}${badgeHtml}</div>
        <div>
          <div class="record-weight">${Number.isInteger(record.wt * 10) ? formatWeight(record.wt) : record.wt + "kg"} ${diffHtml}</div>
          ${prevRecord && (recordSearchQuery || recordDateFrom || recordDateTo) ? `<div class="helper">${lang("\u6BD4\u8F03\u5143", "Compared with")} ${prevRecord.dt} \xB7 ${prevRecord.wt}kg</div>` : ""}
          ${typeof record.editedAt === "string" ? `<div class="helper">${lang("\u7DE8\u96C6\u6E08\u307F", "Edited")} ${escapeAttr(record.editedAt.slice(0, 10))}</div>` : ""}
          <div class="helper">${escapeAttr(record.dt)} (${t("day." + (/* @__PURE__ */ new Date(record.dt + "T00:00:00")).getDay())})${record.imageName ? ` / ${escapeAttr(record.imageName)}` : ""}</div>
        </div>
        <div class="helper">${t("bmi.title")}: ${bmiText}${record.bf ? ` / ${t("bodyFat.label")}: ${Number(record.bf).toFixed(1)}%` : ""}</div>
        ${record.note ? `<div class="helper record-note">\u{1F4DD} ${formatNote(record.note)}</div>` : ""}
      </div>
      <div class="record-actions">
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
    const pct = Math.round(count / state.records.length * 100);
    return `<span class="source-chip"><span class="source-icon">${icon}</span> ${escapeAttr(t("entry.source." + src))} <strong>${count}</strong> (${pct}%)</span>`;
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
    const pct = Math.round(b.count / freq.maxCount * 100);
    return `<div class="freq-bar-col"><div class="freq-bar" style="height:${Math.max(pct, 4)}%">${b.active ? b.count : "\u2014"}</div></div>`;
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
function renderCalorieEstimate() {
  const c = calcCalorieEstimate(state.records);
  if (!c) return "";
  const renderPeriod = (data, labelKey) => {
    if (!data) return "";
    const status = data.dailyKcal > 50 ? "surplus" : data.dailyKcal < -50 ? "deficit" : "balanced";
    const color = status === "deficit" ? "var(--ok, #10b981)" : status === "surplus" ? "var(--warn, #f59e0b)" : "var(--text)";
    return `
      <div class="calorie-card">
        <div class="calorie-label">${t("calorie." + labelKey)} \xB7 ${data.days}${lang("\u65E5\u9593", " days")}</div>
        <div class="calorie-status" style="color:${color};font-weight:600;">${t("calorie." + status)}</div>
        <div class="calorie-value">${t("calorie.daily").replace("{kcal}", Math.abs(data.dailyKcal))}</div>
        <div class="calorie-total">${t("calorie.total").replace("{kcal}", Math.abs(data.totalKcal))}</div>
      </div>`;
  };
  return `
    <div class="calorie-section">
      <div class="helper">${t("calorie.title")}</div>
      <div class="calorie-cards">
        ${renderPeriod(c.week, "week")}
        ${renderPeriod(c.month, "month")}
      </div>
      <div class="helper hint-small">${t("calorie.hint")}</div>
    </div>
  `;
}
function renderMomentumScore() {
  const m = calcMomentumScore(state.records, state.settings.goalWeight);
  if (!m) return "";
  const color = m.level === "great" ? "var(--ok, #10b981)" : m.level === "good" ? "var(--accent)" : m.level === "fair" ? "var(--warn, #f59e0b)" : "var(--error, #ef4444)";
  const pct = m.score;
  return `
    <div class="momentum-section">
      <div class="helper">${t("momentum.title")}</div>
      <div class="momentum-bar-track">
        <div class="momentum-bar-fill" style="width:${pct}%;background:${color};"></div>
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
  const bars = s.monthAvgs.map((avg, i) => {
    if (avg === null) return `<div class="season-bar-wrap"><div class="season-bar-label">${t("season.month." + (i + 1))}</div><div class="season-bar" style="height:0"></div></div>`;
    const diff = avg - s.overallAvg;
    const pct = Math.min(100, Math.max(5, 50 + diff * 10));
    const color = i === s.lightestMonth ? "var(--ok, #10b981)" : i === s.heaviestMonth ? "var(--warn, #f59e0b)" : "var(--accent)";
    return `<div class="season-bar-wrap"><div class="season-bar" style="height:${pct}%;background:${color};" title="${avg}kg"></div><div class="season-bar-label">${t("season.month." + (i + 1))}</div></div>`;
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
    const pct = d.maxCount > 0 ? Math.round(b.count / d.maxCount * 100) : 0;
    const isCurrent = i === d.latestBucket;
    const isMode = i === d.modeBucket;
    const color = isCurrent ? "var(--accent)" : isMode ? "var(--ok, #10b981)" : "color-mix(in srgb, var(--accent) 40%, transparent)";
    return `<div class="dist-bar-wrap">
      ${isCurrent ? `<div class="dist-current-marker">${t("dist.current")}</div>` : ""}
      <div class="dist-bar" style="height:${Math.max(2, pct)}%;background:${color};" title="${b.start}-${b.end}kg: ${b.count}"></div>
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
    const avg = d.avgs[i];
    if (avg === null) return `<div class="dow-change-col"><div class="dow-change-label">${t("day." + i)}</div></div>`;
    const pct = Math.round(Math.abs(avg) / maxAbs * 50);
    const isGain = avg > 0.01;
    const isLoss = avg < -0.01;
    const color = isLoss ? "var(--ok, #10b981)" : isGain ? "var(--warn, #f59e0b)" : "var(--text)";
    const isBest = i === d.bestDay;
    const isWorst = i === d.worstDay;
    return `<div class="dow-change-col ${isBest ? "best" : ""} ${isWorst ? "worst" : ""}">
      <div class="dow-change-val" style="color:${color};">${avg > 0 ? "+" : ""}${avg}</div>
      <div class="dow-change-bar-track"><div class="dow-change-bar" style="height:${pct}%;background:${color};"></div></div>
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
      <div class="helper hint-small">${t("bmiHist.hint")}</div>
    </div>
  `;
}
function renderWeightHeatmap() {
  const hm = calcWeightHeatmap(state.records);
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
    <div class="heatmap-section">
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
  const pct = sr.next ? Math.round(sr.streak / sr.next * 100) : 100;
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
        <div class="streak-reward-progress-fill" style="width:${pct}%"></div>
      </div>
      ${sr.next ? `<div class="streak-reward-next">${t("streakReward.next").replace("{next}", sr.next).replace("{remaining}", sr.nextRemaining)}</div>` : ""}
      <div class="helper hint-small">${t("streakReward.hint")}</div>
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
        ${dowData.avgs.map((avg, i) => {
    if (avg === null) return "";
    const diff = Math.round((avg - dowData.overallAvg) * 10) / 10;
    const cls = diff < -0.1 ? "loss" : diff > 0.1 ? "gain" : "neutral";
    return `<div class="dow-avg-item">
            <span class="dow-label">${t("day." + i)}</span>
            <span class="dow-value">${avg.toFixed(1)}</span>
            <span class="dow-diff ${cls}">${diff > 0 ? "+" : ""}${diff.toFixed(1)}</span>
          </div>`;
  }).join("")}
      </div>
    </div>
  `;
}
function shareLines() {
  const goal = Number(state.settings.goalWeight);
  const heightCm = state.profile?.heightCm || 0;
  const data = calcShareText(state.records, goal, heightCm);
  if (!data) return [];
  return [
    `${t("sht.current")}: ${data.currentWt}kg`,
    `${t("sht.change")}: ${data.sign}${data.change}kg (${data.days}${t("sht.days")})`,
    data.streak > 1 ? `${state.records.at(-1).dt} ${t("sht.streak")}: ${data.streak}${t("sht.days")}` : "",
    data.bmi ? `BMI: ${data.bmi}` : "",
    data.goalPct != null ? `${t("sht.goal")}: ${data.goalPct}%` : ""
  ].filter(Boolean);
}
function renderShareProgress() {
  const lines = shareLines();
  if (!lines.length) return "";
  return `
    <div class="sht-section">
      <div class="helper">${t("sht.title")}</div>
      <div class="sht-preview">${lines.join(" | ")}</div>
      <button type="button" class="btn ghost sht-btn" data-action="copy-share">${t("sht.btn")}</button>
    </div>
  `;
}
function renderEntryCountByMonth() {
  const data = calcEntryCountByMonth(state.records);
  if (!data) return "";
  const bars = data.months.map((m) => {
    const pct = Math.round(m.count / data.maxCount * 100);
    const label = m.yearMonth.slice(5);
    return `<div class="ecm-col">
      <div class="ecm-bar-wrap"><div class="ecm-bar" style="height:${pct}%"></div></div>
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
    const pct = Math.round(f.change / barMax * 100);
    const color = f.change <= 0.3 ? "var(--accent)" : f.change <= 0.5 ? "var(--warning, orange)" : "var(--danger, #ef4444)";
    return `<div class="dfl-bar" style="height:${pct}%;background:${color}" title="${f.dt}: ${f.change}kg"></div>`;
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
  if (!goal) return "";
  const data = calcGoalCountdown(state.records, goal);
  if (!data) return "";
  if (data.reached) {
    return `<div class="gcd-section"><div class="helper">${t("gcd.title")}</div><div class="gcd-reached">${t("gcd.reached")}</div></div>`;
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
  const icons = { losing_fast: "\u{1F4C9}", losing: "\u{1F4C9}", stable: "\u2696\uFE0F", gaining: "\u{1F4C8}", gaining_fast: "\u{1F4C8}", insufficient: "\u{1F4CA}" };
  const icon = icons[data.status] || "";
  const msg = t(`trs.${data.status}`);
  const detail = data.status !== "insufficient" ? `${t("trs.in")}${data.days}${t("trs.days")}: ${data.changeKg > 0 ? "+" : ""}${data.changeKg}kg` : "";
  return `
    <div class="trs-section">
      <div class="helper">${t("trs.title")}</div>
      <div class="trs-card trs-${data.status}">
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
        ${data.isNewLow ? `<div class="pb-new">${t("pb.newlow")}</div>` : ""}
        <div class="pb-row"><span>${t("pb.low")}</span><span class="pb-val">${data.allTimeLow}kg <span class="pb-dt">(${data.lowDt})</span></span></div>
        <div class="pb-row"><span>${t("pb.high")}</span><span class="pb-val">${data.allTimeHigh}kg</span></div>
        ${!data.isNewLow ? `<div class="pb-dist">${t("pb.from")}: +${data.distFromLow}kg</div>` : ""}
      </div>
    </div>
  `;
}
function historyFilters() {
  const f = extraFilters;
  const bounds = (key, label) => `<fieldset><legend>${label}</legend><div class="date-range-fields">
    ${["Min", "Max"].map((suffix, i) => `<label>${i ? lang("\u4E0A\u9650", "Max") : lang("\u4E0B\u9650", "Min")}
    <input type="number" inputmode="decimal" step="any" data-filter="${key + suffix}" value="${escapeAttr(f[key + suffix] || "")}" ${key === "b" && f.emptyFat ? "disabled" : ""}></label>`).join("")}
    </div></fieldset>`;
  return `<details id="advanced" ${Object.keys(f).length > 1 || f.sources.length ? "open" : ""}>
    <summary>${lang("\u8A73\u7D30\u6761\u4EF6\u3068\u4E26\u3079\u66FF\u3048", "Filters and sorting")}</summary>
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
  return selectHistory(recordDateFrom || recordDateTo ? filterRecordsByDateRange(matches, recordDateFrom, recordDateTo) : matches, extraFilters);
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
  const average = filtered.length ? filtered.reduce((sum, r) => sum + r.wt, 0) / filtered.length : null;
  app.querySelector("#recordSummary").textContent = (average === null ? count : count + " \xB7 " + t("chart.avg") + " " + formatWeight(average)) + extraFilters.sources.map((k) => " \xB7 " + t("entry.source." + k)).join("");
  if (!filtered.length) {
    list.innerHTML = `<div class="empty-state">${t(state.records.length ? "records.noMatch" : "records.empty")}</div>`;
    return;
  }
  const size = showAllRecords || hasFilter ? 50 : 5;
  pageIndex = Math.min(pageIndex, Math.floor((filtered.length - 1) / size));
  const displayed = historyPage(filtered, pageIndex, size, extraFilters.sort);
  if (indexed?.rows !== state.records) indexed = indexHistory(state.records);
  const { low, high, positions } = indexed;
  list.innerHTML = displayed.map((record) => {
    const idx = positions.get(record) ?? -1;
    const prevRecord = idx > 0 ? state.records[idx - 1] : null;
    let badge = null;
    if (state.records.length >= 3 && low !== high && record.wt === low) badge = { type: "best", icon: "\u2193", label: lang("\u6700\u5C0F\u5024", "Minimum") };
    else if (state.records.length >= 3 && low !== high && record.wt === high) badge = { type: "highest", icon: "\u{1F4CD}", label: t("records.highest") };
    return renderRecord(record, prevRecord, badge);
  }).join("");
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
    calendarYear = Number(ym.slice(0, 4));
    calendarMonth = Number(ym.slice(5)) - 1;
    render();
  };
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
  app.querySelector(".calendar-grid")?.addEventListener("click", (event) => {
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
  app.querySelector('[data-action="save-profile"]')?.addEventListener("click", saveProfile);
  app.querySelector('[data-action="save-settings"]')?.addEventListener("click", saveSettings);
  app.querySelector('[data-action="save-record"]')?.addEventListener("click", saveRecordFromPicker);
  app.querySelector('[data-action="export-data"]')?.addEventListener("click", exportData);
  app.querySelector('[data-action="reset-data"]')?.addEventListener("click", resetData);
  app.querySelector('[data-action="pick-native-photo"]')?.addEventListener("click", () => pickNativePhoto(CameraSource.Photos));
  app.querySelector('[data-action="take-photo"]')?.addEventListener("click", () => pickNativePhoto(CameraSource.Camera));
  app.querySelector('[data-action="toggle-voice"]')?.addEventListener("click", toggleVoiceInput);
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
    const txt = shareLines().join("\n");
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
    if (key === "emptyFat") app.querySelectorAll('[data-filter^="b"]').forEach((el) => el.disabled = extraFilters.emptyFat);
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
    button.addEventListener("click", () => {
      const adj = parseFloat(button.dataset.quickAdj);
      quickWeight = Math.round((quickWeight + adj) * 10) / 10;
      quickWeight = Math.max(20, Math.min(300, quickWeight));
      const display = document.getElementById("quickDisplay");
      if (display) display.textContent = `${quickWeight.toFixed(1)} kg`;
      refreshWeight();
    });
  });
  app.querySelectorAll("[data-pick-weight]").forEach((button) => {
    button.addEventListener("click", () => {
      const w = parseFloat(button.dataset.pickWeight);
      weightSource = "photo";
      Object.assign(state.form, pickerValue(w));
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
    if (!commitRecords(state.records.filter((r) => r.dt !== button.dataset.deleteDate))) return;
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
  app.querySelectorAll("input, select").forEach((element) => {
    element.addEventListener("input", handleFieldInput);
    element.addEventListener("change", handleFieldInput);
  });
  const noteInput = document.getElementById("entryNote");
  const bfInput = document.getElementById("bodyFat");
  const handleEnterSave = (e) => {
    if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      saveRecordFromPicker();
    }
  };
  noteInput?.addEventListener("keydown", handleEnterSave);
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
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const goal = validateWeight(state.settings.goalWeight).weight;
  if (!goal || !previous.length || Math.abs(newWeight - goal) >= Math.abs(previous.at(-1).wt - goal)) return;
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
  app.querySelector('[data-action="quick-save"]').textContent = [t("quick.save"), date, quickWeight.toFixed(1) + "kg"].join(" \xB7 ");
  const bmi = calculateBMI(value, state.profile.heightCm);
  app.querySelector(".save-meta .helper").textContent = bmi ? t("entry.bmiReady") + " \xB7 " + formatBMI(bmi) : "";
  const diff = value - state.records.at(-1)?.wt;
  app.querySelector("#weightPreview").innerHTML = !Number.isFinite(diff) ? "" : `<div class="entry-preview">
    <span class="entry-preview-diff ${diff > 0 ? "positive" : diff < 0 ? "negative" : "zero"}">${signedWeight(diff)} ${t("entry.preview.vsLast")}</span>
    ${Math.abs(diff) >= 2 ? `<span class="entry-preview-warn">${t("entry.preview.large")}</span>` : ""}</div>`;
}
function saveRecordFromPicker() {
  const result = validateWeight(state.form.weight || `${state.form.pickerInt}.${state.form.pickerDec}`);
  if (!result.valid) return setStatus(t(result.error), "error");
  saveRecordWithWeight(result.weight, weightSource);
}
function quickSaveRecord() {
  saveRecordWithWeight(quickWeight, "quick");
}
function saveRecordWithWeight(weight, source) {
  if (activeEntryMode === "voice" && voiceTranscript && !parseVoiceWeight(voiceTranscript)) {
    setStatus(lang("kg\u5358\u4F4D\u3067\u518D\u5165\u529B\u3059\u308B\u304B\u3001\u624B\u5165\u529B\u306B\u5207\u308A\u66FF\u3048\u3066\u304F\u3060\u3055\u3044\u3002", "Retry in kilograms or switch to manual entry."), "error");
    return;
  }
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
  if (existing && !window.confirm(t("entry.replace").replace("{date}", existing.dt).replace("{weight}", existing.wt.toFixed(1)))) return;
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
  const updated = upsertRecord(state.records, record);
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
  if (navigator.vibrate) navigator.vibrate(50);
  showUndoSnackbar(`${t("entry.saved")} \xB7 ${record.wt.toFixed(1)}kg`);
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
  if (!lastUndoState) return;
  clearTimeout(undoTimer);
  const { records, profile, settings, quickWeight: oldWeight } = lastUndoState;
  if (!persist({ records, profile, settings }, ["records", ...profile ? ["profile"] : [], ...settings ? ["settings"] : []])) {
    setStatus(t("status.storageError"), "error");
    return;
  }
  state.records = records;
  applyRestored(profile, settings);
  refreshReminder();
  quickWeight = oldWeight;
  Object.assign(state.form, pickerValue(quickWeight));
  weightSource = "manual";
  lastUndoState = null;
  clearTimeout(undoTimer);
  setStatus(t("undo.done"));
}
function clearPhoto() {
  photoSession++;
  if (imagePreviewUrl.startsWith("blob:")) URL.revokeObjectURL(imagePreviewUrl);
  imagePreviewUrl = "";
  state.form.imageName = "";
  detectedWeights = [];
  if (weightSource === "photo") weightSource = "manual";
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
}
function stopCapture() {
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
    const detector = new window.TextDetector();
    for (const filter of ["none", "grayscale(1) contrast(170%)"]) {
      ctx.filter = filter;
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blocks = await detector.detect(canvas);
      const candidates = extractWeightCandidates(blocks.map((b) => b.rawValue).join(" "));
      if (candidates.length) return candidates;
    }
    return [];
  } finally {
    bitmap.close();
  }
}
async function readPhoto(url, name, blob) {
  clearPhoto();
  const current = photoSession;
  imagePreviewUrl = url;
  state.form.imageName = name;
  render();
  if (!supportsTextDetection) return;
  try {
    const candidates = await detectWeightsFromImage(blob || await (await fetch(url)).blob());
    if (current !== photoSession) return;
    detectedWeights = candidates;
    const picked = pickWeightCandidate(candidates, state.records.at(-1)?.wt);
    if (picked) {
      weightSource = "photo";
      Object.assign(state.form, pickerValue(picked));
    }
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
    recognition.lang = state.settings.language === "ja" ? "ja-JP" : "en-US";
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.onstart = () => {
      voiceActive = true;
      statusMessage = "";
      render();
    };
    recognition.onresult = (event) => {
      voiceTranscript = Array.from(event.results).map((result) => result[0]?.transcript || "").join(" ");
      const weight = parseVoiceWeight(voiceTranscript, state.records.at(-1)?.wt ?? null);
      if (weight) {
        weightSource = "voice";
        Object.assign(state.form, pickerValue(weight));
      }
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
  const language = state.settings.language === "ja" ? "ja-JP" : "en-US";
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
      voiceTranscript = matches?.find((text) => parseVoiceWeight(text, state.records.at(-1)?.wt)) || matches?.[0] || "";
      const weight = parseVoiceWeight(voiceTranscript, state.records.at(-1)?.wt);
      if (weight) {
        weightSource = "voice";
        Object.assign(state.form, pickerValue(weight));
      }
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
  const records = matchingRecords();
  if (!records.length) {
    setStatus(t("records.empty"), "error");
    return;
  }
  try {
    const rows = records.map((r) => ({
      [t("export.header.date")]: r.dt,
      [t("export.header.weight")]: r.wt,
      [t("export.header.bmi")]: r.bmi ?? "",
      [t("export.header.bodyFat")]: r.bf ?? "",
      [t("export.header.source")]: r.source ?? "manual",
      [t("export.header.note")]: r.note ?? ""
    }));
    const XLSX = await import("./excel.js");
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, t("chart.records"));
    await downloadFile(
      XLSX.write(wb, { type: "array", bookType: "xlsx" }),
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
  const records = matchingRecords();
  if (!records.length) {
    setStatus(t("records.empty"), "error");
    return;
  }
  try {
    const headers = [t("export.header.date"), t("export.header.weight"), t("export.header.bmi"), t("export.header.bodyFat"), t("export.header.source"), t("export.header.note")];
    const header = headers.map(csvEscape).join(",");
    const lines = records.map(
      (r) => [r.dt, r.wt, r.bmi ?? "", r.bf ?? "", r.source ?? "manual", r.note ?? ""].map(csvEscape).join(",")
    );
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
      dialog.querySelector(".sheet-error").textContent = error;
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
  openSheet(t("records.edit") + " \xB7 " + date, `
    <label>${t("entry.weight")}<input name="wt" inputmode="decimal" required value="${record.wt}"></label>
    <label>${t("bodyFat.label")}<input name="bf" inputmode="decimal" value="${escapeAttr(record.bf ?? "")}"></label>
    <label>${t("entry.note")}<textarea name="note" maxlength="100" rows="3">${escapeAttr(record.note)}</textarea></label>
  `, t("records.update"), (fields) => {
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
    if (record.wt === updated.wt) updated.bmi = record.bmi;
    else if (record.bmi && !updated.bmi && !window.confirm(lang("\u8EAB\u9577\u304C\u306A\u3044\u306E\u3067BMI\u3092\u518D\u8A08\u7B97\u3067\u304D\u307E\u305B\u3093\u3002\u7A7A\u6B04\u3067\u4FDD\u5B58\u3057\u307E\u3059\u304B\uFF1F", "Height missing. Save without BMI?"))) return t("profile.height");
    updated.createdAt = record.createdAt;
    updated.editedAt = (/* @__PURE__ */ new Date()).toISOString();
    if (!commitRecords(upsertRecord(state.records, updated))) return t("status.storageError");
    const visible = matchingRecords().some((r) => r.dt === date);
    showUndoSnackbar(t("records.updated") + (visible ? "" : lang(" \xB7 \u7D5E\u308A\u8FBC\u307F\u5BFE\u8C61\u5916\u3067\u3059\u3002\u6761\u4EF6\u3092\u89E3\u9664\u3059\u308B\u3068\u8868\u793A\u3055\u308C\u307E\u3059\u3002", " \xB7 Outside current filters. Clear filters to show.")));
  });
}
function previewImport(rows, errors = [], profile, settings) {
  const validated = profile && typeof profile === "object" && !Array.isArray(profile) ? validateProfile(profile) : null;
  const restored = validated?.valid ? { ...validated.profile, heightCm: validated.profile.heightCm ?? "", age: validated.profile.age ?? "" } : null;
  const original = state.records;
  const session = importSession;
  const plan = planImport(state.records, rows, todayLocal(), errors.length, restored?.heightCm || state.profile.heightCm);
  const options = {};
  if (settings && typeof settings === "object") {
    if (settings.goalWeight === null || validateWeight(settings.goalWeight).valid) options.goalWeight = validateWeight(settings.goalWeight).weight ?? null;
    if (THEME_LIST.some((item) => item.id === settings.theme)) options.theme = settings.theme;
    if (["ja", "en"].includes(settings.language)) options.language = settings.language;
    if (["compact", "detailed"].includes(settings.chartStyle)) options.chartStyle = settings.chartStyle;
  }
  const labels = { goalWeight: t("goal.title"), theme: t("settings.theme"), language: t("settings.language"), chartStyle: t("settings.chartStyle") };
  const choice = (key, label) => `<label class="replace-option"><input type="checkbox" name="${key}">${escapeAttr(label)}</label>`;
  const warning = [
    ...errors.slice(0, 5).map((error) => error.split(' "')[0]),
    ...[...plan.reasons].map(([key, r]) => lang("\u884C ", "Row ") + r.first + " \xB7 " + key + " (" + r.count + ")")
  ].join(" \xB7 ");
  const profileFields = restored ? Object.keys(restored).filter((key) => profile[key] != null && profile[key] !== "") : [];
  const profileLabels = { name: t("profile.name"), heightCm: t("profile.height"), age: t("profile.age"), gender: t("profile.gender") };
  const repeated = [...plan.variants].filter(([, list]) => list.length > 1);
  if (!plan.added && !plan.duplicates && !restored && !Object.keys(options).length)
    return setStatus(t("import.empty") + " " + warning, "error");
  const summary = t("import.preview").replace("{new}", plan.added).replace("{same}", plan.duplicates).replace("{skip}", plan.skipped);
  openSheet(t("import.button"), `
    <p>${summary}</p>
    ${plan.skipped ? `<p class="helper">${t("import.skipped")} ${escapeAttr(warning)}</p>` : ""}
    ${plan.bmiWarnings.length ? `<p>${lang("BMI\u4E0D\u6574\u5408\u306E\u305F\u3081\u7A7A\u6B04\u306B\u3057\u307E\u3059", "Inconsistent BMI will be omitted")} (${plan.bmiWarnings.length}) ${plan.bmiWarnings.slice(0, 5).join(", ")}</p>` : ""}
    ${plan.longNotes.size ? `<p>${lang("\u30E1\u30E2\u306F100\u6587\u5B57\u307E\u3067\u3067\u3059\u3002\u4E2D\u6B62\u3057\u3066\u30D5\u30A1\u30A4\u30EB\u3092\u4FEE\u6B63\u3067\u304D\u307E\u3059\u3002", "Notes over 100 characters will be shortened. Cancel to edit the file.")} ${[...plan.longNotes].slice(0, 6).join(", ")} (${plan.longNotes.size})</p>` : ""}
    ${plan.skipped ? `<p>${lang("\u7121\u52B9\u884C", "Invalid")} ${plan.skipped - plan.repeated} \xB7 ${lang("\u30D5\u30A1\u30A4\u30EB\u5185\u91CD\u8907", "Repeated rows")} ${plan.repeated}</p>` : ""}
    ${repeated.map(([date, list]) => `<details><summary>${date} \xB7 ${lang("\u63A1\u7528\u3059\u308B\u8A18\u9332", "Choose entry")}</summary>
      ${list.map((r, i) => `<label class="replace-option"><input type="radio" name="${date}" value="${i}" ${i === list.length - 1 ? "checked" : ""}>${r.wt}kg \xB7 ${r.bf ?? "\u2014"}% ${escapeAttr(r.note)}</label>`).join("")}</details>`).join("")}
    ${plan.duplicates ? choice("replace", t("import.replace")) + `<label class="replace-option"><input type="checkbox" name="preserve" checked>${lang("\u30D5\u30A1\u30A4\u30EB\u306B\u306A\u3044\u9805\u76EE\u306F\u7AEF\u672B\u306E\u5024\u3092\u6B8B\u3059", "Keep existing values for omitted fields")}</label>` : ""}
    ${restored ? choice("profile", lang("\u30D7\u30ED\u30D5\u30A3\u30FC\u30EB\u3092\u5FA9\u5143 ", "Restore profile ") + [restored.name, restored.heightCm && restored.heightCm + "cm", restored.age].filter(Boolean).join(" \xB7 ")) : ""}
    ${profileFields.length ? `<details><summary>${lang("\u500B\u5225\u306B\u5FA9\u5143\uFF08\u4E0A\u306E\u4E00\u62EC\u9078\u629E\u3092\u5916\u3059\uFF09", "Restore individual fields (leave full restore off)")}</summary>
      ${profileFields.map((key) => choice("field-" + key, profileLabels[key] + " \u2192 " + restored[key])).join("")}</details>` : ""}
    ${Object.keys(options).map((key) => choice(key, labels[key] + " \u2192 " + (options[key] ?? "\u2014"))).join("")}
    ${settings ? `<p class="helper">${lang("\u901A\u77E5\u8A2D\u5B9A\u306F\u5909\u66F4\u3057\u307E\u305B\u3093\u3002", "Notification settings stay unchanged.")}</p>` : ""}
  `, t("import.button"), (fields) => {
    if (session !== importSession || original !== state.records) return lang("\u5C65\u6B74\u304C\u5909\u308F\u308A\u307E\u3057\u305F\u3002\u518D\u5EA6\u8AAD\u307F\u8FBC\u3093\u3067\u304F\u3060\u3055\u3044\u3002", "History changed. Please import again.");
    const replace = fields.has("replace");
    const count = plan.added + (replace ? plan.duplicates : 0);
    const selected = Object.entries(options).filter(([key]) => fields.has(key));
    const next = selected.length ? { ...state.settings, ...Object.fromEntries(selected) } : null;
    const parts = profileFields.filter((key) => fields.has("field-" + key));
    const chosen = fields.has("profile") ? restored : parts.length ? { ...state.profile, ...Object.fromEntries(parts.map((k) => [k, restored[k]])) } : null;
    const selections = new Map(repeated.map(([date]) => [date, Number(fields.get(date))]));
    if (!count && !chosen && !next) return t("import.empty");
    if (!commitRecords(plan.merge(replace, selections, fields.has("preserve")), chosen, next)) return t("status.storageError");
    recordDateFrom = recordDateTo = recordSearchQuery = "";
    extraFilters = { sources: [] };
    pageIndex = 0;
    showUndoSnackbar(count ? t("import.csv.success").replace("{count}", count) : t("settings.saved"));
  });
}
async function readImport(event, csv) {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  const current = ++importSession;
  if (file.size > 1024 * 1024 && !window.confirm(lang("\u5927\u304D\u306A\u30D5\u30A1\u30A4\u30EB\u3092\u8AAD\u307F\u8FBC\u307F\u307E\u3059\u304B\uFF1F", "Read large file?") + " " + Math.ceil(file.size / 1024) + " KB")) return;
  if (file.size > 16 * 1024 * 1024) return setStatus(lang("16MB\u4EE5\u4E0B\u306E\u30D5\u30A1\u30A4\u30EB\u306B\u5206\u5272\u3057\u3066\u304F\u3060\u3055\u3044\u3002", "Split the file into parts of 16 MB or less."), "error");
  try {
    const text = await file.text();
    if (current !== importSession) return;
    const data = csv ? parseCSVImport(text) : JSON.parse(text);
    if (!csv) {
      const status = inspectBackup(data);
      if (status === "unsupported") return setStatus(lang("\u672A\u5BFE\u5FDC\u306E\u30D0\u30C3\u30AF\u30A2\u30C3\u30D7\u5F62\u5F0F\u3067\u3059\u3002\u30A2\u30D7\u30EA\u306E\u66F4\u65B0\u3092\u3054\u78BA\u8A8D\u304F\u3060\u3055\u3044\u3002", "Unsupported backup version. Check for an app update."), "error");
      if (status === "invalid") return setStatus(t("import.invalid"), "error");
      if (status === "mismatch" && !window.confirm(lang("\u8A18\u9332\u4EF6\u6570\u307E\u305F\u306F\u671F\u9593\u304C\u4E00\u81F4\u3057\u307E\u305B\u3093\u3002\u30D5\u30A1\u30A4\u30EB\u306E\u4E00\u90E8\u304C\u6B20\u3051\u3066\u3044\u308B\u53EF\u80FD\u6027\u304C\u3042\u308A\u307E\u3059\u3002\u8AAD\u307F\u53D6\u3063\u305F\u4EF6\u6570\u3067\u78BA\u8A8D\u3092\u7D9A\u3051\u307E\u3059\u304B\uFF1F", "Count or date range mismatch. Some records may be missing. Continue to preview?") + " " + data.records.length)) return;
    }
    if (!csv && data?.profile && data.records === void 0) data.records = [];
    if (!Array.isArray(data?.records)) return setStatus(t("import.invalid"), "error");
    previewImport(data.records, csv ? data.errors : [], csv ? void 0 : data.profile, csv ? void 0 : data.settings);
  } catch {
    if (current === importSession) setStatus(t("import.invalid"), "error");
  }
}
async function exportText() {
  if (!state.records.length) {
    setStatus(t("records.empty"), "error");
    return;
  }
  try {
    const lines = state.records.map((r) => {
      const bmiStr = r.bmi ? ` / ${t("bmi.title")}: ${r.bmi.toFixed(1)}` : "";
      const bfStr = r.bf ? ` / ${t("bodyFat.label")}: ${Number(r.bf).toFixed(1)}%` : "";
      const noteStr = r.note ? `  [${r.note}]` : "";
      const dow = t("day." + (/* @__PURE__ */ new Date(r.dt + "T00:00:00")).getDay());
      return `${r.dt} (${dow})  ${r.wt.toFixed(1)}kg${bmiStr}${bfStr}  (${r.source})${noteStr}`;
    });
    const stats = calcStats(state.records, state.profile);
    const summaryLines = [];
    if (stats) {
      summaryLines.push("");
      summaryLines.push("=".repeat(48));
      summaryLines.push(`${t("chart.latest")}: ${stats.latestWeight.toFixed(1)}kg / ${t("chart.avg")}: ${stats.avgWeight.toFixed(1)}kg`);
      summaryLines.push(`${t("chart.min")}: ${stats.minWeight.toFixed(1)}kg / ${t("chart.max")}: ${stats.maxWeight.toFixed(1)}kg`);
      summaryLines.push(`${t("chart.change")}: ${stats.change > 0 ? "+" : ""}${stats.change.toFixed(1)}kg / ${t("summary.count")}: ${state.records.length}`);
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
  filename = filename.replace(/(\.[^.]+)$/, "-" + Date.now() + "$1");
  if (isNativePlatform && navigator.share) {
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
    image.height = canvas.height + offset;
    const ctx = image.getContext("2d");
    const dark = document.body.dataset.theme === "midnight";
    ctx.fillStyle = dark ? "#151629" : "#fff";
    ctx.fillRect(0, 0, image.width, image.height);
    ctx.drawImage(canvas, 0, offset);
    ctx.fillStyle = dark ? "#fff" : "#17213c";
    ctx.font = `${14 * scale}px system-ui`;
    const rows = chartWindow(state.records, chartPeriod, todayLocal());
    ctx.fillText(t("section.chart") + " (kg) \xB7 " + rows[0].dt + " \u2013 " + rows.at(-1).dt, 10 * scale, 22 * scale, image.width - 20 * scale);
    ctx.fillText(app.querySelector(".chart-legend")?.innerText.replace(/\s+/g, " ") || "", 10 * scale, 45 * scale, image.width - 20 * scale);
    const blob = await new Promise((resolve) => image.toBlob(resolve, "image/png"));
    if (!blob) {
      setStatus(t("share.error"), "error");
      return;
    }
    if (navigator.share && navigator.canShare) {
      const file = new File([blob], "weight-chart.png", { type: "image/png" });
      const shareData = { files: [file] };
      if (navigator.canShare(shareData)) {
        await navigator.share(shareData);
        setStatus(t("share.done"));
        return;
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `weight-chart-${todayLocal()}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1e3);
    setStatus(t("share.done"));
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
async function exportData() {
  const payload = backupPayload(state, app.querySelector("#backupMode").value);
  try {
    await downloadFile(JSON.stringify(payload, null, 2), `weight-rainbow-${todayLocal()}.json`, "application/json");
    setStatus(t("status.exported"));
  } catch (error) {
    if (error.name !== "AbortError") setStatus(t("export.error"), "error");
  }
}
async function resetData(all = false) {
  const msg = state.records.length ? `${t("confirm.reset")}

(${recordCount(state.records.length)})` : t("confirm.reset");
  if (all === true) {
    if (!window.confirm(lang("\u8A18\u9332\u3001\u30D7\u30ED\u30D5\u30A3\u30FC\u30EB\u3001\u76EE\u6A19\u3001\u901A\u77E5\u3001\u8A2D\u5B9A\u3092\u3059\u3079\u3066\u6D88\u53BB\u3057\u307E\u3059\u3002\u5143\u306B\u623B\u305B\u307E\u305B\u3093\u3002", "Erase all records, profile, goals, reminders and settings? This cannot be undone."))) return;
    if (blocked || conflict || savingReminder) return setStatus(t("status.storageError"), "error");
    try {
      stopCapture();
      if (isNativePlatform) await queueReminder(false);
      if (!persist({ records: [], profile: createDefaultProfile(), settings: createDefaultSettings() }, ["records", "profile", "settings"])) {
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
  if (!window.confirm(msg)) return;
  stopCapture();
  if (!persist({ records: [], profile: createDefaultProfile() }, ["records", "profile"])) {
    setStatus(t("status.storageError"), "error");
    return;
  }
  clearTimeout(undoTimer);
  lastUndoState = null;
  state = {
    ...loadState(),
    profile: createDefaultProfile(),
    settings: state.settings
  };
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
function drawChart(chartRecords = chartWindow(state.records, chartPeriod, todayLocal())) {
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
  const trendForecast = calcTrendForecast(chartRecords);
  const forecastWidth = trendForecast?.forecast.length > 1 ? (width - 80) * 0.24 : 0;
  if (forecastWidth) weights.push(...trendForecast.forecast.map((p) => p.weight));
  const min = Math.min(...weights) - 1;
  const max = Math.max(...weights) + 1;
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
  showLine("average", chartRecords.length >= 8);
  const toY = (weight) => height - padY - (weight - min) / range * (height - padY * 2);
  const gradient = context.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, cs.getPropertyValue("--accent").trim() || "#ff5f6d");
  gradient.addColorStop(0.5, cs.getPropertyValue("--accent-2").trim() || "#7c3aed");
  gradient.addColorStop(1, cs.getPropertyValue("--accent-3").trim() || "#0ea5e9");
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
  const bmiZones = calcBMIZoneWeights(state.profile.heightCm);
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
  context.beginPath();
  chartRecords.forEach((record, index) => {
    const x = toX(index);
    const y = toY(record.wt);
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
  context.stroke();
  const fillGradient = context.createLinearGradient(0, 0, 0, height);
  fillGradient.addColorStop(0, (cs.getPropertyValue("--accent").trim() || "#ff5f6d") + "30");
  fillGradient.addColorStop(1, "transparent");
  context.fillStyle = fillGradient;
  context.beginPath();
  chartRecords.forEach((record, index) => {
    const x = toX(index);
    const y = toY(record.wt);
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
  context.lineTo(toX(chartRecords.length - 1), height - padY);
  context.lineTo(toX(0), height - padY);
  context.closePath();
  context.fill();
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
  if (chartRecords.length >= 8) {
    const movingAvg = [];
    for (let i = 0; i < chartRecords.length; i++) {
      const windowSize = Math.min(7, i + 1);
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
    movingAvg.forEach((avg, i) => {
      if (i < 6) return;
      const x = toX(i);
      const y = toY(avg);
      if (i === 6) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.stroke();
    context.restore();
  }
  const goalWeight = validateWeight(state.settings.goalWeight).weight;
  const goalVisible = Number.isFinite(goalWeight) && goalWeight >= min && goalWeight <= max;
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
    mark.hidden = false;
    mark.style.left = canvas.offsetLeft + toX(selected) + "px";
    mark.style.top = canvas.offsetTop + toY(r.wt) + "px";
    tip.textContent = `${r.dt} \xB7 ${r.wt}kg${r.bmi ? ` \xB7 BMI ${r.bmi}` : ""}${r.bf ? ` \xB7 ${t("bodyFat.label")} ${r.bf}%` : ""}${r.note ? " \xB7 " + Array.from(r.note).slice(0, 42).join("") + (Array.from(r.note).length > 42 ? "\u2026" : "") : ""}`;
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
    const cx = (e.touches ? e.touches[0].clientX : e.clientX) - canvas.getBoundingClientRect().left;
    const cy = e.clientY - canvas.getBoundingClientRect().top;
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
  return `${weight > 0 ? "+" : ""}${weight.toFixed(1)}kg`;
}
function escapeAttr(value) {
  return String(value ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function saveGoal() {
  const raw = document.getElementById("goalWeight")?.value || "";
  const goalWeight = raw.trim() ? validateWeight(raw).weight : null;
  if (goalWeight === void 0) return setStatus(t("weight.range"), "error");
  const settings = { ...state.settings, goalWeight };
  if (!persist({ settings }, ["settings"])) return setStatus(t("status.storageError"), "error");
  state.settings = settings;
  goalDraft = goalWeight ?? "";
  setStatus(t("goal.saved"));
}
function queueReminder(enabled, time, skipRecorded, background = false) {
  const run = async () => {
    const ids = await configureReminder(LocalNotifications, enabled, time, t("app.title"), t("reminder.body"), {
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
  if (!settings.reminderEnabled || savingReminder || blocked || conflict) return;
  try {
    const granted = isNativePlatform ? (await LocalNotifications.checkPermissions()).display === "granted" : "Notification" in window && Notification.permission === "granted";
    if (state.settings !== settings || savingReminder) return;
    if (granted) {
      if (isNativePlatform) {
        await reminderQueue.catch(() => {
        });
        if (state.settings !== settings || savingReminder) return;
        await verifyReminders(LocalNotifications, true, settings.skipRecorded);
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
  if (!blocked && !conflict && !savingReminder && isNativePlatform && state.settings.reminderEnabled && state.settings.skipRecorded)
    queueReminder(true, state.settings.reminderTime, true, true).catch(() => setStatus(t("reminder.failed"), "error"));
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
  if (savingReminder) return;
  if (reminderDraft.reminderEnabled && !reminderDraft.reminderTime)
    return setStatus(lang("\u901A\u77E5\u6642\u523B\u3092\u5165\u529B\u3057\u3066\u304F\u3060\u3055\u3044\u3002", "Choose a reminder time."), "error");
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
        await queueReminder(enabled, time, skipRecorded);
      } catch (error) {
        if (error.message !== "denied") await restoreReminder();
        throw error;
      }
    } else if (enabled) {
      if (!("Notification" in window)) throw new Error("unsupported");
      const permission = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
      if (permission !== "granted") throw new Error("denied");
    }
    const settings = { ...state.settings, reminderEnabled: enabled, reminderTime: time, skipRecorded };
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
    const targetTime = state.settings.reminderTime || "21:00";
    const target = /* @__PURE__ */ new Date(todayStr + "T" + targetTime);
    const due = previous <= target && now >= target || currentTime === targetTime;
    previous = now;
    if (due && reminderNotified !== todayStr && Notification.permission === "granted") {
      reminderNotified = todayStr;
      const hasRecordToday = state.records.some((r) => r.dt === todayStr);
      if (!hasRecordToday) {
        new Notification(t("app.title"), {
          body: t("reminder.body"),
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
/*! Bundled license information:

@capacitor/core/dist/index.js:
  (*! Capacitor: https://capacitorjs.com/ - MIT License *)
*/
