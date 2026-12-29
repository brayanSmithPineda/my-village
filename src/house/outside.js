import {localize,uiText} from '../i18n';
import { territories } from './life.js';
import { record, photograph, copy } from './film.js';
import { makePet } from './pet3d.js';
import { landmarks, plotCenters, houseProgress, homeUpgrades, homeStage, stageNames, stageDays } from '../village';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HOMES, milestones, zoneLabel, prizes, charms } from './growth';
import { nextUnlock, UNLOCK } from './themes';
import { ITEM } from '../catalog';
import { esc } from '../store';
import { makeGarden } from './garden.js';
import { B, G, canvasTex } from './furniture.js';

export class Outside {
  constructor(engine) {
    this.engine = engine;
    this.camera = new T.OrthographicCamera(-10, 10, 10, -10, 0.1, 130);
    this.camera.position.set(10, 23, 32);
    this.controls = new OrbitControls(this.camera, engine.renderer.domElement);
    Object.assign(this.controls, {
      // Track the pointer directly so releasing a drag leaves the island where it was dropped.
      enableDamping: false,
      screenSpacePanning: true,
      mouseButtons: { LEFT: T.MOUSE.PAN, MIDDLE: T.MOUSE.DOLLY, RIGHT: T.MOUSE.ROTATE },
      touches: { ONE: T.TOUCH.PAN, TWO: T.TOUCH.DOLLY_PAN },
      enablePan: true,
      minZoom: 0.35,
      maxZoom: 6,
      minPolarAngle: 0.42,
      maxPolarAngle: 1.36,
    });
    this.panDelta = new T.Vector3();
    this.inverseRotation = new T.Quaternion();
    this.controls.target.set(0, 1.6, 0);
    this.controls.update();
    this.controls.addEventListener('change', () => {
      if (this.camera.zoom !== this.lastZoom) this.fit();
      else this.limitPan();
    });
    this.ui = engine.overlay;
    this.previewLabel = document.createElement('output');
    this.previewLabel.className = 'plot-preview';
    this.previewLabel.hidden = true;
    this.ui.append(this.previewLabel);
    this.weather = this.ui.querySelector('.weather');
    this.weather.onchange = () => this.view.changeWeather?.(this.weather.value);
    this.home = this.ui.querySelector('.home-type');
    this.home.innerHTML = Object.entries(HOMES)
      .map(([id, name]) => `<option value="${id}">${name}</option>`)
      .join('');
    this.home.onchange = () => {
      this.view.changeHome?.(this.home.value);
    };
    this.ui.addEventListener('watch', (e) => this.watch(e.detail));
    this.ui.querySelector('[data-growth]').onclick = () => this.journal();
    this.player = this.ui.querySelector('.growth-player');
    this.range = this.player.querySelector('input');
    this.range.oninput = () => {
      this.pause();
      this.frame(+this.range.value);
    };
    this.player.querySelector('[data-stop]').onclick = () => this.stop();
    this.playButton = this.player.querySelector('[data-play]');
    this.playButton.onclick = () => (this.timer ? this.pause() : this.play());
    this.jump = 0;
    this.age = 0;
    this.controls.addEventListener('start', () => this.finishShot());
    this.exportButton = document.createElement('button');
    this.exportButton.textContent = uiText('Save video');
    this.exportButton.onclick = () => this.export();
    this.player.append(this.exportButton);
  }

