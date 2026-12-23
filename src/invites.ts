import { t, language } from './i18n';
import { valley } from './square';
import { esc } from './store';

export function invitation(
  code: string,
  base: string = import.meta.env.VITE_INVITE_BASE_URL || location.origin + location.pathname,
) {
  const link = new URL(base);
  link.search = '';
  link.hash = '';
  link.searchParams.set('friend', code);
  if (language === 'es') link.searchParams.set('lang', 'es');
  const url = link.protocol === 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(link.hostname) ? link.href : '';
  const title = t('Join my village');
  const text =
    (language === 'es'
      ? '¡Únete a mi aldea! Al conectarnos ganamos 50 monedas cada uno. Completa una sesión de concentración para desbloquear un accesorio para ambos. Mi código de amistad es '
      : 'Join my village! We’ll each get 50 coins when we connect. Finish a focus timer to unlock a charm for both of us. My friend code is ') +
    code +
    '.';
  return { code, url, title, text, message: url ? text + ' ' + url : text };
}
export function gameLink() {
  const title = t('My Village'),
    url = new URL(location.pathname, location.origin).href + (language === 'es' ? '?lang=es' : '');
  const text =
    language === 'es'
      ? 'Estoy construyendo una aldea mientras cumplo mis metas. ¡Crea la tuya gratis! 🏡'
      : 'I’m growing a village by focusing on my goals. Start yours for free! 🏡';
  return { title, url, text, message: text + ' ' + url, code: '' };
}
type Invite = ReturnType<typeof invitation>;
export function shareOptions({ url, text, message, title }: Invite) {
  const enc = encodeURIComponent;
  const platforms = [
    ['WhatsApp', 'WA', 'wa', 'https://wa.me/?text=' + enc(message)],
    ['Email', '✉', 'mail', 'mailto:?subject=' + enc(title) + '&body=' + enc(message)],
    ['Facebook', 'f', 'fb', url ? 'https://www.facebook.com/sharer/sharer.php?u=' + enc(url) : ''],
    ['Instagram', '◎', 'ig', ''],
    ['TikTok', '♪', 'tt', ''],
    ['X', '𝕏', 'x', 'https://twitter.com/intent/tweet?text=' + enc(text) + (url ? '&url=' + enc(url) : '')],
    ['Telegram', '➤', 'tg', url ? 'https://t.me/share/url?url=' + enc(url) + '&text=' + enc(text) : ''],
    ['More apps', '•••', 'more', ''],
  ];
  return `<div class="invite-platforms">${platforms
    .map(([label, icon, id, href]) => {
      const inside = `<i aria-hidden="true" class="brand-${id}">${icon}</i>${label}`;
      return href
        ? `<a data-channel="${id}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${inside}</a>`
        : `<button data-n="${id === 'more' ? 'share' : 'story'}" data-id="${label}">${inside}</button>`;
    })
    .join('')}</div>`;
}
export function sharedVillage() {
  document.dispatchEvent(new CustomEvent('village-shared'));
}

export async function shareInvite(invite: Invite, copyOnly: boolean) {
  const { title, text, url, code, message } = invite;
  if (!copyOnly && navigator.share) {
    try {
      await navigator.share({ title, text, ...(url ? { url } : {}) });
      sharedVillage();
      return '';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return '';
    }
  }
  const value = copyOnly ? url || code : message;
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    window.prompt(t(code ? 'Copy this invitation' : 'Copy the game link'), value);
    return '';
  }
  sharedVillage();
  if (!code) return copyOnly ? 'Game link copied.' : 'Message copied. Paste it into any app.';
  return copyOnly ? (url ? 'Invite link copied.' : 'Friend code copied.') : 'Invitation copied. Paste it into any app.';
}
// Render locally. No contact information or personal goals are embedded in the card.
export async function inviteCard({ url, code }: Invite, photo?: HTMLCanvasElement) {
  const qr = await import('qrcode');
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1920;
  const ctx = c.getContext('2d')!;
  const sky = ctx.createLinearGradient(0, 0, 0, 1920);
  sky.addColorStop(0, '#15233f');
  sky.addColorStop(0.55, '#284966');
  sky.addColorStop(1, '#101c35');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, c.width, c.height);
  const line = (txt: string, y: number, size: number, color = '#ffffff') => {
    ctx.font = 'bold ' + size + 'px system-ui';
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.fillText(t(txt), 540, y, 960);
  };
  line('MY VILLAGE', 255, 40, '#ffcf6d');
  line(code ? 'Let’s build a' : 'Focus and grow', 395, 105);
  line(code ? 'village together' : 'your village', 510, 105);
  if (photo) ctx.drawImage(photo, 0, 557, 1080, 450);
  else {
    const art = new Image();
    art.src =
      'data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(
        valley(3000, false, false).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="381" '),
      );
    await art.decode();
    ctx.drawImage(art, 0, 602, 1080, 381);
  }
  line(code ? 'Scan to join me' : 'Scan to play', 1095, 48, '#b5f6de');
  const canvas = await qr.toCanvas(url || code, { width: 440, margin: 4, errorCorrectionLevel: 'M' });
  ctx.drawImage(canvas, 320, 1150);
  line(code || new URL(url).hostname, 1690, code ? 70 : 48, '#ffcf6d');
  const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, 'image/png'));
  if (!blob) throw Error('Could not make a card. Copy the invite instead.');
  return new File([blob], code ? 'my-village-invite.png' : 'my-village.png', { type: 'image/png' });
}
