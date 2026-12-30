import { reminderSheet, startReminders, taskFinished } from './reminders';
import { goalBook } from './goalBook';
import { goalIslands, ordered, focusLandmark } from './goals';
import { showTasks } from './planner';
import { adjustTask, taskTimerDialog, worked } from './taskTimer';
import { finishTask, type Task } from './tasks';
import { campfire, showHabits } from './planner';
import { completeAlerts, trackAlerts, unlockAlerts } from './alerts';
import { localize, uiText } from './i18n';
import { town, connect, clearTown, partner, poll, rewardPet, beginSocial, creditSocial, type Neighbor } from './community';
import { timeline } from './memories';
import { weatherKey, weatherChoice, climate } from './weather';
import { landmarks, decorations, gardenSlots, outdoorRewards } from './village';
import { finishes, craftedItems, advance, project, projectCard, plots, selectPlan } from './workshop';
import { companion, portrait, tickGarden } from './companion';
import { trips, bond, garden, elapsed, pausedFor, resumeFocus, recordFocus, snapshot } from './together';
import { grantFurniture, growthOf, historyOf } from './house/growth';
import './style.css';
import { Village } from './house/village';
import { House2D } from './house/house2d';
import { areaFirst, assignThemes, MAX_ROOMS, type HouseRenderer, type HouseView } from './house/themes';
import { type TimerDraft, type BuildUI } from './build';
import { ITEM } from './catalog';
import { preserveBonuses, checkinReward, coins, focusBonus, messKeys } from './economy';
import { openFriends } from './friends';
import { type Placed } from './grid';
import { clock, renderHud, showGoalSheet } from './hud';
import { energy, focusVerb, mood, MOOD, petLine } from './pet';
import { openPetPicker } from './petpick';
import { welcome, editGoal, reflect } from './onboarding';
import { dateKey, floorsByDistrict, load, save, smogLevel, uid, type Decor, type District } from './store';
import * as api from './supa';

const app = document.getElementById('app')!;
const state = load();
let city: HouseRenderer | null = null;
let preview = false;
let collapsed = true;
let area = Math.floor(Number(localStorage.getItem('city2027:area')) || 0);
let visitArea = 0;
function selectArea(next: number) {
  area = Math.max(0, Math.min(Math.floor(next), Math.floor((state.districts.length - 1) / MAX_ROOMS)));
  localStorage.setItem('city2027:area', String(area));
}
function revealHabit(index: number) {
  showHabits();
  selectArea(index / MAX_ROOMS);
  persist();
  refresh();
  const id = state.districts[index].id;
  const row = document.querySelector<HTMLElement>(`[data-edit="${CSS.escape(id)}"]`);
  const group = row?.closest('details');
  if (group) group.open = true;
  row?.scrollIntoView({ block: 'nearest' });
  row?.focus({ preventScroll: true });
}
let visiting: api.Friend | null = null;
let boxes: api.GiftBox[] = [];
let syncedLetters = 0;
let ui: BuildUI | null = null;

let petNudge = 0; // taps on your buddy change what it says
let celebrate = 0; // bump to make your buddy jump

const force2D = new URLSearchParams(location.search).has('2d');
let weather = weatherChoice(localStorage.getItem(weatherKey));
function changeWeather(value: string) {
  weather = weatherChoice(value);
  localStorage.setItem(weatherKey, weather);
  refresh();
}

// Invite links look like /?join=CODE. Remember the code until the person is signed in.
const params = new URLSearchParams(location.search);
const returningFromEmail = location.hash.includes('access_token=') && localStorage.getItem('city2027:signin') === 'friends';
const inviteCode = params.get('friend');
if (inviteCode && /^[a-f0-9]{12}$/i.test(inviteCode)) {
  localStorage.setItem('city2027:friend', inviteCode);
  params.delete('friend');
  history.replaceState(null, '', location.pathname + (params.size ? '?' + params : '') + location.hash);
}
const joinCode = params.get('join');
if (joinCode) {
  localStorage.setItem('city2027:join', joinCode);
  params.delete('join');
  history.replaceState(null, '', location.pathname + (params.size ? `?${params}` : ''));
}