  update(v) {
    this.pause();
    this.player.hidden = true;
    this.view = v;
    this.weather.value = v.weather;
    this.home.value = Object.hasOwn(HOMES, v.home) ? v.home : 'cabin';
    this.home.disabled = !!v.visiting;
    this.ui.querySelector('[data-growth]').textContent = v.showcase ? 'Dream village' : `Growth · ${v.growth?.days ?? 0}d`;
    if (this.lastCelebrate !== undefined && this.lastCelebrate !== v.pet?.celebrate) this.jump = 1;
    if (!this.lastPet && v.pet) this.age = 0;
    this.lastPet = v.pet;
    this.lastCelebrate = v.pet?.celebrate;
    this.finishShot();
    this.build(v);
    if (!v.visiting && !v.showcase) {
      const card = v.latest;
      if (this.count !== undefined && v.buildCount > this.count && card?.photoId) {
        const idx = v.rooms.findIndex((r) => r.id === card.goalId);
        if (idx >= 0) {
          this.shot = {
            time: 0,
            center: plotCenters[idx],
            id: card.photoId,
            zoom: this.camera.zoom,
            target: this.controls.target.clone(),
          };
          this.jump = 1;
        }
      }
      this.count = v.buildCount;
    }
  }
  finishShot() {
    if (!this.shot) return;
    this.move(this.shot.target, this.shot.zoom);
    this.shot = null;
  }
  move(target, zoom) {
    this.camera.position.sub(this.controls.target).add(target);
    this.controls.target.copy(target);
    this.camera.zoom = zoom;
    this.fit();
  }

