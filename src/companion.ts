import { rewardPet, type Town } from './community';
import { localize, language, t } from './i18n';
import { weekStats } from './schedule';
import { timeline } from './memories';
import { historyOf } from './house/growth';
import { honors, photos } from './memories';
import { landmarkThumb } from './house/landmarks.js';
import { landmarks } from './village';
import { thumb } from './house/models.js';
import { ITEM } from './catalog';
import { petThumb } from './house/pet3d.js';
import { dateKey, esc, type State } from './store';
import type { Pet } from './pet';
import {
  duration,
  sessionDays,
  actions,
  bond,
  careFor,
  garden,
  milestones,
  outfits,
  stages,
  steps,
  trips,
  type Care,
  type Outfit,
} from './together';

const badges = { none: '', leaf: '🍃', flower: '🌸', crown: '👑', star: '🌟', ribbon: '🎀', heart: '💖' };
export function portrait(p: Pet, outfit: Outfit = 'none') {
  const image = petThumb(p.species, p.color);
  return `<span class="bond-portrait">${image ? `<img alt="" src="${esc(image)}">` : '🐾'}<i>${badges[outfit]}</i></span>`;
}

const secondBuddy = (s: State) => s.sharedBuddy ?? s.social?.companion;
export function rewardCard(s: State, data?: Town, invited = false) {
  const earned = secondBuddy(s);
  const hint = data?.charm
    ? 'Heart crown unlocked! Equip it in Buddy care.'
    : data?.canEarn
      ? 'Finish a focus timer to unlock the Heart crown for both of you.'
      : data?.waitingForFriend
        ? 'When your friend finishes a focus timer, you both earn the Heart crown.'
        : invited || data?.friends.some((f) => f.status === 'sent')
          ? 'Connect to earn 50 coins each. Finish a timer to unlock the Heart crown for both of you.'
          : 'Use a personal invite to earn 50 coins each when you connect.';
  return `<div class="friend-reward">${portrait(earned ?? rewardPet(s))}<div><b>${earned ? 'Second buddy unlocked!' : 'Share or copy a link to earn a second buddy.'}</b><p>${hint}</p></div></div>`;
}

// A cross-section of the current plant, also used alongside the live timer.
export function gardenCard(s: State) {
  const g = garden(s);
  const tree = g.stage >= 4;
  const next = steps[g.stage + 1];
  const petals = Array.from(
    { length: 6 },
    (_, i) => `<ellipse cx="60" cy="21" rx="7" ry="12" fill="#ff98a1" transform="rotate(${i * 60} 60 34)"/>`,
  ).join('');
  return `<div class="focus-seed" data-stage="${g.stage}" data-minute="${g.minute}">
 <svg viewBox="0 0 120 112" aria-hidden="true">
 <circle cx="94" cy="23" r="13" fill="#ffe896"/><ellipse cx="59" cy="99" rx="45" ry="7" fill="#224642" opacity=".25"/>
 <path d="M36 76H84L77 98Q60 105 43 98Z" fill="#cb6646"/><rect x="31" y="70" width="58" height="11" rx="5" fill="#ff9962"/><ellipse cx="60" cy="71" rx="28" ry="5" fill="#613f35"/>
 ${
   !g.stage
     ? '<ellipse cx="61" cy="66" rx="10" ry="6" fill="#ffcf79" transform="rotate(-24 61 66)"/>'
     : `<g class="new-growth"><path d="M60 71 Q57 55 60 ${g.stage === 1 ? 57 : 32}" stroke="${tree ? '#8e4f34' : '#326a3f'}" stroke-width="${tree ? 8 : 4}" fill="none"/>
 <path fill="#549644" d="M59 63 Q31 66 30 44 Q56 41 59 63Z"/><path fill="#81bd4b" d="M60 56 Q65 31 91 39 Q86 59 60 56Z"/>
 ${g.stage === 2 ? '<path fill="#419464" d="M60 44Q37 39 42 19Q63 21 60 44Z"/>' : ''}
 ${g.stage === 3 ? petals + '<circle cx="60" cy="34" r="9" fill="#ffe37f"/>' : ''}
 ${tree ? '<circle cx="41" cy="40" r="20" fill="#368453"/><circle cx="79" cy="37" r="21" fill="#449955"/><circle cx="58" cy="27" r="24" fill="#71ad53"/>' : ''}
 ${g.stage === 5 ? '<g fill="#ff6054"><circle cx="40" cy="39" r="6"/><circle cx="61" cy="18" r="6"/><circle cx="80" cy="42" r="6"/></g>' : ''}</g>`
 }
 </svg>
 <div><small>FOCUS GARDEN · ${g.trees} ${g.trees === 1 ? 'TREE' : 'TREES'}</small><strong>${stages[g.stage]}</strong>
 <progress value="${g.minute}" max="60"></progress><span>${next ? `${next - g.minute} min until ${stages[g.stage + 1].toLowerCase()}` : 'Fruit ready! Your next minute starts a seed.'}</span></div></div>`;
}
export function tickGarden(s: State) {
  const card = document.querySelector<HTMLElement>('.panel.focus .focus-seed');
  if (card && Number(card.dataset.minute) !== garden(s).minute) {
    card.outerHTML = gardenCard(s);
    const updated = document.querySelector<HTMLElement>('.panel.focus .focus-seed');
    if (updated) localize(updated);
  }
}

