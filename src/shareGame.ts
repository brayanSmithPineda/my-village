import { localize, uiText } from './i18n';
import { gameLink, sharedVillage, inviteCard, shareInvite, shareOptions } from './invites';

export function shareGame(host: HTMLElement, capture: () => Promise<HTMLCanvasElement> | undefined, earned: boolean) {
  const game = gameLink();
  host.onclick = host.onsubmit = host.onchange = null;
  host.innerHTML = `<div class="modal"><section class="sheet game-share" role="dialog" aria-modal="true" aria-label="Share game">
 <button class="close" aria-label="Close">✕</button>
 <p class="kicker">My Village</p><h3>Share the game</h3>
 <p class="muted">Anyone with the link can start their own village. No sign-in needed.</p>
 ${earned ? '' : '<p class="kicker" data-share-reward>Share or copy the link to unlock a second buddy.</p>'}
 <div class="game-url"><input readonly aria-label="Game link" value="${game.url}"><button class="primary" data-n="copy">Copy link</button></div>
 ${shareOptions(game)}
 <div class="game-card" hidden></div>
 <p role="status">To connect your villages, use Friends.</p>
 </section></div>`;
  localize(host);
  const modal = host.firstElementChild as HTMLElement;
  const status = modal.querySelector<HTMLElement>('[role=status]')!;
  const card = modal.querySelector<HTMLElement>('.game-card')!;
  let file: File | undefined,
    image = '';
  const close = () => {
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
    if (target.closest('a[data-channel], a[download]')) sharedVillage();
    if (target === modal || target.closest('.close')) return close();
    const button = target.closest('button');
    if (!button) return;
    const op = button.dataset.n;
    if (op === 'copy' || op === 'share') {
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
