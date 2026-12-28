import { esc, dateKey, type State } from './store';
import { ordered, progress, monuments, type Goal } from './goals';
import { buddy, landscape, scene } from './visionArt';
import { language, t } from './i18n';
export type Tab = 'board' | 'journey' | 'letter';
export const nextYear = () => new Date().getFullYear() + Number(new Date().getMonth() === 11);
export const yearOf = (g: Goal) => g.year ?? (Number(g.due.slice(0, 4)) || 0);
export const inYear = (s: State, y: number) => ordered(s).filter((g) => !y || yearOf(g) === y);
export const title = (y: number) => (y ? t('My') + ' ' + y : t('My goals'));
const when = (day: string) =>
  new Date(day + 'T12:00:00').toLocaleDateString(language, { year: 'numeric', month: 'short', day: 'numeric' });
const text = (v: string) => `<span translate="no">${esc(v)}</span>`;
export function years(s: State, selected: number, editor = false, letter = false) {
  const now = new Date().getFullYear();
  const options = new Set([
    selected,
    ...Array.from({ length: 9 }, (_, i) => now - 2 + i),
    ...Object.keys(s.yearLetters ?? {}).map(Number),
    ...(s.goals ?? []).map(yearOf),
  ]);
  return `<select aria-label="Year" name="year">${
    letter ? '' : `<option value="0">${editor ? 'No set year' : 'All years'}</option>`
  }${[...options]
    .filter(Boolean)
    .sort()
    .map((y) => `<option value="${y}" ${selected === y ? 'selected' : ''}>${y}</option>`)
    .join('')}</select>`;
}
const photoAttr = (key?: string) => (key ? `data-photo="${esc(key)}"` : '');
export function tile(s: State, g: Goal) {
  const p = progress(s, g).percent;
  return `<button class="dream" data-open="${esc(g.id)}" ${photoAttr(g.cover)}>
 ${landscape(g.monument)}
 <span class="badge">${g.priority ? '★ ' : ''}${t(monuments[g.monument])}</span>
 <strong translate="no">${esc(g.title)}</strong>
 <span class="meter"><progress value="${p}" max="100"></progress><b>${p === 100 ? '✓ ' : ''}${p}%</b></span></button>`;
}
function board(s: State, y: number, all: Goal[]) {
  const archived = s.goals?.filter((g) => g.archived && (!y || yearOf(g) === y)) ?? [];
  const example = (kind: string, label: string, type: Goal['monument']) =>
    `<button class="dream sample" data-example="${kind}">${landscape(type)}<strong>${label}</strong></button>`;
  return `<div class="aim-row"><button class="primary" data-do="new">＋ <span>New goal</span></button>${
    all.length
      ? '<button class="ghost" data-do="poster">↗ <span>Share board</span></button>'
      : '<small>Choose an idea to start</small>'
  }</div>
 <div class="dreams">${
   all.length
     ? all.map((g) => tile(s, g)).join('')
     : example('hours', 'Practice English for 100 hours', 'academy') +
       example('days', 'Exercise on 30 days', 'tree') +
       example('steps', 'Launch a project', 'castle') +
       example('trip', 'Plan a dream trip', 'airport')
 }</div>
 <button class="ghost" data-do="review">☀ <span>Weekly reflection</span> →</button>
 ${
   archived.length
     ? `<details><summary>Archived goals</summary><div class="dreams">${archived
         .map((g) => tile(s, g))
         .join('')}</div></details>`
     : ''
 }`;
}
function journey(s: State, all: Goal[]) {
  const events = all
    .flatMap((g) => {
      const p = progress(s, g);
      const event = (day: string, label: string, note = '', image = '') => ({ day, g, label, note, image });
      const entries = [event(g.created, 'Goal created')];
      for (const m of g.steps) if (m.done) entries.push(event(m.done, m.title, m.note, m.photo));
      let value = 0,
        stage = 0;
      for (const [day, n] of [...p.byDay].sort(([a], [b]) => a.localeCompare(b))) {
        value += n;
        const k = Math.min(4, Math.floor((4 * value) / (g.kind === 'hours' ? 3600 : 1) / p.target + 1e-9));
        if (k > stage) {
          entries.push(event(day, k === 4 ? t('Landmark complete!') : t('Landmark') + ' · ' + k * 25 + '%'));
          stage = k;
        }
      }
      return entries;
    })
    .sort((a, b) => b.day.localeCompare(a.day));
  return `<button class="ghost" data-do="review">☀ <span>Weekly reflection</span> →</button>
 ${
   events.length
     ? '<button class="primary" data-do="replay">▶ <span>Replay village</span></button>'
     : '<p>Add a goal to start your journey.</p>'
 }
 <div class="trail">${events
   .map(
     ({ day, label, g, note, image }) =>
       `<button data-open="${esc(g.id)}"><small>${when(day)} · ${text(g.title)}</small><strong>${text(
         label === 'Goal created' ? t(label) : label
       )}</strong>${note ? text(note) : ''}${image ? `<img hidden alt="" ${photoAttr(image)}>` : ''}</button>`
   )
   .join('')}</div>`;
}
function letter(s: State, y: number) {
  const item = s.yearLetters?.[y],
    day = y + '-12-31',
    ready = dateKey() >= day;
  return `<section class="paper"><div>✉</div><h2>Dear future me,</h2>
 ${
   item && (item.sealed || ready)
     ? ready
       ? `<p translate="no">${esc(item.body)}</p>`
       : '<p>Your letter is sealed.</p>'
     : ready
     ? '<p>No letter for this year.</p>'
     : `<form data-form="letter"><textarea rows="7" name="body" maxlength="4000" required placeholder="What do you hope to look back on?">${esc(
         item?.body ?? ''
       )}</textarea><div class="aim-row"><button class="ghost" value="draft">Save draft</button><button class="primary" value="seal">Seal letter</button></div></form>`
 }
 <small>${t(ready ? 'Letter date' : 'Opens on')} · ${when(day)}</small></section>
 ${ready && item?.sealed ? '<button class="ghost" data-do="replay">▶ <span>Replay village</span></button>' : ''}`;
}
export function book(s: State, y: number, tab: Tab) {
  const all = inYear(s, y);
  return `<div class="horizon" style="background-image:linear-gradient(90deg,#101736cb,transparent),url(${scene(
    'castle'
  )})">
 <div><small>${t('The life I’m building')}</small><h2>${title(y)}</h2></div><img alt="" src="${buddy(s)}"></div>
 <div class="aim-row"><div class="vision-tabs">${Object.entries({
   board: 'Vision board',
   journey: 'Journey',
   letter: 'Future me',
 })
   .map(([key, label]) => `<button data-tab="${key}" aria-pressed="${tab === key}">${label}</button>`)
   .join('')}</div>${years(s, y, false, tab === 'letter')}</div>
 ${tab === 'board' ? board(s, y, all) : tab === 'letter' ? letter(s, y) : journey(s, all)}`;
}
export function sharing(s: State, y: number) {
  return `<h2>Share board</h2><p>Pick up to six titles. Your buddy and illustrated landmarks will appear too. Photos, notes and progress stay private.</p>
 <form data-form="poster">${inYear(s, y)
   .map(
     (g) => `<label class="aim-check"><input type="checkbox" value="${esc(g.id)}" name="pick">${text(g.title)}</label>`
   )
   .join('')}<button class="primary" disabled>Preview poster</button></form>`;
}
