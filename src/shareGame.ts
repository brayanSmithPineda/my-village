import { dateKey, type State } from './store';
import { dailyFocus } from './together';
import type { HudActions } from './hud';
import { localize, uiText } from './i18n';
import { gameLink, sharedVillage, inviteCard, shareInvite, shareOptions } from './invites';

export function shareGame(host: HTMLElement, capture: () => Promise<HTMLCanvasElement> | undefined, state: State, record: HudActions['shareWeek']) {
  const earned = state.sharedBuddy || state.social?.companion;
  const start = new Date();
  start.setDate(start.getDate() - 6);
  const since = dateKey(start), today = dateKey();
  const recent = (day: string) => day >= since && day <= today;
  let seconds = 0;
  for (const [day, time] of dailyFocus(state)) if (recent(day)) seconds += time;
  const built = state.builds?.filter((b) => b.village && recent(b.day)).length ?? 0;
  const stats = Math.floor(seconds / 60) + ' ' + uiText('min focused') + ' · ' + built + ' ' + uiText(built === 1 ? 'building' : 'buildings');
  const available = !state.focus && (seconds || built || Object.entries(state.checkins).some(([day, goals]) => recent(day) && goals.length));
  const controller = new AbortController();
  let clip: File | undefined, videoUrl = '';
  const game = gameLink();
  host.onclick = host.onsubmit = host.onchange = null;
  host.innerHTML = `<div class="modal"><section class="sheet game-share" role="dialog" aria-modal="true" aria-label="Share game">
 <button class="close" aria-label="Close">✕</button>
 <p class="kicker">My Village</p><h3>Share the game</h3>
 <p class="muted">Anyone with the link can start their own village. No sign-in needed.</p>
 ${earned ? '' : '<p class="kicker" data-share-reward>Share or copy the link to unlock a second buddy.</p>'}
 <div class="game-url"><input readonly aria-label="Game link" value="${game.url}"><button class="primary" data-n="copy">Copy link</button></div>
 ${available ? `<div class="game-card"><button class="ghost" data-n="week">Preview my week</button><small>${stats}</small></div>
 <div class="game-card week-preview" hidden></div>` : ''}
 ${shareOptions(game)}
 <div class="game-card invite-preview" hidden></div>
 <p role="status">To connect your villages, use Friends.</p>
 </section></div>`;
  localize(host);
  const modal = host.firstElementChild as HTMLElement;
  const status = modal.querySelector<HTMLElement>('[role=status]')!;
  const card = modal.querySelector<HTMLElement>('.invite-preview')!;
  let file: File | undefined,
    image = '';
  const close = () => {
    controller.abort();
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    if (image) URL.revokeObjectURL(image);
    modal.remove();
    document.querySelector<HTMLButtonElement>('.share-game')?.focus();
  };
  modal.querySelector('input')!.onclick = (e) => (e.target as HTMLInputElement).select();
  modal.querySelector<HTMLButtonElement>('.close')!.focus();
  modal.onkeydown = (e) => {
    if (e.key === 'Escape') close();
  };
  modal.onclick = async (e) => {
    const target = e.target as HTMLElement;
    if (target.closest('a[data-channel], .invite-preview a[download]')) sharedVillage();
    if (target === modal || target.closest('.close')) return close();
    const button = target.closest('button');
    if (!button) return;
    const op = button.dataset.n;
    if (op === 'week') {
      const preview = modal.querySelector<HTMLElement>('.week-preview')!;
      button.disabled = true;
      button.textContent = uiText('Recording…');
      try {
        clip = await record(since, stats, controller.signal);
        if (!clip) throw Error();
        if (!modal.isConnected) return;
        videoUrl = URL.createObjectURL(clip);
        button.parentElement!.remove();
        preview.hidden = false;
        preview.innerHTML = `<video controls playsinline muted loop autoplay width="144" src="${videoUrl}"></video>
          <div><a download="${clip.name}" href="${videoUrl}">Save video</a>
          ${navigator.canShare?.({ files: [clip] }) ? '<button class="ghost" data-n="send-video">Share video</button>' : ''}</div>`;
        localize(preview);
        preview.scrollIntoView({block:'nearest'});
      } catch {
        button.textContent = uiText('Video unavailable');
        status.textContent = uiText('Save a village card instead.');
      }
    } else if (op === 'send-video' && clip) {
      try {
        await navigator.share({ files: [clip] });
        sharedVillage();
      } catch (error) {
        if ((error as Error).name !== 'AbortError') status.textContent = uiText('Save the video to share it later.');
      }
    } else if (op === 'copy' || op === 'share') {
      const result = await shareInvite(game, op === 'copy');
      if (result) status.textContent = uiText(result);
    } else if (op === 'story') {
      status.textContent = uiText('Save the card for ' + button.dataset.id + ' or copy the link into a message.');
      if (!card.hidden) return;
      card.hidden = false;
      card.textContent = uiText('Creating your village card…');
      try {
        file = await inviteCard(game, await capture());
        if (!modal.isConnected) return;
        image = URL.createObjectURL(file);
        card.innerHTML = `<img alt="Village card with a QR code to play" src="${image}"><div><a href="${image}" download="my-village.png">Save card</a>${navigator.canShare?.({ files: [file] }) ? '<button class="ghost" data-n="send-card">Share card</button>' : ''}</div>`;
        localize(card);
        status.scrollIntoView({ block: 'nearest' });
      } catch {
        card.hidden = true;
        status.textContent = uiText('Couldn’t create the card. Copy the game link instead.');
      }
    } else if (op === 'send-card' && file) {
      try {
        await navigator.share({ files: [file] });
        sharedVillage();
      } catch (error) {
        if ((error as Error).name !== 'AbortError')
          status.textContent = uiText('Save the card and share it from your photos.');
      }
    }
  };
}
