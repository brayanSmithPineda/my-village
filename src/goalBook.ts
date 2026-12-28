import { dateKey, uid, type State } from './store';
import { ordered, manual, progress, week, type Goal } from './goals';
import { book, nextYear, sharing, title as boardTitle, inYear, type Tab } from './vision';
import { landscape, resize, photo, poster } from './visionArt';
import { detail, reflection, editor } from './goalViews';
import { localize, t } from './i18n';
import type { Task } from './tasks';
import './goalBook.css';
import './vision.css';

type Actions = {
  replay(): void;
  save(): void;
  view(id: string): void;
  focus(id: string, key: string): void;
  today(item: Task, key: string): void;
};
export function goalBook(s: State, a: Actions, id?: string) {
  const dialog = document.createElement('dialog');
  dialog.className = 'sheet aim';
  dialog.setAttribute('aria-label', t('Goals'));
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  let current = s.goals?.find((g) => g.id === id);
  let year = s.visionYear ?? (ordered(s).length ? 0 : nextYear()),
    tab: Tab = 'board';
  let previous: (() => void) | undefined;
  let posterURL = '';
  function draw(body: string, back = true) {
    previous = undefined;
    dialog.classList.toggle('wide-book', !back);
    dialog.innerHTML = `<header><button data-do="${back ? 'back' : 'close'}">${
      back ? '← <span>Back</span>' : '⌂ <span>Village</span>'
    }</button><button aria-label="Close" data-do="close">✕</button></header>${body}`;
    localize(dialog);
    for (const el of dialog.querySelectorAll<HTMLElement>('[data-photo]')) {
      if (!el.dataset.photo) continue;
      photo(el.dataset.photo)
        .then((src) => {
          if (!src || !el.isConnected) return;
          if (el instanceof HTMLImageElement) {
            el.src = src;
            el.hidden = false;
          } else el.querySelector('.vista')!.outerHTML = landscape('tree', 4, src);
        })
        .catch(() => {});
    }
    dialog.scrollTop = 0;
    dialog.querySelector('button')!.focus({ preventScroll: true });
  }
  function list() {
    current = undefined;
    draw(book(s, year, tab), false);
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
      year,
      title: english
        ? t('Practice English for 100 hours')
        : exercise
        ? t('Exercise on 30 days')
        : example === 'trip'
        ? t('Plan a dream trip')
        : example
        ? t('Launch a project')
        : '',
      created: dateKey(),
      why: '',
      due: '',
      unit: '',
      kind: english ? 'hours' : exercise ? 'days' : 'steps',
      target: english ? 100 : exercise ? 30 : 0,
      monument: example === 'trip' ? 'airport' : exercise ? 'tree' : example === 'steps' ? 'castle' : 'academy',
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
    let page = 0,
      cover = draft.cover,
      preview = '';
    const show = () => {
      for (const el of form.querySelectorAll<HTMLElement>('[data-part]')) el.hidden = Number(el.dataset.part) !== page;
      form.querySelector('[data-page]')!.textContent = page + 1 + ' / 3';
      form.querySelector('[data-prompt]')!.textContent = t(
        ['What do you dream of?', 'How will we measure it?', 'What will we build together?'][page]
      );
      form.querySelector('.primary')!.textContent = t(page === 2 ? 'Save goal' : 'Continue');
      form.querySelector<HTMLElement>('[data-clear]')!.hidden = !cover;
      form.querySelector('.cover-preview')!.innerHTML = landscape(
        field('landmark').value as Goal['monument'],
        4,
        preview
      );
      dialog.scrollTop = 0;
    };
    show();
    if (cover)
      photo(cover)
        .then((src) => {
          if (src && draft.cover === cover && form.isConnected) {
            preview = src;
            show();
          }
        })
        .catch(() => {});
    previous = () => {
      if (page) {
        page--;
        show();
      } else if (g) open(g);
      else list();
    };
    form.querySelector<HTMLButtonElement>('[data-clear]')!.onclick = () => {
      cover = undefined;
      preview = '';
      form.querySelector<HTMLInputElement>('[data-upload]')!.value = '';
      show();
    };
    form.onchange = (e) => {
      sync();
      if ((e.target as HTMLInputElement).name === 'landmark') show();
    };
    form.noValidate = true;
    form.addEventListener('vision-photo', (e) => {
      cover = form.dataset.media;
      preview = (e as CustomEvent).detail;
      show();
    });
    form.onsubmit = (e) => {
      e.preventDefault();
      for (const input of form.querySelectorAll<HTMLInputElement>(
        '[data-part="' + page + '"] input,[data-part="' + page + '"] textarea'
      )) {
        if (input.disabled) continue;
        if (!input.reportValidity()) return;
        if (input.required && !input.value.trim()) {
          input.focus();
          return;
        }
      }
      if (page === 0) {
        page++;
        show();
        return;
      }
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
      if (page === 1) {
        page++;
        show();
        return;
      }
      year = Number(value('year'));
      s.visionYear = year;
      tab = 'board';
      Object.assign(draft, {
        year,
        cover,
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
    if (b.dataset.tab) {
      if (tab === 'letter') year = s.visionYear ?? (ordered(s).length ? 0 : nextYear());
      tab = b.dataset.tab as Tab;
      if (tab === 'letter' && !year) year = nextYear();
      list();
      return;
    }
    if (op === 'replay') {
      dialog.close();
      a.replay();
      return;
    }
    if (op === 'poster') {
      draw(sharing(s, year));
      return;
    }
    if (op === 'send') {
      const link = dialog.querySelector<HTMLAnchorElement>('[download]')!;
      fetch(posterURL)
        .then((r) => r.blob())
        .then((blob) => {
          const files = [new File([blob], link.download, { type: 'image/png' })];
          if (navigator.canShare?.({ files })) return navigator.share({ files });
          link.click();
        })
        .catch((err) => {
          if (err.name !== 'AbortError') link.click();
        });
      return;
    }
    if (op === 'back' && previous) return previous();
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
      a.focus(habit, g.id);
    }
    if (task) {
      dialog.close();
      a.today(s.tasks!.find((x) => x.id === task)!, g.id);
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
    if (input.name === 'year' && !input.form) {
      year = Number(input.value);
      s.visionYear = year;
      a.save();
      list();
      return;
    }
    if (input.name === 'pick') {
      const count = dialog.querySelectorAll('[name=pick]:checked').length;
      dialog.querySelector<HTMLButtonElement>('form button')!.disabled = !count;
      for (const el of dialog.querySelectorAll<HTMLInputElement>('[name=pick]'))
        el.disabled = count >= 6 && !el.checked;
    }
    if (input.files?.[0]) {
      const form = input.form!,
        btn = form.querySelector<HTMLButtonElement>('button:not([type=button])')!;
      btn.disabled = input.disabled = true;
      const key = uid() + uid();
      resize(input.files[0])
        .then(async (src) => {
          await photo(key, src);
          form.dataset.media = key;
          const img = form.querySelector<HTMLImageElement>('img[data-photo]');
          if (img) {
            img.src = src;
            img.hidden = false;
          }
          form.dispatchEvent(new CustomEvent('vision-photo', { detail: src }));
        })
        .catch(() => alert(t('Could not save photo. Try a smaller image.')))
        .finally(() => {
          btn.disabled = input.disabled = false;
        });
    }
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
    if (op === 'letter') {
      const body = String(data.get('body')).trim(),
        sealed = (e.submitter as HTMLButtonElement)?.value === 'seal';
      if (!body || s.yearLetters?.[year]?.sealed || dateKey() >= year + '-12-31') return;
      if (sealed && !confirm(t('Seal until December 31? You cannot edit it afterward.'))) return;
      (s.yearLetters ??= {})[year] = { body, sealed };
      a.save();
      list();
      if (!sealed) dialog.querySelector('[value=draft]')!.textContent = t('Draft saved');
      return;
    }
    if (op === 'poster') {
      const picks = inYear(s, year).filter((g) => data.getAll('pick').includes(g.id));
      if (!picks.length || picks.length > 6) return;
      poster(s, boardTitle(year), picks)
        .then((url) => {
          if (!form.isConnected) return;
          posterURL = url;
          draw(
            `<img class="poster" alt="Vision board" src="${url}"><button class="primary" data-do="send">Share or download</button><a download="my-village-${
              year || 'goals'
            }.png" href="${url}">Download image</a>`
          );
          previous = () => draw(sharing(s, year));
        })
        .catch(() => alert(t('Could not create poster.')));
      return;
    }
    if (op === 'memory' && current) {
      const m = current.steps[Number(form.dataset.index)];
      m.note = String(data.get('note')).trim();
      m.photo = form.dataset.media || m.photo;
      change(current, true);
      return;
    }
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
