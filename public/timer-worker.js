// Support persistent notifications on mobile without caching game or account data.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const game = windows.find((client) => new URL(client.url).pathname === '/');
      return game ? game.focus() : self.clients.openWindow('/');
    })(),
  );
});