const dateLabel = (day: string) =>
  new Date(day + 'T12:00:00').toLocaleDateString(language, { month: 'short', day: 'numeric', year: 'numeric' });
function album(s: State) {
  const p = s.pet!,
    b = bond(s);
  const entries: { day: string; card: string }[] = [];
  const add = (day: string, who: Pet, color: string, icon: string, title: string, story: string) => {
    entries.push({
      day,
      card: `<article class="memory"><div style="--sky:${color}">${portrait(who)}<span>${icon}</span></div>
 <section><small>${esc(dateLabel(day))}</small><strong>${esc(title)}</strong><p>${esc(story)}</p></section></article>`,
    });
  };
  for (const night of s.taskNights ?? [])
    add(
      night.day,
      night.buddy ?? p,
      '#29396b',
      '🔥',
      'Campfire evening',
      'We finished our list and watched the sparks together.',
    );
  for (const [n, label] of milestones) {
    const day = b.dates[n - 1];
    if (day)
      add(
        day,
        p,
        '#cbd2ff',
        n === 365 ? '🎂' : n === 7 ? '🥾' : '💛',
        label,
        n === 365
          ? `A year of showing up together. Happy anniversary, ${p.name}!`
          : n === 7
            ? 'We followed the creek to the top of the hill and found a shortcut home.'
            : `Day ${n} with ${p.name}${n === 60 ? ' · ' + b.personality : ''}`,
      );
  }
  let seconds = 0;
  for (const x of s.sessions) {
    const trip = x.trip === undefined ? undefined : trips[x.trip];
    const pet = x.buddy ?? p;
    if (trip)
      add(
        x.day,
        pet,
        trip.palette,
        trip.symbol,
        trip.place,
        `${x.minutes} min · ${x.task || x.goalName || 'Focus'} · ${trip.story}`,
      );
    if (!trip && x.task)
      add(x.day, pet, '#c9ece5', '🌱', x.task, duration(x.seconds ?? x.minutes * 60) + ' · ' + (x.goalName ?? 'Focus'));
    const previous = seconds;
    seconds += x.seconds ?? x.minutes * 60;
    if (Math.floor(seconds / 3600) > Math.floor(previous / 3600)) {
      const hours = Math.floor(seconds / 3600);
      add(
        x.day,
        pet,
        '#9ae3c3',
        '🍎',
        `Fruit tree #${hours}`,
        `${hours} ${hours === 1 ? 'hour' : 'hours'} of focus with ${pet.name}.`,
      );
    }
  }
  const cache = photos();
  for (const x of s.builds ?? []) {
    const item = x.village ? { id: x.id, name: landmarks[x.id][1], emoji: landmarks[x.id][0] } : ITEM[x.id];
    const image = (x.photoId && cache[x.photoId]) || (x.village ? landmarkThumb(x.id) : thumb(item.id));
    const picture =
      x.photoId && cache[x.photoId]
        ? `<button class="snapshot" data-photo="${esc(x.photoId)}" aria-label="View construction photo"><img src="${esc(cache[x.photoId])}" alt=""></button>`
        : image
          ? `<img class="build-photo" alt="" src="${esc(image)}">`
          : item.emoji;
    add(
      x.day,
      x.buddy ?? p,
      '#ffd89b',
      picture,
      `${item.name} complete!`,
      `We built this together while you worked on ${x.goal}.`,
    );
  }
  for (const a of s.achievements ?? [])
    add(a.day, p, '#baf0d5', honors[a.kind][0], a.title, a.goal + ' · ' + honors[a.kind][1] + ' · ' + honors[a.kind][2]);
  for (const week of s.together?.challengeWeeks ?? [])
    add(week, p, '#ffe5a6', '🏆', 'Garden partners', 'We focused for two hours together this week.');
  return entries.sort((a, b) => a.day.localeCompare(b.day)).reverse();
}

