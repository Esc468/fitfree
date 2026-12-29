/* ============================================================
   自在练 FitFree · Service Worker
   应用外壳预缓存：导航请求 network-first，静态资源 stale-while-revalidate
   全部使用相对路径，可部署在任意子路径下（例如 https://host/app/）
   ============================================================ */
'use strict';

/* 改动资源后把版本号 +1，旧缓存会在 activate 时被清掉 */
const CACHE = 'fitfree-shell-v12';
/* 应用版本号：与 version.json 的 version、js/app.js 的 APP_VERSION 保持一致 */
const VERSION = '2.6.0';

/* 预缓存清单（相对 sw.js 所在目录解析） */
const ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './js/data.js',
  './js/diet-data.js',
  './js/anim-data.js',
  './js/anim-detail.js',
  './js/anim.js',
  './js/music.js',
  './js/voice.js',
  './js/cloud.js',
  './js/app.js',
  './manifest.webmanifest',
  './version.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon-180.png'
];

/* 离线且没有缓存时的兜底响应，避免页面显示浏览器默认的错误页 */
function offlineResponse() {
  return new Response('当前处于离线状态，且该资源尚未缓存。', {
    status: 503,
    statusText: 'Offline',
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
}

/* 取缓存里的应用外壳；没有缓存时返回 fallback（或离线兜底文案） */
function cachedShell(fallback) {
  return caches.match('./index.html').then(function (hit) {
    if (hit) return hit;
    return caches.match('./').then(function (root) {
      return root || fallback || offlineResponse();
    });
  });
}

/* ---------------- install：预缓存外壳（不自动接管，等待页面发「一键更新」指令） ----------------
   新版本装好后进入 waiting 状态：
   · 页面检测到有新版本 → 顶部浮条 / 「我的 · 版本与热更新」→ 用户点「立即更新」（或切后台自动更新）
   · 页面发来 { type: 'SKIP_WAITING' } → 立即 skipWaiting → activate 清旧缓存 → controllerchange → 页面自动刷新
   首次安装（页面还没有 SW 在管）时会自然激活，不受影响。 */
self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      /* 逐个用 cache: 'reload' 拉取：强制绕过浏览器 HTTP 缓存去源站取最新副本。
         否则刚部署的新资源可能被 HTTP 缓存里的旧副本顶替，热更新后会出现「新外壳 + 旧代码」。 */
      return Promise.all(ASSETS.map(function (url) {
        return fetch(new Request(url, { cache: 'reload' })).then(function (res) {
          if (!res || !res.ok) throw new Error('precache failed: ' + url + ' ' + (res && res.status));
          return cache.put(url, res);
        });
      }));
    })
  );
});

/* ---------------- message：页面 → SW 的热更新指令 ---------------- */
self.addEventListener('message', function (event) {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (data.type === 'GET_VERSION') {
    const reply = { cache: CACHE, version: typeof VERSION === 'string' ? VERSION : '' };
    if (event.ports && event.ports[0]) event.ports[0].postMessage(reply);
    else if (event.source && event.source.postMessage) event.source.postMessage(reply);
  }
});

/* ---------------- notificationclick：点了「新版本」系统推送 / 通知上的「立即更新」按钮 → 回到应用并一键更新 ---------------- */
/* 通知里带的打开地址：只接受同源地址（保留 sharecode 等查询参数与 hash），否则回退到应用首页 */
function notifyTarget(data) {
  try {
    const raw = data && data.url ? String(data.url) : '';
    if (raw) {
      const u = new URL(raw, self.registration.scope);
      if (u.origin === self.location.origin) return u.href;
    }
  } catch (err) { /* 非法地址回退 */ }
  return new URL('./', self.registration.scope).href;
}

/* 带时间戳的地址：绕过浏览器 / HTTP 缓存，确保打开的是刚部署的新外壳（页面启动后会清理 _u 参数） */
function bustUrl(url) {
  try {
    const u = new URL(url);
    u.searchParams.set('_u', String(Date.now()));
    return u.href;
  } catch (err) { return url; }
}

/* 让已有窗口立即更新：
   · 给页面发 APPLY_UPDATE，并附一个 MessagePort 收回执（页面接手 / 训练中暂缓 / 已是最新都会回执）
   · 4.5 秒内没有任何回执（例如窗口里还是旧版页面，没有这段消息处理代码），则由 SW 直接带 _u 重载该窗口，
     保证「点通知 = 一定拿到新版」。若回执说明正在更新或已是最新，则不再干预。 */
