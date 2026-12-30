import { t } from './i18n';
import { insertNote, noteKeys } from './noteKeys';

const commands = [
  { name: 'bullets', label: 'Bullet list', prefix: '• ' },
  { name: 'task-list', label: 'Checklist', prefix: '☐ ' },
  { name: 'numbered', label: 'Numbered list', prefix: '1. ' },
];

// Mirror line wraps and scrolling so checkboxes stay aligned with editable plain text.
export function renderChecks(field: HTMLTextAreaElement) {
  if (!field.parentElement!.classList.contains('note-wrap')) {
    const wrap = document.createElement('div');
    wrap.className = 'note-wrap';
    field.replaceWith(wrap);
    wrap.append(field);
  }
  const wrap = field.parentElement!;
  wrap.querySelector('.checks')?.remove();
  if (!/[☐☑]/.test(field.value)) {
    field.onscroll = null;
    return;
  }
  const mirror = document.createElement('div');
  mirror.className = 'checks';
  let offset = 0;
  for (const match of field.value.matchAll(/^([ \t]*)([☐☑]) ([^\n]*)/gm)) {
    const pos = match.index + match[1].length;
    const mark = document.createElement('span');
    mark.textContent = match[2];
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.checked = match[2] === '☑';
    check.setAttribute('aria-label', match[3].trim() || t('Note item'));
    check.onchange = () => {
      const { selectionStart: a, selectionEnd: b, scrollTop } = field;
      field.focus({ preventScroll: true });
      insertNote(field, pos, pos + 1, check.checked ? '☑' : '☐', a, b);
      field.scrollTop = scrollTop;
    };
    mark.append(check);
    mirror.append(field.value.slice(offset, pos), mark);
    offset = pos + 1;
  }
  mirror.append(field.value.slice(offset) + '\u200b');
  wrap.append(mirror);
  const sync = () => {
    mirror.scrollTop = field.scrollTop;
  };
  field.onscroll = sync;
  sync();
}

export function installLists(book: HTMLElement) {
  const menu = document.createElement('div');
  menu.className = 'note-commands';
  menu.hidden = true;
  menu.setAttribute('role', 'listbox');
  menu.setAttribute('aria-label', t('List commands'));
  // Keep the menu outside the scrolling task form.
  (book.matches('.todo-edit') ? book.parentElement! : book).append(menu);
  let active: HTMLTextAreaElement | undefined;
  let options = commands,
    index = 0,
    from = 0,
    to = 0;
  function dismiss() {
    menu.hidden = true;
    active = undefined;
  }
  function choose(i: number) {
    const field = active;
    if (!field) return;
    dismiss();
    field.focus({ preventScroll: true });
    insertNote(field, from, to, options[i].prefix);
  }
  function highlight() {
    [...menu.children].forEach((el, i) => el.setAttribute('aria-selected', String(i === index)));
  }
  function update(field: HTMLTextAreaElement) {
    dismiss();
    const pos = field.selectionStart;
    if (pos !== field.selectionEnd) return;
    const before = field.value.slice(0, pos);
    const match = /^[ \t]*(\/[a-z-]*)$/i.exec(before.slice(before.lastIndexOf('\n') + 1));
    if (!match) return;
    const query = match[1].slice(1).toLowerCase();
    options = commands.filter((x) => x.name.startsWith(query) || t(x.label).toLowerCase().startsWith(query));
    if (!options.length) return;
    active = field;
    from = pos - match[1].length;
    to = pos;
    index = 0;
    menu.replaceChildren();
    options.forEach((item, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('role', 'option');
      button.innerHTML = `<b>${item.prefix}</b><span>${t(item.label)}</span><small>/${item.name}</small>`;
      button.onmousedown = (e) => e.preventDefault();
      button.onclick = () => choose(i);
      menu.append(button);
    });
    highlight();
    menu.hidden = false;
    const r = field.getBoundingClientRect();
    const probe = document.createElement('div');
    probe.className = 'note-probe';
    probe.textContent = before;
    field.parentElement!.append(probe);
    const y = r.top + probe.offsetTop + probe.offsetHeight - field.scrollTop;
    const line = parseFloat(getComputedStyle(field).lineHeight);
    probe.remove();
    menu.style.left = Math.max(6, Math.min(r.left, innerWidth - menu.offsetWidth - 6)) + 'px';
    menu.style.top =
      Math.max(6, y + menu.offsetHeight + 8 < innerHeight ? y + 4 : y - line - menu.offsetHeight - 4) + 'px';
  }
  function isNote(el: EventTarget | null): el is HTMLTextAreaElement {
    return (
      el instanceof HTMLTextAreaElement &&
      el.matches('#scratch,.entry-note,[name=notes]') &&
      el.closest('.notebook,.todo-edit') === book
    );
  }
  book.addEventListener('input', (e) => {
    const field = e.target;
    if (!isNote(field)) return;
    renderChecks(field);
    if (!(e instanceof InputEvent && e.isComposing)) update(field);
  });
  book.addEventListener('focusout', (e) => {
    if (e.target === active && !menu.contains(e.relatedTarget as Node)) dismiss();
  });
  book.addEventListener('pointerdown', (e) => {
    if (!menu.contains(e.target as Node)) dismiss();
  });
  book.addEventListener('keydown', (e) => {
    if (!active || e.target !== active || e.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      index = (index + options.length + (e.key === 'ArrowDown' ? 1 : -1)) % options.length;
      highlight();
    } else if (['Enter', 'Tab', ' '].includes(e.key) && !e.shiftKey) choose(index);
    else if (e.key === 'Escape') dismiss();
    else {
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Tab', 'Enter'].includes(e.key) || e.metaKey || e.ctrlKey)
        dismiss();
      return;
    }
    e.preventDefault();
  });

  book.addEventListener('keydown', (e) => {
    if (isNote(e.target)) noteKeys(e);
  });
}
