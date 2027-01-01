import { mountFocusOverview } from './focusOverview';
import { reminderSheet } from './reminders';
import { weekStart, monuments, progress as goalProgress } from './goals';
import { planner, showTasks, plannerHead, bindPlanner, showingTasks } from './planner';
import { agenda, type Task } from './tasks';
import { localize, language, languagePicker, bindLanguage } from './i18n';
import { town, partner, squares } from './community';
import { shareGame } from './shareGame';
import { alertSheet } from './alerts';
import { soundSheet } from './sound';
import { MAX_ROOMS } from './house/themes';
import { project, projectCard } from './workshop';
import { status } from './schedule';
import { prompts } from './onboarding';
import { giftYear } from './store';

import { buildPanel, fillThumbs, type TimerDraft, type BuildUI } from './build';
import { portrait, gardenCard } from './companion';
import { bond, dailyFocus, duration, pausedFor, secondsOf } from './together';
import { FOCUS_MINUTES } from './pet';
import { dateKey, daysUntil, esc, type District, type State } from './store';
import type { GiftBox } from './supa';

export type HudActions = {
  switchArea(page: number): void;
  persist(): void;
  plan(done?: string): void;
  work(item: Task): void;
  toggleSlip(id: string): void;
  togglePreview(): void;
  restoreGoal(id: string): void;
  openLongGoal(id?:string):void;
  editGoals(id?: string): void;
  reflect(i: number): void;
  toggleCollapsed(): void;
  openFriends(): void;
  refresh(): void;
  syncDevices(): void;
  shareWeek(since: string, stats: string, signal: AbortSignal): Promise<File> | undefined;
  sharePhoto(): Promise<HTMLCanvasElement> | undefined;
  leaveVisit(): void;
  openBuild(): void;
  clean(): void;
  openGoal(id: string, draft?: TimerDraft): void;
  petTap(): void;
  companionTab(tab: string): void;
  editPet(): void;
  endFocus(pause?: boolean): void;
  taskTimer(finish: boolean): void;
  resume(id: string): void;
  dismissRecap(): void;
  build(action: string, arg: string): void;
};

export type HudView = {
  workingGoal?:string;
  area: number;
  areas: number;
  preview: boolean;
  smog: number;
  collapsed: boolean;
  recap?: string;
  visiting: { name: string; items: number; stops: string[] } | null;
  coins: number;

  build: { ui: BuildUI; valid: boolean } | null;
  pet: {
    name: string;
    species: string;
    color: string;
    moodEmoji: string;
    moodLabel: string;
    energy: number;
    line: string;
  } | null;
  focus: { goal: District; minutes: number; left: number; verb: string } | null;
  boxes: GiftBox[]; // sealed gifts from friends
  letters: number; // sealed letters to myself (synced + local)
};

