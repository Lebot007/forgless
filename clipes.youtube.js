/* Clipes do YouTube. Para trocar a lista basta editar "clips"; não precisa reconstruir o site. */
(() => {
  'use strict';
  const clips = [
    ['5VYdGBJQGXo', 'Era só voltar...'],
    ['ViaasBIBQFM', 'De quatro?'],
    ['6VDAkrbu-9A', 'Pedro assusta sozinho'],
    ['rk0cRZyjSIo', 'Eu escutar Lana?'],
    ['NoPV_9EAVW8', 'Uma escorregada'],
    ['ySW5sjlkhnE', 'Mineiro com gringo'],
    ['bE0IyQ3gCBY', 'Duas entidades'],
  ];
  const find = (id) => document.getElementById(id);
  const section = find('clips-integrados');
  const list = find('clips-integrados-lista');
  const localGrid = find('clip-grid');
  const live = find('clips-integrados-status');
  const screen = find('screen');
  const root = document.documentElement;
  if (!section || !list || !localGrid || !live || !screen || !clips.length) return;

  // O YouTube só aceita o player em páginas servidas por http(s).
  const canEmbed = location.origin === 'https://lebot007.github.io'
    || (location.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname));
  const make = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  };
  let current = 0;
  const rows = clips.map(([, title], index) => {
    const row = make('button');
    row.type = 'button';
    row.append(make('span', '', title));
    row.setAttribute('aria-pressed', 'false');
    row.addEventListener('click', () => { choose(index); if (canEmbed) play(); });
    return row;
  });
  list.replaceChildren(...rows);

  // Antes do clique em "Assistir", nada é pedido ao YouTube.
  function choose(index) {
    current = index;
    rows.forEach((row, i) => row.setAttribute('aria-pressed', String(i === index)));
    const cover = make(canEmbed ? 'button' : 'div', 'screen-play');
    cover.append(make('span', 'screen-title', clips[index][1]));
    if (canEmbed) {
      cover.type = 'button';
      cover.setAttribute('aria-label', 'Assistir: ' + clips[index][1]);
      const disc = make('span', 'screen-disc');
      disc.innerHTML = '<svg aria-hidden="true"><use href="#ico-play"></use></svg>';
      cover.prepend(disc);
      cover.addEventListener('click', play);
    } else {
      cover.append(make('span', 'screen-note', 'Para assistir aqui no computador, abra o ABRIR-FORGLESS.cmd.'));
    }
    screen.replaceChildren(cover);
  }
  function play() {
    const [id, title] = clips[current];
    for (const video of localGrid.querySelectorAll('video')) video.pause();
    const player = make('iframe');
    player.title = 'Clipe: ' + title;
    player.referrerPolicy = 'strict-origin-when-cross-origin';
    player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    player.allowFullscreen = true;
    player.src = 'https://www.youtube.com/embed/' + id + '?autoplay=1&playsinline=1&rel=0';
    screen.replaceChildren(player);
    live.textContent = 'Passando: ' + title + '.';
  }
  choose(0);
  section.hidden = false;
  find('panel-clips').classList.add('has-embedded-clips');

  // Um vídeo por vez: um clipe local interrompe o do YouTube, e sair da aba fecha tudo.
  localGrid.addEventListener('play', (event) => {
    if (!(event.target instanceof HTMLVideoElement)) return;
    choose(current);
    for (const video of localGrid.querySelectorAll('video')) if (video !== event.target && !video.paused) video.pause();
  }, true);
  new MutationObserver(() => { if (root.dataset.route !== 'clips') choose(current); })
    .observe(root, { attributes: true, attributeFilter: ['data-route'] });
  addEventListener('pagehide', () => choose(current));
})();
