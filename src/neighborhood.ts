import { rewardCard } from './companion';
import { localize, language, t as translate } from './i18n';
import { invitation, shareOptions, shareInvite, sharedVillage, inviteCard } from './invites';
import { valley } from './square';
import { acceptTown, levels, rank, rpc, squares, thresholds, town, type Neighbor, type News, type Town } from './community';
import type { FriendsHooks } from './friends';
import { esc } from './store';
import { petThumb } from './house/pet3d.js';
import { challenge, collectChallenge, pausedFor, snapshot } from './together';
import './neighborhood.css';

const actions: Record<string, [string, string]> = {
  water: ['💧 Water garden', '5 minutes of plant growth'],
  tidy: ['🧹 Tidy up', 'Clear garden clutter'],
  pet: ['💕 Pet buddy', '2 friendship hearts'],
  build: ['🔨 Lend a hand', '5 minutes for our square'],
  gift: ['🎁 Leave a gift', '3 coins for your friend'],
};
const wording: Record<string, string> = {
  request: 'sent a friend request',
  accept: 'accepted your request',
  water: 'watered your garden',
  tidy: 'tidied your garden',
  pet: 'petted your buddy',
  build: 'helped build your square',
  gift: 'left 3 coins for you',
  visit: 'visited your village',
  invite: 'invited you to focus',
  together: 'joined your focus session',
  thanks: 'sent a heart',
  cheer: 'is cheering you on',
  trail: 'opened a group trail',
  joined: 'joined your trail',
};
const text = (e: News) =>
  e.kind === 'note'
    ? '“' + esc(e.note) + '”'
    : e.kind === 'focus'
      ? 'focused for ' + esc(e.note) + ' min'
      : e.kind === 'built'
        ? 'built ' + esc(e.note)
        : (wording[e.kind] ?? 'stopped by');
const minutes = (f: Neighbor) => Math.floor(f.seconds / 60);
const remaining = (f: Neighbor) => (f.until ? Math.max(0, Math.ceil((Date.parse(f.until) - Date.now()) / 60000)) : 0);
const face = (f: Neighbor) => {
  const pet = f.city?.pet,
    src = pet && petThumb(pet.species, pet.color);
  return `<span class="n-face">${src ? `<img src="${esc(src)}" alt="">` : esc(f.name.charAt(0).toUpperCase())}</span>`;
};
const button = (action: string, title: string, id = '', style = '') =>
  `<button class="${style}" ${action === 'close' ? 'aria-label="Close"' : action === 'refresh' ? 'aria-label="Refresh friends"' : ''} data-n="${action}" data-id="${esc(id)}">${title}</button>`;
