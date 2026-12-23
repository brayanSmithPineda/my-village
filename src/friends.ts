import { rewardCard } from './companion';
import { localize, uiText, t as translate } from './i18n';
import { challenge, collectChallenge, snapshot } from './together';
import type { State } from './store';
// The Friends sheet: sign in, create/join a crew, see friends' cities, leave sealed gifts.
import { dateKey, esc, giftYear } from './store';
import { online, type Neighbor, clearTown } from './community';
import * as api from './supa';

const GIFTS = ['🎁', '⭐', '🔥', '💪', '🚀', '☕', '🎄', '💌'];

export type FriendsHooks = {
  state: State;
  friendId?: string;
  syncOnly?: boolean;
  focus(f: Neighbor, goal: string, min: number, task: string): void;
  logout(): Promise<void>;
  changed(): void;
  visit(f: api.Friend): void;
  signedIn(): Promise<void>; // main pulls/merges the city after sign-in
  signedOut(): void;
};

type Screen =
  | { k: 'loading' }
  | { k: 'setup' }
  | { k: 'sync' }
  | { k: 'email'; err?: string }
  | { k: 'phone' | 'sms'; phone: string; err?: string }
  | { k: 'code'; email: string; err?: string }
  | { k: 'name'; err?: string }
  | { k: 'home'; name: string; crews: api.Crew[]; friends: api.Friend[]; msg?: string; err?: string }
  | { k: 'gift'; to: api.Friend; err?: string }
  | { k: 'sent'; to: api.Friend };

