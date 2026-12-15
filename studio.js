(() => {
  'use strict';

  const get = selector => document.querySelector(selector);
  const root = document.documentElement;
  const theme = get('#theme');
  const menu = get('#menu');
  const nav = get('#nav');
  const sections = [...nav.querySelectorAll('a')];
  const filters = get('.filters');
  const random = get('#random');
  const detail = get('#game-dialog');
  const qr = get('#qr-dialog');
  const address = get('#address');

  function updateThemeLabel() {
    theme.title = root.dataset.theme === 'night' ? '切换至白天' : '切换至夜晚';
    theme.setAttribute('aria-label', theme.title);
  }

  theme.hidden = false;
  updateThemeLabel();
  theme.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'night' ? 'day' : 'night';
    updateThemeLabel();
    try { localStorage.setItem('five-paws-theme', root.dataset.theme); } catch {}
  });

  function setMenu(open) {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
  }

  menu.hidden = false;
  nav.append(get('.taptap').cloneNode(true));
  menu.addEventListener('click', event => {
    setMenu(!nav.classList.contains('open'));
    if (!event.detail && nav.classList.contains('open')) sections[0].focus();
  });
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      setMenu(false);
      menu.focus();
    }
  });
  document.addEventListener('focusin', event => {
    if (!event.target.closest('header')) setMenu(false);
  });

  function markSection() {
    const line = get('header').offsetHeight + 30;
    const atEnd = scrollY + innerHeight >= root.scrollHeight - 2;
    const target = atEnd || get('#about').getBoundingClientRect().top <= line ? '#about'
      : get('#games').getBoundingClientRect().top <= line ? '#games' : '#top';
    for (const link of sections) {
      if (link.hash === target && !link.hasAttribute('aria-current')) link.setAttribute('aria-current', 'location');
      else if (link.hash !== target) link.removeAttribute('aria-current');
    }
  }
  window.addEventListener('scroll', markSection, { passive: true });
  window.addEventListener('resize', markSection);
  markSection();

  // The release script may append a card with only a title, link and QR.
  const games = [...document.querySelectorAll('.trial-card')].map(card => {
    const link = card.querySelector('.trial-link');
    const slug = new URL(link.href).pathname.split('/').filter(Boolean).pop();
    const heading = card.querySelector('h3');
    const title = heading.textContent.trim();
    let cover = card.querySelector('.trial-cover');
    if (!cover) {
      cover = document.createElement('div');
      cover.className = 'trial-cover';
      const image = new Image();
      image.alt = title + '封面';
      image.src = './assets/coast-day.webp';
      cover.append(image);
      const info = document.createElement('div');
      info.className = 'info';
      const description = document.createElement('p');
      description.textContent = '打开浏览器，直接试玩这款新作。';
      info.append(heading, description);
      card.prepend(cover, info);
    }
    return {
      card, link, slug, cover, title,
      qrImage: card.querySelector('.trial-qr img'),
      description: card.querySelector('.info p')?.textContent || '',
      store: card.querySelector('.store')?.href,
      highlights: []
    };
  });

  let selected = -1;
  function showGame(index) {
    selected = (index + games.length) % games.length;
    const game = games[selected];
    get('.detail-picture img').src = game.cover.querySelector('img').src;
    get('#game-title').textContent = game.title;
    get('#description').textContent = game.description;
    get('#highlights').replaceChildren(...game.highlights.map(text => {
      const item = document.createElement('li');
      item.textContent = text;
      return item;
    }));
    get('#start').href = game.link.href;
    const store = detail.querySelector('.store');
    store.hidden = !game.store;
    if (game.store) store.href = game.store;
    else store.removeAttribute('href');
    if (!detail.open) detail.showModal();
    detail.scrollTop = 0;
  }

  function showQR(game) {
    get('#qr-title').textContent = game.title;
    const image = qr.querySelector('img');
    image.alt = game.qrImage.alt;
    image.src = game.qrImage.src;
    address.value = game.link.href;
    address.hidden = true;
    get('#copy-status').textContent = '';
    qr.showModal();
  }

  for (const dialog of [detail, qr]) {
    dialog.querySelector('.dismiss').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const { left, right, top, bottom } = dialog.getBoundingClientRect();
      if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close();
    });
  }
  get('#copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(address.value);
      get('#copy-status').textContent = '链接已复制';
    } catch {
      address.hidden = false;
      address.select();
      get('#copy-status').textContent = '请手动复制上方链接';
    }
  });
  get('#scan').addEventListener('click', () => showQR(games[selected]));
  get('.previous').addEventListener('click', () => showGame(selected - 1));
  get('.next').addEventListener('click', () => showGame(selected + 1));
  detail.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') showGame(selected + 1);
    if (event.key === 'ArrowLeft') showGame(selected - 1);
  });

  if (typeof detail.showModal === 'function') {
    games.forEach((game, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'more';
      button.textContent = '详情';
      button.setAttribute('aria-label', '查看' + game.title + '详情');
      button.setAttribute('aria-haspopup', 'dialog');
      button.addEventListener('click', () => showGame(index));
      game.card.querySelector('h3').before(button);
      const summary = game.card.querySelector('summary');
      summary.replaceChildren(get('#scan svg').cloneNode(true));
      summary.setAttribute('aria-haspopup', 'dialog');
      summary.addEventListener('click', event => {
        event.preventDefault();
        showQR(game);
      });
    });
    random.hidden = false;
    random.addEventListener('click', () => {
      const pool = games.filter((_, index) => index !== selected);
      const choice = pool[Math.floor(Math.random() * pool.length)] || games[0];
      showGame(games.indexOf(choice));
    });
  }

  function filterGames(filter) {
    let count = 0;
    for (const { card } of games) {
      card.hidden = filter !== 'all' && filter !== card.dataset.category;
      if (!card.hidden) count++;
    }
    get('#result').textContent = '共 ' + count + ' 款游戏';
    markSection();
  }
  filters.hidden = false;
  filters.addEventListener('click', event => {
    const target = event.target.closest('button');
    if (!target) return;
    for (const button of filters.children) button.setAttribute('aria-pressed', String(button === target));
    filterGames(target.dataset.filter);
  });

  // Direct local previews and failed requests still use the static catalog.
  if (location.protocol !== 'file:') {
    fetch('./games-meta.json')
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (!data?.games) return;
        for (const game of games) {
          const meta = data.games[game.slug];
          if (!meta) continue;
          if (meta.category) game.card.dataset.category = meta.category;
          const image = game.cover.querySelector('img');
          if (meta.cover && image.getAttribute('src') !== meta.cover) image.src = meta.cover;
          if (meta.desc) game.description = meta.desc;
          if (Array.isArray(meta.highlights)) game.highlights = meta.highlights;
          if (meta.taptapUrl?.startsWith('https://www.taptap.cn/')) game.store = meta.taptapUrl;
        }
        if (detail.open) showGame(selected);
        filterGames(filters.querySelector('[aria-pressed="true"]').dataset.filter);
      })
      .catch(() => {});
  }
})();
