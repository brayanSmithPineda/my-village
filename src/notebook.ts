import { dateKey, esc, type State } from './store';
import { agenda, type Task } from './tasks';
import { goalText, language, t } from './i18n';
import type { Actions } from './planner';
import './notebook.css';

export function notebook(
  host: HTMLElement,
  s: State,
  a: Actions,
  edit: (container: HTMLElement, x: Task, redraw: () => void) => void
) {
  const book = document.createElement('dialog');
  book.className = 'notebook';
  book.setAttribute('aria-label', t('Notebook'));
  book.innerHTML = `
    <header><div><small>${new Date().toLocaleDateString(language, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    })}</small>
    <h2>${t('Notebook')}</h2></div><button data-close>${t('Done')}</button></header>
    <div class="pages">
      <aside><label for="scratch">${t('Scratchpad')}</label>
      <textarea id="scratch" maxlength="30000" placeholder="${t(
        'Ideas, links, things to remember…'
      )}"></textarea></aside>
      <main><form><input maxlength="120" required placeholder="${t('Add a task…')}" aria-label="${t(
    'Task name'
  )}"><button aria-label="${t('Add task')}">＋</button></form>
      <input type="search" placeholder="${t('Search tasks and notes')}" aria-label="${t('Search tasks and notes')}">
      <div class="entries"></div></main>
    </div><footer role="status"></footer><div data-editor></div>`;
  host.onclick = host.onsubmit = host.onchange = null;
  host.replaceChildren(book);
  const entries = book.querySelector<HTMLElement>('.entries')!;
  const container = book.querySelector<HTMLElement>('[data-editor]')!;
  const search = book.querySelector<HTMLInputElement>('[type=search]')!;
  const form = book.querySelector('form')!;
  const title = form.querySelector('input')!;
  const pad = book.querySelector('textarea')!;
  pad.value = s.scratchpad ?? '';
  const status = book.querySelector('footer')!;
  function save() {
    try {
      a.persist();
      status.textContent = '✓ ' + t('Saved on this device');
    } catch {
      status.textContent = t('Could not save. Check device storage.');
    }
  }
  pad.oninput = () => {
    s.scratchpad = pad.value;
    save();
  };
  const close = () => {
    book.close();
    book.remove();
    a.refresh();
  };
  book.querySelector<HTMLButtonElement>('[data-close]')!.onclick = close;
  book.oncancel = (e) => {
    e.preventDefault();
    if (container.childElementCount) container.querySelector<HTMLButtonElement>('.close')?.click();
    else close();
  };
  function row(x: Task) {
    const active = s.focus?.taskId === x.id;
    const locked = active || !!x.done;
    const habit = s.districts.find((d) => d.id === x.goal);
    const paused = s.sessions.some((j) => j.taskId === x.id && j.pausedMinutes);
    const meta = [
      x.priority ? '★' : '',
      x.due !== dateKey()
        ? new Date(x.due + 'T12:00:00').toLocaleDateString(language, { month: 'short', day: 'numeric' })
        : '',
      habit ? goalText(habit.name) : '',
      x.minutes ? x.minutes + ' min' : '',
      active ? t('In progress') : paused ? t('Paused') : '',
    ].filter(Boolean);
    const move = !locked && x.due !== dateKey();
    const op = locked ? '' : move ? 'move' : x.minutes ? 'work' : 'check';
    const label = active
      ? t('In progress')
      : x.done
      ? t('Completed')
      : move
      ? t('Move to today')
      : x.minutes
      ? t(paused ? 'Resume' : 'Start timer')
      : t('Complete task');
    return `<article data-id="${esc(x.id)}" class="${active ? 'running' : x.done ? 'finished' : ''}">
    <button class="mark" data-op="${op}" ${
      locked || (op === 'work' && s.focus) ? 'disabled' : ''
    } aria-label="${label}" title="${label}">${active ? '◷' : x.done ? '✓' : move ? '↪' : x.minutes ? '▶' : ''}</button>
    <div><textarea class="entry-title" rows="1" aria-label="${t('Task name')}" maxlength="120" ${
      locked ? 'readonly' : ''
    }></textarea>
    ${meta.length ? `<small>${esc(meta.join(' · '))}</small>` : ''}
    <textarea class="entry-note" rows="1" maxlength="12000" aria-label="${t('Task notes')}" placeholder="${t(
      'Add notes…'
    )}"></textarea></div>
    ${locked ? '' : `<button data-op="edit">${t('Details')}</button>`}</article>`;
  }
  function item(el: HTMLElement) {
    return s.tasks?.find((x) => x.id === el.closest('article')?.dataset.id);
  }
  function resize(el: HTMLTextAreaElement) {
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 'px';
  }
  function draw() {
    const list = agenda(s);
    const q = search.value.trim().toLocaleLowerCase();
    function group(label: string, tasks: Task[]) {
      const found = tasks.filter((x) => !q || (x.title + ' ' + (x.notes ?? '')).toLocaleLowerCase().includes(q));
      if (!found.length) return '';
      const head = esc(t(label)) + ' · ' + found.length;
      const rows = found.map(row).join('');
      return label === 'Completed tasks' && !q
        ? `<details><summary>${head}</summary>${rows}</details>`
        : `<h3>${head}</h3>${rows}`;
    }
    entries.innerHTML =
      group(
        'In progress',
        (s.tasks ?? []).filter((x) => x.id === s.focus?.taskId)
      ) +
        group(
          'Today',
          list.pending.filter((x) => x.id !== s.focus?.taskId)
        ) +
        group(
          'Left from earlier',
          list.overdue.filter((x) => x.id !== s.focus?.taskId)
        ) +
        group('Upcoming', list.upcoming) +
        group('Completed tasks', (s.tasks ?? []).filter((x) => x.done).reverse()) ||
      `<p>${t(q ? 'No matches' : 'Your tasks will appear here.')}</p>`;
    for (const el of entries.querySelectorAll('textarea')) {
      const x = item(el);
      el.value = (el.matches('.entry-title') ? x?.title : x?.notes) ?? '';
      if (el.offsetWidth) resize(el);
    }
    const past = entries.querySelector('details');
    if (past)
      past.ontoggle = () => {
        if (past.open) past.querySelectorAll('textarea').forEach(resize);
      };
  }
  search.oninput = draw;
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!title.value.trim()) return;
    (s.tasks ??= []).push({
      id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
      title: title.value.trim(),
      due: dateKey(),
    });
    title.value = search.value = '';
    save();
    draw();
    title.focus();
  };
  entries.oninput = (e) => {
    const el = e.target as HTMLTextAreaElement;
    const x = item(el);
    if (!x) return;
    resize(el);
    if (el.matches('.entry-note')) {
      x.notes = el.value;
    } else if (el.value.trim() && !el.readOnly) x.title = el.value.trim().replace(/[\r\n]+/g, ' ');
    else return;
    save();
  };
  entries.onchange = (e) => {
    if (e.target instanceof HTMLTextAreaElement && e.target.matches('.entry-title')) {
      e.target.value = item(e.target)?.title ?? '';
      resize(e.target);
    }
  };
  entries.onkeydown = (e) => {
    if (
      e.key === 'Enter' &&
      !e.isComposing &&
      e.target instanceof HTMLTextAreaElement &&
      e.target.matches('.entry-title')
    ) {
      e.preventDefault();
      e.target.parentElement?.querySelector<HTMLTextAreaElement>('.entry-note')?.focus();
    }
  };
  entries.onclick = (e) => {
    const button = (e.target as HTMLElement).closest('button');
    if (!button) return;
    const x = item(button);
    if (!x || x.done || s.focus?.taskId === x.id) return;
    switch (button.dataset.op) {
      case 'edit':
        return edit(container, x, draw);
      case 'move':
        x.due = dateKey();
        save();
        break;
      case 'check':
        if (!x.minutes) a.plan(x.id);
        break;
      case 'work':
        if (!s.focus) {
          close();
          a.work(x);
        }
        return;
    }
    draw();
  };
  book.addEventListener('timerend', () => {
    const focused = document.activeElement;
    const id = focused instanceof HTMLTextAreaElement ? item(focused)?.id : undefined;
    const pos = id ? (focused as HTMLTextAreaElement).selectionStart : 0;
    draw();
    if (id) {
      const field = entries.querySelector<HTMLTextAreaElement>(
        `[data-id="${CSS.escape(id)}"] .${(focused as HTMLTextAreaElement).className}`
      );
      field?.closest('details')?.setAttribute('open', '');
      field?.focus();
      field?.setSelectionRange(pos, pos);
    }
  });
  book.showModal();
  draw();
}
