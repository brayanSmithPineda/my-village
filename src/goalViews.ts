import { dateKey, esc, type State } from './store';
import { goalText, language, t } from './i18n';
import { measures, monuments, manual, ordered, progress, week, type Goal } from './goals';
// @ts-ignore Shared WebGL thumbnail renderer.
import { goalThumb } from './house/monuments.js';

const fmt = (n: number) => n.toLocaleString(language, { maximumFractionDigits: 2 });
const date = (d: string) =>
  new Date(d + 'T12:00:00').toLocaleDateString(language, { month: 'short', day: 'numeric', year: 'numeric' });
const name = (x: string) => `<span translate="no">${esc(x)}</span>`;
const thumb = (key: string, stage = 4) => {
  const url = goalThumb(key, stage);
  return url ? `<img src="${url}" alt="">` : '🏝️';
};
function unit(g: Goal) {
  return manual(g)
    ? g.unit
    : t(({ hours: 'h', days: 'days', steps: 'milestones', tasks: 'tasks' } as Record<string, string>)[g.kind]);
}
function card(s: State, g: Goal) {
  const { value, target, percent } = progress(s, g);
  const amount = g.kind === 'hours' && value > 0 && value < 1 ? fmt(value * 60) + ' min' : fmt(value);
  return `<div class="aim-card" data-finished="${percent === 100}">
    <div class="aim-picture">${thumb(g.monument, Math.floor(percent / 25))}</div>
    <div class="aim-info"><small>${g.priority ? '★ ' : ''}${t(monuments[g.monument])}${
    g.due ? ' · ' + date(g.due) : ''
  }</small>
    <strong translate="no">${esc(g.title)}</strong>
    <progress max="100" value="${percent}" aria-label="${esc(g.title)}"></progress>
    <div class="aim-row"><span translate="no">${
      target ? amount + ' / ' + fmt(target) + ' ' + esc(unit(g)) : t('Add your first milestone')
    }</span><b>${percent === 100 ? '✓ ' : ''}${percent}%</b></div></div></div>`;
}
export function overview(s: State) {
  const all = ordered(s),
    archived = s.goals?.filter((g) => g.archived) ?? [],
    done = all.filter((g) => progress(s, g).percent === 100);
  const row = (g: Goal) => `<button class="aim-link" data-open="${esc(g.id)}">${card(s, g)}</button>`;
  return `<div class="aim-row"><h2>My goals</h2><button class="primary" data-do="new">＋ <span>New goal</span></button></div>
    ${
      all.length
        ? `<p>Star up to three goals to keep them at the front of your village.</p>
      ${all
        .filter((g) => !done.includes(g))
        .map(row)
        .join('')}
      ${
        done.length
          ? `<details><summary><span>Completed goals</span> (${done.length})</summary>${done
              .map(row)
              .join('')}</details>`
          : ''
      }`
        : `<section class="aim-empty"><div>${thumb('tree')}${thumb('academy')}${thumb('castle')}</div>
      <h3>What would you like to achieve?</h3><p>Choose a goal and watch its landmark grow. Start with an idea or create your own.</p></section>
      <button class="aim-example" data-example="hours">📚 <span>Practice English for 100 hours</span> →</button>
      <button class="aim-example" data-example="days">🌱 <span>Exercise on 30 days</span> →</button>
      <button class="aim-example" data-example="steps">🏰 <span>Launch a project</span> →</button>`
    }
    <button class="ghost" data-do="review">☀ <span>Weekly reflection</span> →</button>
    ${archived.length ? `<details><summary>Archived goals</summary>${archived.map(row).join('')}</details>` : ''}`;
}

export function editor(s: State, g: Goal, editing: boolean) {
  const choice = (key: string, label: string, checked: boolean, field: string) =>
    `<label class="aim-check"><input type="checkbox" name="${field}" value="${esc(key)}" ${
      checked ? 'checked' : ''
    }>${name(label)}</label>`;
  return `<h2>${editing ? 'Edit goal' : 'New goal'}</h2><form data-form="edit">
    <label>Goal name<input name="title" required maxlength="100" pattern=".*\\S.*" placeholder="What do you want to achieve?" value="${esc(
      g.title
    )}"></label>
    <label>Track progress by<select name="kind" ${editing ? 'disabled' : ''}>${Object.entries(measures)
    .map(([k, l]) => `<option value="${k}" ${k === g.kind ? 'selected' : ''}>${l}</option>`)
    .join('')}</select></label>
    <div class="aim-pair" data-target><label><span data-amount>Target</span><input name="amount" type="number" min="0.01" max="999999999999" required step="0.01" value="${
      g.target || ''
    }"></label>
    <label data-unit>Unit<input name="unit" maxlength="16" value="${esc(
      g.unit
    )}" placeholder="Books, USD…"></label></div>
    <label data-first>First milestone<input name="first" maxlength="100" placeholder="A small first step"></label>
    <div data-auto><p>Includes past progress from linked habits and tasks.</p></div>
    <fieldset><legend>Linked habits</legend><div class="aim-options">${[...s.districts, ...(s.archived ?? [])]
      .map((d) => choice(d.id, d.emoji + ' ' + goalText(d.name), g.habits.includes(d.id), 'habit'))
      .join('')}</div></fieldset>
    ${
      s.tasks?.length
        ? `<details><summary>Link individual tasks</summary><div class="aim-options">${s.tasks
            .map((x) => choice(x.id, x.title, g.tasks.includes(x.id), 'task'))
            .join('')}</div></details>`
        : ''
    }
    <fieldset><legend>Landmark</legend><div class="aim-tiles">${Object.entries(monuments)
      .map(
        ([key, label]) =>
          `<label><input type="radio" name="landmark" value="${key}" ${key === g.monument ? 'checked' : ''}>${thumb(
            key
          )}<span>${label}</span></label>`
      )
      .join('')}</div></fieldset>
    <label>Why this matters (optional)<textarea name="why" rows="2" maxlength="400">${esc(g.why)}</textarea></label>
    <label>Target date (optional)<input type="date" name="due" value="${esc(g.due)}"></label>
    <button class="primary">Save goal</button></form>`;
}

