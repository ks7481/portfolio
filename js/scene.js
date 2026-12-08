(() => {
  const ID_SCALE = 1;
  const ID_AT = [300, 880];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

  window.buildDesk = async function (person) {
    const stage = document.getElementById('stage');
    let doc;
    try { const r = await fetch('assets/desk.svg'); if (!r.ok) throw new Error('HTTP ' + r.status); doc = new DOMParser().parseFromString(await r.text(), 'image/svg+xml'); }
    catch (e) { console.error('Could not load assets/desk.svg (use Live Server / a web server)', e);
      stage.innerHTML = '<nav class="scene-fallback" aria-label="Site pages"><p>The desk illustration could not load. Use these links instead:</p><ul><li><a href="work/">Work</a></li><li><a href="about/">About</a></li><li><a href="contact/">Contact</a></li><li><a href="playground/">Playground</a></li></ul></nav>'; return; }
    const g = id => doc.querySelector('#' + id).outerHTML;
    const hot = (href, label, id) => `<a class="hot" href="${href}" aria-label="${label}"><g class="lift">${g(id)}</g></a>`;
    const parts = person.intro.split(' · '), half = Math.ceil(parts.length / 2), l1 = parts.slice(0, half).join(' · '), l2 = parts.slice(half).join(' · ');
    const ids = `<g transform="translate(${ID_AT[0]} ${ID_AT[1]}) matrix(1 -.04 .1 .64 0 0) scale(${0.11 * ID_SCALE}) translate(-1025 -2328)" role="img" aria-label="ID card: ${esc(person.name)}, ${esc(person.intro)}">${g('g-id')}
      <g transform="translate(660 2020) matrix(0.9938 0.0621 -0.0994 0.9938 0 0) translate(-660 -2020)"><text x="660" y="1912" font-family="Fraunces,Georgia,serif" font-weight="700" font-size="170" fill="#2B2B2B">${esc(person.name)}</text>
      <text class="id-t" x="660" y="2028" font-family="DM Sans,sans-serif" font-size="98" fill="#3d3d3d">${esc(l1)}</text>
      <text class="id-t" x="660" y="2128" font-family="DM Sans,sans-serif" font-size="98" fill="#3d3d3d">${esc(l2)}</text></g></g>`;
    stage.innerHTML = `<svg id="desk-svg" fill="none" preserveAspectRatio="none">
      <defs>${doc.querySelector('defs').innerHTML}</defs>
      <g id="L-wall">${g('g-wall')}</g><g id="L-bshadow">${g('g-boardshadow')}</g><g id="L-desk">${g('g-desk')}</g>
      <g id="L-board">${hot('playground/', 'Cork board: open the playground', 'g-board')}</g>
      <g id="L-objs">${hot('work/', 'Laptop: open my projects', 'g-laptop')}${hot('contact/', 'Envelopes: contact me', 'g-envelope')}${hot('about/', 'Sketchbook: about me', 'g-sketch')}${ids}</g>
      <g id="L-vig">${g('g-vignette').replace(/ transform="[^"]*"/, '')}</g></svg>`;
    const svg = document.getElementById('desk-svg'), $ = id => svg.querySelector('#' + id);
    svg.querySelectorAll('.hot').forEach(a => { const b = a.firstElementChild.firstElementChild.getBBox();
      a.firstElementChild.insertAdjacentHTML('beforeend', `<rect class="ring" x="${b.x - 10}" y="${b.y - 10}" width="${b.width + 20}" height="${b.height + 20}" rx="14"/>`); });
    svg.querySelectorAll('.id-t').forEach(n => { if (n.getComputedTextLength() > 910) { n.setAttribute('textLength', 910); n.setAttribute('lengthAdjust', 'spacingAndGlyphs'); } });

    const fit = () => {
      const W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', W); svg.setAttribute('height', H);
      const sd = Math.min(W / 1920, H / 1080), ox = (W - 1920 * sd) / 2, oy = H - 1080 * sd, kx = Math.max(1, W / (1920 * sd));
      $('L-wall').setAttribute('transform', `matrix(${sd * kx} 0 0 ${(oy + 640 * sd) / 640} 0 0)`);
      $('L-desk').setAttribute('transform', `matrix(${sd * kx} 0 0 ${sd} 0 ${oy})`);
      $('L-vig').setAttribute('transform', `matrix(${sd * kx} 0 0 ${H / 1080} 0 0)`);
      $('L-objs').setAttribute('transform', `matrix(${sd} 0 0 ${sd} ${ox} ${oy})`);
      const bt = `matrix(${sd} 0 0 ${sd} ${ox} ${oy})`;
      $('L-bshadow').setAttribute('transform', bt); $('L-board').setAttribute('transform', bt);
    };
    new ResizeObserver(fit).observe(stage); fit();
  };
})();