const pendingInvite = () => localStorage.getItem('city2027:friend') || localStorage.getItem('city2027:join');
let syncing: Promise<void> | null = null;
let syncReady = false;
function persist() {
  save(state);
  if (syncReady) api.pushCity(state);
}

/** After sign-in: keep whichever copy of the house is newer, seal any local letter, fetch gift boxes. */
function sync() {
  return (syncing ??= syncOnce().finally(() => {
    syncing = null;
  }));
}
async function syncOnce() {
  if (!(await api.userId())) {
    if (state.onboarded && grantFurniture(state).length) {
      save(state);
      refresh();
    }
    return;
  }
  const remote = await api.pullCity();
  if (remote && (remote.updatedAt ?? 0) > state.updatedAt) Object.assign(state, remote, { letter: state.letter });
  if (!state.onboarded) {
    showAccountStatus(true);
    return;
  }
  if (!city) showCity();
  syncReady = true;
  if (state.letter.trim()) {
    await api.sealLetter(state.letter.trim());
    state.letter = ''; // sealed on the server now: not even this device can read it
  }
  grantFurniture(state);
  connect(state, refresh);
  persist();
  [boxes, syncedLetters] = await Promise.all([api.giftBoxes().catch(() => []), api.letterCount().catch(() => 0)]);
  if (state.onboarded && city) refresh();
}

function showAccountStatus(signedIn: boolean) {
  if (city) return;
  app.classList.toggle('account-connected', signedIn);
}
function showOnboarding() {
  welcome(
    app,
    state,
    async () => {
      state.onboarded = true;
      persist();
      showCity();
      await sync().catch(() => {});
      if ((inviteCode || joinCode || returningFromEmail) && pendingInvite() && (await api.userId())) friends();
    },
    () => friends(undefined, true),
  );
}

function showCity() {
  document.getElementById('sync-overlay')?.remove();
  app.onclick = app.oninput = app.onsubmit = null;
  app.innerHTML = '<div id="scene"></div><div id="hud"></div><div id="modals"></div><div id="toast"></div>';
  const scene = document.getElementById('scene')!;
  try {
    if (force2D) throw new Error('2D requested');
    city = new Village(scene);
  } catch {
    scene.innerHTML = '';
    city = new House2D(scene); // no WebGL (e.g. hardware acceleration off): draw the house in 2D
  }

  city.onPetTap = petTap;
  const openBook = params.get('open') === 'notebook';
  if (openBook && !state.focus) {
    showTasks();
    collapsed = false;
  }
  refresh();
  if (!state.pet) adopt();
  else if (openBook || params.get('open') === 'reminders') {
    params.delete('open');
    history.replaceState(null, '', location.pathname + (params.size ? '?' + params : '') + location.hash);
    if (openBook) document.querySelector<HTMLButtonElement>('[data-notebook]')?.click();
    else reminderSheet(document.getElementById('modals')!);
  }
}

function adopt() {
  openPetPicker(document.getElementById('modals')!, state.pet, (p) => {
    const first = !state.pet;
    state.pet = p;
    persist();
    celebrate++;
    refresh();
    if (first) toast(`${p.name} moved in! 🏠`);
  });
}

function petTap() {
  if (visiting || preview || !state.pet || state.focus || ui) return;
  petNudge++;
  refresh();
  companion(document.getElementById('modals')!, state, () => {
    celebrate++;
    persist();
    refresh();
  });
}

// ---------------------------------------------------------------- focus sessions

// A restored timer may need a fresh user gesture to unlock browser audio.
function unlockRestoredTimer() {
  if (state.focus) unlockAlerts();
}
document.addEventListener('pointerup', unlockRestoredTimer);
document.addEventListener('keydown', unlockRestoredTimer);