export function renderHud(root: HTMLElement, modals: HTMLElement, s: State, view: HudView, a: HudActions) {
  const today = dateKey();

  const slipped = new Set(s.slips[today] ?? []);
  const total = Object.values(s.checkins).reduce((x, y) => x + y.length, 0);
  const rows = s.districts.map((d) => status(s, d));
  const due = rows.filter((x) => x.due),
    count = due.filter((x) => x.checked).length;
  const list = agenda(s, today),
    tasks = showingTasks(s);
  const habitProgress = due.length ? count + '/' + due.length : 'Rest day';
  const taskTotal = list.total + list.overdue.length;
  const progress = tasks ? list.done.length + '/' + taskTotal : habitProgress;
  const prompt = Math.min(4, bond(s).days - 2);
  const xmas = daysUntil(giftYear(), 12, 25);
  const nice = new Date().toLocaleDateString(language, { weekday: 'long', month: 'short', day: 'numeric' });
  const sky = view.smog < 0.15 ? '✨ Tidy' : view.smog < 0.45 ? '📦 A bit messy' : '🗑️ Messy';
  const nGifts = view.boxes.length + view.letters;
  const v = view.visiting;

  const areaPicker =
    view.areas > 1
      ? `<div class="area-picker">
    <button data-area="${(view.area + view.areas - 1) % view.areas}" aria-label="Previous area">‹</button>
    <span><span>Village area</span> ${view.area + 1} / ${view.areas}</span>
    <button data-area="${(view.area + 1) % view.areas}" aria-label="Next area">›</button>
  </div>`
      : '';
  const pet = view.pet;
  const friendship = bond(s);
  const progressLine = (d: District) => {
    const seconds = dailyFocus(s, d.id).get(today) ?? 0;
    const plan = project(s, s.districts.indexOf(d));
    return [
      seconds ? duration(seconds) + ' today' : '',
      plan.seconds ? plan.name + ' ' + Math.floor(plan.seconds / (plan.minutes * 0.6)) + '%' : '',
    ]
      .filter(Boolean)
      .join(' · ');
  };
  const row = ({ d, checked, label }: (typeof rows)[number]) => {
    const paused = pausedFor(s, d.id),
      line = progressLine(d);
    return `<div class="goal-row">
    <span class="goal-status" role="img" aria-label="${checked ? 'Completed today' : 'Not completed today'}">${checked ? '✓' : esc(d.emoji)}</span>
    <button class="goal-text" data-edit="${esc(d.id)}" aria-label="Edit ${esc(d.name)}"><b>${esc(d.name)} ✎</b><small>${esc(d.daily)}</small><small><span>${label}</span>${s.districts.length > MAX_ROOMS ? ` · <span>Area</span> ${1 + Math.floor(s.districts.indexOf(d) / MAX_ROOMS)}` : ''}</small>${line ? `<small class="goal-time">${esc(line)}</small>` : ''}</button>
    ${
      paused?.pausedMinutes
        ? `<button class="resume-btn" data-resume="${esc(d.id)}">Resume<small>${clock(paused.pausedMinutes * 60 - secondsOf(paused))} left</small></button>`
        : `<button class="habit ${checked ? 'on' : ''}" data-check="${esc(d.id)}" aria-label="Focus on ${esc(d.name)}">▶</button>`
    }</div>`;
  };
  let panel: string;
  if (view.build) panel = buildPanel(s, view.build.ui, view.build.valid);
  else if (view.focus) {
    const pal = partner();
    const next = pal && squares.find((x) => x[2] * 60 > pal.seconds);
    const linked=s.goals?.find(g=>g.id===view.workingGoal);
    const pctGoal=linked?goalProgress(s,linked).percent:0;
    const f = view.focus,
      pct = Math.round((1 - f.left / (f.minutes * 60)) * 100);
    panel = `
    <div class="panel focus" style="--c:${f.goal.color}">
      <div class="focus-title"><p class="kicker">${pal ? 'With ' + esc(pal.name) : 'Focus'} · ${esc(f.goal.emoji)} ${esc(f.goal.name)}</p><button class="focus-notebook" data-notebook>Notebook</button></div>
      ${linked?`<div class="work-progress" data-work-step="${project(s,s.districts.indexOf(f.goal)).step}"><span>⚒</span><div><b translate="no">${esc(linked.title)}</b><progress max="100" value="${pctGoal}"></progress><small>${monuments[linked.monument]} · ${pctGoal}%</small></div></div>`:projectCard(s, s.districts.indexOf(f.goal))}
      ${gardenCard(s)}
      <div class="timer" id="focus-time">${clock(f.left)}</div>
      <div class="focus-bar"><i id="focus-bar" style="width:${pct}%"></i></div>
      <p class="say">${pet ? `${esc(pet.name)} is ${esc(f.verb)} with you.` : 'You got this.'} ${esc(s.focus?.task || f.goal.daily || '')}</p>
      ${s.focus?.taskId ? '<div class="task-timing"><button data-act="adjust">Adjust time</button><button data-act="finish-early">Finish early</button></div>' : ''}
      <p class="muted small">${s.focus?.taskId ? 'End session saves your time and leaves the task open.' : pal ? (next ? next[0] + ' Shared ' + next[1] + ' · ' + Math.floor(pal.seconds / 60) + ' / ' + next[2] + ' min saved' : '🏰 Shared square complete') : 'Pause to come back later. Ending saves your progress without completing the goal.'}</p>
      <div class="actions"><button class="pause-btn" data-act="pausefocus">Ⅱ Pause</button><button class="ghost" data-act="endfocus">End session</button></div>
    </div>`;
  } else if (v)
    panel = `
    <div class="panel preview">
      ${areaPicker}<p class="kicker">Visiting</p>
      <h3>${esc(v.name)}'s village</h3>
      <p class="muted">${v.items} landmarks built. ${v.stops.length ? `Stopping: ${v.stops.map(esc).join(', ')}.` : ''}</p>
      <button class="ghost" data-act="friends">Help & friends</button>
      <button class="primary" data-act="home">Back to my village</button>
    </div>`;
  else if (view.preview)
    panel = `
    <div class="panel preview">
      <p class="kicker">Dream village</p>
      <h3>A glimpse of the full island</h3>
      <p class="muted">Focus to build. Finish timers to explore new places. Spend coins on decorations and colors.</p>
      <button class="primary" data-act="preview">Back to today</button>
    </div>`;
  else if (view.collapsed) {
    const saved = [...s.sessions]
      .reverse()
      .find((x) => s.districts.some((d) => d.id === x.goal) && (view.recap ? x.goal === view.recap : x.pausedMinutes));
    const goal = saved && s.districts.find((d) => d.id === saved.goal);
    const summary =
      saved && goal
        ? `<div class="saved-focus" role="status"><div>
      <b>${esc(goal.emoji)} ${esc(goal.name)} · ${saved.pausedMinutes ? 'Paused' : 'Progress saved'}</b>
      ${saved.task ? `<span translate="no">${esc(saved.task)}</span>` : ''}
      ${
        saved.pausedMinutes
          ? `<small>${duration(secondsOf(saved))} of ${saved.pausedMinutes} min</small>
      <progress max="${saved.pausedMinutes * 60}" value="${secondsOf(saved)}"></progress>`
          : `<small>${duration(secondsOf(saved))} added to your garden</small><small>${esc(progressLine(goal))}</small>`
      }
      </div>${
        saved.pausedMinutes
          ? `<button class="resume-btn" data-resume="${esc(goal.id)}" data-job="${esc(saved.taskId ?? '')}">▶ Resume<small>${clock(saved.pausedMinutes * 60 - secondsOf(saved))} left</small></button>`
          : '<button class="ghost" data-act="dismissrecap">Done</button>'
      }</div>`
        : '';
    const liveInvite = town?.friends.find(
      (x) =>
        x.until && Date.parse(x.until) > Date.now() && town?.events.some((e) => e.kind === 'invite' && e.actor === x.id),
    );
    const invite = liveInvite
      ? `<button class="buddy-note" data-act="focus-invite"><b>${esc(liveInvite.name)}</b> is focusing. Join them →</button>`
      : '';
    const carry = list.overdue.length
      ? `<button class="buddy-note" data-act="carry"><b>${esc(pet?.name ?? '')}</b> <span>Ready to plan your unfinished tasks?</span> (${list.overdue.length}) →</button>`
      : '';
    const sunday = new Date().getDay()===0 && s.goals?.some(g=>!g.archived) && !s.weeklyNotes?.[weekStart()]
      ? '<button class="buddy-note" data-act="week"><b>☀</b> <span>Weekly reflection</span> →</button>' : '';
    panel = `<div class="panel dock collapsed">
    ${(localStorage.getItem('city2027:friend') || localStorage.getItem('city2027:join') ? '<button class="buddy-note" data-act="focus-invite"><b>Invitation saved</b> · Open Friends →</button>' : '') || summary || invite || carry || sunday || (pet ? `<button class="buddy-note" data-act="pet"><b>${esc(pet.name)}</b> ${esc(pet.line)}</button>` : '')}
    ${areaPicker}<div class="today-row"><button data-act="collapse"><b>Today · <span class="count">${progress}</span></b><progress max="${(tasks ? taskTotal : due.length) || 1}" value="${tasks ? list.done.length : count}"></progress></button>
    <button class="primary" data-start>▶ Focus</button></div>
    <nav><button data-act="village" aria-current="page"><i>⌂</i>Village</button><button data-act="collapse"><i>✓</i>Today</button><button data-act="goals"><i>◎</i>Goals</button><button data-act="friends" data-unread="${!!town?.unread}"><i><svg width="24" height="22" viewBox="0 0 24 22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="7" r="3.5"/><path d="M2 19v-2a7 5 0 0 1 14 0v2M16 4a3 3 0 0 1 0 6M18 13q4 1 4 6"/></svg></i>Friends</button><button data-bond="Album"><i>▧</i>Memories</button></nav></div>`;
  } else
    panel = `
    <div class="panel goals-sheet">
      <div class="route-head"><button class="grab back-btn" data-act="collapse">← Back to menu</button><button class="primary add-goal" data-act="edit">＋ <span>Add habit</span></button></div>
      <div class="panel-head"><div><p class="kicker">${esc(nice)}</p><h3>Today</h3></div><span class="count">${progress}</span></div>
      ${plannerHead(s)}
      ${
        tasks
          ? planner(s)
          : `
      ${view.smog > 0.15 ? '<button class="clean" data-act="clean">🧹 Tidy garden</button>' : ''}
      ${!total && s.firstBuild ? `<div class="first">${esc(s.firstBuild)}</div>` : ''}
      <div class="goal-list">${due.map(row).join('') || '<p class="muted">Nothing scheduled today. Enjoy the break!</p>'}</div>
      ${
        rows.length > due.length
          ? `<details><summary><span>Other habits</span> · ${rows.length - due.length}</summary>${rows
              .filter((r) => !r.due)
              .map(row)
              .join('')}</details>`
          : ''
      }
      ${s.archived?.length ? `<details><summary>Archived · ${s.archived.length}</summary>${s.archived.map((d) => `<button class="ghost wide" data-restore="${esc(d.id)}">Restore ${esc(d.name)}</button>`).join('')}</details>` : ''}
      ${prompt >= 0 && (s.reflectionSeen ?? 0) <= prompt ? `<button class="buddy-note" data-reflect="${prompt}">Optional · ${prompts[prompt]}</button>` : ''}
      ${
        s.stops.length
          ? `
      <p class="kicker sub">Stopped today?</p>
      <div class="stops">
        ${s.stops
          .map(
            (t) => `
          <button class="stopbtn ${slipped.has(t.id) ? 'slip' : ''}" data-slip="${t.id}">
            <span>${slipped.has(t.id) ? '💨' : '✅'}</span>
            <span class="txt"><b>${esc(t.text || 'Something to stop')}</b>${t.gift ? `<small>→ ${esc(t.gift)}</small>` : ''}</span>
            <span class="tag">${slipped.has(t.id) ? 'Slipped' : 'Clean'}</span>
          </button>`,
          )
          .join('')}
      </div>`
          : ''
      }
    `
      }
    </div>`;

  const oldInput = root.querySelector<HTMLInputElement>('.todo-add input');
  const typing = oldInput && oldInput === document.activeElement;
  const scroll = root.querySelector('.goals-sheet')?.scrollTop;
  // HUD updates replace the panel. Keep the picker anchored while comparing models.
  const previous = root.querySelector<HTMLElement>('.panel.build');
  const sameTab = previous && previous.dataset.tab === view.build?.ui.tab;
  const prevScroll =
    sameTab && previous.dataset.zone === (view.build?.ui.tab === 'plans' ? view.build.ui.zone : undefined)
      ? previous.scrollTop
      : 0;
  const sections = sameTab
    ? Array.from(previous.querySelectorAll('details[open]'), (el) => el.getAttribute('data-section'))
    : [];
  const focused = previous?.contains(document.activeElement)
    ? (document.activeElement as HTMLElement).dataset.arg
    : undefined;
  const home = view.collapsed && !view.focus && !view.preview && !view.build && !v;
  root.innerHTML = `
    <header class="top">
      <div class="title">
        ${home && pet ? `<button class="profile" data-bond="Care" data-act="pet">${portrait(s.pet!, friendship.outfit)}<b>${esc(pet.name)} · Lv ${friendship.level}</b></button>` : `<h2>${v ? `${esc(v.name)}'s village` : 'My Village'}</h2>`}
        <p>${v ? `${v.items} landmarks` : `🪙 ${view.coins}`} · ${sky}</p>
      </div>
      <div class="chips">
        ${home ? '<button class="chip shop-entry" data-act="build">Shop</button>' : ''}
        ${home ? `<button class="chip share-game" data-act="share-game" aria-label="Share game" title="Share game"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="5" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8 10.5 15 6.5M8 13.5 15 17.5"/></svg><span class="long">Share</span></button>` : ''}
        <button class="chip" popovertarget="village-menu" aria-label="Village settings">⚙</button>
        <div id="village-menu" popover>
        <h3>Village settings</h3>${languagePicker()}<div data-world></div>
        ${home ? '<button data-act="sync">☁ Sync devices</button>' : ''}
        <button data-act="reminders">🔔 <span>Task reminders</span></button>
        <button data-act="alerts">⏱ Timer alerts</button>
        <button data-act="sounds">♫ Sounds</button>
        <button data-act="growth">🌱 Village growth</button>
        ${home ? '<button data-act="preview">✨ Dream village</button><button data-act="editpet">Change buddy</button><button data-reflect="0">Reflections</button>' : ''}

        <button data-modal="gift">🎁 ${nGifts ? nGifts + ' sealed · opens' : 'Gifts open'} in ${xmas}d</button>
        </div>
      </div>
    </header>
    ${panel}`;

  const world = root.querySelector('[data-world]')!;
  for (const source of document.querySelectorAll<HTMLSelectElement>('#scene .world-style')) {
    const label = document.createElement('label'),
      copy = source.cloneNode(true) as HTMLSelectElement;
    label.textContent = source.getAttribute('aria-label');
    copy.value = source.value;
    copy.onchange = () => {
      source.value = copy.value;
      source.dispatchEvent(new Event('change'));
    };
    label.append(copy);
    world.append(label);
  }
  localize(root);
  bindPlanner(root, modals, s, a);
  if (home) mountFocusOverview(root, s, a);
  const newInput = root.querySelector<HTMLInputElement>('.todo-add input');
  if (newInput && oldInput) {
    newInput.value = oldInput.value;
    if (typing) newInput.focus({ preventScroll: true });
    if (scroll) newInput.closest('.goals-sheet')!.scrollTop = scroll;
  }
  bindLanguage(root, a.refresh);
  if (!document.querySelector('[data-growth]')) root.querySelector('[data-act=growth]')?.remove();
  root.onclick = (e) => {
    const el = (e.target as HTMLElement).closest('button');
    if (!el) return;
    el.closest<HTMLElement>('[popover]')?.hidePopover();
    const { check, slip, act, modal, b, arg } = el.dataset;
    if (el.dataset.area !== undefined) return a.switchArea(Number(el.dataset.area));
    if (el.hasAttribute('data-start')) {
      modals.innerHTML = `<div class="modal"><section class="sheet focus-choice"><button class="close" aria-label="Close">✕</button><p class="kicker">Focus</p><h3>Which habit?</h3>
      ${[...due, ...rows.filter((x) => !x.due)].map(({ d, checked, label }) => `<button data-pick="${esc(d.id)}"><b>${esc(d.emoji)} ${esc(d.name)}</b><small>${pausedFor(s, d.id) ? 'Ⅱ Paused · ' : checked ? '✓ Today · ' : ''}${label}</small></button>`).join('')}</section></div>`;
      localize(modals);
      modals.onclick = (e) => {
        const t = e.target as Element,
          b = t.closest<HTMLElement>('[data-pick]');
        if (!b && !t.matches('.close,.modal')) return;
        modals.replaceChildren();
        modals.onclick = null;
        if (b) a.openGoal(b.dataset.pick!, { fromPicker: true });
      };
    } else if (el.dataset.restore) a.restoreGoal(el.dataset.restore);
    else if (el.dataset.edit) a.editGoals(el.dataset.edit);
    else if (el.dataset.reflect) a.reflect(+el.dataset.reflect);
    else if (act === 'growth') document.querySelector<HTMLButtonElement>('[data-growth]')?.click();
    else if (act === 'village') document.querySelector<HTMLButtonElement>('[data-zoom=all]')?.click();
    else if (act === 'goals' || act === 'week') a.openLongGoal(act==='week'?'week':undefined);
    else if (act === 'share-game') shareGame(modals, a.sharePhoto, s, a.shareWeek);
    else if (act === 'reminders') reminderSheet(modals);
    else if (act === 'alerts') alertSheet(modals);
    else if (act === 'sounds') soundSheet(modals);
    else if (b) a.build(b, arg ?? '');
    else if (act === 'build') a.openBuild();
    else if (act === 'clean') a.clean();
    else if (el.dataset.bond) a.companionTab(el.dataset.bond);
    else if (act === 'pet') a.petTap();
    else if (act === 'editpet') a.editPet();
    else if (act === 'adjust' || act === 'finish-early') a.taskTimer(act === 'finish-early');
    else if (act === 'pausefocus') a.endFocus(true);
    else if (act === 'dismissrecap') a.dismissRecap();
    else if (el.dataset.job) {
      const item = s.tasks?.find((x) => x.id === el.dataset.job);
      if (item && item.due === dateKey()) a.work(item);
      else {
        showTasks();
        a.toggleCollapsed();
      }
    } else if (el.dataset.resume) a.resume(el.dataset.resume);
    else if (act === 'endfocus') a.endFocus();
    else if (check) a.openGoal(check);
    else if (slip) a.toggleSlip(slip);
    else if (act === 'preview') a.togglePreview();
    else if (act === 'edit') a.editGoals();
    else if (act === 'carry') {
      showTasks();
      a.toggleCollapsed();
    } else if (act === 'collapse') a.toggleCollapsed();
    else if (act === 'sync') a.syncDevices();
    else if (act === 'friends' || act === 'focus-invite') a.openFriends();
    else if (act === 'home') a.leaveVisit();
    else if (modal) showModal(modals, s, view, modal);
  };
  if (view.build) {
    fillThumbs(root);
    const panel = root.querySelector('.panel.build')!;
    const ui = view.build.ui;
    if (sameTab)
      for (const section of panel.querySelectorAll<HTMLDetailsElement>('details[data-section]')) {
        section.open = sections.includes(section.dataset.section!);
      }
    if (sameTab && focused)
      panel.querySelector<HTMLElement>(`[data-arg="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
    if (prevScroll && !ui.msg) panel.scrollTop = prevScroll;
  }
}

