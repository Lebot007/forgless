/* Galeria incorporada, separada do manifesto de arquivos locais. */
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
  const section = document.querySelector('#clips-integrados');
  const grid = document.querySelector('#clips-integrados-lista');
  const localGrid = document.querySelector('#clip-grid');
  const live = document.querySelector('#clips-integrados-status');
  const root = document.documentElement;
  if (!section || !grid || !localGrid || !live) return;

  const canEmbed = location.origin === 'https://lebot007.github.io'
    || (location.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname));
  const uiIcon = '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><use href="#ico-film"></use></svg>';
  let active = null;
  function closePlayer(announce = false) {
    if (!active) return;
    const { slot, button, card, title } = active;
    active = null;
    slot.replaceChildren();
    slot.hidden = true;
    button.textContent = 'Carregar';
    button.setAttribute('aria-label', 'Carregar player: ' + title);
    button.setAttribute('aria-expanded', 'false');
    card.removeAttribute('data-playing');
    if (announce) live.textContent = 'Player fechado: ' + title + '.';
  }
  const fragment = document.createDocumentFragment();
  clips.forEach(([id, title], index) => {
    const card = document.createElement('article');
    card.className = 'clip-card clip-card-embed';
    const row = document.createElement('div');
    row.className = 'clip-card-embed-row';
    const marker = document.createElement('span');
    marker.className = 'clip-card-embed-index';
    marker.setAttribute('aria-hidden', 'true');
    marker.innerHTML = uiIcon;
    marker.append(String(index + 1).padStart(2, '0'));
    const heading = document.createElement('h2');
    heading.textContent = title;
    row.append(marker, heading);
    card.append(row);
    fragment.append(card);
    if (!canEmbed) return;

    const slot = document.createElement('div');
    slot.className = 'clip-embed-slot';
    slot.id = 'forgless-player-' + (index + 1);
    slot.hidden = true;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'plain clip-embed-toggle';
    button.textContent = 'Carregar';
    button.setAttribute('aria-label', 'Carregar player: ' + title);
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', slot.id);
    row.append(button);
    card.append(slot);
    button.addEventListener('click', () => {
      if (active?.button === button) {
        closePlayer(true);
        return;
      }
      closePlayer();
      for (const video of localGrid.querySelectorAll('video')) video.pause();
      const player = document.createElement('iframe');
      player.className = 'clip-embed-player';
      player.title = 'Player do clipe: ' + title;
      player.referrerPolicy = 'strict-origin-when-cross-origin';
      player.allow = 'encrypted-media; picture-in-picture; fullscreen';
      player.allowFullscreen = true;
      player.src = 'https://www.youtube.com/embed/' + id + '?playsinline=1&rel=0';
      slot.replaceChildren(player);
      slot.hidden = false;
      button.textContent = 'Fechar';
      button.setAttribute('aria-label', 'Fechar player: ' + title);
      button.setAttribute('aria-expanded', 'true');
      card.setAttribute('data-playing', '');
      active = { slot, button, card, title };
      live.textContent = 'Player aberto: ' + title + '. Use o botão Reproduzir do player.';
    });
  });
  grid.replaceChildren(fragment);
  document.querySelector(canEmbed ? '#clips-internet' : '#clips-arquivo').hidden = false;
  section.hidden = false;
  // O aviso da seção antiga só é necessário quando não há nenhum clipe.
  document.querySelector('#panel-clips').classList.add('has-embedded-clips');
  localGrid.addEventListener('play', (event) => {
    if (!(event.target instanceof HTMLVideoElement)) return;
    closePlayer();
    for (const video of localGrid.querySelectorAll('video')) {
      if (video !== event.target && !video.paused) video.pause();
    }
  }, true);
  new MutationObserver(() => {
    if (root.dataset.route !== 'clips') closePlayer();
  }).observe(root, { attributes: true, attributeFilter: ['data-route'] });
  addEventListener('pagehide', () => closePlayer());
})();
