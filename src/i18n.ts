import { es } from './es';

const key = 'city2027:language';
function initialPreference() {
  if (typeof window === 'undefined') return 'en';
  const saved = localStorage.getItem(key);
  if (saved === 'en' || saved === 'es') return saved;
  const hint = new URLSearchParams(location.search).get('lang');
  if (hint === 'es' || hint === 'en') {
    localStorage.setItem(key, hint);
    return hint;
  }
  return null;
}
const preference = initialPreference();
export let language = preference === 'es' || (!preference && /^es(-|$)/i.test(navigator.language)) ? 'es' : 'en';
export function t(text: string): string {
  return language === 'es' && Object.hasOwn(es, text) ? es[text] : text;
}
// Only built-in goals have translated labels. Custom names stay as written.
const presets = new Set([
  'Code & Build',
  'Math',
  'Health',
  'English',
  'Creator',
  'Money & Sales',
  'Build for 1 focused hour',
  '20 minutes of math',
  'Move 30 minutes',
  '15 minutes speaking or listening',
  'Make or post one thing',
  'One sales action (pitch, DM, offer)',
]);
export const goalText = (name: string) => (presets.has(name) ? t(name) : name);
function updateDocument() {
  document.documentElement.lang = language;
  document.title = t('My Village');
}
if (typeof document !== 'undefined') updateDocument();
export function languagePicker() {
  return `<label class="language" translate="no"><span>${language === 'es' ? 'Idioma' : 'Language'}</span><select data-language aria-label="Language / Idioma"><option value="en" lang="en" ${language === 'en' ? 'selected' : ''}>English</option><option value="es" lang="es" ${language === 'es' ? 'selected' : ''}>Español</option></select></label>`;
}
export function bindLanguage(host: HTMLElement, redraw: () => void) {
  const select = host.querySelector<HTMLSelectElement>('[data-language]');
  if (select)
    select.onchange = () => {
      language = select.value === 'es' ? 'es' : 'en';
      localStorage.setItem(key, language);
      updateDocument();
      redraw();
    };
}

