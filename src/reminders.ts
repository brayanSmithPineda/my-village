import { dateKey, load, type State } from './store';
import { agenda, type Task } from './tasks';
import { elapsed } from './together';
import { t } from './i18n';

const key = 'city2027:task-reminders';
const defaults = { enabled: false, pending: true, time: '09:00', repeat: false, progress: true, titles: false };
export type Settings = typeof defaults;
function settings(): Settings {
  try {
    const p = JSON.parse(localStorage.getItem(key) || '{}');
    const result = { ...defaults };
    for (const k of ['enabled', 'pending', 'repeat', 'progress', 'titles'] as const)
      if (typeof p[k] === 'boolean') result[k] = p[k];
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(p.time)) result.time = p.time;
    return result;
  } catch {
    return { ...defaults };
  }
}

const supported = () => typeof Notification !== 'undefined' && window.isSecureContext;
const granted = () => supported() && Notification.permission === 'granted';
type Notice = { kind: 'pending' | 'active' | 'complete' | 'test'; id: string; body: string };
const withTitle = (task: Task, p: Settings, body: string) => (p.titles ? task.title + ' · ' + body : body);

// No task text in the deduplication keys or in the worker's click payload.
export function reminder(s: State, p: Settings, now: Date): Notice | undefined {
  if (!s.onboarded || !p.enabled) return;
  const f = s.focus;
  if (f) {
    const task = s.tasks?.find((x) => x.id === f.taskId && !x.done);
    if (!p.progress || !task) return;
    const worked = elapsed(f, now.getTime()) + (f.offset ?? 0);
    const halfway = f.minutes * 30;
    if (worked < halfway || worked >= halfway + 60 || f.minutes * 60 - worked <= 90) return;
    const left = Math.ceil((f.minutes * 60 - worked) / 60);
    return {
      kind: 'active',
      id: task.id,
      body: withTitle(task, p, t('Halfway through your timer. {n} min left.').replace('{n}', String(left))),
    };
  }
  if (!p.pending) return;
  const [h, m] = p.time.split(':').map(Number);
  const start = h * 60 + m,
    minute = now.getHours() * 60 + now.getMinutes();
  if (minute < start) return;
  const slot = p.repeat ? Math.floor((minute - start) / 240) : 0;
  const scheduled = start + slot * 240;
  // Catch up once on a late open or wake, without replaying missed slots.
  // Explicit evening reminders still get their original one-hour window.
  if (minute >= 1200 && (slot > 0 || minute - start >= 60)) return;
  const day = dateKey(now);
  const { pending, overdue } = agenda(s, day);
  const tasks = [...overdue, ...pending];
  if (!tasks.length) return;
  const paused = s.sessions
    .slice()
    .reverse()
    .find((x) => x.pausedMinutes && tasks.some((task) => task.id === x.taskId));
  const task = tasks.find((x) => x.id === paused?.taskId) ?? tasks[0];
  const count =
    tasks.length === 1 ? t('One task is pending.') : t('{n} tasks are pending.').replace('{n}', String(tasks.length));
  const prompt = paused ? t('Ready to resume?') : t('Open Today to get started.');
  return { kind: 'pending', id: day + '-' + scheduled, body: withTitle(task, p, count + ' ' + prompt) };
}

async function show(n: Notice) {
  const options = {
    body: n.body,
    icon: '/icon.svg',
    tag: 'village-task-' + (n.kind === 'active' || n.kind === 'complete' ? 'session' : n.kind),
    data: { page: 'tasks' },
    renotify: true,
  };
  const reg = await navigator.serviceWorker?.getRegistration().catch(() => undefined);
  if (reg?.active) {
    try {
      await reg.showNotification(t('My Village'), options);
      return;
    } catch {
      // An updating worker can briefly be unavailable. Try the desktop API.
    }
  }
  const banner = new Notification(t('My Village'), options);
  banner.onclick = () => {
    banner.close();
    window.focus();
    openToday?.();
  };
}

// Read and claim in a single transaction. Two tabs can wake at the same time
// before either sees the other's localStorage changes.
function claim(n: Notice, release = false): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(key, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('sent');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result,
        tx = db.transaction('sent', 'readwrite');
      const store = tx.objectStore('sent'),
        read = store.get(n.kind);
      let claimed = false;
      read.onsuccess = () => {
        if (release) {
          if (read.result === n.id) store.delete(n.kind);
        } else if (read.result !== n.id) {
          store.put(n.id, n.kind);
          claimed = true;
        }
      };
      tx.oncomplete = () => resolve(claimed);
      tx.onabort = () => reject(tx.error);
      db.close();
    };
  });
}

async function deliver(next: (p: Settings) => Notice | undefined) {
  if (!granted()) return;
  const p = settings();
  if (!p.enabled) return;
  const n = next(p);
  if (!n) return;
  const k = key + ':' + n.kind;
  if (localStorage.getItem(k) === n.id) return;
  if (!(await claim(n).catch(() => true))) return;
  localStorage.setItem(k, n.id);
  try {
    await show(n);
  } catch {
    localStorage.removeItem(k);
    await claim(n, true).catch(() => {});
  }
}

export function taskFinished(task: Task) {
  const prefs = settings();
  if (!prefs.enabled || !prefs.progress || !granted()) return false;
  void deliver((p) =>
    p.progress
      ? { kind: 'complete', id: task.id, body: withTitle(task, p, t('Task complete! Your progress is saved.')) }
      : undefined
  );
  return true;
}

