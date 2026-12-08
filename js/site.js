(async () => {
  const body = document.body, page = body.dataset.page, root = body.dataset.root || '';
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  let data;
  try { data = await (await fetch(root + 'data/projects.json')).json(); }
  catch (e) {
    console.error('Could not load projects.json (open the site through a server, e.g. Live Server).', e);
    const m = document.getElementById('content');
    if (m && page !== 'home' && page !== 'about') m.insertAdjacentHTML('afterbegin', `<p class="load-error" role="alert">Sorry, this page's content could not load. Try refreshing, or <a href="${root || './'}">head back to the desk</a>.</p>`);
    if (page === 'home' && window.buildDesk) window.buildDesk({ name: 'Karen S', intro: 'Student \u00b7 Coder \u00b7 Artist \u00b7 Designer' });
    return;
  }
  const todo = v => !v || v === 'TODO';
  const isFile = p => root + p;

  const bar = document.querySelector('.desk-bar');
  const here = { home: 'Desk', work: 'Work', project: 'Work', about: 'About', contact: 'Contact', playground: 'Playground' }[page];
  const items = [['Desk', root || './'], ['Work', root + 'work/'], ['About', root + 'about/'], ['Contact', root + 'contact/'], ['Playground', root + 'playground/']];
  bar.insertAdjacentHTML('afterbegin', `<button class="menu-btn" type="button" aria-expanded="false" aria-controls="menu-pop"><span class="burger" aria-hidden="true"></span>Menu</button>
    <span class="bar-title">${esc(document.title.split(' | ')[0])}</span>
    <ul class="menu-pop" id="menu-pop" hidden>${items.map(([n, h]) => `<li><a href="${h}"${n === here ? ' aria-current="page"' : ''}>${n}</a></li>`).join('')}</ul>`);
  const mb = bar.querySelector('.menu-btn'), mp = bar.querySelector('.menu-pop');
  const setMenu = on => { mp.hidden = !on; mb.setAttribute('aria-expanded', String(on)); };
  mb.addEventListener('click', e => { e.stopPropagation(); setMenu(mp.hidden); });
  document.addEventListener('click', e => { if (!mp.hidden && !mp.contains(e.target)) setMenu(false); });
  bar.addEventListener('focusout', e => { if (!bar.contains(e.relatedTarget)) setMenu(false); });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !mp.hidden) { setMenu(false); mb.focus(); return; }
    if (e.key !== 'Escape' || page === 'home') return;
    const lid = document.getElementById('lid');
    if (lid && lid.classList.contains('is-max')) { document.getElementById('max').click(); return; }
  });

  const FOLDER = c => `<svg viewBox="0 0 96 76" aria-hidden="true"><path d="M4 12a8 8 0 0 1 8-8h22l8 10h42a8 8 0 0 1 8 8v46a8 8 0 0 1-8 8H12a8 8 0 0 1-8-8z" fill="${c}" stroke="#2B2B2B" stroke-width="3"/></svg>`;

  if (page === 'home') {
    window.buildDesk(data.person);
    document.getElementById('m-name').textContent = data.person.name; document.getElementById('m-intro').textContent = data.person.intro;
  }

  if (page === 'work') {
    document.getElementById('folder-list').innerHTML = data.work.map(p => `<li><a class="folder" href="project.html?p=${p.slug}">
      ${FOLDER(p.folderColor)}<strong>${esc(p.title)}</strong><span class="tag">${p.depth === 'deep' ? 'Deep dive' : 'Brief'}</span><small>${esc(p.summary)}</small></a></li>`).join('');
    const lid = document.getElementById('lid'), win = document.getElementById('win'), min = document.getElementById('min'), max = document.getElementById('max'), rest = document.getElementById('restore');
    const setMin = on => { win.hidden = on; rest.hidden = !on; (on ? rest : min).focus(); };
    min.addEventListener('click', () => setMin(true));
    rest.addEventListener('click', () => setMin(false));
    max.addEventListener('click', () => { const on = lid.classList.toggle('is-max'); body.classList.toggle('max', on);
      max.setAttribute('aria-pressed', String(on)); max.setAttribute('aria-label', on ? 'Shrink the laptop' : 'Make the laptop fill the screen'); });
  }

  if (page === 'contact') {
    const { email, linkedin } = data.person;
    const mail = document.getElementById('link-email'), li = document.getElementById('link-linkedin');
    if (!todo(email)) mail.href = 'mailto:' + email; else mail.querySelector('span').textContent += ' (add your email in projects.json)';
    if (!todo(linkedin)) { li.href = linkedin; li.target = '_blank'; li.rel = 'noopener'; } else li.querySelector('span').textContent += ' (add your URL in projects.json)';
  }

  if (page === 'playground') {
    document.getElementById('pins').innerHTML = data.playground.map(x => `<li><a class="pin" href="${esc(x.url)}" target="_blank" rel="noopener">
      <div class="thumb"><img src="${isFile(x.thumb)}" alt="" loading="lazy"></div><strong>${esc(x.title)}</strong><small>${esc(x.line)}</small><small>Opens live site in a new tab</small></a></li>`).join('');
  }

  if (page === 'project') {
    const slug = new URLSearchParams(location.search).get('p'), i = data.work.findIndex(p => p.slug === slug), main = document.getElementById('content');
    if (i < 0) { main.innerHTML = '<h1>Project not found</h1><p><a class="btn" href="./">Back to projects</a></p>'; return; }
    const p = data.work[i], nxt = data.work[(i + 1) % data.work.length], de = document.documentElement;
    de.dataset.theme = p.theme; if (p.slug === 'begin') de.dataset.mood = 'calm';
    document.title = p.title + ' | The Desk'; const bt = document.querySelector('.bar-title'); if (bt) bt.textContent = p.title;
    const f = document.createElement('link'); f.rel = 'stylesheet'; f.href = 'https://fonts.googleapis.com/css2?family=' + p.fonts + '&display=swap'; document.head.appendChild(f);
    const vids = p.videos || (p.video ? [p.video] : []);
    let media = '';
    if (p.embed) media += `<a class="skip-link" href="#after-game">Skip the game</a>
      <div class="game-embed"><iframe id="the-race-frame" src="${isFile(p.embed)}" title="${esc(p.title)}: playable browser game" allow="autoplay; fullscreen" allowfullscreen loading="lazy"></iframe></div>
      <div class="keys"><strong>Keyboard.</strong> ${esc(p.keyboardHelp)}</div><div id="after-game" tabindex="-1"></div>`;
    vids.forEach((v, n) => media += `<figure class="media"><video controls preload="none" src="${isFile(v)}">Your browser can't play this video.</video>
      <figcaption>${esc(p.title)} video ${n + 1} of ${vids.length}.</figcaption></figure>`);
    if (!media) media = '<div class="media empty">Screenshots of the final site coming soon.</div>';
    const moods = p.slug === 'begin' ? `<div class="moods" role="group" aria-label="Preview Begin's five moods">${['calm','chaotic','analytical','curious','playful'].map(m =>
      `<button type="button" data-mood="${m}" aria-pressed="${m === 'calm'}">${m[0].toUpperCase() + m.slice(1)}</button>`).join('')}</div>` : '';
    main.innerHTML = `<header class="proj-head"><h1>${esc(p.title)}</h1><p class="lede">${esc(p.summary)}</p>
      <ul class="meta">${p.role ? `<li><b>Role</b>${esc(p.role)}</li>` : ''}<li><b>When</b>${esc(p.year)}</li><li><b>Tools</b>${p.tools.map(t => `<span class="chip">${esc(t)}</span>`).join('')}</li></ul></header>
      ${moods}${media}<div class="cols"><section><h2>About the project</h2><p>${esc(p.description)}</p></section>
      ${p.intent ? `<section><h2>What I wanted to explore</h2><p>${esc(p.intent)}</p></section>` : ''}</div>
      <nav class="pager" aria-label="Projects"><a class="btn" href="./">All projects</a><a class="btn" href="project.html?p=${nxt.slug}">Next: ${esc(nxt.title)}</a></nav>`;
    main.querySelectorAll('.moods button').forEach(b => b.addEventListener('click', () => { de.dataset.mood = b.dataset.mood;
      main.querySelectorAll('.moods button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }));
    const fr = document.getElementById('the-race-frame');
    if (fr && 'IntersectionObserver' in window) { let visible = true;
      const send = () => fr.contentWindow && fr.contentWindow.postMessage({ source: 'portfolio-host', type: 'visibility', visible }, location.origin);
      new IntersectionObserver(en => { visible = en[en.length - 1].intersectionRatio >= .25; send(); }, { threshold: [0, .25] }).observe(fr);
      addEventListener('message', ev => { if (ev.origin === location.origin && ev.source === fr.contentWindow && ev.data && ev.data.source === 'the-race' && ev.data.type === 'ready') send(); }); }
  }
})();