  build(v) {
    const key = JSON.stringify([
      v.home,
      v.guest,
      v.delivery,
      v.achievements,
      v.goalSites,v.workingGoal,
      v.personality,
      v.replaying,
      v.plots?.map((p) => [p.completed, p.active, p.sites, p.project, p.highlight]),
      v.finishes,
      v.mess,
      v.pet?.focusZone,
      v.growth?.level,
      v.growth?.days,
      v.weather,
      v.growth?.charms,
      v.night,
      v.snow,
      v.rain,
      v.showcase,
      v.rooms.map((r) => [r.id, r.emoji, r.name, r.theme, r.lit, r.checkins]),
      v.placed.filter((p) => p.zone === 'yard'),
      v.pet?.species,
      v.pet?.color,
      v.pet?.size,
      v.pet?.outfit,
      v.companion,
      v.garden,
      v.season,
      v.sunset,
    ]);
    if (key === this.key) return;
    this.key = key;
    const previous = this.garden?.work;
    this.release();
    const g = (this.garden = makeGarden(v));
    this.ui.dataset.goalStages = (v.goalSites ?? []).map(s => s.stage).join(',');
    if (g.work && previous && previous.goal === g.work.goal && previous.id === g.work.id && previous.step < g.work.step)
      g.work.snap = 0;
    this.ui.dataset.sites = g.plots.flatMap((p) => p.userData.sites ?? []).join(',');
    this.ui.dataset.goalWork=v.workingGoal??"";
    this.ui.dataset.job = g.work?.id ?? '';
    this.ui.dataset.stage = stageNames[g.stage];
    this.ui.dataset.sky = v.weather;
    this.ui.dataset.rain = String(!!v.rain);
    this.ui.dataset.night = String(!!v.night);
    this.ui.dataset.region = territories.filter(([n]) => g.days >= n).at(-1)?.[1] ?? 'Clearing';
    const colors =
      v.weather === 'rain'
        ? ['#4b637e', '#a8c9cf', '#758c94']
        : v.weather === 'sunny'
          ? ['#56baf7', '#d7f4fc', '#a3d497']
          : v.night
            ? ['#27264e', '#806796', '#253452']
            : v.sunset
              ? ['#917dba', '#ffbe89', '#ab7f96']
              : ['#82b5d0', '#ffedcb', '#97b2c3'];
    g.scene.background = canvasTex(4, 256, (ctx, w, h) => {
      const gradient = ctx.createLinearGradient(0, 0, 0, h);
      colors.forEach((c, i) => gradient.addColorStop(i * 0.5, c));
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);
    });
    if (v.pet && this.engine.pet) {
      if (v.replaying) this.replayPet = makePet(v.pet.species, v.pet.color, v.pet.outfit);
      const avatar = this.replayPet ?? this.engine.pet;
      const model = avatar.userData.body;
      // The avatar owns the geometry. Only clone the transforms for the garden path.
      g.buddy = model.clone();
      g.tail = g.buddy.getObjectByName('golden-tail');
      g.scene.add(g.buddy);
      if (v.companion && !v.replaying) {
        this.second = makePet(v.companion.species, v.companion.color, 'ribbon');
        g.second = this.second.userData.body;
        g.second.scale.setScalar(this.engine.el.clientWidth <= 640 ? 1.56 : 1.22);
        g.scene.add(g.second);
      }
      this.ui.dataset.companion = g.second ? v.companion.species : '';
      if (v.delivery) {
        this.visitor = makePet(v.delivery.species, v.delivery.color, 'ribbon');
        g.courier = this.visitor.userData.body;
        g.courier.scale.setScalar(1.6);
        g.courier.add(
          G(
            B(0.38, 0.33, 0.32, '#f75f78', 0, 0.18, 0.35),
            B(0.07, 0.35, 0.34, '#ffdb78', 0, 0.18, 0.35),
            B(0.4, 0.065, 0.34, '#ffdb78', 0, 0.36, 0.35),
          ),
        );
        g.scene.add(g.courier);
      }
      if (v.guest && g.work) {
        const visitor = makePet(v.guest.species, v.guest.color, 'helmet');
        this.visitor = visitor;
        g.helper = visitor.userData.body;
        g.helper.scale.setScalar(1.24);
        g.scene.add(g.helper);
      }
      g.buddy.scale.setScalar((this.engine.el.clientWidth <= 640 ? 1.9 : 1.4) * (v.pet.size ?? 1));
      g.sleep = avatar.userData.zzz.clone();
      g.scene.add(g.sleep);
      g.eyes = avatar.userData.eyes.map((e) => g.buddy.children[model.children.indexOf(e)]).filter(Boolean);
    }
    const idx = v.plots?.findIndex((p) => p.active || p.highlight) ?? -1;
    const preview = g.plots[idx]?.userData.preview;
    this.previewLabel.hidden = !preview;
    this.previewLabel.textContent = uiText(preview ? 'Preview · ' + landmarks[preview][1] : '');
    const targetKey = (v.workingGoal??"") + v.rooms[0]?.id + ':' + idx + ':' + !!g.work + ':' + (preview || '');
    if (this.targetKey !== targetKey) {
      this.targetKey = targetKey;
      if(v.workingGoal)this.engine.showLandmark(v.workingGoal);
      else this.center(idx < 0 ? null : idx);
    }
    this.fit();
  }
  // Limit displacement along the screen axes, independent of rotation. At high
  // zoom the player must still be able to reach the outermost plots.
  limitPan() {
    if (!this.viewport || this.shot || !this.engine.el.clientWidth) return;
    const { camera, controls, viewport } = this;
    const unit = (camera.right - camera.left) / camera.zoom / this.engine.el.clientWidth;
    const x = Math.max(viewport.w * unit * 0.47, 10);
    const y = Math.max(viewport.h * unit * 0.47, 10);
    const d = this.panDelta.set(0, 1.05, 0).sub(controls.target);
    d.applyQuaternion(this.inverseRotation.copy(camera.quaternion).invert());
    d.x -= T.MathUtils.clamp(d.x, -x, x);
    d.y -= T.MathUtils.clamp(d.y, -y, y);
    // Keep the pivot near the island even after rotating a panned view.
    d.applyQuaternion(camera.quaternion);
    camera.position.add(d);
    controls.target.add(d);
  }

  zoom(factor) {
    this.finishShot();
    this.camera.zoom = T.MathUtils.clamp(this.camera.zoom * factor, this.controls.minZoom, this.controls.maxZoom);
    this.fit();
    this.camera.updateProjectionMatrix();
  }
  center(index) {
    const c = this.controls;
    const [x, z] = index === null ? [0, 0] : plotCenters[index];
    c.target.set(x, index === null ? 1.05 : 0.83, z);
    this.camera.position.copy(c.target).add(new T.Vector3(10, 23, 32));
    this.camera.zoom = index === null ? 1 : Math.min(6, this.garden.span / (this.garden.work ? 8 : 7.5));
    c.update();
    this.fit();
    this.camera.updateProjectionMatrix();
  }

  fit() {
    if (!this.garden) return;
    const { clientWidth: w, clientHeight: h } = this.engine.el;
    if (!w || !h) return;
    const panel = document.querySelector('#hud .panel')?.getBoundingClientRect();
    const dock = document.querySelector('#hud .dock');
    const mobile = dock || (w <= 640 && !(w > h && panel?.width < w * 0.8)),
      left = mobile ? 0 : Math.min(panel?.right ?? 390, w * 0.49);
    const top = document.querySelector('#hud .panel.focus')
      ? 12
      : Math.max(70, (document.querySelector('#hud .top')?.getBoundingClientRect().bottom ?? 0) + 5);
    const bottom = mobile ? Math.max(top + 120, panel?.top ?? h * 0.5) : h - 12;
    this.viewport = {
      source: this.engine.renderer.domElement,
      x: (w + left) / 2,
      y: (bottom + top) / 2,
      w: w - left,
      h: bottom - top,
    };
    this.previewLabel.style.left = this.viewport.x + 'px';
    this.previewLabel.style.top = top + 'px';
    const span = this.garden.span;
    const unit = Math.max(span / (w - left), (span * (this.movie ? 1 : 0.655)) / (bottom - top));
    const cx = (w + left) / 2,
      cy = (bottom + top) / 2;
    // Frame the free space above/beside the HUD without resetting the pan target.
    this.lastZoom = this.camera.zoom;
    const dx = (w / 2 - cx) / this.lastZoom,
      dy = (cy - h / 2) / this.lastZoom;
    Object.assign(this.camera, {
      left: (dx - w / 2) * unit,
      right: (dx + w / 2) * unit,
      top: (dy + h / 2) * unit,
      bottom: (dy - h / 2) * unit,
    });
    this.limitPan();
    this.camera.updateProjectionMatrix();
  }

  draw(t, dt) {
    const g = this.garden;
    if (!g) return;
    if (g.buddy) this.age += dt;
    const shot = this.shot;
    if (shot) {
      shot.time += dt;
      const amount = T.MathUtils.smoothstep(Math.min(shot.time, 3 - shot.time), 0, 0.68);
      this.move(
        shot.target.clone().lerp(new T.Vector3(shot.center[0], 1, shot.center[1]), amount),
        T.MathUtils.lerp(shot.zoom, g.span / 8, amount),
      );
      if (shot.time >= 3) this.finishShot();
    }
    this.controls.update();
    if (g.buddy) {
      const b = g.buddy;
      b.scale.y = b.scale.x;
      this.jump = Math.max(0, this.jump - dt * 1.35);
      b.position.set(
        1.34 * Math.sin(t * 0.54),
        0.04 + Math.abs(Math.sin(t * 5)) * 0.065 + Math.sin(this.jump * Math.PI) * 0.78,
        3.64 + 0.68 * Math.cos(t * 0.54),
      );
      if (g.work) {
        b.scale.setScalar(g.work.scale < 1 ? 1.28 : 1.56);
      }
      b.rotation.set(
        -0.22,
        this.controls.getAzimuthalAngle() + (g.tail ? 0 : 0.24 * Math.cos(t * 0.54)) + this.jump * Math.PI * 2,
        0.04 * Math.sin(t * 5),
      );
      g.task = g.act(b, t, this.age, shot);
      if (g.tail) {
        const wag = g.task === 'sleep' ? 0 : Math.sin(t * (this.jump ? 16 : 9));
        g.tail.rotation.y = .25 + .6 * wag;
        g.tail.rotation.z = .12 + .17 * wag;
      }
      g.sleep.visible = g.task === 'sleep';
      if (g.sleep.visible)
        g.sleep.children.forEach((sprite, i) => {
          const p = (t * 0.54 + i / 3) % 1;
          sprite.position.copy(b.position).add(new T.Vector3(0.16 + p * 0.51, 0.55 + p * 1.02, 0.22));
        });
      if (this.ui.dataset.activity !== g.task) this.ui.dataset.activity = g.task;
      for (const e of g.eyes) e.scale.y = e.scale.x * (g.task === 'sleep' || t % 3 < 0.1 ? 0.1 : 1);
    }
    g.tick(t, dt);
    if (g.second) {
      const step = Math.sin(t * 0.77);
      const hop = Math.abs(Math.sin(t * 4.8)) * 0.08 + Math.sin(this.jump * Math.PI) * 0.62;
      g.second.position.set(-1.55 + step * 0.65, 0.05 + hop, 4.85 + Math.cos(t * 0.77) * 0.32);
      g.second.rotation.set(-0.16, this.controls.getAzimuthalAngle() + 0.45 * Math.cos(t * 0.77), step * 0.06);
    }
    if (g.courier) {
      g.courier.position.set(1.75 + 0.5 * Math.sin(t), 0.15 + 0.09 * Math.abs(Math.cos(4 * t)), 4.2);
      g.courier.rotation.y = -0.4 + 0.3 * Math.cos(t);
    }
    if (g.helper) {
      const w = g.work;
      g.helper.position.set(w.x - w.side * 1.24 * w.scale, 0.24 + Math.abs(Math.sin(t * 4)) * 0.1, w.z + 1.06 * w.scale);
      g.helper.rotation.set(-0.15 + 0.21 * Math.sin(t * 5), w.side * 0.7, 0.08 * Math.cos(t * 5));
    }
    if (this.ui.dataset.tool !== (g.job ?? '')) this.ui.dataset.tool = g.job ?? '';
    this.engine.worldStyle.render(this.engine.renderer, g.scene, this.camera, g.buddy);
    if (this.shareFrame && this.viewport) {
      const photo = document.createElement('canvas');
      photo.width = 1080;
      photo.height = 450;
      copy(this.viewport, photo);
      this.shareFrame(photo);
      this.shareFrame = null;
    }
    if (shot?.id && shot.time > 0.92 && this.viewport) {
      photograph(this.viewport, shot.id);
      shot.id = null;
    }
    this.movie?.draw(this.player.querySelector('output').textContent);
  }

  tap(ray) {
    if (!this.player.hidden) return;
    if ([this.garden.buddy, this.garden.second].some((pet) => pet && ray.intersectObject(pet, true).length)) {
      this.jump = 1;
      this.engine.petTapped();
      return;
    }
    const goal = this.garden.goalSites.find(m => ray.intersectObject(m,true).length);
    if (goal) return this.view.openLongGoal?.(goal.userData.goalId);
    const hit = ray.intersectObjects(this.garden.plots, true)[0];
    if (hit) {
      let obj = hit.object;
      while (obj && obj.userData.plot === undefined) obj = obj.parent;
      if (obj) this.view.openPlot?.(obj.userData.plot);
    } else if (ray.intersectObject(this.garden.house, true).length) this.journal();
  }

  journal() {
    const v = this.view,
      { days = 0, best = 0, level = 0 } = v.growth ?? {};
    const host = document.getElementById('modals');
    host.onclick = null;
    const current = v.showcase ? 365 : level;
    const { total, next } = houseProgress(v.plots, days);
    const stage = v.showcase ? 3 : homeStage(total, days);
    host.innerHTML = `<div class="modal"><section class="sheet journal" role="dialog" aria-label="Village growth">
      <button class="close" aria-label="Close">✕</button><p class="kicker">${esc(this.home.selectedOptions[0].text)}</p>
      <h3>${v.showcase ? 'Dream village' : days + ' active days · ' + best + ' day best streak'}</h3>
      <p class="muted">${stage < 3 ? `<b>${stageNames[stage]}</b> · Reach ${stageNames[stage + 1]} with ${stage + 1} completed ${stage ? 'projects' : 'project'} or ${stageDays[stage + 1]} active days. Your chosen house appears at 3 projects or 14 active days.` : 'Finish a focus timer to light the windows and grow flowers. Finish every goal for a bigger plume of chimney smoke.'}</p>
      ${!v.showcase && !v.pet?.focusZone && v.history?.length ? '<button class="primary" data-replay>▶ Replay village & save video</button>' : ''}
      <details><summary>Explore the island</summary>
      <p class="muted">One completed goal makes a day active. Days add up across breaks.</p>
      ${territories.map(([n, label]) => `<div class="journal-line"><span>${days >= n || v.showcase ? '✓ ' : ''}${label}</span><span>${n} active days</span></div>`).join('')}
      </details><details><summary>Home upgrades · ${total} projects</summary>
      <p class="muted small">Every completed blueprint adds to your home. ${next ? next[0] - total + ' more to unlock ' + next[1] + '.' : 'All upgrades complete!'}</p>
      ${homeUpgrades.map(([n, name]) => `<div class="journal-line"><span>${total >= n || stage >= n ? '✓ ' : ''}${name}</span><span>${n} ${n === 1 ? 'project' : 'projects'}</span></div>`).join('')}
      </details><details><summary>Goal rewards</summary>
      ${v.rooms
        .map((r) => {
          const n = nextUnlock(r.checkins),
            id = prizes(r.theme)[UNLOCK.indexOf(n)];
          return `<div class="journal-line"><span>${esc(r.emoji)} ${esc(r.name)}<small>${zoneLabel(r.name, r.theme)}</small></span><span>${n ? ITEM[id].name : 'Complete'}<small>${n ? r.checkins + ' / ' + n + ' check-ins' : 'All rewards earned'}</small></span></div>`;
        })
        .join('')}
      </details><details><summary>Seasonal keepsakes</summary>
      <p class="muted">Finish a timer on three days in a season to earn a gem for your home’s doorway. Each gem stays through future seasons.</p>
      <div class="keepsakes">${charms.map((name, i) => `<span>${v.showcase || v.growth?.charms?.includes(i) ? '◆' : '◇'} ${name}</span>`).join('')}</div>
      </details><details><summary>Active day milestones</summary>
      <p class="muted">Reach the streak below or collect twice as many active days. One completed goal makes a day active. The sunroom and upper floor can also be earned through projects.</p>
      ${milestones.map(([n, label]) => `<div class="journal-line"><span>${current >= n ? '✓ ' : ''}${label}</span><span>${n} days</span></div>`).join('')}
    </details></section></div>`;
    localize(host);
    host.querySelector('.close').onclick = () => host.replaceChildren();
    host.querySelector('[data-replay]')?.addEventListener('click', () => {
      host.replaceChildren();

      this.watch();
    });
  }
  watch(since) {
    const history = this.view.history;
    if (!history?.length || this.view.pet?.focusZone) return;
    this.pause();
    this.finishShot();
    this.center(null);
    this.first = since ? history.filter((f) => f.day < since).length : 0;
    this.player.hidden = false;
    this.range.min = String(this.first);
    this.range.max = String(history.length);
    this.frame(this.first);
    this.play();
  }
  // Reuse the history renderer, keeping the recorder local until the player chooses Share.
  shareWeek(since, stats, signal) {
    const history = this.view.history;
    if (!history?.length || this.view.pet?.focusZone || !this.player.hidden) return Promise.reject();
    this.finishShot();
    const target = this.controls.target.clone(), position = this.camera.position.clone(), zoom = this.camera.zoom;
    const first = history.filter((f) => f.day < since).length;
    const steps = Math.max(1, history.length - first);
    return new Promise((resolve, reject) => {
      const story = { title: uiText('My week in My Village'), stats, ready: resolve, label: '' };
      const cancel = () => this.pause();
      const fail = () => {
        if (this.week === story) cancel();
        reject();
      };
      story.cleanup = (saved) => {
        signal.removeEventListener('abort', cancel);
        this.build(this.view);
        this.controls.target.copy(target);
        this.camera.position.copy(position);
        this.camera.zoom = zoom;
        this.controls.update();
        if (!saved) reject();
      };
      this.week = story;
      signal.addEventListener('abort', cancel, { once: true });
      try {
        this.movie = record(() => this.viewport, fail, story);
        this.center(null);
        let n = 0;
        const next = () => {
          try {
            const i = Math.min(first + n, history.length);
            story.label = n === steps ? uiText('Today') : n === 0 ? uiText('A week ago') : history[i - 1].day;
            this.frame(i, true);
            this.timer = n++ === steps ? setTimeout(() => this.pause(true), 2000) : setTimeout(next, 3500 / steps);
          } catch { fail(); }
        };
        next();
      } catch { fail(); }
    });
  }
  frame(i, story = false) {
    const v = this.view;
    const f = v.history[i - 1] ?? { counts: {}, lit: [], level: 0, day: 'Move-in day' };
    this.range.value = i;
    this.player.querySelector('output').textContent = f.day + ' · Lv ' + (f.buddyLevel ?? 1);
    const last = i === v.history.length;
    this.build({
      ...v,
      growth: f,
      replaying: true,
      goalSites: last ? v.goalSites : f.goalSites ?? [],
      pet: v.pet && {
        ...v.pet,
        ...(last ? {} : f.buddy),
        size: last ? v.pet.size : (f.size ?? 0.85),
        outfit: last ? v.pet.outfit : 'none',
      },
      achievements: f.achievements,
      garden: last ? v.garden : f.garden,
      plots: last ? v.plots : f.plots,
      placed: last ? v.placed : [],
      rooms: v.rooms.map((r) => ({ ...r, checkins: f.counts[r.id] ?? 0, lit: f.lit.includes(r.id) })),
    });
    if (last && !story) {
      clearInterval(this.timer);
      if (this.movie) this.timer = setTimeout(() => this.pause(true), 1000);
      else this.pause();
    }
  }
  export() {
    this.pause();
    this.center(null);
    const fail = () => {
      this.pause();
      this.exportButton.textContent = uiText('Video unavailable');
    };
    try {
      this.movie = record(() => this.viewport, fail);
      this.fit();
      this.frame(this.first);
      this.range.disabled = true;
      this.exportButton.disabled = true;
      this.exportButton.textContent = uiText('Recording…');
      this.play();
    } catch {
      fail();
    }
  }
  play() {
    if (+this.range.value >= this.view.history.length) this.frame(this.first);
    this.playButton.textContent = uiText(this.movie ? 'Cancel' : 'Pause');
    const start = +this.range.value;
    const remaining = this.view.history.length - start;
    const frames = Math.min(30, remaining);
    let frame = 0;
    this.timer = setInterval(
      () => this.frame(start + Math.round((++frame * remaining) / frames)),
      this.movie ? Math.min(1300, 29000 / frames) : 540,
    );
  }
  pause(download = false) {
    const week = this.week;
    this.week = null;
    week?.cleanup(download);
    if (this.movie) {
      this.movie.stop(download);
      this.movie = null;
      this.fit();
      this.range.disabled = this.exportButton.disabled = false;
      this.exportButton.textContent = uiText('Save video');
    }
    clearInterval(this.timer);
    this.timer = null;
    this.playButton.textContent = uiText('Play');
  }
  stop() {
    this.pause();
    this.player.hidden = true;
    this.build(this.view);
  }
  release() {
    if (!this.garden) return;
    this.engine.worldStyle.restore();
    this.garden.scene.background.dispose();
    this.garden.dispose();
    this.visitor?.traverse((o) => o.geometry?.dispose());
    this.second?.traverse((o) => {
      if (o.isSprite) o.material.dispose();
      else o.geometry?.dispose();
    });
    this.second = null;
    this.visitor = null;
    this.replayPet?.traverse((o) => {
      if (o.isSprite) o.material.dispose();
      else o.geometry?.dispose();
    });
    this.replayPet = null;
    this.garden = null;
  }
  dispose() {
    this.pause();
    this.release();
    this.controls.dispose();
  }
}
