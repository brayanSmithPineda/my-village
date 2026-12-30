import { installLists, renderChecks } from './noteLists';
import { dateKey, esc, type State } from './store';
import { localize, language, goalText, t } from './i18n';
import { agenda, type Task } from './tasks';
import { duration, secondsOf } from './together';
import { portrait } from './companion';
import './planner.css';
import { notebook } from './notebook';

export type Actions = {
  persist(): void;
  plan(done?: string): void;
  refresh(): void;
  work(item: Task): void;
};
export function showHabits() {
  chosen = 'habits';
}
export function showTasks() {
  chosen = 'tasks';
}
let chosen: 'tasks' | 'habits' | undefined;
export function showingTasks(s: State) {
  const list = agenda(s);
  return chosen ? chosen === 'tasks' : !!(list.total || list.upcoming.length || list.overdue.length);
}
const when = (date: string) =>
  new Date(date + 'T12:00:00').toLocaleDateString(language, { month: 'short', day: 'numeric', year: 'numeric' });
const paused = (s: State, id: string) => s.sessions.find((x) => x.taskId === id && x.pausedMinutes);
export function planner(s: State) {
  const today = dateKey(),
    list = agenda(s, today);
  const past = (s.tasks ?? [])
    .filter((item) => item.done && item.done < today)
    .sort((a, b) => b.done!.localeCompare(a.done!));
  function row(x: Task) {
    const habit = s.districts.find((d) => d.id === x.goal);
    const saved = paused(s, x.id);
    const actual =
      x.done && x.minutes
        ? s.sessions.find((session) => session.taskId === x.id && (session.done || session.finishedTask))
        : undefined;
    const info = [
      x.done && x.done !== today ? when(x.done) : x.due !== today && !x.done ? when(x.due) : '',
      habit ? habit.emoji + ' ' + goalText(habit.name) : '',
      actual
        ? duration(secondsOf(actual))
        : saved
        ? t('Paused') + ' · ' + duration(x.minutes! * 60 - secondsOf(saved))
        : x.minutes
        ? x.minutes + ' min'
        : '',
    ].filter(Boolean);
    const act = x.done ? 'done' : x.due !== today ? 'move' : x.minutes ? 'work' : 'check';
    return `<div class="todo-row" data-item="${esc(x.id)}">
    <button class="todo-text" data-todo="edit" ${x.done ? 'disabled' : ''}><b translate="no">${
      x.priority ? '⭐ ' : ''
    }${esc(x.title)}</b>${info.length ? `<small translate="no">${esc(info.join(' · '))}</small>` : ''}</button>
    <button data-todo="${act}" ${x.done ? 'disabled' : ''} aria-label="${
      act === 'check'
        ? 'Complete task'
        : act === 'work'
        ? saved
          ? 'Resume'
          : 'Start timer'
        : act === 'move'
        ? 'Move to today'
        : 'Completed'
    }">${act === 'move' ? 'Today' : act === 'work' ? (saved ? 'Resume' : '▶') : '✓'}</button></div>`;
  }
  return `<div class="todo-list">
    ${
      list.overdue.length
        ? `<section class="carry"><b>Left from earlier</b><p>Move tasks to today or tap a title to reschedule.</p><button data-todo="all">Move all to today</button>${list.overdue
            .map(row)
            .join('')}</section>`
        : ''
    }
    ${list.pending.map(row).join('')}
    ${
      !list.total && !list.overdue.length
        ? '<p class="todo-empty">Add something for today. Tap a task to set a timer, habit, priority or date.</p>'
        : ''
    }
    ${
      !list.pending.length && !list.overdue.length && list.done.length
        ? '<div class="todo-night">🔥 <b>All done for today!</b> <button data-bond="Album">Journal</button></div>'
        : ''
    }
    ${
      list.done.length
        ? `<details open><summary><span>Completed tasks</span> · ${list.done.length}</summary>${list.done
            .map(row)
            .join('')}</details>`
        : ''
    }
    ${
      list.upcoming.length
        ? `<details open><summary><span>Upcoming</span> · ${list.upcoming.length}</summary>${list.upcoming
            .map(row)
            .join('')}</details>`
        : ''
    }
    ${
      past.length
        ? `<details class="past-tasks"><summary><span>Earlier completions</span> · ${past.length}</summary>${past
            .map(row)
            .join('')}</details>`
        : ''
    }
    </div>`;
}
export function plannerHead(s: State) {
  const task = showingTasks(s);
  return `<nav class="todo-tabs"><button data-todo="tasks" aria-pressed="${task}">Tasks</button><button data-todo="habits" aria-pressed="${!task}">Habits</button><button data-notebook>Notebook</button></nav>
 <form class="todo-add"><input type="text" maxlength="120" placeholder="Add a task…" aria-label="Task name" autocomplete="off"><button type="button" data-todo="options" aria-label="Task options" title="Task options">⚙</button><button class="primary" aria-label="Add task">＋</button></form>`;
}

