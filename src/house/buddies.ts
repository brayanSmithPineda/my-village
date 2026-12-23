import { SPECIES } from '../pet';

// Lightweight fallback for browsers without WebGL.
export function buddyIcon(id: string, _color: string) {
  const icon = SPECIES.find((sp) => sp.id === id)?.emoji ?? '🐾';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><text x="32" y="51" text-anchor="middle" font-size="48">${icon}</text></svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}
