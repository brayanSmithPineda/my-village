import { dateKey, uid, type State } from './store';
import { ordered, manual, progress, week, type Goal } from './goals';
import { overview, detail, reflection, editor } from './goalViews';
import { localize, t } from './i18n';
import type { Task } from './tasks';
import './goalBook.css';

type Actions = { save(): void; view(id: string): void; focus(id: string): void; today(item: Task): void };
export function goalBook(s: State, a: Actions, id?: string) {
  const dialog = document.createElement('dialog');
  dialog.className = 'sheet aim';
  dialog.setAttribute('aria-label', t('Goals'));
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  let current = s.goals?.find((g) => g.id === id);
  function draw(body: string, back = true) {
    dialog.innerHTML = `<header><button data-do="${back ? 'back' : 'close'}">${
      back ? '← <span>Back</span>' : '⌂ <span>Village</span>'
    }</button><button aria-label="Close" data-do="close">✕</button></header>${body}`;
    localize(dialog);
    dialog.scrollTop = 0;
    dialog.querySelector('button')!.focus({ preventScroll: true });
  }
  function list() {
    current = undefined;
    draw(overview(s), false);
  }
  function open(g: Goal) {
    current = g;
    draw(detail(s, g));
  }
  function change(g: Goal, retain = false) {
    const top = dialog.scrollTop;
    a.save();
    open(g);
    if (retain) dialog.scrollTop = top;
  }
  function edit(g?: Goal, example?: string) {
    const english = example === 'hours',
      exercise = example === 'days';
    const draft: Goal = g ?? {
      id: uid(),
      title: english
        ? t('Practice English for 100 hours')
        : exercise
        ? t('Exercise on 30 days')
        : example
        ? t('Launch a project')
        : '',
      created: dateKey(),
      why: '',
      due: '',
      unit: '',
      kind: english ? 'hours' : exercise ? 'days' : 'steps',
      target: english ? 100 : exercise ? 30 : 0,
      monument: exercise ? 'tree' : example === 'steps' ? 'castle' : 'academy',
      priority: false,
      steps: [],
      entries: [],
      tasks: [],
      habits: s.districts
        .filter((d) => (english ? d.name === 'English' : exercise && d.name === 'Health'))
        .map((d) => d.id),
    };
    draw(editor(s, draft, !!g));
    const form = dialog.querySelector('form')!;
    const field = (key: string) => form.elements.namedItem(key) as HTMLInputElement;
    const sync = () => {
      const kind = field('kind').value as Goal['kind'];
      const numeric = manual({ ...draft, kind });
      const integer = kind === 'tasks' || kind === 'days';
      for (const [key, hide] of Object.entries({
        unit: !numeric,
        target: kind === 'steps',
        first: kind !== 'steps' || !!g,
        auto: numeric || kind === 'steps',
      }))
        form.querySelector<HTMLElement>('[data-' + key + ']')!.hidden = hide;
      field('amount').disabled = kind === 'steps';
      field('amount').min = field('amount').step = integer ? '1' : '0.01';
      field('first').required = kind === 'steps' && !g;
      field('first').disabled = kind !== 'steps' || !!g;
      field('unit').required = numeric;
      field('unit').disabled = !numeric;
      form.querySelector('[data-amount]')!.textContent = t(
        kind === 'hours' ? 'Target hours' : kind === 'days' ? 'Target days' : 'Target'
      );
      for (const input of form.querySelectorAll<HTMLInputElement>('[name=habit],[name=task]'))
        input.setCustomValidity('');
    };
    sync();
    form.onchange = sync;
    form.onsubmit = (e) => {
      e.preventDefault();
      const data = new FormData(form);
      const value = (key: string) => String(data.get(key) ?? '').trim();
      const habits = data.getAll('habit').map(String),
        tasks = data.getAll('task').map(String);
      const kind = field('kind').value as Goal['kind'];
      if (!habits.length && (kind === 'days' || (kind === 'hours' && !tasks.length))) {
        const first = form.querySelector<HTMLInputElement>('[name=habit]')!;
        first.setCustomValidity(
          t(kind === 'days' ? 'Choose a habit to count days.' : 'Choose a habit or task to count focus time.')
        );
        first.reportValidity();
        return;
      }
      for (const key of ['title', 'unit', 'first'])
        if (field(key).required && !field(key).value.trim()) return field(key).focus();
      Object.assign(draft, {
        title: value('title'),
        why: value('why'),
        due: value('due'),
        monument: value('landmark'),
        kind,
        target: Number(value('amount')),
        unit: value('unit'),
        habits,
        tasks,
      });
      if (value('first')) draft.steps.push({ title: value('first') });
      if (!g) (s.goals ??= []).push(draft);
      change(draft);
    };
  }
  dialog.onclick = (e) => {
    const b = (e.target as Element).closest('button');
    if (!b) return;
    const { do: op, example, open: key, habit, task } = b.dataset;
    const g = current;
    if (op === 'close') return dialog.close();
    if (op === 'back') return g && dialog.querySelector('[data-form=edit]') ? open(g) : list();
    if (op === 'new' || example) return edit(undefined, example);
    if (op === 'review') {
      current = undefined;
      draw(reflection(s));
      return;
    }
    if (key) return open(s.goals!.find((x) => x.id === key)!);
    if (!g) return;
    if (b.dataset.remove !== undefined && confirm(t('Remove this milestone?'))) {
      g.steps.splice(Number(b.dataset.remove), 1);
      change(g, true);
      return;
    }
    if (habit) {
      dialog.close();
      a.focus(habit);
    }
    if (task) {
      dialog.close();
      a.today(s.tasks!.find((x) => x.id === task)!);
    }
    if (op === 'view') {
      dialog.close();
      a.view(g.id);
    }
    if (op === 'edit') edit(g);
    if (op === 'star') {
      if (!g.priority && ordered(s).filter((x) => x.priority).length >= 3) return;
      g.priority = !g.priority;
      change(g);
    }
    if (op === 'archive' || op === 'restore') {
      g.archived = op === 'archive';
      g.priority = false;
      a.save();
      list();
    }
  };
  dialog.onchange = (e) => {
    const input = e.target as HTMLInputElement;
    if (input.dataset.step !== undefined && current) {
      const index = Number(input.dataset.step);
      current.steps[index].done = input.checked ? dateKey() : undefined;
      change(current, progress(s, current).percent !== 100);
      dialog.querySelector<HTMLInputElement>('[data-step="' + index + '"]')?.focus({ preventScroll: true });
    }
  };
  dialog.onsubmit = (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement,
      op = form.dataset.form;
    if (op === 'edit') return;
    const data = new FormData(form);
    if (op === 'review') {
      const note = String(data.get('note')).trim();
      if (!note) return;
      (s.weeklyNotes ??= {})[week(s).start] = note;
      a.save();
      list();
      return;
    }
    const g = current;
    if (!g) return;
    if (op === 'log') {
      g.entries.push({ day: dateKey(), value: Number(data.get('total')) });
      change(g);
      return;
    }
    const title = String(data.get('title')).trim();
    if (!title) return;
    if (op === 'task') {
      const item = {
        id: uid(),
        title,
        due: dateKey(),
        goal: g.habits.find((id) => s.districts.some((d) => d.id === id)),
      };
      (s.tasks ??= []).push(item);
      g.tasks.push(item.id);
    } else if (op === 'step') g.steps.push({ title });
    change(g, true);
  };
  if (current) open(current);
  else if (id === 'week') draw(reflection(s));
  else list();
  dialog.showModal();
}