let preferredLandmark:string|undefined;
let recap: string | undefined;
function startFocus(goal: string, minutes: number, task: string, resume = false, friend?: Neighbor, taskId?: string,landmark?:string) {
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180 || state.focus) return;
  if (resume) {
    if (!resumeFocus(state, goal, Date.now(), taskId)) return;
  } else {
    if (pausedFor(state, goal, taskId)) return;
    state.focus = { goal, start: Date.now(), minutes, task, taskId };
  }
  preferredLandmark=landmark;
  if (state.focus) beginSocial(state.focus, friend);
  recap = undefined;
  collapsed = true;
  unlockAlerts();
  trackAlerts(state.focus, secondsLeft());
  ui = null;
  preview = false;
  visiting = null;
  persist();
  refresh();
}

function workTask(item: Task,landmark?:string) {
  if (!item.minutes || item.done || item.due !== dateKey()) return;
  const saved = state.sessions.find((x) => x.taskId === item.id && x.pausedMinutes);
  const goal = state.districts.find((d) => d.id === (saved?.goal ?? item.goal)) ?? state.districts[0];
  if (!goal) return;
  if (saved) {
    saved.goal = goal.id;
    saved.task = item.title;
  }
  startFocus(goal.id, item.minutes, item.title, !!saved, undefined, item.id,landmark);
}
function plan(done?: string) {
  const night = done && finishTask(state, done);
  if (done) {
    celebrate++;
    toast('Task complete! +2 🪙 · +1 ♥ · +1 🌱');
  }
  persist();
  refresh();
  if (night) campfire(document.getElementById('modals')!, state);
}

const secondsLeft = () => (state.focus ? state.focus.minutes * 60 - (state.focus.offset ?? 0) - elapsed(state.focus) : 0);

function taskTimer(finish: boolean) {
  const f = state.focus;
  const item = state.tasks?.find((x) => x.id === f?.taskId && !x.done);
  if (!f || !item) return;
  taskTimerDialog(document.getElementById('modals')!, f, finish, item.goal === f.goal, (total) => {
    if (state.focus !== f) return true;
    if (secondsLeft() <= 0) {
      finishFocus();
      return true;
    }
    if (finish) {
      if (!worked(f)) return false;
      finishFocus(false, true);
    } else {
      if (!total || !adjustTask(state, total)) return false;
      trackAlerts(state.focus, secondsLeft());
      if (town?.presence && town.id === f.socialOwner && !town.partner) beginSocial(state.focus!);
      persist();
      refresh();
    }
    return true;
  });
}