let openToday: (() => void) | undefined;
export function startReminders(open: () => void) {
  openToday = open;
  navigator.serviceWorker?.addEventListener('message', (e) => {
    if (e.data?.page === 'tasks') open();
  });
  const url = new URL(location.href);
  if (url.searchParams.get('open') === 'tasks') {
    url.searchParams.delete('open');
    history.replaceState(null, '', url);
    open();
  }
  const check = () => {
    if (!granted() || !settings().enabled) return;
    void deliver((p) => reminder(load(), p, new Date()));
  };
  setInterval(check, 15000);
  document.addEventListener('visibilitychange', check);
  check();
}

export function reminderSheet(host: HTMLElement) {
  const p = settings();
  p.enabled = p.enabled && granted();
  const prompt = () =>
    t(
      'Permission needed. Turn on task notifications, then choose Allow. In Chrome, check the site controls beside the address if no prompt appears.'
    );
  const check = (name: keyof Settings, label: string) =>
    `<label class="alert-toggle">${t(label)}<input name="${name}" type="checkbox" ${p[name] ? 'checked' : ''}></label>`;
  host.innerHTML = `<div class="modal"><section class="sheet timer-alerts reminders" role="dialog" aria-labelledby="task-notices">
 <button class="close" aria-label="${t('Close')}">✕</button>
 <h3 id="task-notices">${t('Task reminders')}</h3>
 <p class="muted small">${t('Get notifications on this device, even while you work in another app.')}</p>
 ${check('enabled', 'Allow task notifications')}
 <p class="small" data-permission aria-live="polite"></p>
 <button class="ghost" data-recheck hidden>${t('Check again')}</button>
 <div data-options>
 ${check('pending', 'Pending and overdue tasks')}
 <div data-schedule>
 <label class="alert-toggle">${t('Daily reminder')}<input type="time" name="time" required value="${p.time}"></label>
 ${check('repeat', 'Repeat every 4 hours until 8 PM')}
 </div>
 ${check('progress', 'Halfway and when the task timer ends')}
 ${check('titles', 'Show task names in notifications')}
 <p class="muted small">${t('Names may be visible on your lock screen.')}</p>
 </div>
 <p class="muted small">${t('Keep this tab open. A locked screen or sleeping browser can delay alerts.')}</p>
 <p role="status" class="small"></p>
 <div class="actions"><button class="ghost" data-test-reminder>${t(
   'Test notification'
 )}</button><button class="primary" data-dismiss>${t('Done')}</button></div>
 </section></div>`;
  const modal = host.querySelector<HTMLElement>('.modal')!;
  const status = modal.querySelector<HTMLElement>('[role=status]')!;
  const test = modal.querySelector<HTMLButtonElement>('[data-test-reminder]')!;
  const enable = modal.querySelector<HTMLInputElement>('[name=enabled]')!;
  const retry = modal.querySelector<HTMLButtonElement>('[data-recheck]')!;
  const hint = modal.querySelector<HTMLElement>('[data-permission]')!;
  const blocked = () =>
    t(
      'Your browser blocked notifications. In Chrome, click the site controls beside the address, open Site settings and set Notifications to Allow. Then check again.'
    );
  const unavailable = () => t('Notifications unavailable on this device.');
  let request = 0;
  let waiting = false;
  function sync() {
    const denied = supported() && Notification.permission === 'denied';
    if (!granted()) p.enabled = false;
    const hideControl = denied || !supported();
    enable.closest('label')!.hidden = hideControl;
    retry.hidden = !denied;
    modal.querySelector<HTMLElement>('[data-options]')!.hidden = !p.enabled;
    modal.querySelector<HTMLElement>('[data-schedule]')!.hidden = !p.pending;
    test.disabled = !p.enabled;
    enable.checked = waiting || p.enabled;
    hint.textContent = !supported()
      ? unavailable()
      : denied
      ? blocked()
      : waiting
      ? t('Waiting for permission. Choose Allow beside the address bar or uncheck to cancel.')
      : !granted()
      ? prompt()
      : p.enabled
      ? t('Browser permission granted. Use Test notification to check for a banner.')
      : t('Browser permission granted. Task reminders are off.');
  }
  sync();
  retry.onclick = () => {
    sync();
    status.textContent = retry.hidden
      ? ''
      : t('Still blocked. Check the permission for this site in this browser profile.');
    if (retry.hidden) enable.focus();
  };
  modal.onclick = async (e) => {
    const el = e.target as HTMLElement;
    if (el === modal || el.closest('.close,[data-dismiss]')) {
      request++;
      modal.remove();
      return;
    }
    if (el === test) {
      try {
        if (!granted()) {
          sync();
          return;
        }
        await show({ kind: 'test', id: 'test', body: t('Reminders are on. Click to see your tasks.') });
        status.textContent = t(
          'Test sent. No banner? Check your browser in Mac System Settings → Notifications and check Focus mode.'
        );
      } catch {
        status.textContent = unavailable();
      }
    }
  };
  modal.onchange = async (e) => {
    const input = e.target as HTMLInputElement;
    const name = input.name;
    status.textContent = '';
    if (name === 'enabled') {
      const current = ++request;
      p.enabled = false;
      waiting = input.checked;
      if (waiting) {
        sync();
        try {
          const allowed = granted() || (await Notification.requestPermission()) === 'granted';
          if (current !== request || !modal.isConnected) return;
          if (allowed) {
            p.enabled = true;
            // Worker activation must never lock the control. Desktop notifications
            // can use the fallback while registration finishes.
            navigator.serviceWorker?.register('/timer-worker.js').catch(() => {});
          }
        } catch {
          if (current !== request) return;
          status.textContent = unavailable();
        }
        waiting = false;
      }
    } else if (name === 'time') {
      if (input.validity.valid && input.value) p.time = input.value;
      else input.value = p.time;
    } else if (name === 'pending' || name === 'repeat' || name === 'progress' || name === 'titles')
      p[name] = input.checked;
    sync();
    localStorage.setItem(key, JSON.stringify(p));
  };
}