export function bindPlanner(root: HTMLElement, host: HTMLElement, s: State, a: Actions) {
  const book = root.querySelector<HTMLButtonElement>('[data-notebook]');
  if (book)
    book.onclick = () =>
      notebook(host, s, a, (container, x, redraw) => {
        editor(
          x,
          true,
          container,
          s,
          () => {
            a.plan();
            redraw();
          },
          (item) => {
            Object.assign(x, item);
            a.plan();
            redraw();
          }
        );
      });
  const form = root.querySelector<HTMLFormElement>('.todo-add');
  if (!form) return;
  const input = form.querySelector('input')!;
  function save(item: Task) {
    const tasks = (s.tasks ??= []);
    const i = tasks.findIndex((x) => x.id === item.id);
    if (i < 0) tasks.push(item);
    else tasks[i] = item;
    chosen = 'tasks';
    if (i < 0) input.value = '';
    a.plan();
  }
  const fresh = (): Task => ({
    id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
    title: input.value.trim(),
    due: dateKey(),
  });
  form.onsubmit = (e) => {
    e.preventDefault();
    const x = fresh();
    if (x.title) save(x);
    root.querySelector<HTMLInputElement>('.todo-add input')?.focus();
  };
  const panel = form.closest<HTMLElement>('.goals-sheet')!;
  panel.onclick = (e) => {
    const button = (e.target as HTMLElement).closest<HTMLElement>('[data-todo]');
    if (!button) return;
    e.stopPropagation();
    const op = button.dataset.todo;
    if (op === 'tasks' || op === 'habits') {
      chosen = op;
      a.refresh();
      return;
    }
    if (op === 'options') return editor(fresh(), false, host, s, a.plan, save);
    chosen = 'tasks';
    if (op === 'all') {
      for (const x of agenda(s).overdue) x.due = dateKey();
      a.plan();
      return;
    }
    const x = s.tasks?.find((x) => x.id === button.closest<HTMLElement>('[data-item]')?.dataset.item);
    if (!x || x.done) return;
    if (op === 'edit') editor(x, true, host, s, a.plan, save);
    if (op === 'move') {
      x.due = dateKey();
      a.plan();
    }
    if (op === 'check' && !x.minutes) a.plan(x.id);
    if (op === 'work' && x.minutes) a.work(x);
  };
}
function editor(
  x: Task,
  existing: boolean,
  host: HTMLElement,
  s: State,
  removed: () => void,
  save: (item: Task) => void
) {
  const goals = s.goals?.filter((g) => !g.archived) ?? [];
  const locked = paused(s, x.id);
  const today = dateKey();
  host.onclick = host.onsubmit = host.onchange = null;
  host.innerHTML = `<div class="modal"><form class="sheet todo-edit" role="dialog" aria-modal="true">
   <button type="button" class="close" aria-label="Close">✕</button><h3>${existing ? 'Edit task' : 'New task'}</h3>
   <label>Task name<input name="title" required maxlength="120" value="${esc(x.title)}"></label>
   <label for="task-note-editor">Task notes</label><textarea id="task-note-editor" name="notes" rows="3" maxlength="12000">${esc(x.notes ?? '')}</textarea>
   <label>Due date<input name="due" type="date" required min="${today}" value="${
    x.due < today ? today : esc(x.due)
  }"></label>
   <label>Habit<select name="goal" ${locked ? 'disabled' : ''}><option value="">No habit</option>${s.districts
    .map(
      (d) =>
        `<option translate="no" value="${esc(d.id)}" ${x.goal === d.id ? 'selected' : ''}>${esc(
          d.emoji + ' ' + goalText(d.name)
        )}</option>`
    )
    .join('')}</select></label>
   <label>Focus minutes<input name="minutes" type="number" min="1" max="180" inputmode="numeric" placeholder="Optional · 1–180" value="${
     x.minutes ?? ''
   }" ${locked ? 'disabled' : ''}></label>
   <p class="muted small"></p>
   <label class="star-task"><input type="checkbox" name="priority" ${
     x.priority ? 'checked' : ''
   }>⭐ <span>High priority</span></label>
   ${
     goals.length
       ? `<details><summary>Link to goals</summary><p class="muted small">Linked habits already count automatically.</p>${goals
           .map(
             (g) =>
               `<label class="star-task"><input type="checkbox" name="longGoal" value="${esc(g.id)}" ${
                 g.tasks.includes(x.id) ? 'checked' : ''
               }><span translate="no">${esc(g.title)}</span></label>`
           )
           .join('')}</details>`
       : ''
   }
   <div class="actions">${
     existing ? '<button type="button" class="ghost" data-delete>Delete task</button>' : ''
   }<button class="primary">Save</button></div></form></div>`;
  const modal = host.firstElementChild as HTMLElement;
  const edit = modal.querySelector('form')!;
  const field = (name: string) => edit.elements.namedItem(name) as HTMLInputElement;
  const hint = () =>
    (edit.querySelector('p')!.textContent = t(
      locked
        ? 'Resume the paused timer to finish this task.'
        : !field('minutes').value
        ? 'Check off manually. Habits still require a timer.'
        : field('goal').value
        ? 'Finishing the timer also completes this habit.'
        : 'Your buddy builds on the first plot. No habit is checked off.'
    ));
  hint();
  edit.oninput = hint;
  renderChecks(edit.querySelector('textarea')!);
  installLists(edit);
  localize(host);
  const close = () => modal.remove();
  modal.onclick = (e) => {
    const el = e.target as HTMLElement;
    if (el === modal || el.closest('.close')) close();
    if (
      el.closest('[data-delete]') &&
      confirm(t('Delete this task? Focus time already earned stays in your village.'))
    ) {
      if (locked) delete locked.pausedMinutes;
      s.tasks = s.tasks?.filter((item) => item.id !== x.id);
      for (const g of s.goals ?? []) g.tasks = g.tasks.filter((id) => id !== x.id);
      close();
      removed();
    }
  };
  modal.onkeydown = (e) => {
    if (e.key === 'Escape') close();
  };
  edit.onsubmit = (e) => {
    e.preventDefault();
    const title = field('title').value.trim();
    if (!title) return field('title').focus();
    const task = {
      ...x,
      title,
      notes: field('notes').value,
      due: field('due').value,
      minutes: +field('minutes').value || undefined,
      goal: field('goal').value || undefined,
      priority: field('priority').checked,
    };
    close();
    const links = new FormData(edit).getAll('longGoal');
    for (const g of goals) {
      g.tasks = g.tasks.filter((id) => id !== x.id);
      if (links.includes(g.id)) g.tasks.push(x.id);
    }
    save(task);
  };
  if (!existing) field('title').focus();
}
export function campfire(host: HTMLElement, s: State) {
  if (!s.pet || host.childElementCount) return;
  host.innerHTML = `<div class="modal"><section class="sheet task-fire" role="dialog" aria-modal="true"><div>${portrait(
    s.pet
  )}<span>🔥</span>${
    s.sharedBuddy || s.social?.companion ? portrait((s.sharedBuddy ?? s.social?.companion)!) : ''
  }</div><h3>All done for today!</h3><p>A campfire memory is waiting in your journal.</p><button class="primary wide">Done</button></section></div>`;
  localize(host);
  const modal = host.firstElementChild as HTMLElement;
  host.onclick = host.onchange = host.onsubmit = null;
  modal.onclick = () => modal.remove();
  modal.onkeydown = (e) => {
    if (e.key === 'Escape') modal.remove();
  };
  modal.querySelector('button')!.focus();
}