function finishFocus(pause = false, early = false) {
  const f = state.focus;
  if (!f) return;
  const now = Date.now();
  document.querySelector('[data-task-timer]')?.remove();
  const built = advance(state, now);
  const session = recordFocus(state, now, pause);
  creditSocial(state, f, elapsed(f, now), !!session?.done);
  const minutes = session?.minutes ?? 0;
  const goal = state.districts.find((d) => d.id === f.goal);
  const task = state.tasks?.find((x) => x.id === f.taskId);
  const deadline = f.start + (f.minutes * 60 - (f.offset ?? 0)) * 1000;
  const earlyTask = early && task && session && !session.done;
  if (earlyTask && session) session.finishedTask = true;
  const night =
    task && (session?.done || earlyTask) && finishTask(state, task.id, dateKey(new Date(earlyTask ? now : deadline)), true);
  if (session?.done && goal) {
    const day = session.day;
    const today = state.checkins[day] ?? [];
    const linked = !task || task.goal === goal.id;
    const reward = !linked || today.includes(f.goal) ? 0 : checkinReward(state, f.goal, day);
    if (linked && !today.includes(f.goal)) state.checkins[day] = [...today, f.goal];
    grantFurniture(state);
    celebrate++;
    const bonus = reward + focusBonus(minutes) + (task ? 2 : 0);
    if (built.length) buildToast(built, bonus);
    else if (task) toast(uiText('Task complete!') + ' +' + bonus + ' 🪙 · +1 ♥ · +1 🌱');
    else
      toast(
        `${state.pet?.name ?? 'Buddy'} · ${minutes} min together · +${bonus} 🪙 · ${session.trip !== undefined ? trips[session.trip].title : 'Goal complete'}`,
      );
  } else if (earlyTask) {
    celebrate++;
    toast('Task complete! +2 🪙 · +1 ♥ · +1 🌱');
  } else {
    if (built.length) buildToast(built);
    if (session && !pause) recap = session.goal;
    if (!session) toast('Session ended.');
  }
  persist();
  refresh();
  document.querySelector('.notebook')?.dispatchEvent(new Event('timerend'));
  // Returning to a long-expired timer should credit the work without ringing an old alarm.
  if (night) campfire(document.getElementById('modals')!, state);
  if (session?.done && goal && now - deadline < 60000) completeAlerts(!!task && taskFinished(task));
}
function buildToast(built: ReturnType<typeof advance>, bonus = 0) {
  toast(
    'Look what we built together! ' +
      built.map((x) => landmarks[x.id][1] + ' complete!').join(' · ') +
      (bonus ? ` · +${bonus} 🪙` : ''),
  );
}
let lastStage = 0;
// tick the timer without re-rendering everything
setInterval(() => {
  if (!state.focus) return;
  const left = secondsLeft();
  if (left <= 0) return finishFocus();
  trackAlerts(state.focus, left);
  const idx = state.districts.findIndex((d) => d.id === state.focus!.goal);
  const built = advance(state);
  if (built.length) {
    celebrate++;
    persist();
    refresh();
    buildToast(built);
  }
  if (idx >= 0) {
    const card = document.querySelector<HTMLElement>('.panel.focus .work-progress');
    const plan = project(state, idx);
    if (card && Number(card.dataset.step ?? card.dataset.workStep) !== plan.step) refresh();
    else if (card?.dataset.step!==undefined) {
      card.outerHTML = projectCard(state, idx);
      const updated = document.querySelector<HTMLElement>('.panel.focus .work-progress');
      if (updated) localize(updated);
    }
  }
  tickGarden(state);
  const live = garden(state);
  if (live.stage !== lastStage) {
    lastStage = live.stage;
    refresh();
  }
  const el = document.getElementById('focus-time');
  if (el) el.textContent = clock(left);
  const bar = document.getElementById('focus-bar');
  if (bar) bar.style.width = `${Math.round((1 - left / (state.focus.minutes * 60)) * 100)}%`;
}, 1000);

function friends(friendId?: string, syncOnly = false) {
  if (state.focus) return;
  const signedOut = () => {
    clearTown();
    api.setShareNames(false);
    boxes = [];
    syncedLetters = 0;
    refresh();
  };
  let host = document.getElementById('modals') ?? document.getElementById('sync-overlay');
  if (!host) {
    host = document.body.appendChild(document.createElement('div'));
    host.id = 'sync-overlay';
  }
  openFriends(host, {
    syncOnly,
    state,
    friendId,
    focus: (f, id, min, task) => {
      const old = pausedFor(state, id);
      visiting = null;
      startFocus(id, old?.pausedMinutes ?? min, task, !!old, f);
    },
    logout: async () => {
      await api.signOut();
      signedOut();
    },
    changed: () => {
      persist();
      refresh();
    },
    visit: (f) => {
      visitArea = 0;
      visiting = f;
      preview = false;
      ui = null;
      refresh();
    },
    signedIn: sync,
    signedOut,
  });
}

let toastTimer = 0;
function toast(text: string) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = uiText(text);
  el.className = 'show';
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (el.className = ''), 3200);
}