function nudgeClient(client, version) {
  let ack = null;
  let ch = null;
  try {
    if (typeof MessageChannel === 'function' && typeof client.postMessage === 'function') {
      ch = new MessageChannel();
      ch.port1.onmessage = function (e) { ack = (e && e.data) || { applied: true }; };
      client.postMessage({ type: 'APPLY_UPDATE', version: version || '', from: 'notification' }, [ch.port2]);
    }
  } catch (err) {
    ch = null;
    try { client.postMessage({ type: 'APPLY_UPDATE', version: version || '', from: 'notification' }); } catch (e2) { /* ignore */ }
  }
  let focusP = null;
  try { if (typeof client.focus === 'function') focusP = client.focus(); } catch (err) { focusP = null; }
  if (!ch) return focusP || undefined;
  return new Promise(function (resolve) {
    setTimeout(function () {
      try { if (ch.port1 && ch.port1.close) ch.port1.close(); } catch (err) { /* ignore */ }
      if (ack && (ack.applied || ack.deferred || ack.latest)) { resolve(); return; }
      if (typeof client.navigate === 'function') {
        try {
          Promise.resolve(client.navigate(bustUrl(client.url))).then(resolve, resolve);
          return;
        } catch (err2) { /* ignore */ }
      }
      resolve();
    }, 4500);
  });
}

self.addEventListener('notificationclick', function (event) {
  const n = event.notification;
  const data = (n && n.data) || {};
  const action = event.action || '';
  try { if (n && typeof n.close === 'function') n.close(); } catch (err) { /* ignore */ }
  /* 通知上的「稍后提醒」：只关掉通知，不打开也不刷新（应用内浮条 / 版本卡仍会保留） */
  if (action === 'later') { event.waitUntil(Promise.resolve()); return; }
  const target = notifyTarget(data);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      const all = list || [];
      let pick = null;
      for (let i = 0; i < all.length; i++) {
        const c = all[i];
        if (!c || !c.url) continue;
        if (c.url.indexOf(self.registration.scope) !== 0) continue;
        /* 优先已激活的窗口；同作用域里优先当前可见的（用户正看着的那个） */
        if (!pick) pick = c;
        else if (pick.visibilityState !== 'visible' && c.visibilityState === 'visible') pick = c;
        if (c.visibilityState === 'visible') break;
      }
      if (pick) return nudgeClient(pick, data.version);
      /* 没有打开的窗口（例如系统回收了后台页面）：直接带 _u 打开应用，站点会走 network-first 拿到新外壳 */
      if (self.clients.openWindow) return self.clients.openWindow(bustUrl(target));
      return undefined;
    })
  );
});

/* ---------------- activate：清理旧版本缓存并接管页面 ---------------- */
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      /* 只删除本项目前缀的旧缓存，避免影响同域名下其它应用 */
      const stale = keys.filter(function (key) {
        return key !== CACHE && key.indexOf('fitfree-') === 0;
      });
      return Promise.all(stale.map(function (key) { return caches.delete(key); }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

/* ---------------- fetch：同源 GET 的缓存策略 ---------------- */
self.addEventListener('fetch', function (event) {
  const request = event.request;

  /* 非 GET（提交/表单等）不拦截 */
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch (err) {
    return; /* 非法 URL 交给浏览器自己处理 */
  }

  /* 只处理 http(s) 且同源的请求：跨域资源既不拦截也不缓存 */
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (url.origin !== self.location.origin) return;

  /* 云服务数据面（/.cloud/auth、/.cloud/database、/.cloud/storage、/.cloud/llm）一律直连、绝不缓存：
     登录会话、用户档案与训练记录都必须实时读写，缓存旧响应会导致登录态错乱或数据回退 */
  if (url.pathname.indexOf('/.cloud/') !== -1) return;

  /* 1) 导航请求（打开页面 / 刷新）：network-first，失败回退缓存的外壳 */
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(function (response) {
        if (response && response.ok) {
          /* 网络可用时顺手刷新外壳缓存，下次离线也能拿到最新外壳 */
          const copy = response.clone();
          caches.open(CACHE).then(function (cache) {
            return cache.put('./index.html', copy);
          }).catch(function () { /* 写缓存失败不影响响应 */ });
          return response;
        }
        /* 网络返回非 2xx（例如托管侧的访问凭证过期返回 403）时，不把错误页甩给用户：
           有缓存就继续用缓存里的应用外壳；完全没有缓存才原样返回 */
        return cachedShell(response);
      }).catch(function () {
        return cachedShell();
      })
    );
    return;
  }

  /* 2) 静态资源：stale-while-revalidate —— 命中缓存立即返回，同时后台更新 */
  event.respondWith(
    caches.match(request).then(function (hit) {
      const network = fetch(request).then(function (response) {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE).then(function (cache) {
            return cache.put(request, copy);
          }).catch(function () { /* 写缓存失败忽略 */ });
        }
        return response;
      });

      if (hit) {
        /* 后台更新失败（离线）无需处理，缓存里的旧版本已经返回给页面 */
        network.catch(function () {});
        return hit;
      }
      return network.catch(function () {
        return offlineResponse();
      });
    })
  );
});
