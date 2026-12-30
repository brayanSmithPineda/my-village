import { installLists, renderChecks } from './noteLists';
import { keyGuide } from './noteKeys';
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
  const expandIcon =
    '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M14 4h6v6m0-6-7 7M4 14v6h6m-6 0 7-7"/></svg>';
  book.innerHTML = `
    <header><div><small>${new Date().toLocaleDateString(language, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    })}</small>
    <h2>${t('Notebook')}</h2></div>
    <div class="reading-size"><button data-size="-2" aria-label="${t('Smaller text')}" title="${t(
    'Smaller text'
  )}">A−</button><button data-size="2" aria-label="${t('Larger text')}" title="${t('Larger text')}">A+</button></div>
    <button data-close>${t('Done')}</button></header>
    <div class="pages">
      <aside><div class="pad-head"><label for="scratch">${t('Scratchpad')}</label>
      <button data-expand>${expandIcon}${t('Expand')}</button></div>
      <textarea id="scratch" maxlength="30000" placeholder="${t(
        'Write a note or type / for lists…'
      )}"></textarea></aside>
      <div class="divider" role="separator" tabindex="0" aria-label="${t('Resize scratchpad')}" title="${t(
    'Resize scratchpad'
  )}"></div>
      <main><form><input maxlength="120" required placeholder="${t('Add a task…')}" aria-label="${t(
    'Task name'
  )}"><button aria-label="${t('Add task')}">＋</button></form>
      <input type="search" placeholder="${t('Search tasks and notes')}" aria-label="${t('Search tasks and notes')}">
      <div class="entries"></div></main>
    </div><section class="writing" hidden><h3></h3></section><footer>${keyGuide()}<span role="status"></span></footer><div data-editor></div>`;
  host.onclick = host.onsubmit = host.onchange = null;
  host.replaceChildren(book);
  const entries = book.querySelector<HTMLElement>('.entries')!;
  const container = book.querySelector<HTMLElement>('[data-editor]')!;
  const search = book.querySelector<HTMLInputElement>('[type=search]')!;
  const form = book.querySelector('form')!;
  const title = form.querySelector('input')!;
  const pad = book.querySelector('textarea')!;
  pad.value = s.scratchpad ?? '';
  const status = book.querySelector('[role=status]')!;
  installLists(book);
  renderChecks(pad);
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
  const pages = book.querySelector<HTMLElement>('.pages')!;
  const writer = book.querySelector<HTMLElement>('.writing')!;
  const back = book.querySelector<HTMLButtonElement>('[data-close]')!;
  const divider = book.querySelector<HTMLElement>('.divider')!;
  const small = matchMedia('(max-width: 680px)');
  const key = 'city2027:notebook:';
  let font = Number(localStorage.getItem(key + 'font')) || 18;
  function reflow() {
    // Batch layout reads so dragging the divider stays smooth on long lists.
    const fields = [...entries.querySelectorAll('textarea')].filter((el) => el.offsetWidth);
    const offsets = fields.map((el) => el.scrollTop);
    fields.forEach((el) => (el.style.height = 'auto'));
    const heights = fields.map((el) => el.scrollHeight);
    fields.forEach((el, i) => (el.style.height = heights[i] + 'px'));
    fields.forEach((el, i) => {
      if (offsets[i]) el.scrollTop = offsets[i];
    });
  }
  function setFont(n: number) {
    font = Math.max(16, Math.min(24, n));
    book.style.setProperty('--writing-size', font + 'px');
    for (const b of book.querySelectorAll<HTMLButtonElement>('[data-size]')) {
      const change = Number(b.dataset.size);
      b.disabled = font + change < 16 || font + change > 24;
      b.onclick = () => {
        setFont(font + change);
        localStorage.setItem(key + 'font', String(font));
      };
    }
    reflow();
  }
  setFont(font);
  let split = 0;
  const layoutKey = () => key + (small.matches ? 'height' : 'width');
  function layout(n: number) {
    const mobile = small.matches;
    const min = mobile ? 22 : 30,
      max = mobile ? 80 : 56;
    split = Math.round(Math.max(min, Math.min(max, n)));
    divider.setAttribute('aria-orientation', mobile ? 'horizontal' : 'vertical');
    divider.setAttribute('aria-valuemin', String(min));
    divider.setAttribute('aria-valuemax', String(max));
    divider.setAttribute('aria-valuenow', String(split));
    pages.style.setProperty('--pad', split + '%');
  }
  const restore = () => layout(Number(localStorage.getItem(layoutKey())) || (small.matches ? 32 : 42));
  restore();
  small.addEventListener('change', restore);
  let previousWidth = 0;
  const observer = new ResizeObserver(([entry]) => {
    const width = entry.contentRect.width;
    if (width && previousWidth !== width) reflow();
    previousWidth = width;
  });
  observer.observe(book.querySelector('main')!);
  divider.onpointerdown = (e) => {
    if (e.button !== 0) return;
    divider.setPointerCapture(e.pointerId);
    const rect = pages.getBoundingClientRect();
    const start = split;
    divider.onpointermove = (move) => {
      const delta = small.matches ? (move.clientY - e.clientY) / rect.height : (e.clientX - move.clientX) / rect.width;
      layout(start + 100 * delta);
    };
  };
  divider.onlostpointercapture = () => {
    divider.onpointermove = null;
    localStorage.setItem(layoutKey(), String(split));
  };
  divider.onkeydown = (e) => {
    const keys = small.matches ? ['ArrowUp', 'ArrowDown'] : ['ArrowRight', 'ArrowLeft'];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    layout(split + (keys[0] === e.key ? -4 : 4));
    localStorage.setItem(layoutKey(), String(split));
  };
  let restoreNote: (() => void) | undefined;
  let timerEnded = false;
  // Move the actual field so expanding preserves the note and its edit history.
  function expand(field: HTMLTextAreaElement) {
    const task = item(field);
    const scroller = small.matches ? pages : book.querySelector('main')!;
    const scroll = scroller.scrollTop;
    const place = document.createComment('note');
    const wrap = field.parentElement!;
    wrap.replaceWith(place);
    writer.querySelector('h3')!.textContent = task?.title ?? t('Scratchpad');
    writer.append(wrap);
    if (task)
      field.oninput = () => {
        task.notes = field.value;
        save();
      };
    writer.hidden = false;
    book.classList.add('expanded');
    back.textContent = t('Back');
    field.focus();
    restoreNote = () => {
      restoreNote = undefined;
      if (task) field.oninput = null;
      place.replaceWith(wrap);
      writer.hidden = true;
      book.classList.remove('expanded');
      back.textContent = t('Done');
      field.focus({ preventScroll: true });
      if (timerEnded) {
        timerEnded = false;
        book.dispatchEvent(new Event('timerend'));
      } else {
        reflow();
        scroller.scrollTop = scroll;
      }
    };
  }
  book.querySelector<HTMLButtonElement>('aside [data-expand]')!.onclick = () => expand(pad);
  const close = () => {
    if (restoreNote) return restoreNote();
    observer.disconnect();
    small.removeEventListener('change', restore);
    book.close();
    book.remove();
    a.refresh();
  };
  back.onclick = close;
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
    </div><div class="note-line"><textarea class="entry-note" rows="1" maxlength="12000" aria-label="${t(
      'Task notes'
    )}" placeholder="${t('Add notes or type /…')}"></textarea><button data-expand aria-label="${t('Expand note')}" title="${t(
      'Expand note'
    )}">${expandIcon}</button></div>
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
    }
    for (const note of entries.querySelectorAll<HTMLTextAreaElement>('.entry-note')) renderChecks(note);
    reflow();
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
    const el = e.target;
    if (!(el instanceof HTMLTextAreaElement)) return;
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
      e.target.closest('article')?.querySelector<HTMLTextAreaElement>('.entry-note')?.focus();
    }
  };
  entries.onclick = (e) => {
    const button = (e.target as HTMLElement).closest('button');
    if (!button) return;
    const x = item(button);
    if (button.hasAttribute('data-expand')) return expand(button.parentElement!.querySelector('textarea')!);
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
    if (restoreNote) {
      timerEnded = true;
      return;
    }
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