function focusHistory(s: State) {
  const days = new Map<string, Map<string, { name: string; total: number; entries: string[] }>>();
  for (const x of [...s.sessions].reverse()) {
    for (const [day, time] of Object.entries(sessionDays(x))) {
      if (!time) continue;
      if (!days.has(day)) days.set(day, new Map());
      const groups = days.get(day)!;
      const goal = groups.get(x.goal) ?? {
        name: x.goalName ?? s.districts.find((d) => d.id === x.goal)?.name ?? 'Focus',
        total: 0,
        entries: [],
      };
      goal.total += time;
      const state = x.finishedTask
        ? t('Task finished early')
        : x.done
          ? 'Finished'
          : x.pausedMinutes
            ? 'Paused'
            : 'Ended early';
      goal.entries.push(`<li>${x.task ? esc(x.task) + ' · ' : ''}${duration(time)} · ${state}</li>`);
      groups.set(x.goal, goal);
    }
  }
  return `<details class="focus-history"><summary>Focus history</summary>${
    [...days.keys()]
      .sort()
      .reverse()
      .map((day) => {
        const groups = [...days.get(day)!.values()];
        return `<section><b>${day === dateKey() ? 'Today' : new Date(day + 'T12:00:00').toLocaleDateString(language)} · ${duration(groups.reduce((n, g) => n + g.total, 0))}</b>
     ${groups.map((g) => `<h5>${esc(g.name)} · ${duration(g.total)}</h5><ul>${g.entries.join('')}</ul>`).join('')}</section>`;
      })
      .join('') || '<p>Your focus time will appear here.</p>'
  }</details>`;
}
export function companion(host: HTMLElement, s: State, save: () => void, start = 'Care') {
  const pet = s.pet!;
  let tab = start,
    message = '',
    limit = 12;
  const close = () => {
    host.replaceChildren();
    host.onclick = null;
  };
  function draw() {
    const b = bond(s),
      g = garden(s),
      today = s.together?.care?.[dateKey()] ?? [];
    const next = milestones.find(([n]) => n > b.days);
    const memories = tab === 'Album' ? album(s) : [];
    const week = weekStats(s);
    const canReplay = !!document.querySelector('.village') && !s.focus;
    const dates = tab === 'Time' || tab === 'Garden' ? timeline(s, historyOf(s.checkins)) : [];
    const watchWeek = canReplay && dates.some((f) => f.day >= week.start);
    const tabs =
      tab === 'Care'
        ? [
            ['Care', 'Care'],
            ['Garden', 'Progress'],
            ['Album', 'Journal'],
          ]
        : [
            ['Album', 'Journal'],
            ['Garden', 'Progress'],
            ['Time', 'Time Machine'],
          ];
    const finds = new Set(s.sessions.map((x) => x.trip));
    host.innerHTML = `<div class="modal"><section class="sheet companion" role="dialog" aria-label="Growing together">
 <button class="close" data-dismiss aria-label="Close">✕</button>
 <p class="kicker">${esc(pet.name)} &amp; you · Day ${b.days}</p><h3>${tab === 'Care' ? 'Buddy care' : 'Memories'}</h3>
 <nav class="pp-groups">${tabs.map(([k, label]) => `<button data-bond-tab="${k}" aria-pressed="${tab === k}">${label}</button>`).join('')}</nav>
 ${
   tab === 'Care'
     ? `
 <div class="bond-scene">${portrait(pet, b.outfit)}<div><b>${b.stage}${b.personality ? ' · ' + b.personality : ''}</b>
 <span>♥ Friendship level ${b.level}</span><progress max="60" value="${b.points % 60}"></progress><small>${60 - (b.points % 60)} points to level ${b.level + 1}</small></div></div>
 ${secondBuddy(s) ? `<div class="friend-reward">${portrait(secondBuddy(s)!)}<div><b>${esc(secondBuddy(s)!.name)}</b><p>Your friendship companion</p></div></div>` : ''}
 <div class="bond-care">${Object.entries(actions)
   .map(
     ([id, label]) =>
       `<button data-care="${id}">${label}<small>${today.includes(id as Care) ? '✓ Today' : '+2 ♥'}</small></button>`,
   )
   .join('')}</div>
 <p class="bond-note" role="status">${esc(message || 'A minute of focus earns one heart. Each care activity earns hearts once a day.')}</p>
 <h4>Wear something</h4>
 <div class="outfits">${[...b.unlocked].map((k) => `<button data-wear="${k}" aria-pressed="${k === b.outfit}">${badges[k]} ${outfits[k]}</button>`).join('')}</div>
 <h4>${next ? `Day ${next[0]} · ${next[1]}` : '365 days together!'}</h4>
 <p class="muted small">Check in, focus for a minute or care for your buddy to count a day. Breaks never reset your bond.</p>`
     : tab === 'Time'
       ? `<h4>See how far you’ve come</h4><p class="muted">${!canReplay ? 'Open the 3D village after your focus session to replay.' : dates.length ? 'Drag through your history or save a video on this device.' : 'Check in or spend time together to start your timeline.'}</p>
     ${canReplay && dates.length ? '<button class="primary wide" data-watch="all">▶ Replay village</button>' : ''}
     ${watchWeek ? '<button class="ghost wide" data-watch="week">Watch this week</button>' : ''}
     ${canReplay ? '<button class="link" data-history>Explore unlocks</button>' : ''}`
       : tab === 'Garden'
         ? `
 <section class="recap"><b>This week with ${esc(pet.name)}</b>
 <div class="week-bars">${week.bars.map((x) => `<span title="${x.minutes} minutes"><small>${x.minutes || '·'}</small><i style="height:${Math.max(3, (x.minutes * 52) / Math.max(1, ...week.bars.map((day) => day.minutes)))}px;background:${x.active ? '#ffc23d' : '#496083'}"></i>${x.day}</span>`).join('')}</div>
 <p>${week.minutes} min focused · ${week.days} active day${week.days === 1 ? '' : 's'}</p>
 <small>${week.builds} build${week.builds === 1 ? '' : 's'} · ${week.trees} new tree${week.trees === 1 ? '' : 's'} · ${week.achievements} milestone${week.achievements === 1 ? '' : 's'}</small>
 ${watchWeek ? '<button class="primary wide" data-watch="week">▶ Watch your week</button>' : ''}</section>
 ${gardenCard(s)}<p class="bond-note">${g.minutes} min together · ${b.finished} focus session${b.finished === 1 ? '' : 's'} finished</p>
 <p class="muted small">Pick any goal and start a timer. Every 60 minutes grows a fruit tree. Stop early and your seed waits for you.</p>
 <h4>Adventures · ${trips.filter((_, i) => finds.has(i)).length}/${trips.length}</h4>
 <p class="muted small">Finish a timer to bring back a discovery. Wear accessories in Care and place decorations in Shop → Decorations.</p>
 ${trips.map((trip, i) => `<div class="journal-line"><span>${finds.has(i) ? trip.symbol : '◇'} ${trip.place}</span><span>${finds.has(i) ? trip.title : 'Undiscovered'}</span></div>`).join('')}`
         : `
 ${focusHistory(s)}
 <div class="actions"><button class="primary" data-award>+ Milestone</button></div>
 <div class="memory-list">${memories
   .slice(0, limit)
   .map((e) => e.card)
   .join('')}</div>
 ${memories.length > limit ? '<button class="ghost wide" data-more>Older memories</button>' : ''}`
 }
 </section></div>`;
    localize(host);
  }
  host.onclick = (event) => {
    const target = event.target as HTMLElement;
    if (target.matches('.modal') || target.closest('[data-dismiss]')) return close();
    const btn = target.closest('button');
    if (!btn) return;
    const { bondTab, care, wear, more } = btn.dataset;
    if (btn.dataset.photo) {
      const src = photos()[btn.dataset.photo];
      if (src)
        host.innerHTML = `<div class="modal"><section class="sheet"><img src="${esc(src)}" alt="Construction celebration" style="width:100%;border-radius:12px"><div class="actions"><button data-bond-tab="Album" class="ghost">Back to album</button><a class="primary" download="village.jpg" href="${esc(src)}">Save photo</a></div></section></div>`;
      localize(host);
      return;
    }
    if (btn.dataset.watch) {
      close();
      document
        .querySelector('.village')
        ?.dispatchEvent(new CustomEvent('watch', { detail: btn.dataset.watch === 'week' ? weekStats(s).start : null }));
      return;
    }
    if (btn.hasAttribute('data-history')) {
      close();
      document.querySelector<HTMLButtonElement>('[data-growth]')?.click();
      return;
    }
    if (btn.hasAttribute('data-award')) {
      host.innerHTML = `<div class="modal"><form class="sheet achievement"><h3>Celebrate a milestone</h3>
      <label>Goal<select name="goal">${s.districts.map((d) => `<option value="${esc(d.id)}">${esc(d.name)}</option>`).join('')}</select></label>
      <label>Milestone and reward<select name="kind">${Object.entries(honors)
        .map(([k, [icon, label, reward]]) => `<option value="${k}">${icon} ${label} · ${reward}</option>`)
        .join('')}</select></label>
      <label>What did you accomplish?<input name="title" placeholder="Finished my first app" required maxlength="80" pattern=".*\\S.*"></label>
      <div class="actions"><button type="button" class="ghost" data-bond-tab="Album">Cancel</button><button type="submit" class="primary">Add to village</button></div></form></div>`;
      localize(host);
      host.querySelector('form')!.onsubmit = (e) => {
        e.preventDefault();
        const fields = new FormData(e.currentTarget as HTMLFormElement),
          d = s.districts.find((x) => x.id === fields.get('goal'));
        const kind = String(fields.get('kind')) as keyof typeof honors,
          title = String(fields.get('title')).trim();
        if (!d || !title || !Object.hasOwn(honors, kind)) return;
        (s.achievements ??= []).push({ day: dateKey(), title, goal: d.name, goalId: d.id, kind });
        save();
        draw();
      };
      return;
    }
    if (bondTab) {
      tab = bondTab;
      message = '';
    } else if (care) {
      const a = care as Care;
      const gained = careFor(s, a);
      message =
        {
          feed: 'That strawberry was delicious!',
          pet: 'That’s my favorite spot!',
          play: 'I caught the ball! One more round?',
        }[a] + (gained ? ' +2 ♥' : '');
      save();
    } else if (wear) {
      (s.together ??= {}).outfit = wear as Outfit;
      save();
    } else if (more !== undefined) limit += 12;
    else return;
    const scroll = host.querySelector('.sheet')!.scrollTop;
    draw();
    if (!bondTab) host.querySelector('.sheet')!.scrollTop = scroll;
    if (care) {
      const scene = host.querySelector('.bond-scene')!;
      scene.classList.add('care-' + care);
      const icon = document.createElement('span');
      icon.className = 'care-fx';
      icon.textContent = actions[care as Care].split(' ')[0];
      scene.append(icon);
    }
  };
  draw();
}