function buddyMessage(now: Date) {
  const last = state.sessions.at(-1);
  const days = Object.values(state.checkins).filter((x) => x.length).length;
  const discovery = (
    {
      7: 'the river',
      14: 'a meadow',
      30: 'a mountain trail',
      60: 'a waterfall',
      100: 'the beach',
      365: 'the full island',
    } as Record<number, string>
  )[days];
  if (discovery && state.checkins[dateKey(now)]?.length) return 'We found ' + discovery + '! Take a look around.';
  if (mood(state, now) === 'missing') return petLine(state, petNudge, now);
  const i = state.districts.findIndex((d) => d.id === last?.goal);
  if (i >= 0) {
    const p = project(state, i);
    if (p.seconds) return 'Just ' + Math.ceil(p.minutes - p.seconds / 60) + ' more minutes to finish our ' + p.name + '!';
    if (last?.day === dateKey(now) && state.builds?.at(-1)?.day === last.day)
      return 'Look what we built together! Check our journal.';
  }
  return petLine(state, petNudge, now);
}
let goalPage = 0;
function openLongGoal(id?:string) {
  if (state.focus || preview || visiting || ui) return;
  goalBook(state,{
    replay(){city?.replay?.()},
    save(){persist();refresh()},
    focus:(id,key)=>openGoal(id,{},key),
    today(item,key){
      if(item.minutes && item.due===dateKey())return workTask(item,key);
      showTasks();collapsed=false;refresh();
      document.querySelector<HTMLElement>('[data-item="'+CSS.escape(item.id)+'"]')?.scrollIntoView({block:'nearest'});
    },
    view(key){
      goalPage=Math.floor(ordered(state).findIndex(g=>g.id===key)/3);
      refresh();
      city?.showLandmark?.(key);
    },
  },id);
}
function refresh() {
  if (!document.getElementById('hud')) return; // still in onboarding
  const now = new Date();
  const opts = climate(weather, now, preview);
  const lit = preview ? state.districts.map((d) => d.id) : (state.checkins[dateKey(now)] ?? []);
  const smog = preview ? 0 : smogLevel(state, now);
  const m = mood(state, now);
  const focusIdx = state.focus ? state.districts.findIndex((d) => d.id === state.focus!.goal) : -1;
  const target = ui?.tab === 'plans' ? +ui.zone : focusIdx;
  if (target >= 0 && Math.floor(target / MAX_ROOMS) !== area) selectArea(target / MAX_ROOMS);
  if (area * MAX_ROOMS >= state.districts.length || area < 0) selectArea(area);
  const offset = area * MAX_ROOMS;
  const friendship = bond(state);
  const petView = state.pet
    ? {
        species: state.pet.species,
        color: state.pet.color,
        name: state.pet.name,
        mood: m,
        size: friendship.size,
        outfit: friendship.outfit,
        moodEmoji: MOOD[m].emoji,
        focusZone: focusIdx >= 0 ? String(focusIdx - offset) : null,
        celebrate,
      }
    : null;
  const mine: HouseView = {
    ...houseView(
      state.districts.slice(offset, offset + MAX_ROOMS),
      floorsByDistrict(state),
      lit,
      boxes.length + syncedLetters,
      smog,
      opts,
      state.placed,
      state.decor,
      preview,
    ),
    pet: petView,
    companion: state.sharedBuddy ?? state.social?.companion,
  };
  const gift = town?.unread && town.events.find((x) => x.kind === 'gift' && Date.now() - Date.parse(x.stamp) < 86400000);
  if (!state.focus && gift && !preview) {
    const sender = town?.friends.find((f) => f.id === gift.actor);
    if (sender?.city?.pet) mine.delivery = { ...sender.city.pet, name: sender.name };
  }
  const pal = state.focus ? partner() : undefined;
  if (pal?.city?.pet) mine.guest = { ...pal.city.pet, name: pal.name };
  mine.finishes = state.finishes;
  mine.plots = plots(state, ui?.tab === 'plans' ? ui.zone : undefined, preview);
  if (ui?.tab === 'plans' && mine.plots[+ui.zone]) mine.plots[+ui.zone].project = ui.choice;
  mine.plots = areaFirst(mine.plots, area);
  mine.openPlot = (slot) => {
    const i = offset + slot;
    if (ui || state.focus || preview || visiting || !state.districts[i]) return;
    openGoal(state.districts[i].id);
  };
  mine.garden = snapshot(state, now);
  lastStage = mine.garden.stage;
  const history = historyOf(state.checkins);
  const workingGoal=focusLandmark(state,preferredLandmark);
  if(workingGoal)goalPage=Math.floor(ordered(state).findIndex(g=>g.id===workingGoal)/3);
  if(goalPage*3 >= (state.goals?.filter(g=>!g.archived).length??0))goalPage=0;
  Object.assign(mine, {
    goalSites: goalIslands(state,goalPage),
    workingGoal,
    openLongGoal,
    home: state.home ?? 'cabin',
    history: timeline(state, history, goalPage).map((frame) => ({ ...frame, plots: areaFirst(frame.plots, area) })),
    achievements: state.achievements,
    personality: friendship.personality,
    latest: state.builds?.at(-1),
    buildCount: state.builds?.length ?? 0,
    growth: growthOf(state.checkins, history),
    changeHome: (home: NonNullable<HouseView['home']>) => {
      state.home = home;
      persist();
      refresh();
    },
  } satisfies Partial<HouseView>);
  const vc = visiting?.city;
  const theirs = vc
    ? {
        ...houseView(
          vc.districts.slice(visitArea * MAX_ROOMS, (visitArea + 1) * MAX_ROOMS) as District[],
          vc.floors,
          vc.day === dateKey() ? (vc.lit ?? []) : [],
          0,
          vc.smog,
          opts,
          vc.placed ?? [],
          vc.decor ?? {},
          false,
        ),
        visiting: true,
        plots: areaFirst(vc.village ?? [], visitArea).map((completed) => ({ completed })),
        finishes: vc.finishes,
        garden: vc.garden,
        home: vc.home,
        growth: vc.growth,
        pet: vc.pet ? { ...vc.pet, moodEmoji: MOOD[vc.pet.mood]?.emoji ?? '🙂', focusZone: null, celebrate: 0 } : null,
      }
    : null;
  city?.update(theirs ?? mine);
  renderHud(
    document.getElementById('hud')!,
    document.getElementById('modals')!,
    state,
    {
      preview,
      workingGoal,
      area: vc ? visitArea : area,
      areas: Math.ceil((vc?.districts.length ?? state.districts.length) / MAX_ROOMS),
      smog: vc ? vc.smog : smog,
      collapsed,
      recap,
      visiting: vc
        ? { name: visiting!.name, items: (vc.village ?? []).reduce((n, c) => n + Object.keys(c).length, 0), stops: vc.stops }
        : null,
      coins: coins(state),

      build: ui ? { ui, valid: true } : null,
      pet: state.pet
        ? {
            ...state.pet,
            moodEmoji: MOOD[m].emoji,
            moodLabel: MOOD[m].label,
            energy: energy(state, now),
            line: buddyMessage(now),
          }
        : null,
      focus: (() => {
        const f = state.focus,
          g = f && state.districts.find((d) => d.id === f.goal);
        return f && g
          ? {
              goal: g,
              minutes: f.minutes,
              left: secondsLeft(),
              verb: focusVerb(assignThemes(state.districts)[focusIdx] ?? ''),
            }
          : null;
      })(),
      boxes,
      letters: syncedLetters + (state.letter.trim() ? 1 : 0),
    },
    {
      switchArea: (page) => {
        if (vc) visitArea = page;
        else selectArea(page);
        refresh();
      },
      toggleSlip,
      togglePreview: () => {
        preview = !preview;
        refresh();
      },
      restoreGoal: (id) => {
        const d = state.archived?.find((d) => d.id === id);
        if (!d) return;
        preserveBonuses(state);
        state.archived = state.archived?.filter((d) => d.id !== id);
        state.districts.push(d);
        revealHabit(state.districts.length - 1);
      },
      editGoals: (id) =>
        editGoal(document.getElementById('modals')!, state, id, () => {
          if (!id) return revealHabit(state.districts.length - 1);
          persist();
          refresh();
        }),
      reflect: (i) =>
        reflect(
          document.getElementById('modals')!,
          state,
          () => {
            persist();
            refresh();
            if (state.letter.trim()) void sync().catch(() => {});
          },
          i,
        ),
      toggleCollapsed: () => {
        recap = undefined;
        collapsed = !collapsed;
        refresh();
      },
      openLongGoal,
      openFriends: () => friends(visiting?.id),
      shareWeek: (since, stats, signal) => city?.shareWeek?.(since, stats, signal),
      sharePhoto: () => city?.sharePhoto?.(),
      refresh,
      syncDevices: () => friends(undefined, true),
      leaveVisit: () => {
        visiting = null;
        refresh();
      },
      openBuild: () => {
        preview = false;
        visiting = null;
        ui = { tab: 'rooms', msg: '' };
        refresh();
      },
      clean: () => {
        state.cleaned = [...(state.cleaned ?? []), ...messKeys(state)];
        persist();
        toast('🧹 All tidy!');
        refresh();
      },
      build: buildAction,
      openGoal,
      petTap,
      companionTab: (tab) =>
        companion(
          document.getElementById('modals')!,
          state,
          () => {
            celebrate++;
            persist();
            refresh();
          },
          tab,
        ),
      editPet: adopt,
      plan,
      persist,
      work: workTask,
      taskTimer,
      endFocus: finishFocus,
      resume: (id) => startFocus(id, pausedFor(state, id)?.pausedMinutes ?? 0, '', true),
      dismissRecap: () => {
        recap = undefined;
        refresh();
      },
    },
  );
}

