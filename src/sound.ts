import { localize, t } from './i18n';
// Synthesised locally. Only a direct tap can start an audio context.
const layers = ['Forest', 'Birds', 'Rain', 'Campfire', 'Building', 'Lo-fi'];
let ctx: AudioContext | undefined,
  master: GainNode,
  timer: number,
  beat = 0;
const enabled = new Set(['Forest', 'Birds', 'Rain', 'Campfire', 'Building']);
let volume = 0.35;
function pulse(ac: AudioContext, hz: number, end: number, length: number, strength: number, delay = 0) {
  const osc = ac.createOscillator(),
    gain = ac.createGain(),
    t = ac.currentTime + delay;
  osc.frequency.setValueAtTime(hz, t);
  osc.frequency.exponentialRampToValueAtTime(end, t + length);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(strength, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + length);
}
function start() {
  const ac = (ctx = new AudioContext());
  master = ac.createGain();
  master.gain.value = volume;
  master.connect(ac.destination);
  const buffer = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  function wind(freq: number) {
    const noise = ac.createBufferSource(),
      filter = ac.createBiquadFilter(),
      gain = ac.createGain();
    noise.buffer = buffer;
    noise.loop = true;
    filter.frequency.value = freq;
    gain.gain.value = 0;
    noise.connect(filter).connect(gain).connect(master);
    noise.start();
    return gain.gain;
  }
  const breeze = wind(480),
    rain = wind(6300);
  function play() {
    const scene = document.querySelector<HTMLElement>('.village,.map2d')?.dataset;
    const live = !!scene && !document.hidden;
    const on = (id: string) => live && enabled.has(id);
    breeze.setTargetAtTime(on('Forest') ? 0.22 + 0.07 * Math.sin(beat * 0.29) : 0, ac.currentTime, 0.4);
    rain.setTargetAtTime(on('Rain') && scene?.rain === 'true' ? 0.15 : 0, ac.currentTime, 0.2);
    if (on('Birds') && scene?.night !== 'true' && Math.random() < 0.09) {
      pulse(ac, 1700, 2800, 0.16, 0.055);
      pulse(ac, 2400, 1550, 0.22, 0.045, 0.19);
    }
    if (on('Campfire') && scene?.stage !== 'Finished home')
      for (let i = 0; i < 4; i++) pulse(ac, 300 + Math.random() * 500, 90, 0.04, 0.055, Math.random() * 0.55);
    if (on('Building') && document.querySelector('.panel.focus')) pulse(ac, 430, 105, 0.14, 0.18);
    if (on('Lo-fi')) {
      const root = [130.81, 110, 87.31, 98][(beat >> 3) % 4];
      if (beat % 4 === 0) for (const ratio of [1, 1.5, 2, 2.5]) pulse(ac, root * ratio, root * ratio, 2.2, 0.075);
      pulse(ac, beat % 2 ? 290 : 95, 40, 0.19, 0.1);
      if (beat % 3 === 0) pulse(ac, root * 3, root * 3, 0.75, 0.06);
    }
    beat++;
  }
  play();
  timer = window.setInterval(play, 600);
  void ac.resume();
}
export function soundSheet(host: HTMLElement) {
  host.innerHTML = `<div class="modal"><section role="dialog" class="sheet sound"><button class="close">✕</button><h3>Village sounds</h3>
 <p class="muted">Rain, fire and tools follow your village. Sound stays on until you mute it or leave.</p>
 <button class="primary wide" data-audio></button><label>Volume <input type="range" min="0" max="1" step=".01" value="${volume}"></label>
 ${layers.map((l) => `<label><input type="checkbox" value="${l}" ${enabled.has(l) ? 'checked' : ''}> ${l}</label>`).join('')}</section></div>`;
  localize(host);
  const btn = host.querySelector<HTMLButtonElement>('[data-audio]')!;
  const label = () => (btn.textContent = t(ctx ? 'Mute village' : 'Enable sound'));
  label();
  btn.onclick = () => {
    if (ctx) {
      clearInterval(timer);
      void ctx.close();
      ctx = undefined;
    } else
      try {
        start();
      } catch {
        btn.textContent = t('Audio unavailable');
        return;
      }
    label();
  };
  host.querySelectorAll('input').forEach(
    (el) =>
      (el.oninput = () => {
        if (el.type === 'range') {
          volume = Number(el.value);
          if (ctx) master.gain.value = volume;
        } else if (el.checked) enabled.add(el.value);
        else enabled.delete(el.value);
      }),
  );
  host.onclick = (e) => {
    if ((e.target as Element).matches('.close,.modal')) {
      host.replaceChildren();
      host.onclick = null;
    }
  };
}
