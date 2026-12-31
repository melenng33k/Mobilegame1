// deck-src/src/deck-main.ts — assemble le deck public à partir de deck/slides.json (écrit par scripts/deck_build.mjs).
// slides.json : [{ "file": "slides/slide_01.html", "title": "...", "mockup": 1|null, "note": "règle en une phrase" }]
export {};
const root = document.getElementById('deck') as HTMLElement;
const counter = document.getElementById('counter') as HTMLElement;

const list = (await fetch('./slides.json').then((r) => r.json())) as { file: string; title: string; mockup: number | null; note: string | null }[];

const sections: HTMLElement[] = [];
for (const s of list) {
  const sec = document.createElement('section');
  sec.className = 'slide';
  sec.title = s.title;
  const iframe = document.createElement('iframe');
  iframe.src = `./${s.file}`;
  iframe.loading = 'lazy';
  iframe.title = s.title;
  sec.appendChild(iframe);
  root.appendChild(sec);
  sections.push(sec);

  if (s.mockup) {
    const m = document.createElement('div');
    m.className = 'mock';
    m.title = `Maquette — ${s.title}`;
    m.innerHTML = `<div class="phone"><iframe src="./mockup.html?id=${s.mockup}" title="Maquette jouable ${s.mockup}"></iframe></div>
      <div class="txt"><h3>Maquette jouable — ${s.title}</h3><p>Ce n'est pas une vidéo : c'est la vraie boucle, en Three.js, déjà jouable. Tape dans le cadre.</p><span class="rule"></span></div>`;
    (m.querySelector('.rule') as HTMLElement).textContent = s.note || '';
    root.appendChild(m);
    sections.push(m);
  }
}

// Ajuste chaque slide 1280×720 à la largeur de son conteneur
const fit = () => {
  for (const sec of root.querySelectorAll<HTMLElement>('.slide')) {
    sec.querySelector('iframe')!.style.transform = `scale(${sec.clientWidth / 1280})`;
  }
};
new ResizeObserver(fit).observe(root);
fit();

let current = 0;
const go = (i: number) => {
  current = Math.max(0, Math.min(sections.length - 1, i));
  sections[current].scrollIntoView({ behavior: 'smooth', block: 'start' });
  counter.textContent = `${current + 1} / ${sections.length}`;
};
document.getElementById('prev')!.onclick = () => go(current - 1);
document.getElementById('next')!.onclick = () => go(current + 1);
addEventListener('keydown', (e) => {
  if (['ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); go(current + 1); }
  else if (['ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); go(current - 1); }
});
addEventListener('scroll', () => {
  const i = sections.findIndex((s) => s.offsetTop > scrollY + 10);
  current = i === -1 ? sections.length - 1 : Math.max(0, i - 1);
  counter.textContent = `${current + 1} / ${sections.length}`;
});
counter.textContent = `1 / ${sections.length}`;
console.log(`[deck] ${list.length} slides, ${sections.length} sections`);
