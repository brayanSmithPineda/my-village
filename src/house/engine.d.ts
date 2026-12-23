import type { BuildTap, BuildView, HouseRenderer, HouseView } from './themes';

export declare class House3D implements HouseRenderer {
  constructor(el: HTMLElement);
  update(v: HouseView): void;
  setBuild(b: BuildView | null): void;
  onBuildTap: ((t: BuildTap) => void) | null;
  onPetTap: (() => void) | null;
  dispose(): void;
}
