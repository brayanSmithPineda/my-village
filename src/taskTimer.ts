import { t, localize } from './i18n';
import { esc, type State } from './store';
import { elapsed } from './together';
import type { Focus } from './pet';

export const maxMinutes = 180;
export const worked = (f: Focus, now = Date.now()) => (f.offset ?? 0) + elapsed(f, now);

// Preserve the segment start, paused time and construction checkpoint. A new object resets alert thresholds.
export function adjustTask(s: State, total: number, now = Date.now()) {
  const f = s.focus;
  if (!f?.taskId || !Number.isInteger(total) || total < 1 || total > maxMinutes) return false;
  const seconds = worked(f, now);
  if (seconds >= Math.min(total, f.minutes) * 60) return false;
  const task = s.tasks?.find((x) => x.id === f.taskId && !x.done);
  if (!task) return false;
  task.minutes = total;
  s.focus = { ...f, minutes: total };
  return true;
}

export function taskTimerDialog(
  host: HTMLElement,
  f: Focus,
  finish: boolean,
  linked: boolean,
  apply: (minutes?: number) => boolean,
) {
  host.onclick = host.onsubmit = host.onchange = null;
  host.innerHTML = `<div class="modal" data-task-timer><form class="sheet time-edit" role="dialog" aria-modal="true" aria-labelledby="time-title">
    <button class="close" type="button" aria-label="Close">✕</button>
    <h3 id="time-title">${finish ? 'Finish early?' : 'Adjust time'}</h3>
    <p translate="no">${esc(f.task ?? '')}</p>
    <div class="time-stats"><div><small>Time worked</small><strong data-worked></strong></div><div><small>${finish ? 'Planned' : 'Time left'}</small><strong data-left></strong></div></div>
    ${
      finish
        ? `<p>Check off this task and save only the time you worked.</p>${linked ? '<p class="muted small">Your linked habit stays unchanged until you finish a timer.</p>' : ''}`
        : `
    <label>Total minutes<input type="number" inputmode="numeric" name="total" required min="1" max="${maxMinutes}" value="${f.minutes}"></label>
    <div class="time-steps">${[5, 15, 30].map((n) => `<button type="button" class="ghost" data-extra="${n}">+${n} min</button>`).join('')}</div>
    <p class="small muted">Set the full session length, including time already worked. Up to 180 minutes.</p>`
    }
    <p class="err" role="alert"></p>
    <button class="primary wide">${finish ? 'Finish task' : 'Save time'}</button>
    <button type="button" class="ghost wide" data-cancel>Keep going</button>
    </form></div>`;
  localize(host);
  const modal = host.firstElementChild as HTMLElement;
  const form = modal.querySelector('form')!;
  const input = form.querySelector('input');
  const error = form.querySelector<HTMLElement>('[role=alert]')!;
  const stamp = (sec: number) => Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  const update = () => {
    const seconds = worked(f);
    const total = input?.valueAsNumber ?? f.minutes;
    const valid = Number.isInteger(total) && total <= maxMinutes && total * 60 > seconds;
    form.querySelector('[data-worked]')!.textContent = stamp(seconds);
    form.querySelector('[data-left]')!.textContent = finish ? f.minutes + ' min' : valid ? stamp(total * 60 - seconds) : '—';
    for (const b of form.querySelectorAll<HTMLButtonElement>('[data-extra]'))
      b.disabled = (total || f.minutes) + Number(b.dataset.extra) > maxMinutes;
    form.querySelector<HTMLButtonElement>('.primary')!.disabled = finish ? !seconds : !valid;
    error.textContent =
      !finish && total * 60 <= seconds ? t('Choose more time than you’ve worked or use Finish early.') : '';
  };
  update();
  const timer = window.setInterval(() => {
    if (!modal.isConnected) clearInterval(timer);
    else update();
  }, 500);
  const close = () => {
    clearInterval(timer);
    modal.remove();
  };
  modal.onclick = (e) => {
    const el = e.target as HTMLElement;
    if (el === modal || el.closest('.close,[data-cancel]')) return close();
    if (input && el.dataset.extra) {
      input.value = String((input.valueAsNumber || f.minutes) + Number(el.dataset.extra));
      update();
    }
  };
  modal.onkeydown = (e) => {
    if (e.key === 'Escape') close();
  };
  form.oninput = update;
  form.onsubmit = (e) => {
    e.preventDefault();
    if (apply(input?.valueAsNumber)) close();
    else update();
  };
  form.querySelector<HTMLButtonElement>('[data-cancel]')!.focus();
}