function openGoal(id: string, draft: TimerDraft = {},landmark?:string) {
  const d = state.districts.find((x) => x.id === id);
  if (!d) return;
  const paused = pausedFor(state, id);
  showGoalSheet(
    document.getElementById('modals')!,
    d,
    (state.checkins[dateKey()] ?? []).includes(id),
    state.pet?.name ?? null,
    {
      project: projectCard(state, state.districts.indexOf(d)),
      draft,
      paused,
      resume: () => startFocus(id, paused?.pausedMinutes ?? 0, '', true,undefined,undefined,landmark),
      stop: () => {
        if (!paused) return;
        delete paused.pausedMinutes;
        recap = id;
        collapsed = true;
        persist();
        refresh();
      },
      backLabel: draft.fromPicker ? 'Back to goals' : collapsed ? 'Back to menu' : 'Back to goals',
      workshop: (values) => {
        const i = state.districts.indexOf(d);
        ui = { tab: 'plans', zone: String(i), choice: project(state, i).id, msg: '', draft: values };
        refresh();
      },
      focus: (min, task) => startFocus(id, min, task,false,undefined,undefined,landmark),
    },
  );
}

function houseView(
  districts: District[],
  floors: Record<string, number>,
  lit: string[],
  gifts: number,
  smog: number,
  o: { night: boolean; snow: boolean },
  placed: Placed[],
  decor: Record<string, Decor>,
  showcase: boolean,
): HouseView {
  const themes = assignThemes(districts);
  return {
    rooms: districts.slice(0, MAX_ROOMS).map((d, i) => ({
      id: d.id,
      name: d.name,
      emoji: d.emoji,
      color: d.color,
      theme: themes[i],
      checkins: floors[d.id] ?? 0,
      lit: lit.includes(d.id),
    })),
    placed,
    decor,
    showcase,
    pet: null,
    gifts,
    mess: smog > 0.15,
    ...o,
    changeWeather,
  };
}

