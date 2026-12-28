import { t } from '../i18n';
import { skySelect } from '../weather';
import * as T from 'three';
import { Outside } from './outside.js';
import { WorldStyle } from './worldStyle.js';
import { makePet } from './pet3d.js';

export class Village {
  constructor(el) {
    this.el = el;
    const r = (this.renderer = new T.WebGLRenderer({ antialias: true }));
    r.setPixelRatio(Math.min(2, devicePixelRatio));
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFShadowMap;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.14;
    const canvas = r.domElement;
    canvas.style.touchAction = 'none';
    this.mode = 'outside';
    const ui = (this.overlay = document.createElement('div'));
    ui.className = 'house-ui outside village';
    ui.innerHTML = `<div class="house-modes">
    <select class="home-type world-style" aria-label="Village home"></select>
    <select class="render-style world-style" aria-label="World style">
     <option value="classic">Classic</option><option value="toon">Cartoon</option><option value="mini">Miniature</option><option value="voxel">Voxel</option><option value="90s">’90s</option><option value="retro">Retro</option>
    </select>
    ${skySelect()}
    <button data-growth>Growth</button>
   </div>
   <div class="map-zoom"><button data-zoom="in" aria-label="Zoom in">+</button><button data-zoom="out" aria-label="Zoom out">−</button><button data-rotate aria-pressed="false">↻</button><button data-zoom="all" aria-label="Show village">⌂</button></div>
   <div class="growth-player" hidden><button data-play>Pause</button><output></output><input type="range" aria-label="Garden history" min="0" step="1"><button data-stop>Done</button></div>`;
    el.append(canvas, ui);
    this.worldStyle = new WorldStyle(ui.querySelector('.render-style'));
    this.outside = new Outside(this);
    const rotate = ui.querySelector('[data-rotate]');
    const setRotation = (enabled) => {
      const controls = this.outside.controls;
      controls.mouseButtons.LEFT = enabled ? T.MOUSE.ROTATE : T.MOUSE.PAN;
      controls.touches.ONE = enabled ? T.TOUCH.ROTATE : T.TOUCH.PAN;
      rotate.setAttribute('aria-pressed', String(enabled));
      canvas.style.cursor = enabled ? 'move' : 'grab';
    };
    setRotation(false);
    ui.querySelector('.map-zoom').onclick = (e) => {
      if (e.target === rotate) return setRotation(rotate.getAttribute('aria-pressed') !== 'true');
      const id = e.target.dataset.zoom;
      if (id === 'all') {
        this.outside.finishShot();
        setRotation(false);
        this.outside.center(null);
      } else if (id) this.outside.zoom(id === 'in' ? 1.32 : 0.76);
    };
    this.ro = new ResizeObserver(() => {
      r.setSize(el.clientWidth, el.clientHeight);
      this.outside.fit();
    });
    this.ro.observe(el);
    let start;
    canvas.onpointerdown = (e) => {
      start = e.isPrimary && e.button === 0 ? [e.clientX, e.clientY] : null;
    };
    canvas.onpointermove = (e) => {
      if (start && Math.hypot(start[0] - e.clientX, start[1] - e.clientY) > 7) start = null;
    };
    canvas.onpointercancel = () => {
      start = null;
    };
    // Open on click so a touch cannot also click the newly opened sheet behind it.
    canvas.onclick = (e) => {
      if (!start || Math.hypot(start[0] - e.clientX, start[1] - e.clientY) > 7) return;
      start = null;
      const rect = canvas.getBoundingClientRect(),
        ray = new T.Raycaster();
      // A weather change can rebuild the scene between animation frames.
      this.outside.camera.updateMatrixWorld();
      this.outside.garden.scene.updateMatrixWorld(true);
      ray.setFromCamera(
        { x: ((e.clientX - rect.left) / rect.width) * 2 - 1, y: 1 - ((e.clientY - rect.top) / rect.height) * 2 },
        this.outside.camera,
      );
      this.outside.tap(ray);
    };
    // Use the frame clock throughout. The first frame can predate construction.
    let last;
    r.setAnimationLoop((ms) => {
      this.outside.draw(ms / 1000, Math.min(0.06, Math.max(0, ms - (last ?? ms)) / 1000));
      last = ms;
    });
  }
  replay(){this.outside.watch()}
  showLandmark(id) {
    const o = this.outside;
    const site = o.garden.goalSites.find(m=>m.userData.goalId===id);
    if (!site) return;
    o.finishShot();
    o.controls.target.copy(site.position);
    o.controls.target.y = 1.6;
    o.camera.position.copy(o.controls.target).add(new T.Vector3(10,16,32));
    o.camera.zoom = Math.min(6,o.garden.span/8);
    o.controls.update();
    o.fit();
  }
  shareWeek(since, stats, signal) {
    return this.outside.shareWeek(since, stats, signal);
  }
  sharePhoto() {
    return new Promise((resolve) => {
      this.outside.shareFrame = resolve;
    });
  }
  update(v) {
    const p = v.pet;
    const key = p && [p.species, p.color, p.focusZone ? 'helmet' : p.outfit].join();
    if (key !== this.key) {
      this.pet?.traverse((m) => m.geometry?.dispose());
      this.pet = p ? makePet(p.species, p.color, p.focusZone ? 'helmet' : p.outfit) : null;
      this.key = key;
    }
    const labels = ['Zoom in', 'Zoom out', 'Rotate by dragging', 'Show village'];
    this.overlay.querySelectorAll('.map-zoom button').forEach((button, i) => {
      button.title = t(labels[i]);
      button.setAttribute('aria-label', button.title);
    });
    this.outside.update(v);
    requestAnimationFrame(() => {
      if (this.el.isConnected) this.outside.fit();
    });
  }
  setBuild() {}

  petTapped() {
    this.onPetTap?.();
  }
  dispose() {
    this.renderer.setAnimationLoop(null);
    this.ro.disconnect();
    this.outside.dispose();
    this.worldStyle.dispose();
    this.pet?.traverse((m) => m.geometry?.dispose());
    this.renderer.dispose();
    this.el.replaceChildren();
  }
}