function square(f: Neighbor) {
  const m = minutes(f),
    next = squares.find((x) => x[2] > m);
  return `<div class="n-square"><small>SHARED SQUARE · ${m} MIN</small>
 ${valley(m, rank(f) === 4, f.expedition != null && f.seconds - f.expedition >= 3600)}
 ${next ? `<b>${next[1]} · ${next[2] - m} min left</b><progress aria-label="Shared project" max="${next[2]}" value="${m}"></progress>` : '<b>Castle complete!</b>'}
 ${rank(f) === 4 ? '<p>✨ Soul buddies · Star fountain unlocked</p>' : ''}
 <details><summary>All landmarks</summary>${squares.map(([icon, name, goal]) => `<p>${icon} ${name} · ${goal} min ${m >= goal ? '✓' : ''}</p>`).join('')}<p>Every focus minute from either of you counts. No deadline.</p></details></div>`;
}
function mapView(list: Neighbor[], page: number) {
  const places = list.slice(page * 4, page * 4 + 4);
  return `<div class="n-map"><svg viewBox="0 0 360 230" preserveAspectRatio="none" aria-hidden="true">
 <rect width="360" height="230" fill="#96c675"/><path fill="#b3d984" d="M0 60 Q70 0 150 56 T360 12V183Q280 260 152 185T0 221Z"/>
 <path d="M118 -10 Q114 70 180 110T228 240" fill="none" stroke="#66c5dc" stroke-width="27"/>
 <path d="M62 48L180 115L293 48M62 184L180 115L293 184" stroke="#f0d18d" stroke-width="12" stroke-linecap="round" stroke-dasharray="14 2" fill="none"/>
 ${[
   [16, 23],
   [27, 131],
   [104, 108],
   [173, 26],
   [228, 39],
   [331, 104],
   [317, 115],
   [130, 206],
   [340, 218],
   [17, 214],
 ]
   .map(
     ([x, y]) =>
       `<g transform="translate(${x} ${y})"><ellipse rx="12" ry="5" fill="#4d7a523d"/><path d="M-9 -2 L0 -28 10 -2Z" fill="#247963"/><path d="M-8 -11L0 -33 8 -11Z" fill="#379468"/></g>`,
   )
   .join('')}</svg>
 <div class="n-home">🏡<b>You</b></div>
 ${[0, 1, 2, 3]
   .map((i) => {
     const f = places[i];
     return button(
       f ? 'profile' : 'add',
       `<i>${f ? (minutes(f) >= 300 ? '🏰' : '🏠') : '＋'}</i><b>${f ? esc(f.name) : 'Invite'}</b>`,
       f?.id,
       'pin pin' + i,
     );
   })
   .join('')}</div>
 ${list.length > 4 ? `<div class="n-row">${page ? button('prev', '← Previous') : ''}${list.length > (page + 1) * 4 ? button('next', 'Next →') : ''}</div>` : ''}`;
}
function live(f: Neighbor) {
  return remaining(f) ? 'Focusing · ' + remaining(f) + ' min left' : levels[rank(f)] + ' · ' + minutes(f) + ' min together';
}
function extract(value: string) {
  let code = value.trim();
  try {
    code = new URL(code).searchParams.get('friend') ?? '';
  } catch {}
  if (!/^[0-9a-f]{12}$/i.test(code)) throw Error('Enter the 12 characters from your friend’s invite.');
  return code.toUpperCase();
}
export async function neighborhood(host: HTMLElement, h: FriendsHooks, name: string, legacy: () => void, close: () => void) {
  const state = h.state;
  let storyApp = '',
    file: File | undefined,
    cardUrl = '';
  const release = () => {
    if (cardUrl) URL.revokeObjectURL(cardUrl);
    cardUrl = '';
    file = undefined;
  };
  let screen = localStorage.getItem('city2027:friend') ? 'add' : h.friendId ? 'profile' : 'list',
    selected = h.friendId ?? '',
    page = 0;
  let data: Town,
    notice = '',
    busy = false,
    stream: MediaStream | undefined,
    closed = false;
  const alive = () => !closed && !!host.querySelector('.neighbors');
  const stop = () => {
    stream?.getTracks().forEach((t) => t.stop());
    stream = undefined;
  };
  const leave = () => {
    release();
    stop();
    closed = true;
    clearInterval(interval);
    close();
  };
  const friend = () => data.friends.find((f) => f.id === selected && f.status === 'friends');
  const update = async () => {
    const next = await rpc('read');
    if (closed) return;
    data = next;
    acceptTown(state, data);
  };
  const showError = (e: unknown) => {
    notice = e instanceof Error ? e.message : 'Please try again.';
    draw();
  };
  const interval = setInterval(() => {
    if (!alive()) {
      release();
      stop();
      clearInterval(interval);
      return;
    }
    if (!busy && town && town !== data && ['list', 'feed', 'map'].includes(screen)) {
      const changed =
        town.charm !== data.charm ||
        town.companion !== data.companion ||
        town.canEarn !== data.canEarn ||
        town.waitingForFriend !== data.waitingForFriend ||
        JSON.stringify(town.friends) !== JSON.stringify(data.friends) ||
        town.events[0]?.id !== data.events[0]?.id ||
        town.trail?.seconds !== data.trail?.seconds;
      data = town;
      if (changed) draw(true);
    }
  }, 3000);
  function draw(keep = false) {
    if (closed) return;
    stop();
    if (screen !== 'story') release();
    const invite = invitation(data.code);
    const scroll = keep ? (host.querySelector('.neighbors')?.scrollTop ?? 0) : 0;
    const f = friend(),
      list = data.friends.filter((x) => x.status === 'friends'),
      pending = data.friends.filter((x) => x.status !== 'friends');
    if ((screen === 'profile' || screen === 'focus') && !f) screen = 'list';
    const tabs = ['list', 'map', 'feed'].includes(screen);
    let body = '';
    if (screen === 'list') {
      body += `<div class="n-hero"><div><b>${list.length ? 'Your neighbors' : 'Bring a friend'}</b><p>${list.length ? 'Focus together or visit a village.' : 'Start a shared square, one focus session at a time.'}</p></div>${button('add', '＋ Add friend', '', 'gold')}</div>`;
      body += rewardCard(state, data);
      for (const x of pending)
        body += `<div class="n-person">${face(x)}<div><b>${esc(x.name)}</b><p>${x.status === 'request' ? 'Friend request' : 'Request sent'}</p></div>${x.status === 'request' ? button('accept', 'Accept', x.id, 'gold') : ''}${button('remove', x.status === 'request' ? 'Decline' : 'Cancel', x.id)}</div>`;
      if (pending.some((x) => x.status === 'request'))
        body += '<p>Accepting shares your village, focus minutes and completed buildings. Tasks stay private.</p>';
      for (const x of list)
        body += `<article class="neighbor"><button data-n="profile" data-id="${x.id}" class="n-person">${face(x)}<div><b>${esc(x.name)}</b><p class="${remaining(x) ? 'live' : ''}">${live(x)}</p></div><span>›</span></button><div class="n-row">${button('visit', 'Visit village', x.id)}${button('focus', remaining(x) ? '▶ Join focus' : 'Focus together', x.id, 'mint')}</div></article>`;
      if (!list.length)
        body += `<div class="n-intro"><span>🌱</span><div><b>Build even when you’re apart</b><p>Reach 30 minutes together to light your first campfire. Take breaks whenever you need.</p></div></div>`;
      body += `<div class="n-row">${button('privacy', 'Privacy & account')}${button('crew', 'Crews & gifts')}</div>`;
    } else if (screen === 'add') {
      const pending = localStorage.getItem('city2027:friend');
      const send = `<div class="n-invite"><canvas aria-label="Your friend QR code"></canvas><div><small>YOUR FRIEND CODE</small><code>${esc(data.code)}</code>${button('share', 'Share invite', '', 'gold')}${button('copy', invite.url ? 'Copy link' : 'Copy code')}</div></div>
      ${shareOptions(invite)}`;
      body = `<h3>Add a friend</h3>${pending ? rewardCard(state, data, true) : ''}<p>${pending ? 'Send a request to accept this invitation.' : invite.url ? 'Choose an app or share your link.' : 'Share your code or send a QR card.'} You approve each request.</p>${pending ? '' : send}
       <form data-social="request"><label>Friend code or invitation link<input name="code" required value="${esc(localStorage.getItem('city2027:friend') ?? '')}" placeholder="Enter a code"></label><p>Friends see your village, focus minutes and completed buildings. Your tasks stay private.</p><button class="gold">Send request</button></form>
       <div class="n-row">${button('scan', 'Scan QR code')}<label class="n-upload">Open QR image<input hidden type="file" accept="image/*"></label></div><video muted playsinline hidden></video>${pending ? send : ''}`;
      void import('qrcode')
        .then((q) => {
          const canvas = host.querySelector('canvas');
          if (canvas && screen === 'add') return q.toCanvas(canvas, invite.url || data.code, { width: 200, margin: 3 });
        })
        .catch(() => {});
    } else if (screen === 'story') {
      body = `<h3>Invite on ${esc(storyApp)}</h3>
       <p>Share the QR card to ${esc(storyApp)} or save it to upload later. For a direct message, copy the ${invite.url ? 'link' : 'code'}.</p>
       <div class="story-card"><img src="${cardUrl}" alt="My Village invitation with QR code and friend code"><div>
       ${file && navigator.canShare?.({ files: [file] }) ? button('share-card', 'Share card', '', 'gold') : ''}
       <a href="${cardUrl}" download="my-village-invite.png">Save card</a>
       ${button('copy', invite.url ? 'Copy link' : 'Copy code')}
       ${button('add', '← All apps')}</div></div>`;
    } else if (screen === 'privacy') {
      body = `<h3>Privacy & account</h3><p>Signed in as ${esc(name)}. Tasks, visions and journal entries are private. Friends see your village and focus contributions.</p>
      ${button('presence', 'Show active timers · ' + (data.presence ? 'On' : 'Off'))}<p>Allow friends to join an ongoing timer. Direct invitations always show the time left to the invited person.</p>
      ${button('goals', 'Share goal names · ' + (data.goals ? 'On' : 'Off'))}<p>Show goal names and icons on village visits, including crews.</p>
      ${button('rotate', 'Replace my invite code')}<p>Old invitation links will stop working.</p>${button('logout', 'Sign out')}`;
    } else if (screen === 'feed') {
      body = '<h3>Recent activity</h3>';
      for (const e of data.events)
        body += `<div class="n-event"><div><b>${esc(e.name)}</b> ${text(e)}<p>${new Date(e.stamp).toLocaleString(language, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</p></div>${e.kind === 'request' ? button('list', 'Review') : e.kind === 'invite' && list.some((x) => x.id === e.actor && remaining(x)) ? button('focus', 'Join', e.actor, 'gold') : e.reaction || e.kind === 'thanks' ? '❤️' : button('react', '♡ ' + (e.kind === 'focus' ? 'Cheer' : e.kind === 'built' ? 'Celebrate' : 'Thanks'), e.id)}</div>`;
      if (!data.events.length) body += '<p>Visits, gifts and shared milestones will appear here.</p>';
    } else if (screen === 'map') {
      const trail = data.trail,
        m = Math.floor((trail?.seconds ?? 0) / 60);
      body =
        mapView(list, page) +
        `<h3>Group adventure</h3><div class="n-square"><b>⛰️ Firefly Ridge</b><p>Reach 90 minutes with at least two hikers by Monday UTC. Everyone earns 10 coins.</p>${
          trail
            ? `<progress value="${m}" max="90"></progress><p>${trail.count} ${trail.count === 1 ? 'hiker' : 'hikers'} · ${m} / 90 min</p>${m >= 90 && trail.count > 1 ? '🏆 Summit reached!' : ''}`
            : list
                .filter((x) => x.trail)
                .map((x) => button('joinTrail', 'Join ' + esc(x.name), x.id, 'mint'))
                .join('') + button('trail', 'Start trail & invite friends', '', 'gold')
        }</div>
      <h3>Our shared squares</h3>${list.map((x) => `<div class="n-person">${face(x)}<b>${esc(x.name)}</b></div>${square(x)}`).join('') || '<p>Choose an empty plot above to invite someone.</p>'}`;
    } else if (f && screen === 'profile') {
      const r = rank(f),
        pair = challenge(snapshot(state), f.city?.garden),
        sharing = state.together?.sharing;
      body = `<div class="n-person">${face(f)}<div><h3>${esc(f.name)}</h3><p>${live(f)}</p></div></div>
      <div class="n-row">${button('visit', 'Visit village', f.id)}${button('focus', remaining(f) ? '▶ Join focus' : 'Focus together', f.id, 'gold')}</div>
      <button class="n-help-link" data-n="help">Daily help & notes ↓</button>
      <h4>Level ${r + 1} · ${levels[r]}</h4><p>${f.points} hearts ${r < 4 ? '· ' + (thresholds[r + 1] - f.points) + ' to ' + levels[r + 1] : '· Star fountain unlocked'}</p>
      <details><summary>Friendship rewards</summary><p>Visit, cheer and focus to earn hearts. No streak required.</p><p>5 · Friends · Gift coins<br>15 · Close friends · Matching bows in Care<br>35 · Best friends · Moonlight expedition<br>75 · Soul buddies · Star fountain</p></details>
      ${square(f)}
      ${r >= 3 ? `<div class="n-square">🌙 Moonlight expedition<progress max="3600" value="${Math.max(0, f.seconds - (f.expedition ?? f.seconds))}"></progress><p>${f.expedition == null ? 'Start a 60-minute journey together.' : f.seconds - f.expedition >= 3600 ? 'Moon garden discovered! 🌌' : Math.ceil((3600 - f.seconds + f.expedition) / 60) + ' min to the moon garden'}</p>${f.expedition == null ? button('expedition', 'Start expedition', f.id) : ''}</div>` : ''}
      <h4>Daily help</h4><p>${f.helped ? 'You helped today. Come back tomorrow!' : 'Choose one per day. Resets at midnight UTC.'}</p>
      ${
        !f.helped
          ? `<div class="n-help">${Object.entries(actions)
              .filter(([k]) => k !== 'gift' || r >= 1)
              .map(([k, [a, b]]) => button(k, a + '<small>' + b + '</small>', f.id))
              .join('')}</div>`
          : ''
      }
      <form data-social="note"><label>Send encouragement<input name="note" maxlength="120" placeholder="A little note…" required></label><div class="n-row">${button('cheer', '👏 Cheer', f.id)}<button class="mint">Send note</button></div></form>
      <details><summary>Weekly garden challenge</summary><p>Opt in to share your garden and weekly minutes. Reach 120 min with both contributing.</p>${button('sharing', sharing ? 'Stop sharing' : 'Join challenge')}
      ${sharing ? `<p>${pair.total} / 120 min · ${f.city?.garden ? 'Both sharing' : 'Waiting for friend'}</p>${pair.won && !state.together?.challengeWeeks?.includes(snapshot(state).week) ? button('claim', 'Claim trophy', f.id) : ''}` : ''}</details>
      <details><summary>Manage friendship</summary>${button('remove', 'Remove friend & shared square', f.id)}</details>`;
    } else if (f) {
      body = `<h3>Focus with ${esc(f.name)}</h3><p>${remaining(f) ? remaining(f) + ' min left in their session. Pick your own duration.' : 'Start a timer to invite them. They can join while you work.'} Each of you earns 3 extra coins for finishing a joined timer. Tasks stay private.</p>
      <form data-social="focus"><label>My goal<select name="goal">${state.districts.map((d) => `<option value="${esc(d.id)}">${esc(d.emoji)} ${esc(d.name)}${pausedFor(state, d.id) ? ' · Resume' : ''}</option>`).join('')}</select></label>
      <label>Minutes<input type="number" name="minutes" min="1" max="180" value="${remaining(f) || 25}" required></label><label>Task (private)<input name="task" maxlength="100" placeholder="Optional"></label><button class="gold">${remaining(f) ? 'Join focus' : 'Start & invite'}</button></form>`;
    }
    host.innerHTML = `<div class="modal"><section class="sheet neighbors" role="dialog" aria-label="Friends"><header>${tabs ? '<h3>Friends</h3>' : button('list', '← Friends')}<div>${button('refresh', '↻', '', 'reload')}${button('close', '✕')}</div></header>
     ${
       tabs
         ? `<nav>${[
             ['list', 'Friends'],
             ['map', 'Map'],
             ['feed', 'Activity'],
           ]
             .map(([id, title]) =>
               button(id, title + (id === 'feed' && data.unread ? ' •' : ''), '', screen === id ? 'chosen' : ''),
             )
             .join('')}</nav>`
         : ''
     }
     ${notice ? `<p role="status">${esc(notice)}</p>` : ''}${body}</section></div>`;
    localize(host);
    host.querySelector('.neighbors')!.scrollTop = scroll;
    if (screen === 'focus') {
      const sel = host.querySelector('select')!;
      sel.onchange = () => {
        const paused = pausedFor(state, sel.value);
        for (const input of host.querySelectorAll<HTMLInputElement>('form input')) input.disabled = !!paused;
        host.querySelector('form button')!.textContent = translate(
          paused ? 'Resume together' : remaining(f!) ? 'Join focus' : 'Start & invite',
        );
      };
      sel.dispatchEvent(new Event('change'));
    }
  }
  async function decode(source: CanvasImageSource, w: number, h: number) {
    const jsqr = (await import('jsqr')).default,
      c = document.createElement('canvas');
    const scale = Math.min(1, 1000 / Math.max(w, h));
    c.width = w * scale;
    c.height = h * scale;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(source, 0, 0, c.width, c.height);
    const qr = jsqr(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
    if (!qr) return false;
    const value = extract(qr.data);
    if (alive() && screen === 'add') {
      stop();
      host.querySelector<HTMLInputElement>('[name=code]')!.value = value;
      host.querySelector('video')!.hidden = true;
    }
    return true;
  }
  async function scan() {
    const video = host.querySelector('video')!;
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    if (!video.isConnected) return stop();
    video.hidden = false;
    video.srcObject = stream;
    await video.play();
    while (stream && video.isConnected) {
      await new Promise((r) => setTimeout(r, 300));
      if (stream && video.videoWidth && (await decode(video, video.videoWidth, video.videoHeight))) return;
    }
  }
  host.onchange = async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      const bitmap = await createImageBitmap(file);
      if (!(await decode(bitmap, bitmap.width, bitmap.height))) throw Error('No invitation QR found.');
      bitmap.close();
    } catch (e) {
      showError(e);
    }
  };
  host.onclick = async (e) => {
    const el = e.target as HTMLElement,
      b = el.closest<HTMLButtonElement>('button[data-n]');
    if (el.closest('a[data-channel], a[download]')) sharedVillage();
    if (el.matches('.modal') || b?.dataset.n === 'close') return leave();
    if (!b || busy) return;
    const op = b.dataset.n!,
      peer = b.dataset.id;
    notice = '';
    if (op === 'help') {
      host.querySelector('.n-help, [data-social=note]')?.scrollIntoView({ block: 'center' });
      return;
    }
    if (op === 'crew') {
      closed = true;
      clearInterval(interval);
      stop();
      legacy();
      return;
    }
    if (op === 'scan') {
      try {
        await scan();
      } catch {
        showError(Error('Camera unavailable. Open a QR image or enter the code.'));
      }
      return;
    }
    busy = true;
    b.disabled = true;
    try {
      if (['list', 'map', 'feed', 'add', 'profile', 'focus', 'privacy'].includes(op)) {
        if (op === 'feed') {
          await rpc('seen');
          await update();
        }
        if (op === 'list' && screen === 'add') localStorage.removeItem('city2027:friend');
        if (peer) selected = peer;
        screen = op;
      } else if (op === 'prev' || op === 'next') page += op === 'prev' ? -1 : 1;
      else if (op === 'logout') {
        await h.logout();
        leave();
        return;
      } else if (op === 'story') {
        storyApp = peer!;
        file = await inviteCard(invitation(data.code));
        if (closed) return;
        cardUrl = URL.createObjectURL(file);
        screen = 'story';
      } else if (op === 'share-card' && file) {
        await navigator.share({ files: [file] });
        sharedVillage();
      } else if (op === 'share' || op === 'copy') {
        notice = await shareInvite(invitation(data.code), op === 'copy');
        if (!notice) return;
      } else if (op === 'visit') {
        const x = data.friends.find((x) => x.id === peer);
        if (!x?.city) throw Error('Their village is still syncing. Try again shortly.');
        await rpc('visit', { peer });
        leave();
        h.visit(x);
        return;
      } else if (op === 'sharing' || op === 'claim') {
        if (op === 'sharing') {
          const t = (state.together ??= {});
          t.sharing = !t.sharing;
          notice = t.sharing ? 'Weekly sharing on.' : 'Weekly sharing off.';
        } else if (collectChallenge(state, friend()?.city?.garden)) notice = 'Trophy earned! Find it in Shop.';
        h.changed();
      } else {
        if (op === 'remove' && screen === 'profile' && !confirm(translate('Remove this friend and your shared square?')))
          return;
        if (op === 'rotate' && !confirm(translate('Replace your code? Existing links will stop working.'))) return;
        if (op !== 'refresh')
          await rpc(
            op === 'presence' || op === 'goals' ? 'privacy' : op,
            op === 'react'
              ? { event: peer }
              : op === 'goals' || op === 'presence'
                ? { [op]: !data[op] }
                : { peer: peer || undefined },
          );
        await update();
        if (op === 'goals') h.changed();
        if (op === 'remove') screen = 'list';
        notice = actions[op]
          ? 'Help delivered!'
          : op === 'accept'
            ? 'Welcome to the neighborhood!'
            : op === 'cheer'
              ? 'Cheer sent!'
              : op === 'rotate'
                ? 'New code ready under Add friend.'
                : '';
      }
      draw(['refresh', 'react', 'sharing', 'claim'].includes(op));
    } catch (e) {
      if ((e as Error).name !== 'AbortError') showError(e);
    } finally {
      busy = false;
      b.disabled = false;
    }
  };
  host.onsubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const form = e.target as HTMLFormElement,
      values = new FormData(form),
      v = (k: string) => String(values.get(k) ?? '').trim();
    busy = true;
    try {
      if (form.dataset.social === 'focus' && friend()) {
        if (friend()?.until && !remaining(friend()!))
          throw Error('This timer finished. Go back and invite them to a new session.');
        leave();
        h.focus(friend()!, v('goal'), Number(v('minutes')), v('task'));
        return;
      }
      if (form.dataset.social === 'request') {
        await rpc('request', { code: extract(v('code')) });
        localStorage.removeItem('city2027:friend');
        screen = 'list';
        notice = 'Check your friends list for request status.';
      } else {
        if (!v('note')) throw Error('Write a short note first.');
        await rpc('note', { peer: selected, note: v('note') });
        notice = 'Note sent.';
      }
      await update();
      draw();
    } catch (e) {
      showError(e);
    } finally {
      busy = false;
    }
  };
  try {
    await update();
    if (host.querySelector('.friends-sheet')) draw();
    else clearInterval(interval);
  } catch (e) {
    clearInterval(interval);
    throw e;
  }
}
