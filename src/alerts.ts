import { t } from './i18n';
import type { Focus } from './pet';

const key = 'city2027:timer-alerts';
const tunes = {
  melody: [523, 659, 784, 1047, 988, 1047],
  bells: [660, 880, 1320],
  soft: [392, 494, 587],
};
type Tone = keyof typeof tunes;
const prefs = {
  tone: 'melody' as Tone,
  volume: 70,
  minute: true,
  countdown: true,
  finish: true,
  vibrate: false,
  notify: false,
};
try {
  const data = JSON.parse(localStorage.getItem(key) || '{}');
  if (Object.hasOwn(tunes, data.tone)) prefs.tone = data.tone;
  if (Number.isFinite(data.volume)) prefs.volume = Math.min(100, Math.max(0, data.volume));
  for (const k of ['minute', 'countdown', 'finish', 'vibrate', 'notify'] as const)
    if (typeof data[k] === 'boolean') prefs[k] = data[k];
} catch {
  /* Keep defaults if storage was cleared. */
}

let audio: AudioContext | undefined;
export function unlockAlerts() {
  try {
    if (!audio || audio.state === 'closed') audio = new AudioContext();
    if (audio.state !== 'running') void audio.resume().catch(() => {});
  } catch {
    /* Audio is optional. */
  }
}
function play(notes: number[], duration: number, strength: number) {
  const ac = audio;
  if (!ac || !prefs.volume) return;
  const start = ac.currentTime;
  notes.forEach((hz, i) => {
    const osc = ac.createOscillator(),
      gain = ac.createGain(),
      at = start + i * 0.175;
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime((strength * prefs.volume) / 100, at + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(gain).connect(ac.destination);
    osc.start(at);
    osc.stop(at + duration + 0.02);
  });
}
const finishSound = () => play(tunes[prefs.tone], 0.65, 0.26);
const supported = () => typeof Notification !== 'undefined' && window.isSecureContext;
async function notify(body: string) {
  if (!prefs.notify || !supported() || Notification.permission !== 'granted') return;
  const options = { body: t(body), tag: 'village-timer', icon: '/icon.svg', silent: true };
  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration?.active) return await registration.showNotification(t('My Village'), options);
    }
    new Notification(t('My Village'), options);
  } catch {
    /* OS permissions may change during a session. */
  }
}

// Only cross thresholds once per running segment. Skip stale warnings after a sleeping tab wakes.
let running: Focus | null = null,
  previous = 0;
export function trackAlerts(f: Focus | null, left: number) {
  if (running !== f) {
    running = f;
    previous = left;
    return;
  }
  if (!f || left >= previous) return;
  const before = previous;
  previous = left;
  if (left <= 0) return;
  if (prefs.minute && before > 60 && left <= 60 && left > 55) {
    play([784], 0.8, 0.19);
    void notify('One minute left. You’re almost there!');
  }
  if (prefs.countdown) {
    if (before > 10 && left <= 10 && left > 7) play([587, 784], 0.24, 0.15);
    if (left <= 3) play([523], 0.14, 0.12);
  }
}
export function completeAlerts(taskNotice = false) {
  if (prefs.finish) finishSound();
  if (prefs.vibrate && navigator.vibrate) navigator.vibrate([160, 90, 240]);
  if (!taskNotice) void notify('Focus complete! Your progress is saved.');
}

export function alertSheet(host: HTMLElement) {
  const check = (k: 'minute' | 'countdown' | 'finish' | 'notify' | 'vibrate', label: string) =>
    `<label class="alert-toggle">${t(label)}<input type="checkbox" name="${k}" ${prefs[k] ? 'checked' : ''}></label>`;
  if (!supported() || Notification.permission !== 'granted') prefs.notify = false;
  host.innerHTML = `<div class="modal"><section class="sheet timer-alerts" role="dialog" aria-labelledby="alert-heading">
 <button class="close" aria-label="${t('Close')}">✕</button>
 <h3 id="alert-heading">${t('Timer alerts')}</h3>
 <p class="muted small">${t('Separate from village sounds.')}</p>
 ${check('minute', 'Bell with 1 minute left')}
 ${check('countdown', 'Countdown at 10, 3, 2 and 1 seconds')}
 ${check('finish', 'Completion sound')}
 <div class="alert-tone"><select name="tone" aria-label="${t('Completion sound')}">${Object.entries({
   melody: 'Celebration',
   bells: 'Bells',
   soft: 'Soft chime',
 })
   .map(([id, name]) => `<option value="${id}" ${prefs.tone === id ? 'selected' : ''}>${t(name)}</option>`)
   .join('')}</select><button class="ghost" data-preview>▶ ${t('Preview')}</button></div>
 <label class="alert-level">${t('Volume')}<input name="volume" type="range" min="0" max="100" value="${prefs.volume}"><output>${prefs.volume}%</output></label>
 ${'vibrate' in navigator ? check('vibrate', 'Vibrate when finished') : ''}
 ${supported() ? check('notify', 'Browser notifications') : ''}
 <p class="muted small" role="status">${t('Keep this tab open. A locked screen or sleeping browser can delay alerts.')}</p>
 <button class="primary wide" data-dismiss>${t('Done')}</button></section></div>`;
  const modal = host.querySelector<HTMLElement>('.modal')!;
  const status = modal.querySelector<HTMLElement>('[role=status]')!;
  function save() {
    localStorage.setItem(key, JSON.stringify(prefs));
  }
  modal.onclick = (e) => {
    const el = e.target as HTMLElement;
    if (el === modal || el.closest('.close,[data-dismiss]')) {
      modal.remove();
      return;
    }
    if (el.closest('[data-preview]')) {
      unlockAlerts();
      finishSound();
      if (!prefs.volume) status.textContent = t('Raise the volume to hear the preview.');
    }
  };
  modal.oninput = async (e) => {
    const el = e.target as HTMLInputElement;
    switch (el.name) {
      case 'tone':
        if (Object.hasOwn(tunes, el.value)) prefs.tone = el.value as Tone;
        break;
      case 'volume':
        prefs.volume = Number(el.value);
        modal.querySelector('output')!.textContent = el.value + '%';
        break;
      case 'notify':
        prefs.notify = false;
        if (el.checked) {
          el.disabled = true;
          try {
            if ((await Notification.requestPermission()) === 'granted') {
              if ('serviceWorker' in navigator) await navigator.serviceWorker.register('/timer-worker.js');
              prefs.notify = true;
              status.textContent = t('Notifications enabled.');
            } else status.textContent = t('Allow notifications in your browser settings.');
          } catch {
            status.textContent = t('Notifications unavailable on this device.');
          }
          el.checked = prefs.notify;
          el.disabled = false;
        }
        break;
      case 'minute':
      case 'countdown':
      case 'finish':
      case 'vibrate':
        prefs[el.name] = el.checked;
        break;
    }
    save();
  };
}