function toggleSlip(id: string) {
  const map = state.slips;
  const k = dateKey();
  const set = new Set(map[k] ?? []);
  set.has(id) ? set.delete(id) : set.add(id);
  if (set.size) map[k] = [...set];
  else delete map[k];
  persist();
  refresh();
}

// ---------------------------------------------------------------- build mode

function buildAction(b: string, arg: string) {
  if (!ui) return;
  ui.msg = '';

  switch (b) {
    case 'done':
    case 'confirm': {
      const previous = ui;
      ui = null;
      if (previous.tab === 'plans') {
        const i = Number(previous.zone);
        if (b === 'confirm' && selectPlan(state, i, previous.choice)) persist();
        refresh();
        openGoal(state.districts[i].id, previous.draft);
        return;
      }
      break;
    }
    case 'plan':
      if (ui.tab === 'plans') ui.choice = arg;
      break;
    case 'finish': {
      const [id, color] = arg.split(':');
      const f = finishes.find((f) => f.id === color);
      if (!f || !craftedItems(state).includes(id)) break;
      const key = 'finish:' + f.id;
      if (f.price && !state.owned.includes(key)) {
        if (coins(state) < f.price) {
          ui.msg = 'Earn more coins by finishing goals.';
          break;
        }
        state.spent += f.price;
        state.owned.push(key);
      }
      (state.finishes ??= {})[id] = f.id;
      toast(f.name + ' applied.');
      persist();
      break;
    }
    case 'tab':
      if (ui.tab !== 'plans' && (arg === 'colors' || arg === 'rooms')) ui.tab = arg;
      break;
    case 'buy':
    case 'take': {
      const it = ITEM[arg];
      if (!it || (!decorations.includes(arg) && it.where !== 'out')) break;
      if (outdoorRewards(state).length >= gardenSlots.length) {
        ui.msg = 'Put a decoration away to free a garden spot.';
        break;
      }
      if (b === 'buy') {
        if (!decorations.includes(arg) || arg === 'trophy' || coins(state) < it.price) {
          ui.msg = 'Finish a focus timer to earn more coins.';
          break;
        }
        state.spent += it.price;
      } else {
        if (!state.inventory[arg]) break;
        if (!--state.inventory[arg]) delete state.inventory[arg];
      }
      state.placed.push({ id: arg, zone: 'yard', gx: 0, gz: 0, r: 0, uid: uid() });
      persist();
      ui.msg = it.name + ' added to the garden.';
      break;
    }
    case 'store': {
      const item = outdoorRewards(state).find((p) => p.uid === arg);
      if (!item) break;
      state.placed = state.placed.filter((p) => p !== item);
      state.inventory[item.id] = (state.inventory[item.id] ?? 0) + 1;
      persist();
      break;
    }
  }
  refresh();
}

