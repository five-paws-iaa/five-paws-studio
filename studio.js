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
    theme.title = root.dataset.theme === 'day' ? '切换至夜晚' : '切换至白天';
    theme.setAttribute('aria-label', theme.title);
  }

  theme.hidden = false;
  updateThemeLabel();
  theme.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'day' ? 'night' : 'day';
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
    const intro = card.querySelector('.info p')?.textContent || '';
    link.querySelector('.trial-action')?.replaceChildren(get('#start svg').cloneNode(true), '试玩');
    return {
      card, link, slug, cover, title, intro,
      qrImage: card.querySelector('.trial-qr img'),
      description: intro,
      store: card.querySelector('.store')?.href,
      highlights: []
    };
  });

  const canOpenDialog = typeof detail.showModal === 'function';
  const prefersQuiet = matchMedia('(prefers-reduced-motion: reduce)');
  const dust = get('.dust');
  if (!prefersQuiet.matches) {
    for (let i = 0; i < 24; i++) {
      const dot = document.createElement('i');
      dot.style.cssText = 'left:' + (6 + Math.random() * 88) + '%;top:' + (35 + Math.random() * 60)
        + '%;animation-delay:-' + Math.random() * 8 + 's;animation-duration:' + (5 + Math.random() * 5) + 's';
      dust.append(dot);
    }
  }

  const media = get('.media-choices');
  const movie = get('.detail-picture video');
  const still = get('.detail-picture img');
  const picked = get('#picked');
  // Avoid flashing a loading indicator for clips already in the browser cache.
  let loadingTimer;
  function clearLoading() {
    clearTimeout(loadingTimer);
    movie.parentElement.classList.remove('buffering');
  }
  function indicateLoading() {
    clearLoading();
    loadingTimer = setTimeout(() => {
      if (detail.open && !movie.hidden && !movie.paused && movie.readyState < 3) {
        movie.parentElement.classList.add('buffering');
      }
    }, 180);
  }
  movie.addEventListener('waiting', indicateLoading);
  for (const event of ['canplay', 'playing', 'pause', 'error']) movie.addEventListener(event, clearLoading);
  function changeMedia(mode) {
    clearLoading();
    const game = games[selected];
    movie.pause();
    for (const button of media.children) {
      button.setAttribute('aria-pressed', String(button.classList.contains(mode)));
    }
    movie.hidden = mode !== 'reel';
    still.hidden = !movie.hidden;
    if (mode === 'reel') {
      movie.src = game.card.dataset.reel;
      movie.poster = game.card.dataset.shot;
      movie.muted = true;
      indicateLoading();
      movie.play().catch(clearLoading); // Native controls stay available when autoplay is blocked.
    } else {
      const shot = mode === 'shot';
      still.classList.toggle('game-shot', shot);
      still.src = shot ? game.card.dataset.shot : game.cover.querySelector('img').src;
      still.alt = game.title + (shot ? '实机截图' : '封面');
    }
  }
  for (const button of media.children) {
    button.addEventListener('click', () => changeMedia(button.className));
  }

  // Use only local, silent gameplay captures. Scroll and dialogs suspend offscreen previews.
  const previews = get('#previews');
  const cardsInView = new Set();
  let previewAll = false;
  let hoverGame;
  function refreshVideo(game) {
    const video = game.cover.querySelector('video');
    const visible = game.card.dataset.reel && cardsInView.has(game) && !game.card.hidden &&
      !document.hidden && !detail.open && !qr.open && (previewAll || hoverGame === game);
    if (!visible && video) {
      video.pause();
      video.remove();
    } else if (visible && !video) {
      const clip = document.createElement('video');
      clip.setAttribute('aria-hidden', 'true');
      clip.playsInline = clip.muted = clip.loop = true;
      clip.poster = game.card.dataset.shot;
      clip.src = game.card.dataset.reel;
      game.cover.querySelector('.more').before(clip);
      clip.play().catch(() => clip.remove());
    }
  }
  function refreshAll() { games.forEach(refreshVideo); }
  if (canOpenDialog && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const game = games.find(g => g.cover === entry.target);
        if (entry.intersectionRatio >= .2) cardsInView.add(game);
        else cardsInView.delete(game);
        refreshVideo(game);
      }
    }, {threshold: [0, .2, .75]});
    for (const game of games) {
      observer.observe(game.cover);
      let delay;
      game.cover.addEventListener('pointerenter', event => {
        if (event.pointerType !== 'mouse' || prefersQuiet.matches) return;
        delay = setTimeout(() => { hoverGame = game; refreshVideo(game); }, 340);
      });
      game.cover.addEventListener('pointerleave', () => {
        clearTimeout(delay);
        if (hoverGame === game) hoverGame = null;
        refreshVideo(game);
      });
    }
    previews.hidden = false;
    previews.addEventListener('click', () => {
      previewAll = !previewAll;
      previews.setAttribute('aria-pressed', String(previewAll));
      refreshAll();
    });
    document.addEventListener('visibilitychange', refreshAll);
    detail.addEventListener('close', refreshAll);
    qr.addEventListener('close', refreshAll);
  }

  const cats = [
    {name:'红围巾', picks:['zhenshilu','mojin-guimu','abyss-of-masks','doomsday-embers']},
    {name:'小橘', picks:['just-scooped-loft-3d','pond-post','deep-strike','fuse-fin','one-more-set']},
    {name:'紫项圈', picks:['baizhan','jingye-game','shanghai-after-dark','qinglian-nitian-jue','no-loans']}
  ];
  const mascots = [...document.querySelectorAll('.mascot')];
  function recommend(cat, game) {
    if (!game) return;
    if (game.card.hidden) filters.querySelector('[data-filter="all"]').click();
    showGame(games.indexOf(game), cat.name);
  }
  if (canOpenDialog) mascots.forEach((button, i) => {
    const cat = cats[i];
    const picks = cat.picks.map(slug => games.find(game => game.slug === slug)).filter(Boolean);
    let cursor = 0;
    button.hidden = !picks.length;
    button.addEventListener('click', () => recommend(cat, picks[cursor++ % picks.length]));
  });

  const crew = get('.crew');
  const greetings = [
    '“想做那种说好只玩一局，结果忘了看时间的游戏。”',
    '“最喜欢听到的一句话是，等一下，我想再试一次。”',
    '“那扇门后有怪物？那就更该去看看了。”',
    '“我一躺下，你们就知道该存档了。”',
    '“等一下，先让我看看这一步该怎么走。”'
  ];
  crew.hidden = false;
  [...crew.children].forEach((member, i) => {
    member.addEventListener('click', () => {
      for (const other of crew.children) other.setAttribute('aria-pressed', String(member === other));
      get('#voice').textContent = greetings[i];
    });
  });

  function updateHighlights(game) {
    get('#highlights').replaceChildren(...game.highlights.map(text => {
      const item = document.createElement('li');
      item.textContent = text;
      return item;
    }));
  }

  let selected = -1;
  function showGame(index, catName) {
    selected = (index + games.length) % games.length;
    const game = games[selected];
    media.hidden = !game.card.dataset.reel;
    changeMedia('poster');
    picked.hidden = !catName;
    if (catName) {
      const index = cats.findIndex(c => c.name === catName);
      picked.querySelector('.portrait').className = 'portrait ' + mascots[index].classList[1];
    }
    picked.querySelector('span').textContent = catName ? catName + ' 为你挑了这款' : '';
    get('#game-title').textContent = game.title;
    get('#description').textContent = game.description;
    updateHighlights(game);
    get('#start').href = game.link.href;
    const store = detail.querySelector('.store');
    store.hidden = !game.store;
    if (game.store) store.href = game.store;
    else store.removeAttribute('href');
    if (!detail.open) detail.showModal();
    detail.scrollTop = 0;
    refreshAll();
  }

  function showQR(game) {
    get('#qr-title').textContent = game.title;
    const image = qr.querySelector('img');
    image.alt = game.qrImage.alt;
    image.src = game.qrImage.src;
    address.value = game.link.href;
    address.hidden = true;
    get('#copy-status').textContent = '';
    movie.pause();
    qr.showModal();
    refreshAll();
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
  detail.addEventListener('close', () => movie.pause());
  get('#scan').addEventListener('click', () => showQR(games[selected]));
  function stepGame(direction) {
    const visible = games.filter(g => !g.card.hidden);
    if (!visible.length) return;
    const next = (visible.indexOf(games[selected]) + direction + visible.length) % visible.length;
    showGame(games.indexOf(visible[next]));
  }
  get('.previous').addEventListener('click', () => stepGame(-1));
  get('.next').addEventListener('click', () => stepGame(1));
  detail.addEventListener('keydown', event => {
    if (event.target === movie) return;
    if (event.key === 'ArrowRight') stepGame(1);
    if (event.key === 'ArrowLeft') stepGame(-1);
  });

  if (canOpenDialog) {
    games.forEach((game, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'more';
      button.textContent = '查看详情';
      button.setAttribute('aria-label', '查看' + game.title + '详情');
      button.setAttribute('aria-haspopup', 'dialog');
      button.addEventListener('click', () => showGame(index));
      game.cover.append(button);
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
      const visible = games.filter(g => !g.card.hidden);
      const pool = visible.filter(game => game !== games[selected]);
      const choice = pool[Math.floor(Math.random() * pool.length)] || visible[0];
      if (!choice) return;
      const cat = cats.find(c => c.picks.includes(choice.slug)) || cats[0];
      recommend(cat, choice);
    });
  }

  function filterGames(filter) {
    let count = 0;
    for (const { card } of games) {
      card.hidden = filter !== 'all' && filter !== card.dataset.category;
      if (!card.hidden) count++;
    }
    get('#count').textContent = count;
    get('.previous').hidden = get('.next').hidden = count < 2;
    random.disabled = count === 0;
    refreshAll();
    get('#result').textContent = '共 ' + count + ' 款游戏';
    markSection();
  }
  filters.hidden = false;
  filterGames('all');
  filters.addEventListener('click', event => {
    const target = event.target.closest('button');
    if (!target) return;
    for (const button of filters.children) button.setAttribute('aria-pressed', String(button === target));
    filterGames(target.dataset.filter);
  });

  // Direct local previews and failed requests still use the static catalog.
  function applyMetadata(data) {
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
    if (detail.open) {
      const game = games[selected];
      get('#description').textContent = game.description;
      updateHighlights(game);
    }
    filterGames(filters.querySelector('[aria-pressed="true"]').dataset.filter);
  }
  if (location.protocol !== 'file:') {
    fetch('./games-meta.json?v=191d1af636')
      .then(response => response.ok ? response.json() : null)
      .then(applyMetadata)
      .catch(() => {});
  }
})();
