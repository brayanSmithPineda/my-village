// A small permanent diorama per pair. Each threshold adds a structure to the same valley.
export function valley(minutes: number, fountain: boolean, moon: boolean) {
  const part = (at: number, content: string) => (minutes >= at ? content : '');
  const woods = Array.from({ length: 19 }, (_, i) => {
    const x = i * 19 - 3,
      y = 50 + 8 * Math.sin(i * 1.25);
    return `<g transform="translate(${x} ${y}) scale(${0.63 + (i % 4) * 0.14})"><path d="M-2 0v-13h4V0" fill="#80482d"/><path d="M-13 -6L0 -37L13 -6M-11 -17L0 -43L11 -17" fill="${i % 2 ? '#246353' : '#34795a'}"/></g>`;
  }).join('');
  return `<svg class="valley" viewBox="0 0 340 120" aria-label="Our shared square" role="img">
 <rect width="340" height="120" fill="${moon ? '#54447e' : '#90d7e4'}"/>
 <circle cx="263" cy="20" r="13" fill="#fff3b4"/>
 <path d="M0 38L48 7 73 24 101 0 155 40 200 16 235 34 281 21 340 11V64H0Z" fill="${moon ? '#433871' : '#70aca4'}"/>
 <path d="M0 34Q90 47 170 35T340 36V120H0Z" fill="${moon ? '#548779' : '#92bc60'}"/>
 ${woods}
 <path d="M189 39Q137 50 189 69T177 120H233Q249 87 198 69T197 39" fill="#4aaec1"/>
 <path d="M182 58l13 4m-1 27 13 4m-6 9h13m-33-56 7-2" stroke="#b0f8e9" stroke-width="2"/>
 <path d="M49 64Q121 74 186 80T288 64M96 70Q106 96 145 126" fill="none" stroke="#e9c88b" stroke-width="10"/>
 <g transform="translate(108 83)">
 <ellipse ry="9" rx="23" fill="#365a404d"/>
 <path d="M-13 -5L14 3M-13 3L14 -5" stroke="#82432e" stroke-width="6" stroke-linecap="round"/>
 ${part(30, '<g class="n-flame"><circle cy="-11" r="23" fill="#ffd46955"/><path d="M0 0Q-16 -1 -8 -20L-4 -13 2 -31Q16 -10 8 -4Z" fill="#fa632d"/><path d="M0 0Q-8 -6 0 -17Q10 -4 0 0" fill="#ffe581"/></g>')}</g>
 ${part(120, Array.from({ length: 15 }, (_, i) => `<g transform="translate(${18 + (i % 5) * 12 + Math.floor(i / 5) * 5} ${83 + Math.floor(i / 5) * 10})"><ellipse rx="7" ry="3" fill="#377251"/><path d="M0 0v-6" stroke="#326146" stroke-width="2"/><circle cy="-6" r="4" fill="${['#ff879b', '#ffe169', '#fff3cc'][i % 3]}"/></g>`).join(''))}
 ${part(300, '<path d="M162 83L218 86V75L162 71Z" fill="#98502c"/><path d="M163 73L217 77" stroke="#f8c278" stroke-width="11" stroke-dasharray="8 1"/><path d="M163 72V59M217 77V64M163 62L217 67" stroke="#85432c" stroke-width="4"/>')}
 ${part(600, '<g transform="translate(29 62)"><path fill="#ffe0ac" d="M0 0v-27h36V0"/><path d="M-6 -25L9 -40H31L42 -25" fill="#80392c"/><path d="M-3 -23h42" stroke="#f66a53" stroke-width="9"/><path d="M-3 -23h42" stroke="#fff7e0" stroke-width="9" stroke-dasharray="6 6"/><path fill="#744337" d="M5 0v-15h9V0M19 -15h13v10H19Z"/></g>')}
 ${part(1200, '<g transform="translate(235 58)"><path d="M-10 0L-6 -38H6L10 0" fill="#ffeacc"/><path d="M-7 -27H7M-9 -11H9" stroke="#cb4e3e" stroke-width="7"/><path d="M-10 -35h20M0 -35v-10" stroke="#43363b" stroke-width="4"/><circle cy="-41" r="5" fill="#ffde65"/><path d="M-9 -45L0 -52L9 -45" fill="#ac3831"/></g>')}
 ${part(3000, '<g transform="translate(291 63)"><path fill="#f1c595" d="M-21 0v-29h42V0M-9 -29v-16H9v16"/><path d="M-13 -44L0 -61L13 -44" fill="#395275"/><path d="M-23 0v-36M23 0v-36" stroke="#ffe5bc" stroke-width="14"/><path d="M-34 -33L-23 -49L-12 -33M12 -33L23 -49L34 -33" fill="#396694"/><path d="M-6 0v-10a6 6 0 0112 0V0" fill="#74402b"/></g>')}
 ${fountain ? '<g transform="translate(282 99)"><ellipse rx="28" ry="9" fill="#dadeee"/><ellipse rx="24" ry="6" fill="#50cbef"/><path d="M-14 0Q-21 -27 0 -18Q21 -27 14 0M0 0V-29" fill="none" stroke="#dafaff" stroke-width="3"/><path d="M0 -39l3 7 8 1 -6 5 2 8 -7 -4 -7 4 2 -8 -6 -5 8 -1Z" fill="#ffdd68"/></g>' : ''}
 </svg>`;
}