// Magic-link sign-ins land here with a session in the URL.
api.sb?.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_OUT') {
    showAccountStatus(false);
    syncReady = false;
    setTimeout(clearTown, 0);
  }
  if (event === 'SIGNED_IN') setTimeout(() => sync().catch(() => {}), 0);
});

state.onboarded ? showCity() : showOnboarding();

// Keep daily lights and the sky in sync when a tab stays open overnight.
let skyHour = new Date().toDateString() + new Date().getHours();
setInterval(() => {
  const now = new Date(),
    hour = now.toDateString() + now.getHours();
  if (hour !== skyHour) {
    skyHour = hour;
    refresh();
  }
}, 60000);

// a session that ran out while the app was closed still counts
trackAlerts(state.focus, secondsLeft());
if (state.focus && secondsLeft() <= 0) finishFocus();
startReminders(() => {
  if (!state.onboarded || state.focus || visiting || preview || ui) return;
  document.querySelector('.reminders')?.closest('.modal')?.remove();
  showTasks();
  collapsed = false;
  refresh();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && state.focus && secondsLeft() <= 0) finishFocus();
});
sync()
  .then(async () => {
    if (state.onboarded && (inviteCode || joinCode || returningFromEmail) && pendingInvite() && (await api.userId()))
      friends();
  })
  .catch(() => toast("Couldn't sync. Your village is saved on this device."));
document.addEventListener('social-invite', (e) =>
  toast('Invitation sent to ' + (e as CustomEvent<string>).detail + '. They can join while you focus.'),
);
document.addEventListener('friend-coins', () => toast('New friendship! You each earned 50 coins.'));
document.addEventListener('friend-charm', () => toast('Heart crown unlocked! Equip it in Buddy care.'));
document.addEventListener('village-shared', () => {
  if (state.sharedBuddy || state.social?.companion) return;
  const buddy = (state.sharedBuddy = rewardPet(state));
  persist();
  celebrate++;
  refresh();
  void poll();
  document.querySelector('[data-share-reward]')?.remove();
  const banner = document.createElement('div');
  banner.className = 'friend-reward buddy-arrival';
  banner.setAttribute('role', 'status');
  banner.innerHTML = `${portrait(buddy)}<div><b>Meet your new companion!</b><p>Thanks for sharing! Your new buddy is in the village.</p></div>`;
  localize(banner);
  document.body.append(banner);
  const dismiss = () => window.setTimeout(() => banner.remove(), 4400);
  if (document.hidden) document.addEventListener('visibilitychange', dismiss, { once: true });
  else dismiss();
});
document.addEventListener('social-error', () => toast('Could not connect to your friend. Your personal timer is running.'));
