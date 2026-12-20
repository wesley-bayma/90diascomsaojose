(() => {
  const DATA = window.BOOK_DATA;
  if (!DATA || !DATA.sections) return;

  const STORAGE_DONE = 'sj_done_ids_v1';
  const STORAGE_LAST = 'sj_last_index_v1';
  const STORAGE_THEME = 'sj_theme_v1';
  const STORAGE_FONT = 'sj_font_v1';
  const STORAGE_INTENTIONS = 'sj_intentions_v1';
  const STORAGE_NOTES = 'sj_notes_v1';
  const STORAGE_AUTH = 'sj_auth_v1';
  const EXPECTED_HASH = '04a022e9e63dfaff6ca0d48bf48148efdb0131e8e31beecd50318a25c199f28d';

  // Access Gate (no database, SHA-256 verified locally)
  const authGate = document.getElementById('authGate');
  const authForm = document.getElementById('authForm');
  const authInput = document.getElementById('authInput');
  const authError = document.getElementById('authError');

  async function sha256Hex(str) {
    if (window.crypto && window.crypto.subtle) {
      const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    return str === atob('c2Fvam9zZQ==') ? EXPECTED_HASH : '';
  }

  if (localStorage.getItem(STORAGE_AUTH) === EXPECTED_HASH) {
    authGate.classList.add('hidden');
  } else {
    setTimeout(() => authInput && authInput.focus(), 80);
  }

  authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = (authInput.value || '').trim().toLowerCase();
    const hash = await sha256Hex(val);
    if (hash === EXPECTED_HASH) {
      localStorage.setItem(STORAGE_AUTH, EXPECTED_HASH);
      authGate.classList.add('hidden');
      authError.classList.add('hidden');
    } else {
      authError.classList.remove('hidden');
      authInput.select();
    }
  });

  const prayerSec = DATA.sections.find(s => s.id === 'p12' || s.title.toLowerCase().includes('oração a são josé'));
  const workPrayerStanzas = [
    'Glorioso São José, modelo de trabalhador fiel, prudente e dedicado, vós que sustentastes a Sagrada Família com o esforço das vossas mãos e soubestes discernir a vontade de Deus mesmo nas horas de dúvida e silêncio, a vós recorro hoje.',
    'Apresento-vos a minha vida profissional, os meus talentos, os meus projetos e as minhas incertezas. Peço-vos que me alcanceis de Deus clareza de mente e de coração para enxergar o caminho certo a seguir, coragem para dar os passos necessários e sabedoria para tomar boas decisões.',
    'Afastai de mim o desânimo, a confusão e o medo de errar. Abri as portas que forem para o meu bem e fechai aquelas que não me conduzem ao meu propósito. Que o meu trabalho seja fonte de sustento digno, realização e serviço aos outros.',
    'Entrego em vossas mãos os meus planos e o meu futuro [apresentar aqui o seu pedido específico]. Eu confio, amo e espero, assim como vós, meu bom São José. Amém!'
  ];
  const sections = DATA.sections.filter(s => Boolean(s.dateKey));
  const dailySections = sections;

  // State
  let currentIndex = Number(localStorage.getItem(STORAGE_LAST) || 0);
  if (currentIndex < 0 || currentIndex >= sections.length) currentIndex = 0;
  let doneSet = new Set(JSON.parse(localStorage.getItem(STORAGE_DONE) || '[]'));
  let notesMap = JSON.parse(localStorage.getItem(STORAGE_NOTES) || '{}');
  let activeFilter = 'Todos';
  let fontSize = Number(localStorage.getItem(STORAGE_FONT) || 1.08);
  let ttsSpeaking = false;
  let ttsPaused = false;
  let toastTimer = null;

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
  const readerBottomBar = document.getElementById('readerBottomBar');
  const barPrev = document.getElementById('barPrev');
  const barNext = document.getElementById('barNext');
  const barDone = document.getElementById('barDone');
  const barToc = document.getElementById('barToc');
  const progressText = document.getElementById('progressText');
  const progressFill = document.getElementById('progressFill');
  const streakBadge = document.getElementById('streakBadge');
  const trackerGrid = document.getElementById('trackerGrid');
  const monthsGrid = document.getElementById('monthsGrid');

  const drawer = document.getElementById('tocDrawer');
  const drawerBackdrop = document.getElementById('drawerBackdrop');
  const tocList = document.getElementById('tocList');
  const tocSearch = document.getElementById('tocSearch');
  const filterPills = document.getElementById('filterPills');

  const prayerModal = document.getElementById('prayerModal');
  const prayerModalBody = document.getElementById('prayerModalBody');
  const intentionsModal = document.getElementById('intentionsModal');
  const intentionsInput = document.getElementById('intentionsInput');
  const dayNotes = document.getElementById('dayNotes');
  const notesStatus = document.getElementById('notesStatus');
  const btnTts = document.getElementById('btnTts');
  const btnTtsStop = document.getElementById('btnTtsStop');
  const btnShare = document.getElementById('btnShare');
  const btnTheme = document.getElementById('btnTheme');
  const toastEl = document.getElementById('toast');

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
  }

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

  // Compute max/current streak across dailySections
  function computeStreak() {
    let best = 0;
    let cur = 0;
    dailySections.forEach(s => {
      if (doneSet.has(s.id)) {
        cur++;
        if (cur > best) best = cur;
      } else {
        cur = 0;
      }
    });
    return best;
  }

  function getTodayKey() {
    const now = new Date();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    return `${mm}-${dd}`;
  }

  // Progress + Streak + Visual Tracker
  function updateProgress() {
    const completedDays = dailySections.filter(s => doneSet.has(s.id)).length;
    const totalDays = 90;
    const pct = Math.min(100, Math.round((completedDays / totalDays) * 100));
    progressText.textContent = `${completedDays} / ${totalDays} dias (${pct}%)`;
    progressFill.style.width = `${pct}%`;

    const streak = computeStreak();
    streakBadge.textContent = `Sequência: ${streak} ${streak === 1 ? 'dia' : 'dias'}`;

    const todayKey = getTodayKey();
    trackerGrid.innerHTML = '';
    dailySections.forEach(s => {
      const idx = sections.indexOf(s);
      const cell = document.createElement('button');
      cell.className = 'tracker-cell' + (doneSet.has(s.id) ? ' done' : '') + (s.dateKey === todayKey ? ' today' : '');
      cell.title = s.title + (doneSet.has(s.id) ? ' ✓' : '');
      cell.setAttribute('aria-label', s.title);
      cell.addEventListener('click', () => openSection(idx));
      trackerGrid.appendChild(cell);
    });
  }

  // Month cards on Home
  function renderMonthsGrid() {
    const groups = [
      { key: 'Dezembro', num: '01', script: '19 a 31', desc: 'Início da jornada' },
      { key: 'Janeiro', num: '02', script: '01 a 31', desc: '31 dias de graça' },
      { key: 'Fevereiro', num: '03', script: '01 a 29', desc: 'Fidelidade diária' },
      { key: 'Março', num: '04', script: '01 a 19', desc: 'Festa de São José' }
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

  // TTS helpers
  function stopTts() {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    ttsSpeaking = false;
    ttsPaused = false;
    btnTts.textContent = '▶ Ouvir';
    btnTts.classList.remove('active');
    btnTtsStop.classList.add('hidden');
  }

  function toggleTts() {
    if (!('speechSynthesis' in window)) {
      showToast('Leitura em voz alta não suportada neste navegador');
      return;
    }
    if (ttsSpeaking && !ttsPaused) {
      window.speechSynthesis.pause();
      ttsPaused = true;
      btnTts.textContent = '▶ Retomar';
      return;
    }
    if (ttsSpeaking && ttsPaused) {
      window.speechSynthesis.resume();
      ttsPaused = false;
      btnTts.textContent = '⏸ Pausar';
      return;
    }
    const sec = sections[currentIndex];
    const parts = [sec.title];
    if (prayerSec) {
      parts.push('Oração a São José pela minha família.');
      prayerSec.blocks.forEach(b => { if (b.type === 'p') parts.push(b.text); });
    }
    parts.push('Oração a São José Operário por direcionamento profissional.');
    workPrayerStanzas.forEach(t => parts.push(t));
    parts.push('Meditação do dia.');
    sec.blocks.forEach(b => { if (b.type === 'p') parts.push(b.text); });

    const utter = new SpeechSynthesisUtterance(parts.join(' '));
    utter.lang = 'pt-BR';
    utter.rate = 0.98;
    utter.onend = () => stopTts();
    utter.onerror = () => stopTts();
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
    ttsSpeaking = true;
    ttsPaused = false;
    btnTts.textContent = '⏸ Pausar';
    btnTts.classList.add('active');
    btnTtsStop.classList.remove('hidden');
  }

  // Show Home
  function showHome() {
    stopTts();
    homeView.classList.remove('hidden');
    readerView.classList.add('hidden');
    readerBottomBar.classList.add('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    updateProgress();
  }

  // Open Section
  function openSection(index) {
    if (index < 0 || index >= sections.length) return;
    stopTts();
    currentIndex = index;
    localStorage.setItem(STORAGE_LAST, String(index));
    const sec = sections[index];

    homeView.classList.add('hidden');
    readerView.classList.remove('hidden');
    readerBottomBar.classList.remove('hidden');

    readerGroup.textContent = sec.group.toUpperCase();
    readerCounter.textContent = `${index + 1} / ${sections.length}`;
    readerTitle.textContent = sec.title;
    readerScript.textContent = sec.dateKey ? 'Meditação & Oração' : '3 Meses com São José';

    readerBody.innerHTML = '';

    // Include "Oração a São José pela minha família" + "Minhas Intenções" before every daily meditation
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
    }

    // Second prayer: Oração a São José Operário por Direcionamento Profissional
    const workDetails = document.createElement('details');
    workDetails.className = 'daily-prayer-box';
    workDetails.open = true;

    const workSummary = document.createElement('summary');
    workSummary.innerHTML = `<span>✦ Oração por Direcionamento Profissional</span><span class="daily-prayer-toggle">Ocultar / Mostrar</span>`;
    workDetails.appendChild(workSummary);

    const workContent = document.createElement('div');
    workContent.className = 'daily-prayer-content';
    workPrayerStanzas.forEach(t => {
      const pp = document.createElement('p');
      pp.textContent = t;
      workContent.appendChild(pp);
    });
    workDetails.appendChild(workContent);
    readerBody.appendChild(workDetails);

    // Personal intentions inline card
    const savedInt = (localStorage.getItem(STORAGE_INTENTIONS) || '').trim();
    const intBox = document.createElement('div');
    intBox.className = 'intentions-inline';
    intBox.innerHTML = `
      <div class="intentions-inline-head">
        <span>✎ Minhas Intenções</span>
        <button type="button" class="link-btn" id="inlineEditIntentions">${savedInt ? 'Editar' : '+ Adicionar'}</button>
      </div>
      <div class="intentions-inline-text">${savedInt ? escapeHtml(savedInt) : 'Nenhum pedido anotado ainda. Clique em "+ Adicionar" para registrar suas intenções pessoais.'}</div>
    `;
    readerBody.appendChild(intBox);
    intBox.querySelector('#inlineEditIntentions').addEventListener('click', openIntentionsModal);

    const div = document.createElement('div');
    div.className = 'meditation-divider';
    div.textContent = 'Meditação do Dia';
    readerBody.appendChild(div);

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
      if (b.epigraph) {
        p.className = 'epigraph';
      } else if (b.closing) {
        p.className = 'closing-reflection';
      } else if (b.bold) {
        p.className = 'subheading';
      }
      readerBody.appendChild(p);
    });

    // Load daily notes
    dayNotes.value = notesMap[sec.id] || '';
    notesStatus.textContent = notesMap[sec.id] ? 'Salvo localmente ✓' : 'Salvo localmente';

    btnPrev.disabled = index === 0;
    btnNext.disabled = index === sections.length - 1;
    barPrev.disabled = index === 0;
    barNext.disabled = index === sections.length - 1;
    updateDoneButton();
    renderToc();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function escapeHtml(str) {
    return str.replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function updateDoneButton() {
    const sec = sections[currentIndex];
    const isDone = doneSet.has(sec.id);
    btnToggleDone.classList.toggle('is-done', isDone);
    btnToggleDone.textContent = isDone ? '✓ Dia Concluído' : '○ Marcar como Lido';
    barDone.classList.toggle('is-done', isDone);
    barDone.textContent = isDone ? '✓ Concluído' : '○ Concluir';
  }

  function findTodayIndex() {
    const key = getTodayKey();
    const idx = sections.findIndex(s => s.dateKey === key);
    if (idx !== -1) return idx;
    const firstDaily = sections.findIndex(s => s.dateKey);
    return firstDaily !== -1 ? firstDaily : 0;
  }

  // Share quote
  async function shareCurrentQuote() {
    const sec = sections[currentIndex];
    const firstP = sec.blocks.find(b => b.type === 'p');
    const quote = firstP ? firstP.text : sec.title;
    const text = `✦ ${sec.title} — 3 Meses com São José\n\n"${quote}"\n\n(Padre Luís Erlin)`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${sec.title} — 3 Meses com São José`, text });
        return;
      } catch (_) {}
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast('Trecho copiado para a área de transferência!');
    } catch (_) {
      showToast('Não foi possível copiar automaticamente');
    }
  }

  // Download daily .ics reminder
  function downloadReminderIcs() {
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const y = now.getFullYear();
    const m = pad(now.getMonth() + 1);
    const d = pad(now.getDate());
    const dtStart = `${y}${m}${d}T080000`;
    const dtEnd = `${y}${m}${d}T081500`;
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//3 Meses com Sao Jose//PWA//PT',
      'BEGIN:VEVENT',
      `UID:sao-jose-90dias-${Date.now()}@local`,
      `DTSTAMP:${y}${m}${d}T080000Z`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      'RRULE:FREQ=DAILY;COUNT=90',
      'SUMMARY:3 Meses com São José — Oração e Meditação Diária',
      'DESCRIPTION:Momento diário de oração a São José e meditação do dia.',
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lembrete-3-meses-sao-jose.ics';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Lembrete .ics baixado! Abra para adicionar à agenda.');
  }

  // Intentions Modal
  function openIntentionsModal() {
    intentionsInput.value = localStorage.getItem(STORAGE_INTENTIONS) || '';
    intentionsModal.classList.add('open');
  }
  function closeIntentionsModal() {
    intentionsModal.classList.remove('open');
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
    const groups = ['Todos', 'Dezembro', 'Janeiro', 'Fevereiro', 'Março'];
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
    prayerModalBody.innerHTML = '';
    if (prayerSec) {
      const h1 = document.createElement('p');
      h1.style.fontWeight = '700';
      h1.textContent = '✦ Oração a São José pela minha família';
      prayerModalBody.appendChild(h1);
      prayerSec.blocks.forEach(b => {
        if (b.type === 'p') {
          const p = document.createElement('p');
          p.textContent = b.text;
          prayerModalBody.appendChild(p);
        }
      });
    }
    const h2 = document.createElement('p');
    h2.style.fontWeight = '700';
    h2.style.marginTop = '1.5rem';
    h2.textContent = '✦ Oração por Direcionamento Profissional';
    prayerModalBody.appendChild(h2);
    workPrayerStanzas.forEach(t => {
      const p = document.createElement('p');
      p.textContent = t;
      prayerModalBody.appendChild(p);
    });
  }

  // Event Listeners
  document.getElementById('btnMenu').addEventListener('click', openDrawer);
  barToc.addEventListener('click', openDrawer);
  document.getElementById('btnCloseDrawer').addEventListener('click', closeDrawer);
  drawerBackdrop.addEventListener('click', closeDrawer);
  tocSearch.addEventListener('input', renderToc);

  document.getElementById('btnHome').addEventListener('click', showHome);
  document.getElementById('btnToday').addEventListener('click', () => openSection(findTodayIndex()));
  document.getElementById('btnContinue').addEventListener('click', () => openSection(currentIndex));
  document.getElementById('btnReminder').addEventListener('click', downloadReminderIcs);

  btnPrev.addEventListener('click', () => openSection(currentIndex - 1));
  btnNext.addEventListener('click', () => openSection(currentIndex + 1));
  barPrev.addEventListener('click', () => openSection(currentIndex - 1));
  barNext.addEventListener('click', () => openSection(currentIndex + 1));
  barDone.addEventListener('click', () => btnToggleDone.click());

  // Touch swipe navigation in reader
  let touchStartX = 0;
  let touchStartY = 0;
  readerView.addEventListener('touchstart', e => {
    touchStartX = e.changedTouches[0].screenX;
    touchStartY = e.changedTouches[0].screenY;
  }, { passive: true });
  readerView.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].screenX - touchStartX;
    const dy = e.changedTouches[0].screenY - touchStartY;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (dx < 0 && currentIndex < sections.length - 1) openSection(currentIndex + 1);
      if (dx > 0 && currentIndex > 0) openSection(currentIndex - 1);
    }
  }, { passive: true });
  btnTts.addEventListener('click', toggleTts);
  btnTtsStop.addEventListener('click', stopTts);
  btnShare.addEventListener('click', shareCurrentQuote);

  dayNotes.addEventListener('input', () => {
    const sec = sections[currentIndex];
    notesMap[sec.id] = dayNotes.value;
    localStorage.setItem(STORAGE_NOTES, JSON.stringify(notesMap));
    notesStatus.textContent = 'Salvo localmente ✓';
  });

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

  document.getElementById('btnIntentions').addEventListener('click', openIntentionsModal);
  document.getElementById('btnCloseIntentions').addEventListener('click', closeIntentionsModal);
  intentionsModal.addEventListener('click', e => {
    if (e.target === intentionsModal) closeIntentionsModal();
  });
  document.getElementById('btnSaveIntentions').addEventListener('click', () => {
    localStorage.setItem(STORAGE_INTENTIONS, intentionsInput.value.trim());
    closeIntentionsModal();
    showToast('Intenções salvas!');
    if (!readerView.classList.contains('hidden')) openSection(currentIndex);
  });

  // Keyboard navigation
  document.addEventListener('keydown', e => {
    if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
    if (drawer.classList.contains('open') || prayerModal.classList.contains('open') || intentionsModal.classList.contains('open')) {
      if (e.key === 'Escape') {
        closeDrawer();
        prayerModal.classList.remove('open');
        closeIntentionsModal();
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