const verbs: Record<string, string> = {
  coding: 'programando',
  stretching: 'haciendo estiramientos',
  'solving problems': 'resolviendo problemas',
  'practicing English': 'practicando inglés',
  'making calls': 'haciendo llamadas',
  filming: 'grabando',
  working: 'trabajando',
};
function phrase(text: string): string {
  if (Object.hasOwn(es, text)) return es[text];
  const decorated = text.match(/^([^\p{L}\p{N}]+)([\p{L}].*)$/u);
  if (decorated) return decorated[1] + phrase(decorated[2]);
  if (text.endsWith(' +2 ♥')) return t(text.slice(0, -5)) + ' +2 ♥';
  if (text.includes(' · ')) return text.split(' · ').map(phrase).join(' · ');
  return text
    .replace(/(\d+) sec\b/g, '$1 s')
    .replace(/^(.+) moved in! 🏠$/, '¡$1 ya vive aquí! 🏠')
    .replace(/^(.+) added to the garden\.$/, (_, item) => 'En tu jardín: ' + t(item) + '.')
    .replace(/^(.+) applied\.$/, (_, item) => 'Color aplicado: ' + t(item) + '.')
    .replace(
      /^(.+) complete!$/,
      (_, item) => '¡Construcción terminada: ' + t(item.replace('Look what we built together! ', '')) + '!',
    )
    .replace(
      /^We built this together while you worked on (.+)\.$/,
      (_, goal) => 'Lo construimos juntos mientras trabajabas en ' + t(goal) + '.',
    )
    .replace(/^Fruit tree #/, 'Árbol frutal #')
    .replace(/^(\d+) hours? of focus with (.+)\.$/, 'Horas de concentración con $2: $1.')
    .replace(/^(.+) letters$/, '$1 cartas')
    .replace(/^(\d+) gifts\. Write a letter in Reflections\.$/, '$1 regalos. Escribe una carta en Reflexiones.')
    .replace(/^Sealed until December 25, (\d+) when signed in$/, 'Si inicias sesión, se abrirá el 25 de diciembre de $1')
    .replace(/^(.+) check-ins$/, '$1 metas cumplidas')
    .replace(
      /^Reach (.+) with (\d+) completed projects? or (\d+) active days\. Your chosen house appears at 3 projects or 14 active days\.$/,
      (_, name, n, d) =>
        'Próxima etapa: ' +
        t(name) +
        '. Completa ' +
        n +
        (n === '1' ? ' proyecto' : ' proyectos') +
        ' o suma ' +
        d +
        ' días activos. Tu casa aparecerá al completar 3 proyectos o sumar 14 días activos.',
    )
    .replace(
      /^Every completed blueprint adds to your home. (\d+) more to unlock (.+)\.$/,
      (_, n, stage) => 'Cada proyecto mejora tu casa. Para desbloquear «' + t(stage) + '» te faltan ' + n + '.',
    )
    .replace(
      /^Every completed blueprint adds to your home. All upgrades complete!$/,
      '¡Completaste todas las mejoras de tu casa!',
    )
    .replace(/^(.+)'s village$/, 'Aldea de $1')
    .replace(/^(\d+) landmarks built\.$/, 'Edificios terminados: $1.')
    .replace(/^(\d+) landmarks$/, '$1 edificios')
    .replace(/^Level /, 'Nivel ')
    .replace(/^(\d+) hearts$/, '$1 corazones')
    .replace(/^(\d+) to (.+)$/, (_, n, name) => n + ' para ' + t(name))
    .replace(/^Invite on /, 'Invitar por ')
    .replace(
      /^Share the QR card to (.+) or save it to upload later. For a direct message, copy the (link|code)\.$/,
      (_, app, kind) =>
        'Comparte la tarjeta QR en ' +
        app +
        ' o guárdala para después. Para un mensaje directo, copia el ' +
        (kind === 'link' ? 'enlace' : 'código') +
        '.',
    )
    .replace(
      /^Signed in as (.+)\. Tasks, visions and journal entries are private. Friends see your village and focus contributions\.$/,
      'Sesión de $1. Tus tareas, planes y diario son privados. Tus amigos ven tu aldea y el tiempo que aportas.',
    )
    .replace(/^Focus with /, 'Sesión con ')
    .replace(/^With /, 'Con ')
    .replace(
      /^Start a timer to invite them\. They can join while you work\./,
      'Inicia una sesión para invitar a tu amigo. Puede unirse mientras trabajas.',
    )
    .replace(
      /^(\d+) min left in their session\. Pick your own duration\./,
      'Quedan $1 minutos en su sesión. Elige tu duración.',
    )
    .replace(
      /Each of you earns 3 extra coins for finishing a joined timer. Tasks stay private\.$/,
      'Cada uno ganará 3 monedas extra al terminar la sesión compartida. Las tareas son privadas.',
    )
    .replace(/^focused for /, 'se concentró durante ')
    .replace(/^built (.+)$/, (_, name) => 'construyó ' + t(name))
    .replace(/^Adopt (.+)$/, 'Adoptar a $1')
    .replace(
      /^Pick 1–3 habits. (.+) builds while you focus. You can change these later\.$/,
      'Elige de 1 a 3 hábitos. $1 construirá mientras te concentras. Puedes cambiarlos después.',
    )
    .replace(
      /^(.+) builds while you focus. Finish the timer to complete this habit\.$/,
      '$1 construirá mientras te concentras. Termina la sesión para completar este hábito.',
    )
    .replace(
      /^(.+) builds while you focus. ✓ Done today. You can keep building\.$/,
      '$1 construirá mientras te concentras. ✓ Meta cumplida hoy. Puedes seguir construyendo.',
    )
    .replace(
      /^(.+) is (.+?) with you\. (.*)$/,
      (_, name, verb, task) =>
        name + ' está ' + (Object.hasOwn(verbs, verb) ? verbs[verb] : verb) + ' contigo. ' + goalText(task),
    )
    .replace(
      /^Just (\d+) more minutes to finish our (.+)!$/,
      (_, n, item) => '¡Solo faltan ' + n + ' min para terminar ' + t(item) + '!',
    )
    .replace(/^(.+) ✎$/, (_, name) => t(name) + ' ✎')
    .replace(/^(.+) (\d+%)$/, (_, name, p) => t(name) + ' ' + p)
    .replace(/^Edit (.+)$/, (_, name) => 'Editar ' + t(name))
    .replace(/^Focus on (.+)$/, (_, name) => 'Concentrarme en ' + t(name))
    .replace(/^Colour /, 'Color ')
    .replace(/^Restore /, 'Restaurar ')
    .replace(/^Lv /, 'Nv. ')
    .replace(/^Gifts open in (\d+)d$/, 'Regalos en $1 días')
    .replace(/^Today ·$/, 'Hoy ·')
    .replace(/^(.*) today$/, '$1 hoy')
    .replace(/^(.*) of (\d+) min$/, '$1 de $2 min')
    .replace(/^(.+) added to your garden$/, '$1 en tu jardín')
    .replace(/^(\d+) min left$/, 'Quedan $1 min')
    .replace(/^(\d+:\d+) left$/, 'Quedan $1')
    .replace(/^(\d+ \/ \d+) days this week$/, '$1 días esta semana')
    .replace(/^(\d+ \/ \d+) min this week$/, '$1 min esta semana')
    .replace(/^Keep (.+)$/, (_, item) => 'Conservar ' + t(item))
    .replace(/^Choose (.+)$/, (_, item) => 'Elegir ' + t(item))
    .replace(
      /^(\d+) of (\d+) garden spots filled. You keep items you put away\.$/,
      '$1 de $2 espacios ocupados. Conservas los objetos que guardas.',
    )
    .replace(/^Place ×/, 'Colocar ×')
    .replace(/^(.+) & you$/, '$1 y tú')
    .replace(/^This week with /, 'Esta semana con ')
    .replace(/^Day (\d+) with /, 'Día $1 con ')
    .replace(/^Day (\d+)$/, 'Día $1')
    .replace(/^Friendship level /, 'Nivel de amistad ')
    .replace(/^(\d+) points to level (\d+)$/, '$1 puntos para el nivel $2')
    .replace(/^FOCUS GARDEN$/, 'JARDÍN DE CONCENTRACIÓN')
    .replace(/^(\d+) TREES?$/, (_, n) => (n === '1' ? '1 ÁRBOL' : n + ' ÁRBOLES'))
    .replace(
      /^(\d+) min until (.+)$/,
      (_, n, next) => n + ' min para ' + t(next.charAt(0).toUpperCase() + next.slice(1)).toLowerCase(),
    )
    .replace(/^(\d+) min focused$/, '$1 min de concentración')
    .replace(/^(\d+) min together$/, '$1 min juntos')
    .replace(/^(\d+) focus sessions? finished$/, 'Sesiones terminadas: $1')
    .replace(/^(\d+) active days?$/, (_, n) => (n === '1' ? '1 día activo' : n + ' días activos'))
    .replace(/^(\d+) day best streak$/, 'Mejor racha: $1 días')
    .replace(/^(\d+) days$/, '$1 días')
    .replace(/^(\d+) projects?$/, (_, n) => (n === '1' ? '1 proyecto' : n + ' proyectos'))
    .replace(/^(\d+) builds?$/, 'Construcciones: $1')
    .replace(/^(\d+) new trees?$/, 'Árboles nuevos: $1')
    .replace(/^(\d+) milestones?$/, 'Logros: $1')
    .replace(
      /^Sent to (.+)\. Open it on this device and tap the sign-in link. If the email shows a code instead, type it here:$/,
      'Enviamos un correo a $1. Ábrelo en este dispositivo y toca el enlace. Si recibiste un código, escríbelo aquí.',
    )
    .replace(
      /^Save the card for (.+) or copy the link into a message\.$/,
      'Guarda la tarjeta para $1 o copia el enlace en un mensaje.',
    );
}
export function uiText(value: string) {
  if (language === 'en') return value;
  return value.replace(/^(\s*)(.*?)(\s*)$/s, (_, start, text, end) => start + phrase(text) + end);
}
// Translate only the freshly rendered UI. Never change form values, IDs or saved data.
export function localize(root: HTMLElement) {
  if (language === 'en') return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement;
    if (
      !el ||
      el.closest(
        'textarea,code,svg,[translate=no],.saved-focus span,.n-person b,.n-person h3,.n-event b,.buddy-note[data-act=pet] b,.first,.stopbtn .txt',
      )
    )
      continue;
    const value = node.nodeValue!;
    if (!/[a-z]/i.test(value)) continue;
    if (el.matches('.profile b')) {
      node.nodeValue = value.replace(/ · Lv (\d+)$/, ' · Nv. $1');
    } else if (
      el.matches(
        '[data-choice], .goal-text b, .goal-text small:first-of-type, [data-pick] b, .goal-sheet .route-head span, .picker .route-head span, .goal-sheet h3:not([translate])',
      )
    ) {
      const label = value.endsWith(' ✎') ? value.slice(0, -2) : value;
      const split = el.matches('[data-choice],[data-pick] b,.route-head span') ? label.indexOf(' ') + 1 : 0;
      node.nodeValue = label.slice(0, split) + goalText(label.slice(split)) + value.slice(label.length);
    } else node.nodeValue = uiText(value);
  }
  for (const el of root.querySelectorAll('[aria-label],[placeholder],[title],[alt]')) {
    if (el.closest('[translate=no]')) continue;
    for (const attr of ['aria-label', 'placeholder', 'title', 'alt']) {
      const value = el.getAttribute(attr);
      if (value) el.setAttribute(attr, uiText(value));
    }
  }
}