export function detail(s: State, g: Goal) {
  const p = progress(s, g);
  if (g.archived) return card(s, g) + '<button class="primary" data-do="restore">Restore goal</button>';
  const habits = s.districts.filter((d) => g.habits.includes(d.id));
  const history = [...p.byDay].sort(([a], [b]) => b.localeCompare(a));
  const pending = p.tasks.filter((x) => !x.done).sort((a, b) => a.due.localeCompare(b.due));
  const maxed = !g.priority && ordered(s).filter((x) => x.priority).length >= 3;
  return `${card(s, g)}
    ${p.percent === 100 ? `<strong>🎉 <span>Landmark complete!</span></strong>` : ''}
    ${
      p.percent < 100
        ? `<p>${name(s.pet?.name ?? t('Your buddy'))} · <span>${
            p.percent >= 75
              ? 'Almost there!'
              : p.percent
              ? 'Look how far we’ve come!'
              : 'Let’s take the first step together.'
          }</span> <span>Next landmark upgrade</span> · ${25 * (1 + Math.floor(p.percent / 25))}%</p>`
        : ''
    }
    ${g.why ? `<p translate="no">${esc(g.why)}</p>` : ''}
    <div class="aim-row"><button class="ghost" data-do="view">View in village</button><button class="ghost" data-do="star" aria-pressed="${
      g.priority
    }" ${maxed ? 'disabled' : ''}>${
    g.priority ? '★' : '☆'
  } <span>Priority</span></button><button class="ghost" data-do="edit">Edit</button></div>
    ${maxed ? '<p>Unstar a priority to feature this goal.</p>' : ''}
    ${
      manual(g)
        ? `<form class="aim-row" data-form="log"><label>Current total<input required name="total" type="number" min="0" step="0.01" max="999999999999" value="${p.value.toFixed(
            2
          )}"></label><button class="primary">Update</button></form>`
        : ''
    }
    <h3>Next action</h3>
    ${
      manual(g)
        ? '<p>Focus time is recorded separately. Update your total to grow the landmark.</p>'
        : g.kind === 'days'
        ? '<p>Finish a linked habit timer to count the day.</p>'
        : g.kind === 'steps'
        ? '<p>Check off milestones below to grow the landmark.</p>'
        : ''
    }
    ${pending
      .map(
        (x) =>
          `<button class="aim-example" data-task="${esc(x.id)}">${name(x.title)}<b>${
            x.due !== dateKey() ? date(x.due) : x.minutes ? '▶ ' + x.minutes + ' min' : t('Today')
          } →</b></button>`
      )
      .join('')}
    ${habits
      .map(
        (d) =>
          `<button class="aim-example" data-habit="${esc(d.id)}">${name(d.emoji + ' ' + goalText(d.name))}<b>▶ ${t(
            'Focus'
          )}</b></button>`
      )
      .join('')}
    <form class="aim-row" data-form="task"><input required maxlength="120" name="title" placeholder="Today's task" aria-label="Add a task for today"><button class="ghost">Add task</button></form>
    <h3>Milestones</h3>
    ${g.steps
      .map(
        (x, i) =>
          `<div class="aim-row"><label class="aim-check"><input type="checkbox" data-step="${i}" ${
            x.done ? 'checked' : ''
          }>${name(x.title)}</label><button aria-label="Remove milestone" data-remove="${i}" ${
            g.kind === 'steps' && g.steps.length === 1 ? 'disabled' : ''
          }>✕</button></div>`
      )
      .join('')}
    <form class="aim-row" data-form="step"><input required maxlength="100" name="title" aria-label="New milestone" placeholder="New milestone"><button class="ghost">Add</button></form>
    <h3>Journey</h3><p>${Math.floor(p.seconds / 60)} ${t('min focused')} · ${p.tasks.filter((x) => x.done).length} ${t(
    'tasks'
  )}</p>
    <div class="aim-log">${history
      .map(
        ([day, n]) =>
          `<div>${date(day)} <b>${n > 0 ? '+' : ''}${
            g.kind === 'hours' ? Math.floor(n / 60) + ' min' : fmt(n) + ' ' + esc(unit(g))
          }</b></div>`
      )
      .join('')}
    <div>${date(g.created)} <span>Goal created</span></div></div>
    <button class="ghost" data-do="archive">Archive goal</button>`;
}

export function reflection(s: State) {
  const w = week(s);
  return `<h2>Weekly reflection</h2><p>${date(w.start)} – ${date(dateKey())}</p>
  <div class="aim-stats">${[
    [w.minutes, 'Focus minutes'],
    [w.tasks, 'Completed tasks'],
    [w.advanced.length, 'Goals advanced'],
    [w.buildings, 'Buildings finished'],
  ]
    .map(([n, l]) => `<div><strong>${n}</strong><span>${l}</span></div>`)
    .join('')}</div>
  ${w.advanced.map((g) => card(s, g)).join('')}
  <form data-form="review"><label>What would you like to prioritize next week?<textarea name="note" maxlength="500" required>${esc(
    s.weeklyNotes?.[w.start] ?? ''
  )}</textarea></label>
  <button class="primary">Save reflection</button></form>
  ${Object.entries(s.weeklyNotes ?? {})
    .reverse()
    .filter(([k]) => k !== w.start)
    .map(([k, n]) => `<details><summary>${date(k)}</summary>${name(n)}</details>`)
    .join('')}`;
}
