import { creditsGoal, ordered, progress, weekStart } from './goals';
import { dateKey, esc, type State } from './store';
import { sessionDays } from './together';
import { goalText, t } from './i18n';
import type { HudActions } from './hud';
import './focusOverview.css';

const ranges = { today: 'Today', week: 'This week', all: 'All time' };
type Range = keyof typeof ranges;
type Mode = 'goals' | 'habits';
const symbols = { academy: '🎓', castle: '🏰', stadium: '🏟️', theater: '🎭', tree: '🌳', airport: '✈️', tower: '🏙️' };

// The home screen only shows recorded sessions. Paused segments are already
// in sessions and are replaced by their combined record on the next stop.
export function focusReport(s: State, mode: Mode, range: Range, now = new Date()) {
  const end = dateKey(now),
    start = range === 'today' ? end : range === 'week' ? weekStart(now) : '';
  const included = (day: string) => day >= start && day <= end;
  const goals = ordered(s);
  const rows =
    mode === 'goals'
      ? goals.map((g) => ({
          id: g.id,
          name: g.title,
          icon: symbols[g.monument],
          seconds: 0,
          percent: progress(s, g).percent,
          detail: '',
          linked: !!(g.habits.length || g.tasks.length),
        }))
      : s.districts.map((d) => {
          const days = Object.entries(s.checkins).filter(([day, ids]) => included(day) && ids.includes(d.id)).length;
          return {
            id: d.id,
            name: goalText(d.name),
            icon: d.emoji,
            seconds: 0,
            linked: true,
            percent: undefined,
            detail: days ? '✓ ' + days + ' ' + t(days === 1 ? 'day' : 'days') : '',
          };
        });
  let total = 0,
    other = 0,
    overlap = false;
  for (const session of s.sessions) {
    let seconds = 0;
    for (const [day, time] of Object.entries(sessionDays(session))) if (included(day)) seconds += time;
    if (!seconds) continue;
    total += seconds;
    let matches = 0;
    rows.forEach((row, i) => {
      if (mode === 'goals' ? creditsGoal(goals[i], session) : !session.unlinked && session.goal === row.id) {
        row.seconds += seconds;
        matches++;
      }
    });
    if (!matches) other += seconds;
    if (matches > 1) overlap = true;
  }
  return { total, other, overlap, rows: rows.sort((a, b) => b.seconds - a.seconds) };
}

function time(n: number) {
  const h = Math.floor(n / 3600),
    m = Math.floor(n / 60) % 60;
  if (h) return h + ' h' + (m ? ' ' + m + ' min' : '');
  if (!m && n) return n + ' s';
  return m + ' min';
}

const key = 'city2027:focus-overview:';
const narrow = () => matchMedia('(max-width: 1030px), (max-height: 540px)').matches;
let mobileOpen = false;
export function mountFocusOverview(root: HTMLElement, s: State, a: Pick<HudActions, 'openLongGoal' | 'openGoal'>) {
  const box = document.createElement('aside');
  box.className = 'focus-overview';
  box.setAttribute('aria-label', t('Focus time'));
  root.append(box);
  const savedRange = localStorage.getItem(key + 'period');
  let range: Range = savedRange === 'today' || savedRange === 'all' ? savedRange : 'week';
  const saved = localStorage.getItem(key + 'mode');
  let mode: Mode = saved === 'habits' || (!saved && !ordered(s).length) ? 'habits' : 'goals';
  function draw() {
    const { rows, total, overlap, other } = focusReport(s, mode, range);
    const max = rows[0]?.seconds || 1;
    const goals = mode === 'goals';

    box.classList.toggle('goal-report', goals);
    box.classList.toggle('minimized', localStorage.getItem(key + 'collapsed') === 'yes');
    box.classList.toggle('mobile-open', mobileOpen);
    box.innerHTML = `<button class="overview-chip" data-toggle>
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="3" aria-hidden="true"><path d="M4 16V9M10 16V4M16 16v-4"/></svg>
    <b>${t(ranges[range])} · ${time(total)}</b>
    <span>${t(goals ? 'Goals' : 'Habits')}</span> ›</button>
    <div class="overview-content">
    <div class="overview-head"><h3>${t('Focus time')}</h3>
    <button data-toggle aria-label="${t('Collapse progress')}" title="${t('Collapse progress')}">−</button></div>
    <div class="overview-range"><strong>${time(total)}</strong>
    <select aria-label="${t('Time period')}">${Object.entries(ranges)
      .map(([id, name]) => `<option value="${id}" ${range === id ? 'selected' : ''}>${t(name)}</option>`)
      .join('')}</select></div>
    <div class="overview-tabs">${(['goals', 'habits'] as const)
      .map(
        (id) =>
          `<button data-mode="${id}" aria-pressed="${mode === id}">${t(id === 'goals' ? 'Goals' : 'Habits')}</button>`
      )
      .join('')}</div>
    <p>${
      goals
        ? t('Goals are outcomes. Time comes from linked habits and tasks.')
        : t('Habits are activities you repeat. Bars compare focus time.')
    }</p>
    <div class="overview-rows">${rows
      .map(
        (r, i) => `<button data-row="${i}" data-track-id="${esc(r.id)}" class="${r.seconds ? '' : 'quiet'}">
      <span class="overview-icon">${esc(r.icon)}</span><span class="overview-name">${esc(r.name)}</span><b>${time(
          r.seconds
        )}</b>
      <span class="overview-track"><i style="width:${r.percent ?? (100 * r.seconds) / max}%"></i></span>
      ${
        goals
          ? `<small>${r.percent}% ${t('overall')}${!r.linked ? ' · ' + t('No links') : ''}</small>`
          : r.detail
          ? `<small>${r.detail}</small>`
          : ''
      }</button>`
      )
      .join('')}
      ${!rows.length && goals ? `<button class="overview-add" data-goals>${t('Goals')} →</button>` : ''}
      ${
        other && rows.length
          ? `<div class="overview-other">${t(goals ? 'Outside these goals' : 'Outside these habits')}<b>${time(
              other
            )}</b></div>`
          : ''
      }
      ${overlap ? `<p>${t('Shared time counts toward each linked goal and only once in the total.')}</p>` : ''}
    </div></div>`;
  }
  box.onchange = (e) => {
    range = (e.target as HTMLSelectElement).value as Range;
    localStorage.setItem(key + 'period', range);
    draw();
    box.querySelector('select')!.focus({ preventScroll: true });
  };
  box.onclick = (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    e.stopPropagation();
    if (b.hasAttribute('data-toggle')) {
      if (narrow()) mobileOpen = !mobileOpen;
      else localStorage.setItem(key + 'collapsed', box.classList.contains('minimized') ? 'no' : 'yes');
      draw();
      return;
    }
    if (b.dataset.mode) {
      mode = b.dataset.mode as Mode;
      localStorage.setItem(key + 'mode', mode);
      draw();
      box.querySelector<HTMLButtonElement>('[aria-pressed=true]')!.focus({ preventScroll: true });
      return;
    }
    const id = b.dataset.trackId;
    mobileOpen = false;
    box.classList.remove('mobile-open');
    if (mode === 'goals') a.openLongGoal(id);
    else if (id) a.openGoal(id);
  };
  draw();
}