function showModal(host: HTMLElement, _s: State, view: HudView, _kind: string) {
  host.innerHTML = `<div class="modal"><section class="sheet"><button class="close" data-close>✕</button><h3>Gifts & letters</h3><p class="muted">${view.letters} letters · ${view.boxes.length} gifts. Write a letter in Reflections.</p>
 ${view.boxes.map((g) => `<p>${esc(g.emoji)} From ${esc(g.from_name)} · ${new Date(g.opens_at).toLocaleDateString(language)}</p>`).join('')}</section></div>`;
  localize(host);
  host.onclick = (e) => {
    const t = e.target as HTMLElement;
    if (t.classList.contains('modal') || t.closest('[data-close]')) {
      host.innerHTML = '';
      host.onclick = null;
    }
  };
}

export const clock = (sec: number) =>
  `${Math.floor(Math.max(0, sec) / 60)}:${String(Math.floor(Math.max(0, sec) % 60)).padStart(2, '0')}`;

/** Choose a focus duration for this goal. */
export function showGoalSheet(
  host: HTMLElement,
  d: District,
  done: boolean,
  petName: string | null,
  a: {
    project: string;
    draft: TimerDraft;
    paused?: import('./pet').Session;
    resume(): void;
    stop(): void;
    backLabel: string;
    workshop(values: TimerDraft): void;
    focus(min: number, task: string): void;
  },
) {
  const paused = a.paused;
  host.innerHTML = `
    <div class="modal">
      <div class="sheet goal-sheet" style="--c:${d.color}">
        <div class="route-head"><button class="back-btn" data-close>← ${a.backLabel}</button><span>${esc(d.emoji)} ${esc(d.name)}</span></div>
        <h3 ${paused?.task ? 'translate="no"' : ''}>${esc(paused?.task || d.daily || 'Show up today')}</h3>
        ${
          paused?.pausedMinutes
            ? `<p class="muted">Paused · ${duration(secondsOf(paused))} of ${paused.pausedMinutes} min</p>
      ${a.project}
      <button class="primary wide" data-continue>▶ Resume · ${clock(paused.pausedMinutes * 60 - secondsOf(paused))} left</button>
      <button class="ghost wide" data-stop>End session and save progress</button>`
            : `
        <input class="task-input" aria-label="Focus task" placeholder="Task (optional)" maxlength="100">
        <p class="muted small">${esc(petName ?? 'Your buddy')} builds while you focus. ${done ? '✓ Done today. You can keep building.' : 'Finish the timer to complete this habit.'}</p>
        <h4>Start a focus timer</h4>
        <div class="focus-opts">${FOCUS_MINUTES.map((m) => `<button data-min="${m}"><b>${m}</b><span>min</span></button>`).join('')}</div>
        <details class="timer-options"><summary>Custom timer</summary><form class="custom-goal"><input type="number" aria-label="Minutes" placeholder="1–180 minutes" required min="1" max="180"><button class="primary">Start</button></form></details>
        <div class="timer-project">${a.project}<button class="secondary-action" data-plans>Change building <span aria-hidden="true">›</span></button></div>`
        }
      </div>
    </div>`;
  localize(host);
  const taskInput = host.querySelector<HTMLInputElement>('.task-input');
  const custom = host.querySelector<HTMLDetailsElement>('.timer-options');
  const minutesInput = custom?.querySelector('input');
  const start = (minutes: number) => {
    const task = taskInput?.value.trim() ?? '';
    host.replaceChildren();
    host.onclick = null;
    a.focus(minutes, task);
  };
  if (taskInput && custom && minutesInput) {
    taskInput.value = a.draft.task ?? '';
    custom.open = a.draft.custom !== undefined;
    minutesInput.value = a.draft.custom ?? '';
    host.querySelector('form')!.onsubmit = (e) => {
      e.preventDefault();
      start(Number(minutesInput.value));
    };
  }
  host.onclick = (e) => {
    const t = e.target as HTMLElement;
    const close = () => {
      host.innerHTML = '';
      host.onclick = null;
    };
    if (t.classList.contains('modal')) return close();
    if (t.closest('[data-close]')) {
      close();
      if (a.draft.fromPicker) document.querySelector<HTMLButtonElement>('[data-start]')?.click();
      return;
    }
    if (t.closest('[data-continue]')) {
      close();
      return a.resume();
    }
    if (t.closest('[data-stop]')) {
      close();
      return a.stop();
    }
    if (t.closest('[data-plans]') && taskInput && custom && minutesInput) {
      close();
      return a.workshop({ ...a.draft, task: taskInput.value, custom: custom.open ? minutesInput.value : undefined });
    }
    const m = t.closest<HTMLElement>('[data-min]');
    if (m) start(Number(m.dataset.min));
  };
}