export function openFriends(host: HTMLElement, hooks: FriendsHooks, crewOnly = false, failure = '') {
  host.onchange = null;
  let legacy = crewOnly || !!localStorage.getItem('city2027:join'),
    closed = false;
  let supportsPhone = false;
  let screen: Screen = { k: 'loading' };
  let last: Extract<Screen, { k: 'home' }> | null = null;

  const close = () => {
    closed = true;
    host.onchange = null;
    host.innerHTML = '';
    host.onclick = null;
    host.onsubmit = null;
  };
  const set = (s: Screen) => {
    if (closed) return;
    screen = s;
    if (s.k === 'home') last = s;
    draw();
  };

  async function home(msg?: string) {
    set({ k: 'loading' });
    try {
      if (hooks.syncOnly) return set({ k: 'sync' });
      const name = await api.getProfileName();
      if (!name) return set({ k: 'name' });
      if (online() && !legacy && !closed) {
        const { neighborhood } = await import('./neighborhood');
        if (closed) return;
        try {
          return await neighborhood(
            host,
            hooks,
            name,
            () => {
              legacy = true;
              openFriends(host, hooks, true);
            },
            close,
          );
        } catch (e) {
          if (closed) return;
          return openFriends(host, hooks, true, (e as Error).message);
        }
      }
      const pending = localStorage.getItem('city2027:join');
      if (pending) {
        localStorage.removeItem('city2027:join');
        const c = await api.joinCrew(pending).catch(() => null);
        msg = c ? `You joined ${c.name}! 🎉` : 'That invite link did not work. Ask for a new one.';
      }
      const [crews, friends] = await Promise.all([api.myCrews(), api.crewFriends()]);
      set({ k: 'home', name, crews, friends, msg, err: failure });
    } catch (e) {
      set({ k: 'home', name: '', crews: [], friends: [], err: (e as Error).message });
    }
  }

  function skyline(f: api.Friend) {
    if (!f.city) return '<p class="muted small">Has not built yet.</p>';
    const max = Math.max(1, ...Object.values(f.city.floors));
    return `<div class="sky">${f.city.districts
      .map((d) => {
        const n = f.city!.floors[d.id] ?? 0;
        return `<i title="${esc(d.emoji)} ${esc(d.name)}: ${n} check-ins" style="--c:${d.color};height:${8 + (n / max) * 44}px"></i>`;
      })
      .join('')}</div>`;
  }

  function showSignIn() {
    set({ k: 'email' });
    void api.phoneEnabled().then((enabled) => {
      supportsPhone = enabled;
      const tabs = host.querySelector<HTMLElement>('.auth-switch');
      if (!closed && tabs && screen.k === 'email') tabs.hidden = !enabled;
    });
  }

  function draw() {
    const s = screen;
    let body = '';
    if (s.k === 'loading') body = '<p class="muted">Loading…</p>';
    else if (s.k === 'setup')
      body = `<p class="kicker">Not connected yet</p><h3>👥 Build with friends</h3>
        <p class="muted">Friends need the online version. Add your Supabase keys to <code>.env.local</code> (see SETUP.md) and restart the dev server.</p>`;
    else if (s.k === 'sync')
      body = `<p class="kicker">Sync devices</p><h3>Signed in</h3><p class="muted">${hooks.state.onboarded ? 'Use the same sign-in method on another device to load your village.' : 'No saved village found. Pick your buddy to start one.'}</p><button class="primary wide" data-a="close">Continue</button><button class="ghost wide" data-a="signout">Sign out</button>`;
    else if (s.k === 'email' || s.k === 'phone')
      body = `${
        hooks.syncOnly
          ? '<p class="kicker">Sync devices</p><h3>Take your village with you</h3><p>Use the same account on each device. If you have two villages, the most recently saved one replaces the other.</p>'
          : `<p class="kicker">Friends</p><h3>${localStorage.getItem('city2027:friend') || legacy ? 'Your invitation is saved' : 'Bring your villages together'}</h3>${rewardCard(hooks.state, undefined, !!localStorage.getItem('city2027:friend'))}
        <p class="muted">Sign in to connect and sync your village. If you have two villages, the most recent save replaces the other.</p>`
      }
        <div class="tabs auth-switch" ${supportsPhone ? '' : 'hidden'}>
        <button class="${s.k === 'email' ? 'on' : ''}" data-a="back-email" aria-pressed="${s.k === 'email'}">Email</button>
        <button class="${s.k === 'phone' ? 'on' : ''}" data-a="phone" aria-pressed="${s.k === 'phone'}">Phone</button></div>
        ${
          s.k === 'phone'
            ? `<form data-form="phone">
        <label>Mobile number with country code<input type="tel" name="phone" autocomplete="tel" placeholder="+57 300 123 4567" required maxlength="32" value="${esc(s.phone)}"></label>
        <p class="muted small">Use the same number each time. If you started with email, keep using email to access that village.</p>
        ${s.err ? `<p role="alert" class="err">${esc(s.err)}</p>` : ''}<button class="primary wide">Text me a code</button></form>`
            : `
        <form data-form="email"><input type="email" name="email" required placeholder="you@email.com" autocomplete="email" />
        ${s.err ? `<p class="err">${esc(s.err)}</p>` : ''}<button class="primary wide">Email me a sign-in link</button></form>`
        }<button class="ghost wide" data-a="close">Keep playing as a guest</button>`;
    else if (s.k === 'sms')
      body = `<p class="kicker">Phone</p><h3>Check your messages</h3>
      <p class="muted">Enter the code sent to <b>${esc(s.phone)}</b></p>
      <form data-form="sms"><input name="code" aria-label="SMS code" inputmode="numeric" pattern="[0-9]{4,10}" maxlength="10" required autocomplete="one-time-code" placeholder="123456">
      ${s.err ? `<p role="alert" class="err">${esc(s.err)}</p>` : ''}<button class="primary wide">Sign in</button></form>
      <button class="ghost wide" data-a="phone">Change number or request a new code</button>
      <button class="ghost wide" data-a="back-email">Use email instead</button>`;
    else if (s.k === 'code')
      body = `<p class="kicker">Check your email</p><h3>Tap the link we sent</h3>
        <p class="muted">Sent to ${esc(s.email)}. Open it on this device and tap the sign-in link. If the email shows a code instead, type it here:</p>
        <form data-form="code"><input name="code" inputmode="numeric" autocomplete="one-time-code" required placeholder="123456" />
        ${s.err ? `<p class="err">${esc(s.err)}</p>` : ''}<button class="primary wide">Sign in</button></form>
        <button class="ghost wide" data-a="back-email">Use another email</button>`;
    else if (s.k === 'name')
      body = `<p class="kicker">Almost there</p><h3>What should friends call you?</h3>
        <form data-form="name"><input name="name" required maxlength="40" placeholder="Your name" />
        ${s.err ? `<p class="err">${esc(s.err)}</p>` : ''}<button class="primary wide">Continue</button></form>`;
    else if (s.k === 'home') {
      const crew = s.crews[0];
      const sharing = hooks.state.together?.sharing;
      const myGarden = snapshot(hooks.state);
      const won = hooks.state.together?.challengeWeeks?.includes(myGarden.week);
      body = `${online() ? '<button class="ghost" data-a="neighbors">← Friends</button>' : ''}<p class="kicker">${crew ? esc(crew.name) : 'Friends'}</p><h3>👥 ${crew ? 'Your crew' : 'Start a crew'}</h3>
        ${s.msg ? `<p class="ok">${esc(s.msg)}</p>` : ''}${s.err ? `<p class="err">${esc(s.err)}</p>` : ''}
        ${
          crew
            ? `
          <section class="garden-pair">
          <b>🌳 Garden partners</b>
          <p class="muted small">Focus for 120 minutes together with any one friend this week. Both must contribute. Claim one trophy per week, starting Monday.</p>
          <p class="muted small">Joining shares your garden and weekly focus minutes with your crews. Session details and memories stay private.</p>
          <button class="ghost wide" data-a="sharing">${sharing ? 'Stop sharing' : 'Join this week and future weeks'}</button>
          ${sharing ? `<p class="ok">${myGarden.minutes} min this week · ${won ? 'Trophy collected' : 'Refresh to check your crew'}</p><button class="link" data-a="refresh">Refresh</button>` : ''}
          </section>
          <div class="invite"><span>Invite friends with this link:</span><code>${esc(api.inviteLink(crew.invite_code))}</code>
          <button class="primary wide" data-a="share" data-code="${esc(crew.invite_code)}">Share invite link</button></div>
          <div class="friends">${
            s.friends.length
              ? s.friends
                  .map((f) => {
                    const pair = challenge(myGarden, f.city?.garden);
                    const total = f.city ? Object.values(f.city.floors).reduce((a, b) => a + b, 0) : 0;
                    const today = f.city && f.city.day === dateKey() ? f.city.today : 0;
                    const sky = !f.city ? '' : f.city.smog < 0.15 ? '☀️' : f.city.smog < 0.45 ? '🌫️' : '🏭';
                    return `<div class="friend">
              <div class="fhead"><b>${esc(f.name)}</b><span class="muted small">${total} check-ins · ${today}/${f.city?.districts.length ?? 0} today ${sky}</span></div>
              ${skyline(f)}
              ${
                f.city?.garden
                  ? `<p class="muted small">🌳 ${Number(f.city.garden.trees)} fruit tree${f.city.garden.trees === 1 ? '' : 's'} · ${pair.theirs} min this week</p>
              ${
                sharing
                  ? `<progress aria-label="Combined focus" value="${pair.total}" max="120"></progress><small>${pair.total} / 120 min together</small>
              ${pair.won && !won ? `<button class="primary wide" data-a="claim" data-id="${esc(f.id)}">Claim trophy</button>` : ''}`
                  : ''
              }`
                  : '<small>Garden challenge off</small>'
              }
              <div class="row"><button class="ghost" data-a="visit" data-id="${f.id}" ${f.city ? '' : 'disabled'}>Visit village</button>
              <button class="ghost" data-a="gift" data-id="${f.id}">🎁 Leave a gift</button></div>
            </div>`;
                  })
                  .join('')
              : '<p class="muted">No one has joined yet. Send the link to your friends!</p>'
          }</div>`
            : `
          <p class="muted">A crew is your group of friends. Everyone builds their own village, and you can visit each other's.</p>
          <form data-form="crew"><input name="crew" required maxlength="60" placeholder="Crew name, e.g. Morning crew" />
          <button class="primary wide">Create crew</button></form>
          <form data-form="join"><input name="join" required placeholder="Or paste an invite code" />
          <button class="ghost wide">Join</button></form>`
        }
        <p class="muted small foot">Signed in as ${esc(s.name)} · <button class="link" data-a="signout">Sign out</button></p>`;
    } else if (s.k === 'gift')
      body = `<p class="kicker">Sealed until Dec 25, ${giftYear()}</p><h3>A gift for ${esc(s.to.name)}</h3>
        <p class="muted">${esc(s.to.name)} sees a wrapped box under their tree, but not what is inside until Christmas ${giftYear()}.</p>
        <form data-form="gift"><div class="gifts">${GIFTS.map((g, i) => `<label><input type="radio" name="emoji" value="${g}" ${i ? '' : 'checked'}/><span>${g}</span></label>`).join('')}</div>
        <textarea name="body" required maxlength="1000" rows="5" placeholder="Write something they will love to read in a year…"></textarea>
        ${s.err ? `<p class="err">${esc(s.err)}</p>` : ''}<button class="primary wide">Wrap & send</button></form>
        <button class="ghost wide" data-a="back-home">Cancel</button>`;
    else if (s.k === 'sent')
      body = `<p class="kicker">Sent</p><h3>🎁 Sealed under ${esc(s.to.name)}'s tree</h3>
        <p class="muted">It opens on December 25, ${giftYear()}.</p><button class="primary wide" data-a="back-home">Back to crew</button>`;

    host.innerHTML = `<div class="modal"><div class="sheet friends-sheet">
      <button class="close" data-a="close" aria-label="Close">✕</button>${body}</div></div>`;
    localize(host);
    const phoneInput = host.querySelector<HTMLInputElement>('input[name=phone]');
    if (phoneInput) phoneInput.oninput = () => phoneInput.form?.querySelector('.err')?.remove();
  }

  host.onclick = async (e) => {
    const t = e.target as HTMLElement;
    if (t.classList.contains('modal')) return close();
    const b = t.closest('button');
    if (!b?.dataset.a) return;
    const { a, id, code } = b.dataset;
    const friend = last?.friends.find((f) => f.id === id);
    if (a === 'neighbors') return openFriends(host, hooks);
    if (a === 'close') close();
    else if (a === 'sharing' && last) {
      const t = (hooks.state.together ??= {});
      t.sharing = !t.sharing;
      hooks.changed();
      set({ ...last, msg: t.sharing ? 'Garden sharing is on.' : 'Garden sharing is off.' });
    } else if (a === 'refresh') await home();
    else if (a === 'claim' && last && friend && collectChallenge(hooks.state, friend.city?.garden)) {
      hooks.changed();
      set({ ...last, msg: '🏆 Your trophy is in Shop → Decorations.' });
    } else if (a === 'back-email') set({ k: 'email' });
    else if (a === 'phone' && supportsPhone)
      set({ k: 'phone', phone: screen.k === 'sms' || screen.k === 'phone' ? screen.phone : '' });
    else if (a === 'back-home') last ? set(last) : home();
    else if (a === 'visit' && friend) {
      close();
      hooks.visit(friend);
    } else if (a === 'gift' && friend) set({ k: 'gift', to: friend });
    else if (a === 'signout') {
      await api.signOut();
      clearTown();
      hooks.signedOut();
      showSignIn();
    } else if (a === 'share' && code) {
      const link = api.inviteLink(code);
      const text = translate(
        'Build your village with me 🏠 every goal is a plot, every day you show up you earn coins to decorate it.',
      );
      if (navigator.share) navigator.share({ title: translate('My Village'), text, url: link }).catch(() => {});
      else {
        await navigator.clipboard.writeText(`${text} ${link}`);
        b.textContent = uiText('Link copied ✓');
      }
    }
  };

  host.onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target as HTMLFormElement;
    const v = (n: string) => ((f.elements.namedItem(n) as HTMLInputElement | null)?.value ?? '').trim();
    const btn = f.querySelector('button')!;
    if (btn.disabled) return;
    btn.disabled = true;
    try {
      switch (f.dataset.form) {
        case 'phone': {
          if (screen.k !== 'phone' || !supportsPhone) return;
          const phone = v('phone').replace(/[\s().-]/g, '');
          if (!/^\+[1-9]\d{6,14}$/.test(phone))
            return set({ k: 'phone', phone: v('phone'), err: 'Start with + and your country code.' });
          screen.phone = phone;
          await api.sendSms(phone);
          if (f.isConnected) set({ k: 'sms', phone });
          break;
        }
        case 'sms':
          if (screen.k !== 'sms' || !supportsPhone) return;
          await api.verifySms(screen.phone, v('code'));
          await hooks.signedIn();
          await home();
          break;
        case 'email':
          localStorage.setItem('city2027:signin', hooks.syncOnly ? 'sync' : 'friends');
          await api.sendCode(v('email'));
          if (f.isConnected) set({ k: 'code', email: v('email') });
          break;
        case 'code':
          await api.verifyCode((screen as { email: string }).email, v('code'));
          await hooks.signedIn();
          await home();
          break;
        case 'name':
          await api.setProfileName(v('name'));
          await home();
          break;
        case 'crew':
          await api.createCrew(v('crew'));
          await home('Crew created. Now invite your friends!');
          break;
        case 'join': {
          const c = await api.joinCrew(v('join'));
          await home(`You joined ${c.name}! 🎉`);
          break;
        }
        case 'gift': {
          const to = (screen as { to: api.Friend }).to;
          await api.sendGift(
            to.id,
            v('emoji') || (f.querySelector('input[name=emoji]:checked') as HTMLInputElement).value,
            v('body'),
          );
          set({ k: 'sent', to });
          break;
        }
      }
    } catch (err) {
      if (!f.isConnected) return;
      btn.disabled = false;
      set({ ...screen, err: (err as Error).message } as Screen);
    }
  };

  (async () => {
    if (!api.sb) return set({ k: 'setup' });
    if (!(await api.userId())) return showSignIn();
    await home();
  })();
}
