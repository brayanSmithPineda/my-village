import type { Object3D } from 'three';

export declare const MODELS: Record<string, () => Object3D>;
export declare function makeModel(id: string): Object3D;
/** PNG data URL of the item, or null without WebGL. */
export declare function thumb(id: string): string | null;
export declare function renderThumb(key: string, make: () => Object3D, dist?: number): string | null;
