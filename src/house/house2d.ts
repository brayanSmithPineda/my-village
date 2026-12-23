import {localize,t} from '../i18n';
import { skySelect } from '../weather';
import { esc } from '../store';
import { landmarks, buildTotal, homeStage, stageNames } from '../village';
import type { BuildTap, HouseRenderer, HouseView } from './themes';
import { buddyIcon } from './buddies';
export class House2D implements HouseRenderer {
  onBuildTap: ((t: BuildTap) => void) | null = null;
  onPetTap: (() => void) | null = null;
  constructor(private root: HTMLElement) {}
  setBuild() {}
  dispose() {
    this.root.replaceChildren();
    this.root.onclick = null;
  }
  update(v: HouseView) {
    const p = v.pet;
    const stage = v.showcase ? 3 : homeStage(buildTotal(v.plots), v.growth?.days);
    this.root.innerHTML = `<div class="map2d" data-stage="${stageNames[stage]}" data-rain="${!!v.rain}" data-night="${!!v.night}" data-sky="${v.weather}">${skySelect()}<button data-pet>${stage === 3 ? '🏡' : '⛺'} ${t(stageNames[stage])} ${p ? `<img width="45" src="${buddyIcon(p.species, p.color) ?? ''}" alt=""> ${esc(p.name)}` : ''}${v.companion ? `<img width="40" src="${buddyIcon(v.companion.species, v.companion.color) ?? ''}" alt=""> ${esc(v.companion.name)}` : ''}</button>
 ${v.rooms
   .map((r, i) => {
     const slot = v.plots?.[i];
     if (slot?.highlight && slot.project) {
       const [icon,name] = landmarks[slot.project];
       return `<button data-plot="${i}">Preview<br>${icon} ${name}</button>`;
     }
     return `<button data-plot="${i}">${esc(r.emoji)} ${esc(r.name)}<br>${
       Object.keys(slot?.completed ?? {})
         .map((k) => landmarks[k]?.[0])
         .join('') || '🌿'
     }${slot?.project ? ' 🔨' : ''}</button>`;
   })
   .join('')}</div>`;
    localize(this.root);
    const select = this.root.querySelector('select')!;
    select.value = v.weather ?? 'auto';
    select.onchange = () => v.changeWeather?.(select.value);
    this.root.onclick = (e) => {
      const el = (e.target as Element).closest('button');
      if (el?.hasAttribute('data-pet')) this.onPetTap?.();
      else if (el) v.openPlot?.(+el.dataset.plot!);
    };
  }
}
