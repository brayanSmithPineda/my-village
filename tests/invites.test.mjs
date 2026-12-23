import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
});
after(() => vite.close());
const { invitation, shareOptions } = await vite.ssrLoadModule('/src/invites.ts');
const code = 'B32A953FF001';
test('public invitation links contain only the friend code', () => {
  const payload = invitation(code, 'https://village.example/app/?join=another&email=test#auth');
  assert.equal(payload.url, 'https://village.example/app/?friend=' + code);
  assert.ok(payload.message.includes(payload.url));
  const html = shareOptions(payload);
  assert.ok(!html.includes('email=test'));
  assert.ok(html.includes('facebook.com/sharer/sharer.php?u=' + encodeURIComponent(payload.url)));
});
test('local invites never send a loopback address', () => {
  for (const origin of ['https://localhost:5174', 'http://127.0.0.1:5174', 'https://[::1]']) {
    const invite = invitation(code, origin);
    assert.equal(invite.url, '');
    assert.ok(invite.message.includes(code));
    assert.ok(!shareOptions(invite).includes(origin));
  }
});
