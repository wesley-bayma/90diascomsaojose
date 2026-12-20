(() => {
  const DATA = window.BOOK_DATA;
  if (!DATA || !DATA.sections) return;

  const STORAGE_DONE = 'sj_done_ids_v1';
  const STORAGE_LAST = 'sj_last_index_v1';
  const STORAGE_THEME = 'sj_theme_v1';
  const STORAGE_FONT = 'sj_font_v1';

  const sections = DATA.sections;
  const dailySections = sections.filter(s => s.dateKey);

  // State
  let currentIndex = Number(localStorage.getItem(STORAGE_LAST) || 0);
  if (currentIndex < 0 || currentIndex >= sections.length) currentIndex = 0;
  let doneSet = new Set(JSON.parse(localStorage.getItem(STORAGE_DONE) || '[]'));
  let activeFilter = 'Todos';
  let fontSize = Number(localStorage.getItem(STORAGE_FONT) || 1.08);

  // Elements
  const homeView = document.getElementById('homeView');
  const readerView = document.getElementById('readerView');
  const readerGroup = document.getElementById('readerGroup');
  const readerCounter = document.getElementById('readerCounter');
  const readerTitle = document.getElementById('readerTitle');
  const readerScript = document.getElementById('readerScript');
  const readerBody = document.getElementById('readerBody');
  const btnPrev = document.getElementById('btnPrev');
  const btnNext = document.getElementById('btnNext');
  const btnToggleDone = document.getElementById('btnToggleDone');
  const progressText = document.getElementById('progressText');
  const progressFill = document.getElementById('progressFill');
  const monthsGrid = document.getElementById('monthsGrid');

  const drawer = document.getElementById('tocDrawer');
  const drawerBackdrop = document.getElementById('drawerBackdrop');
  const tocList = document.getElementById('tocList');
  const tocSearch = document.getElementById('tocSearch');
  const filterPills = document.getElementById('filterPills');

  const prayerModal = document.getElementById('prayerModal');
  const prayerModalBody = document.getElementById('prayerModalBody');
  const btnTheme = document.getElementById('btnTheme');

  // Theme
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(STORAGE_THEME, theme);
    btnTheme.textContent = theme === 'mint' ? '◐ Azul' : '◑ Menta';
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', theme === 'mint' ? '#0B248F' : '#071A70');
  }
  applyTheme(localStorage.getItem(STORAGE_THEME) || 'mint');

  // Font size
  function applyFontSize() {
    document.documentElement.style.setProperty('--reader-font-size', `${fontSize.toFixed(2)}rem`);
    localStorage.setItem(STORAGE_FONT, String(fontSize));
  }
  applyFontSize();

  // Progress
  function updateProgress() {
    const completedDays = dailySections.filter(s => doneSet.has(s.id)).length;
    const totalDays = dailySections.length;
    const pct = totalDays ? Math.round((completedDays / totalDays) * 100) : 0;
    progressText.textContent = `${completedDays} / ${totalDays} dias concluídos (${pct}%)`;
    progressFill.style.width = `${pct}%`;
  }

  // Month cards on Home
  function renderMonthsGrid() {
    const groups = [
      { key: 'Introdução', num: '00', script: 'Preparação', desc: 'Abertura e oração' },
      { key: 'Dezembro', num: '01', script: '19 a 31', desc: 'Início da jornada' },
      { key: 'Janeiro', num: '02', script: '01 a 31', desc: '31 dias de graça' },
      { key: 'Fevereiro', num: '03', script: '01 a 29', desc: 'Fidelidade diária' },
      { key: 'Março', num: '04', script: '01 a 19', desc: 'Festa de São José' },
      { key: 'Apêndice', num: '05', script: 'Notas', desc: 'Sobre o autor' }
    ];
    monthsGrid.innerHTML = '';
    groups.forEach(g => {
      const idx = sections.findIndex(s => s.group === g.key);
      if (idx === -1) return;
      const btn = document.createElement('button');
      btn.className = 'month-card';
      btn.innerHTML = `
        <span class="month-card-num">PARTE ${g.num} • ${g.desc}</span>
        <span class="month-card-title">${g.key}</span>
        <span class="month-card-script">${g.script}</span>
      `;
      btn.addEventListener('click', () => openSection(idx));
      monthsGrid.appendChild(btn);
    });
  }

  // Show Home
  function showHome() {
    homeView.classList.remove('hidden');
    readerView.classList.add('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    updateProgress();
  }

  // Open Section
  function openSection(index) {
    if (index < 0 || index >= sections.length) return;
    currentIndex = index;
    localStorage.setItem(STORAGE_LAST, String(index));
    const sec = sections[index];

    homeView.classList.add('hidden');
    readerView.classList.remove('hidden');

    readerGroup.textContent = sec.group.toUpperCase();
    readerCounter.textContent = `${index + 1} / ${sections.length}`;
    readerTitle.textContent = sec.title;
    readerScript.textContent = sec.dateKey ? 'Meditação & Oração' : '3 Meses com São José';

    readerBody.innerHTML = '';

    // Include "Oração a São José pela minha família" before every daily meditation
    if (sec.dateKey) {
      const prayerSec = sections.find(s => s.id === 'p12' || s.title.toLowerCase().includes('oração a são josé'));
      if (prayerSec) {
        const details = document.createElement('details');
        details.className = 'daily-prayer-box';
        details.open = true;

        const summary = document.createElement('summary');
        summary.innerHTML = `<span>✦ Oração a São José pela minha família</span><span class="daily-prayer-toggle">Ocultar / Mostrar</span>`;
        details.appendChild(summary);

        const content = document.createElement('div');
        content.className = 'daily-prayer-content';
        prayerSec.blocks.forEach(b => {
          if (b.type === 'p') {
            const pp = document.createElement('p');
            pp.textContent = b.text;
            content.appendChild(pp);
          }
        });
        details.appendChild(content);
        readerBody.appendChild(details);

        const div = document.createElement('div');
        div.className = 'meditation-divider';
        div.textContent = 'Meditação do Dia';
        readerBody.appendChild(div);
      }
    }

    sec.blocks.forEach((b, i) => {
      if (b.type === 'img') {
        const fig = document.createElement('figure');
        fig.className = 'inline-figure';
        fig.innerHTML = `<img src="${b.src}" alt="Ilustração do livro" loading="lazy" />`;
        readerBody.appendChild(fig);
        return;
      }
      const p = document.createElement('p');
      p.textContent = b.text;
      // Highlight Bible epigraph at start of daily devotionals
      if (sec.dateKey && i === 0 && b.text.length < 360) {
        p.className = 'epigraph';
      } else if (b.bold) {
        p.className = 'subheading';
      }
      readerBody.appendChild(p);
    });

    btnPrev.disabled = index === 0;
    btnNext.disabled = index === sections.length - 1;
    updateDoneButton();
    renderToc();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function updateDoneButton() {
    const sec = sections[currentIndex];
    const isDone = doneSet.has(sec.id);
    btnToggleDone.classList.toggle('is-done', isDone);
    btnToggleDone.textContent = isDone ? '✓ Dia Concluído' : '○ Marcar como Lido';
  }

  // Today's reading helper
  function findTodayIndex() {
    const now = new Date();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const key = `${mm}-${dd}`;
    const idx = sections.findIndex(s => s.dateKey === key);
    if (idx !== -1) return idx;
    // Fallback to first daily reading (19 de dezembro)
    const firstDaily = sections.findIndex(s => s.dateKey);
    return firstDaily !== -1 ? firstDaily : 0;
  }

  // TOC Drawer
  function openDrawer() {
    drawer.classList.add('open');
    drawerBackdrop.classList.add('open');
    renderToc();
  }
  function closeDrawer() {
    drawer.classList.remove('open');
    drawerBackdrop.classList.remove('open');
  }

  function renderFilterPills() {
    const groups = ['Todos', 'Introdução', 'Dezembro', 'Janeiro', 'Fevereiro', 'Março', 'Apêndice'];
    filterPills.innerHTML = '';
    groups.forEach(g => {
      const btn = document.createElement('button');
      btn.className = 'pill' + (activeFilter === g ? ' active' : '');
      btn.textContent = g;
      btn.addEventListener('click', () => {
        activeFilter = g;
        renderFilterPills();
        renderToc();
      });
      filterPills.appendChild(btn);
    });
  }

  function renderToc() {
    const q = (tocSearch.value || '').trim().toLowerCase();
    tocList.innerHTML = '';
    let lastGroup = null;

    sections.forEach((sec, idx) => {
      if (activeFilter !== 'Todos' && sec.group !== activeFilter) return;
      if (q && !sec.title.toLowerCase().includes(q) && !sec.group.toLowerCase().includes(q)) return;

      if (sec.group !== lastGroup) {
        const lbl = document.createElement('div');
        lbl.className = 'toc-group-label';
        lbl.textContent = sec.group;
        tocList.appendChild(lbl);
        lastGroup = sec.group;
      }

      const item = document.createElement('button');
      item.className = 'toc-item' + (!readerView.classList.contains('hidden') && idx === currentIndex ? ' active' : '');
      const check = doneSet.has(sec.id) ? '✓' : '';
      item.innerHTML = `<span>${sec.title}</span><span class="toc-check">${check}</span>`;
      item.addEventListener('click', () => {
        openSection(idx);
        closeDrawer();
      });
      tocList.appendChild(item);
    });
  }

  // Prayer Modal
  function populatePrayerModal() {
    const prayerSec = sections.find(s => s.id === 'p12' || s.title.toLowerCase().includes('oração a são josé'));
    if (!prayerSec) return;
    prayerModalBody.innerHTML = '';
    prayerSec.blocks.forEach(b => {
      if (b.type === 'p') {
        const p = document.createElement('p');
        p.textContent = b.text;
        prayerModalBody.appendChild(p);
      }
    });
  }

  // Event Listeners
  document.getElementById('btnMenu').addEventListener('click', openDrawer);
  document.getElementById('btnOpenToc').addEventListener('click', openDrawer);
  document.getElementById('btnCloseDrawer').addEventListener('click', closeDrawer);
  drawerBackdrop.addEventListener('click', closeDrawer);
  tocSearch.addEventListener('input', renderToc);

  document.getElementById('btnHome').addEventListener('click', showHome);
  document.getElementById('btnToday').addEventListener('click', () => openSection(findTodayIndex()));
  document.getElementById('btnContinue').addEventListener('click', () => openSection(currentIndex));

  btnPrev.addEventListener('click', () => openSection(currentIndex - 1));
  btnNext.addEventListener('click', () => openSection(currentIndex + 1));

  btnToggleDone.addEventListener('click', () => {
    const sec = sections[currentIndex];
    if (doneSet.has(sec.id)) doneSet.delete(sec.id);
    else doneSet.add(sec.id);
    localStorage.setItem(STORAGE_DONE, JSON.stringify([...doneSet]));
    updateDoneButton();
    updateProgress();
    renderToc();
  });

  btnTheme.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme');
    applyTheme(cur === 'mint' ? 'cobalt' : 'mint');
  });

  document.getElementById('btnFontInc').addEventListener('click', () => {
    fontSize = Math.min(1.5, fontSize + 0.08);
    applyFontSize();
  });
  document.getElementById('btnFontDec').addEventListener('click', () => {
    fontSize = Math.max(0.85, fontSize - 0.08);
    applyFontSize();
  });

  document.getElementById('btnPrayer').addEventListener('click', () => prayerModal.classList.add('open'));
  document.getElementById('btnClosePrayer').addEventListener('click', () => prayerModal.classList.remove('open'));
  prayerModal.addEventListener('click', e => {
    if (e.target === prayerModal) prayerModal.classList.remove('open');
  });

  // Keyboard navigation
  document.addEventListener('keydown', e => {
    if (drawer.classList.contains('open') || prayerModal.classList.contains('open')) {
      if (e.key === 'Escape') {
        closeDrawer();
        prayerModal.classList.remove('open');
      }
      return;
    }
    if (!readerView.classList.contains('hidden')) {
      if (e.key === 'ArrowLeft' && currentIndex > 0) openSection(currentIndex - 1);
      if (e.key === 'ArrowRight' && currentIndex < sections.length - 1) openSection(currentIndex + 1);
    }
  });

  // Init
  renderMonthsGrid();
  renderFilterPills();
  populatePrayerModal();
  updateProgress();

  // Register Service Worker
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
