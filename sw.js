// Luôn lấy bản mới từ mạng; mất mạng mới dùng bản đã lưu. Không đụng tới dữ liệu và ảnh của Supabase.
addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('.apk')) return;
  e.respondWith((async () => {
    const c = await caches.open('nha');
    try {
      const r = await fetch(e.request);
      if (r.ok) e.waitUntil(c.put(e.request, r.clone()));
      return r;
    } catch (err) { return await c.match(e.request) || Promise.reject(err); }
  })());
});
