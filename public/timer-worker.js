// Support persistent notifications on mobile without caching game or account data.
self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const game = windows.find((client) => new URL(client.url).pathname === '/');
      const tasks = event.notification.data?.page === 'tasks';
      if (!game) return self.clients.openWindow(tasks ? '/?open=tasks' : '/');
      await game.focus();
      if (tasks) game.postMessage({ page: 'tasks' });
    })(),
  );
});
