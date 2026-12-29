import { localize, languagePicker, bindLanguage, uiText } from './i18n';
// Adopt (or restyle) your buddy: pick a creature, a colour and a name.
import { petThumb } from './house/pet3d.js';
import { DEFAULT_COLOR, newPet, PET_COLORS, SPECIES, type Pet, type Species } from './pet';
import { esc } from './store';

export function openPetPicker(host: HTMLElement, current: Pet | null, onAdopt: (p: Pet) => void, onSync?: () => void) {
  let species: Species = current?.species ?? 'cat';
  let color = current?.color ?? DEFAULT_COLOR[species];
  let name = current?.name ?? '';
  let named = !!current; // once you type a name we stop suggesting one

  const featured: Species[] = ['cat', 'dog', 'golden', 'koala', 'fox', 'orca', 'sprout', 'bunny', 'robot', 'spark'];
  const groups = { Featured: featured, All: SPECIES.map((x) => x.id) };
  let group: keyof typeof groups = featured.includes(species) ? 'Featured' : 'All';

  const pic = (sp: Species, c: string) => {
    const url = petThumb(sp, c);
    return url ? `<img src="${url}" alt="">` : `<span class="em">${SPECIES.find((x) => x.id === sp)!.emoji}</span>`;
  };

  const render = () => {
    const sp = SPECIES.find((x) => x.id === species)!;
    if (!named) name = sp.names[0];
    const coats = species === 'golden' ? ['#ffedc2', '#f6ce80', '#db8938', '#b96229'] : PET_COLORS;
    const palette = [...new Set([DEFAULT_COLOR[species], ...coats, color])];
    const scroll = host.querySelector('.petpick')?.scrollTop ?? 0;
    host.innerHTML = `
      <div class="modal">
        <div class="sheet petpick">
          ${current ? '<button class="close" data-close aria-label="Close">✕</button>' : ''}
          ${onSync ? languagePicker() : ''}
          <p class="kicker">${current ? 'Your buddy' : 'Meet your buddy'}</p>
          <h3>${current ? 'Change how they look' : 'Who should live in your village?'}</h3>
          <p class="muted">${current ? '' : 'Pick a buddy and give them a name. They’ll build your village as you focus.'}</p>
          ${onSync ? `<div class="guest-start">${localStorage.getItem('city2027:friend') || localStorage.getItem('city2027:join') ? '<strong>Invite saved. Open Friends after setup to connect.</strong>' : ''}<span>Guest play saves in this browser</span><span class="connected">Signed in · Your village will sync</span><button class="ghost" data-sync><span>Sync an existing village</span><span class="connected">Sync settings</span></button></div>` : ''}
          <div class="pp-hero">${pic(species, color)}</div>
          <nav class="pp-groups" aria-label="Buddy collections">${Object.keys(groups)
            .map((g) => `<button data-group="${g}" aria-pressed="${group === g}">${g}</button>`)
            .join('')}</nav>
          <div class="pp-species">${SPECIES.filter((x) => groups[group].includes(x.id))
            .map(
              (x) =>
                `<button class="${x.id === species ? 'on' : ''}" data-sp="${x.id}">${pic(x.id, x.id === species ? color : DEFAULT_COLOR[x.id])}<span>${x.label}</span></button>`,
            )
            .join('')}</div>
          <div class="pp-colors">${palette.map((c) => `<button class="${c === color ? 'on' : ''}" data-color="${c}" style="--sw:${c}" aria-label="Colour ${c}"></button>`).join('')}</div>
          <form class="pp-name">
            <input name="name" maxlength="16" value="${esc(name)}" placeholder="Name" autocomplete="off" />
            <button class="primary">${current ? 'Save' : `Adopt ${esc(name || sp.label)}`}</button>
          </form>
        </div>
      </div>`;
    localize(host);
    bindLanguage(host, render);
    host.querySelector('.petpick')!.scrollTop = scroll;
  };
  render();

  host.onclick = (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-sync]')) return onSync?.();
    if (t.closest('[data-close]')) {
      host.innerHTML = '';
      host.onclick = null;
      return;
    }
    const tab = t.closest<HTMLElement>('[data-group]');
    if (tab) {
      group = tab.dataset.group as keyof typeof groups;
      render();
      return;
    }
    const sp = t.closest<HTMLElement>('[data-sp]');
    if (sp) {
      species = sp.dataset.sp as Species;
      color = current?.species === species ? current.color : DEFAULT_COLOR[species];
      render();
    }
    const c = t.closest<HTMLElement>('[data-color]');
    if (c) {
      color = c.dataset.color!;
      render();
    }
  };
  host.oninput = (e) => {
    const i = e.target as HTMLInputElement;
    if (i.name === 'name') {
      name = i.value;
      named = true;
      const b = host.querySelector('.pp-name .primary');
      if (b && !current) b.textContent = uiText(`Adopt ${name || 'buddy'}`);
    }
  };
  host.onsubmit = (e) => {
    e.preventDefault();
    const p = newPet(species, color, name);
    if (current) p.born = current.born;
    host.innerHTML = '';
    host.onclick = host.oninput = host.onsubmit = null;
    onAdopt(p);
  };
}
