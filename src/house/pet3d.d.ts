import type { Object3D } from 'three';

export declare function makePet(species: string, color: string, outfit?: string): Object3D;
/** Picture of a buddy for the picker, or null without WebGL. */
export declare function petThumb(species: string, color: string): string | null;
