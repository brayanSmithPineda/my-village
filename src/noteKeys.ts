import { t } from './i18n';

const indent = '  ';
const list = /^([ \t]*)((?:[-*+] )?\[[ xX]\] |[-*+•☐☑] |(\d{1,8})[.)] )/;
const modeKey = 'city2027:tab-navigation';

export function noteKeys(e: KeyboardEvent) {
  const field = e.target;
  if (!(field instanceof HTMLTextAreaElement) || field.readOnly || e.isComposing || e.defaultPrevented || e.altKey)
    return;
  const { value, selectionStart: a, selectionEnd: b } = field;
  const shortcut = e.ctrlKey || e.metaKey;
  if (e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'm') {
    e.preventDefault();
    const navigation = localStorage.getItem(modeKey) !== 'on';
    localStorage.setItem(modeKey, navigation ? 'on' : 'off');
    const status = field.closest('.notebook')?.querySelector('[role=status]');
    if (status) status.textContent = t(navigation ? 'Tab moves focus' : 'Tab indents');
    return;
  }
  if (e.key === ' ' && !shortcut && a === b) {
    const prefix = /^[ \t]*(?:[-*+] )?(\[[ xX]?\])$/.exec(value.slice(0, a).split('\n').pop()!);
    if (prefix) {
      e.preventDefault();
      const from = a - prefix[0].trimStart().length;
      insertNote(field, from, a, /x/i.test(prefix[1]) ? '☑ ' : '☐ ');
    }
    return;
  }
  if (e.key === 'Tab') {
    if (shortcut || localStorage.getItem(modeKey) === 'on') return;
  } else if (e.key !== 'Enter' || e.shiftKey) return;
  const start = value.slice(0, a).lastIndexOf('\n') + 1;
  const end = value.indexOf('\n', a);
  const line = value.slice(start, end < 0 ? undefined : end);
  const marker = list.exec(line);
  function replace(from: number, to: number, text: string, left = from + text.length, right = left) {
    e.preventDefault();
    insertNote(field as HTMLTextAreaElement, from, to, text, left, right);
  }
  if (e.key === 'Tab') {
    if (a === b && !e.shiftKey && !marker) return replace(a, b, indent);
    const until = value.indexOf('\n', Math.max(a, b - 1));
    const stop = until < 0 ? value.length : until;
    const lines = value.slice(start, stop).split('\n');
    const updated = lines.map((x) => (e.shiftKey ? x.replace(/^(?: {1,2}|\t)/, '') : indent + x));
    const text = updated.join('\n');
    const delta = updated[0].length - lines[0].length;
    const left = Math.max(start, a + delta);
    replace(start, stop, text, left, a === b ? left : Math.max(left, b + text.length - (stop - start)));
    return;
  }
  if (shortcut) {
    const tick = /^([ \t]*)([☐☑]) /.exec(line);
    if (tick) {
      const pos = start + tick[1].length;
      return replace(pos, pos + 1, tick[2] === '☐' ? '☑' : '☐', a, b);
    }
    const pos = start + /^[ \t]*/.exec(line)![0].length;
    const content = marker ? start + marker[0].length : pos;
    const adjust = (n: number) => Math.max(content, n) + pos + 2 - content;
    replace(pos, content, '☐ ', adjust(a), adjust(b));
    return;
  }
  if (a !== b) return;
  if (marker && a >= start + marker[0].length) {
    const [prefix, space, token, num] = marker;
    if (!line.slice(prefix.length).trim()) return replace(start, start + line.length, '');
    const next = num ? token.replace(num, String(Number(num) + 1)) : token.replace('☑', '☐').replace(/\[[xX]\]/, '[ ]');
    return replace(a, b, '\n' + space + next);
  }
  const spaces = /^[ \t]+/.exec(line)?.[0];
  if (spaces && a >= start + spaces.length) {
    if (spaces === line) return replace(start, a, '');
    replace(a, b, '\n' + spaces);
  }
}

export function keyGuide() {
  const rows = [
    ['/', 'Choose bullets, a numbered list or a checklist'],
    ['Tab / Shift+Tab', 'Indent or outdent selected lines'],
    ['-  ·  1.  ·  [ ]', 'Add a space after a marker to start a list'],
    ['Enter', 'Continue a list or exit an empty item'],
    ['Shift+Enter', 'Insert a plain line break'],
    ['⌘ / Ctrl + Enter', 'Add or toggle a checkbox in notes'],
    ['Ctrl+M', 'Switch Tab between indentation and navigation'],
  ];
  return `<button type="button" class="keys-toggle" popovertarget="note-keys">⌨ ${t('Shortcuts')}</button>
    <div id="note-keys" popover><button type="button" popovertarget="note-keys" aria-label="${t('Close')}">✕</button>
    <b>${t('Shortcuts')}</b>${rows.map(([key, action]) => `<p><kbd>${key}</kbd>${t(action)}</p>`).join('')}</div>`;
}

// Keep edits in the browser's undo stack and use the same input path as typing.
export function insertNote(
  field: HTMLTextAreaElement,
  from: number,
  to: number,
  text: string,
  left = from + text.length,
  right = left
) {
  const value = field.value;
  if (value.length - to + from + text.length > field.maxLength) return;
  const expected = value.slice(0, from) + text + value.slice(to);
  if (expected === value) return;
  field.setSelectionRange(from, to);
  document.execCommand(text ? 'insertText' : 'delete', false, text);
  if (field.value === value) {
    field.setRangeText(text, from, to, 'end');
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }
  field.setSelectionRange(left, right);
}
