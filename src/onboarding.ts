import { localize, t, goalText } from './i18n';
import { preserveBonuses } from './economy';
import { esc, giftYear, PALETTE, uid, dateKey, type State, type District } from './store';
import { openPetPicker } from './petpick';
import { schedules, weekdays, type Schedule } from './schedule';

function blank(i: number): District {
  return { id: uid(), color: PALETTE[i], name: '', daily: '', emoji: '⭐', vision: '', midyear: '' };
}
export function welcome(root: HTMLElement, s: State, done: () => void, onSync: () => void) {
  const options = s.districts.slice(0, 6);
  const selected = new Set<number>();
  function choose() {
    root.innerHTML = `<main class="ob"><section class="ob-inner"><p class="kicker">Your first plots</p><h1>What would you like to work on?</h1><p class="hint">Pick 1–3 goals. ${esc(s.pet!.name)} builds while you focus. You can change these later.</p><div class="choices">${options.map((d, i) => `<button data-choice="${i}" aria-pressed="${selected.has(i)}">${esc(d.emoji)} ${esc(d.name)}</button>`).join('')}</div>
 <form class="custom-goal"><input name="custom" placeholder="Or write your own goal" aria-label="Custom goal" maxlength="40" required><button class="ghost">Add</button></form>
 <div class="nav"><button class="ghost" data-back>Buddy</button><button class="primary" data-enter ${selected.size ? '' : 'disabled'}>Enter village</button></div></section></main>`;
    localize(root);
    const update = () => {
      root.querySelectorAll<HTMLButtonElement>('[data-choice]').forEach((b, i) => {
        b.disabled = selected.size >= 3 && !selected.has(i);
        b.setAttribute('aria-pressed', String(selected.has(i)));
      });
      root.querySelector<HTMLButtonElement>('[data-enter]')!.disabled = !selected.size;
      root.querySelector<HTMLButtonElement>('form button')!.disabled = selected.size >= 3;
    };
    update();
    root.querySelector('form')!.onsubmit = (e) => {
      e.preventDefault();
      const name = root.querySelector('input')!.value.trim();
      if (!name || selected.size >= 3) return;
      selected.add(options.length);
      options.push({ ...blank(options.length % 6), name });
      choose();
    };
    root.onclick = (e) => {
      const b = (e.target as Element).closest('button');
      if (!b) return;
      if (b.hasAttribute('data-choice')) {
        const i = Number(b.dataset.choice);
        if (!selected.delete(i) && selected.size < 3) selected.add(i);
        update();
      }
      if (b.hasAttribute('data-back')) pick();
      if (b.hasAttribute('data-enter') && selected.size) {
        s.districts = [...selected].map((i, j) => ({ ...options[i], color: PALETTE[j], vision: '', midyear: '' }));
        root.onclick = null;
        done();
      }
    };
  }
  function pick() {
    openPetPicker(
      root,
      null,
      (p) => {
        s.pet = p;
        choose();
      },
      onSync,
    );
  }
  pick();
}
export function editGoal(host: HTMLElement, s: State, id: string | undefined, save: () => void) {
  const existing = s.districts.find((x) => x.id === id);
  if (!existing && s.districts.length >= 6) return;
  const d = existing ?? blank(s.districts.length),
    rule = d.schedule ?? { kind: 'daily' };
  const close = () => {
    host.replaceChildren();
    host.onclick = null;
  };
  host.innerHTML = `<div class="modal"><form class="sheet achievement"><button type="button" class="close" aria-label="Cancel">✕</button><h3>${existing ? 'Edit goal' : 'Add a goal'}</h3>
 <div class="goal-fields"><label>Icon<input name="emoji" maxlength="8" value="${esc(d.emoji)}"></label><label>Goal<input required name="name" maxlength="60" pattern=".*\\S.*" value="${esc(goalText(d.name))}" placeholder="Reading"></label></div>
 <label>Small action<input name="daily" maxlength="120" value="${esc(goalText(d.daily))}" placeholder="Read five pages"></label>
 <label>Schedule<select name="kind">${Object.entries(schedules)
   .map(([k, label]) => `<option value="${k}" ${rule.kind === k ? 'selected' : ''}>${label}</option>`)
   .join('')}</select></label>
 <div data-schedule></div><button class="primary wide">Save goal</button>
 ${existing && s.districts.length > 1 ? '<details><summary>Archive goal</summary><p class="muted small">Free this plot and hide its buildings. Restore it later from Goals with your progress intact.</p><button class="ghost wide" type="button" data-archive>Archive</button></details>' : ''}</form></div>`;
  localize(host);
  host.onclick = (e) => {
    const target = e.target as Element;
    if (target.matches('.modal,.close')) close();
    if (target.matches('[data-archive]') && existing && s.districts.length > 1) {
      preserveBonuses(s);
      (s.archived ??= []).push(existing);
      s.districts = s.districts.filter((x) => x.id !== existing.id);
      close();
      save();
    }
  };
  const form = host.querySelector('form')!,
    select = form.querySelector('select')!;
  const extra = form.querySelector<HTMLElement>('[data-schedule]')!;
  function update() {
    const k = select.value,
      m = k === 'minutes';
    extra.innerHTML =
      k === 'days'
        ? `<div class="day-options">${weekdays.map((w, i) => `<label><input type="checkbox" name="day" value="${i}" ${rule.days?.includes(i) ? 'checked' : ''}>${w}</label>`).join('')}</div><p role="alert"></p>`
        : m || k === 'weekly'
          ? `<label>${m ? 'Minutes' : 'Days'} per week<input name="target" type="number" min="1" max="${m ? 10080 : 7}" value="${rule.kind === k ? rule.target : m ? 60 : 3}" required></label><p class="muted small">Weeks start on Monday. ${m ? 'Time from shorter sessions counts too.' : ''}</p>`
          : '';
    localize(extra);
  }

  select.onchange = update;
  update();
  form.onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(form),
      kind = select.value as Schedule['kind'];
    const schedule: Schedule = { kind, since: rule.kind === kind ? rule.since : dateKey() };
    if (kind === 'days') {
      schedule.days = f.getAll('day').map(Number);
      if (!schedule.days.length) {
        extra.querySelector('p')!.textContent = t('Choose at least one day.');
        return;
      }
    }
    if (f.has('target')) schedule.target = Number(f.get('target'));
    preserveBonuses(s);
    Object.assign(d, {
      name: existing && f.get('name') === goalText(d.name) ? d.name : String(f.get('name')).trim(),
      daily: existing && f.get('daily') === goalText(d.daily) ? d.daily : String(f.get('daily')).trim(),
      emoji: String(f.get('emoji')).trim() || '⭐',
      schedule,
    });
    if (!existing) s.districts.push(d);
    close();
    save();
  };
}
export const prompts = [
  'What would you like to achieve?',
  'What would you like to do less often?',
  'How will you measure progress?',
  'What will you build first?',
  'Write to your future self',
];
export function reflect(host: HTMLElement, s: State, save: () => void, initial = 0) {
  const draft = structuredClone(s);
  function draw(i: number) {
    const key = i === 0 ? 'vision' : 'midyear';
    host.innerHTML = `<div class="modal"><form class="sheet achievement"><button type="button" class="close">✕</button><p class="kicker">Optional reflections</p><h3>${prompts[i]}</h3>
 ${i === 0 ? '<p class="muted small">Your crew can see your goal visions.</p>' : ''}<select aria-label="Reflection">${prompts.map((p, j) => `<option value="${j}" ${i === j ? 'selected' : ''}>${p}</option>`).join('')}</select>
 ${i === 1 ? draft.stops.map((t, j) => `<label>Habit<input name="stop${j}" value="${esc(t.text)}"></label><label>What it gives back<input name="gift${j}" value="${esc(t.gift)}"></label><label><input type="checkbox" name="private${j}" ${t.private ? 'checked' : ''}> Keep private</label>`).join('') + '<button type="button" class="ghost" data-add>+ Add habit</button>' : i === 3 || i === 4 ? `<label>${i === 4 ? 'Sealed until December 25, ' + giftYear() + ' when signed in' : 'Your first step'}<textarea name="text">${esc(i === 3 ? draft.firstBuild : draft.letter)}</textarea></label>` : draft.districts.map((d, j) => `<label>${esc(d.name)}<input name="field${j}" value="${esc(d[key])}"></label>`).join('')}
 <button class="primary wide">Save reflections</button></form></div>`;
    localize(host);
    const form = host.querySelector('form')!;
    function read() {
      const f = new FormData(form);
      if (i === 1)
        draft.stops.forEach((t, j) => {
          t.text = String(f.get('stop' + j));
          t.gift = String(f.get('gift' + j));
          t.private = f.has('private' + j);
        });
      else if (i === 3) draft.firstBuild = String(f.get('text'));
      else if (i === 4) draft.letter = String(f.get('text'));
      else draft.districts.forEach((d, j) => (d[key] = String(f.get('field' + j))));
    }
    const close = () => {
      host.replaceChildren();
      host.onclick = null;
    };
    form.querySelector('select')!.onchange = (e) => {
      read();
      draw(Number((e.target as HTMLSelectElement).value));
    };
    host.onclick = (e) => {
      const t = e.target as Element;
      if (t.matches('.close,.modal')) close();
      if (t.matches('[data-add]')) {
        read();
        draft.stops.push({ id: uid(), text: '', gift: '', private: true });
        draw(i);
      }
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      read();
      s.stops = draft.stops.filter((t) => t.text.trim());
      s.firstBuild = draft.firstBuild;
      s.letter = draft.letter;
      s.districts = draft.districts;
      s.reflectionSeen = Math.max(i + 1, s.reflectionSeen ?? 0);
      close();
      save();
    };
  }
  draw(initial);
}
