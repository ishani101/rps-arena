// RPS Arena — Rock Paper Scissors against the computer, in plain JavaScript.
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);

  const MOVES = ['rock', 'paper', 'scissors'];
  const EMOJI = { rock: '✊', paper: '✋', scissors: '✌️' };
  const BEATS = { rock: 'scissors', paper: 'rock', scissors: 'paper' }; // key beats value
  const COUNTER = { rock: 'paper', paper: 'scissors', scissors: 'rock' }; // what beats the key
  const VERB = { rock: 'crushes', paper: 'covers', scissors: 'cut' };
  const NAME = { rock: 'Rock', paper: 'Paper', scissors: 'Scissors' };

  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } }
  };

  // ---------- state ----------
  const game = {
    target: store.get('rps.target', 3), // 0 = endless
    level: store.get('rps.level', 'easy'),
    you: 0, cpu: 0, round: 1, streak: 0, bestStreak: 0, draws: 0,
    rounds: [], // {you, cpu, result}
    busy: false, over: false
  };
  const career = store.get('rps.career', { won: 0, lost: 0, rounds: 0 });
  // what the player chose after each move (for the Smart computer)
  const habits = store.get('rps.habits', { rock: { rock: 0, paper: 0, scissors: 0 }, paper: { rock: 0, paper: 0, scissors: 0 }, scissors: { rock: 0, paper: 0, scissors: 0 }, total: { rock: 0, paper: 0, scissors: 0 } });
  let lastYou = null;
  let soundOn = store.get('rps.sound', true);
  // player profile: name + small photo (saved as a ~10 KB image in localStorage)
  const profile = store.get('rps.profile', { name: '', photo: '' });
  const pname = () => profile.name.trim() || 'You';
  const hasName = () => !!profile.name.trim();
  const escapeHTML = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const el = {
    youHand: $('#youHand'), cpuHand: $('#cpuHand'), youPick: $('#youPick'), cpuPick: $('#cpuPick'), vs: $('#vs'),
    message: $('#message'), arena: $('#arena'), youScore: $('#youScore'), cpuScore: $('#cpuScore'),
    round: $('#roundLabel'), target: $('#targetLabel'), streak: $('#streak'), history: $('#history'), career: $('#career')
  };

  // ---------- sounds ----------
  let actx = null;
  function note(f, d, when = 0, type = 'triangle', vol = 0.12) {
    if (!soundOn) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime + when;
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.type = type;
      o.frequency.value = f;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(actx.destination);
      o.start(t);
      o.stop(t + d + 0.02);
    } catch { /* no audio */ }
  }
  const sfx = {
    shake: (i) => note(220 + i * 60, 0.09, 0, 'square', 0.06),
    win: () => [523, 659, 784, 1046].forEach((f, i) => note(f, 0.16, i * 0.08)),
    lose: () => [392, 330, 262].forEach((f, i) => note(f, 0.22, i * 0.11, 'sawtooth', 0.05)),
    draw: () => [440, 440].forEach((f, i) => note(f, 0.1, i * 0.14, 'sine', 0.1)),
    champion: () => [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => note(f, 0.22, i * 0.12)),
    click: () => note(700, 0.04, 0, 'triangle', 0.08)
  };

  // ---------- computer brain ----------
  const randomMove = () => MOVES[(crypto.getRandomValues(new Uint32Array(1))[0] % 3)];
  function cpuMove() {
    if (game.level === 'easy') return randomMove();
    // Smart: guess the player's next move from what they did after their last move,
    // then play the move that beats it. 25% of the time it plays randomly so it can't be farmed.
    if (Math.random() < 0.25) return randomMove();
    const table = lastYou ? habits[lastYou] : habits.total;
    const seen = MOVES.reduce((s, m) => s + table[m], 0);
    if (seen < 2) return randomMove();
    const max = Math.max(...MOVES.map((m) => table[m]));
    const likely = MOVES.filter((m) => table[m] === max);
    const guess = likely[Math.floor(Math.random() * likely.length)];
    return COUNTER[guess];
  }
  function learn(move) {
    if (lastYou) habits[lastYou][move] += 1;
    habits.total[move] += 1;
    lastYou = move;
    store.set('rps.habits', habits);
  }

  // ---------- play a round ----------
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function play(you) {
    if (game.busy || game.over) return;
    game.busy = true;
    sfx.click();
    document.querySelectorAll('.choice').forEach((b) => b.classList.toggle('picked', b.dataset.move === you));
    document.body.classList.add('busy');
    const cpu = cpuMove(); // decided before the reveal, from past rounds only

    // "Rock… Paper… Scissors… Shoot!" with shaking fists
    el.arena.className = 'arena shaking';
    el.youHand.textContent = '✊';
    el.cpuHand.textContent = '✊';
    el.youPick.textContent = pname();
    el.cpuPick.textContent = 'CPU';
    const words = ['Rock…', 'Paper…', 'Scissors…'];
    for (let i = 0; i < 3; i++) {
      el.message.textContent = words[i];
      el.message.className = 'message count';
      sfx.shake(i);
      await wait(320);
    }
    el.message.textContent = 'Shoot!';
    await wait(140);

    // reveal
    el.youHand.textContent = EMOJI[you];
    el.cpuHand.textContent = EMOJI[cpu];
    el.youPick.textContent = NAME[you];
    el.cpuPick.textContent = NAME[cpu];
    const result = you === cpu ? 'draw' : BEATS[you] === cpu ? 'win' : 'lose';
    learn(you);
    game.rounds.push({ you, cpu, result });
    career.rounds += 1;

    if (result === 'win') {
      game.you += 1;
      game.streak = Math.max(1, game.streak + 1);
      game.bestStreak = Math.max(game.bestStreak, game.streak);
      el.message.innerHTML = `<b>${hasName() ? `${escapeHTML(pname())} wins!` : 'You win!'}</b> ${NAME[you]} ${VERB[you]} ${NAME[cpu].toLowerCase()}`;
      sfx.win();
    } else if (result === 'lose') {
      game.cpu += 1;
      game.streak = Math.min(-1, game.streak - 1);
      el.message.innerHTML = `<b>CPU wins.</b> ${NAME[cpu]} ${VERB[cpu]} ${NAME[you].toLowerCase()}`;
      sfx.lose();
    } else {
      game.draws += 1;
      el.message.innerHTML = `<b>Draw!</b> ${hasName() ? `${escapeHTML(pname())} and the CPU both` : 'You both'} picked ${NAME[you].toLowerCase()}`;
      sfx.draw();
    }
    el.arena.className = `arena reveal ${result}`;
    el.message.className = `message ${result}`;
    bump(result === 'win' ? el.youScore : result === 'lose' ? el.cpuScore : null);
    game.round += 1;
    renderBoard();
    renderHistory(true);
    store.set('rps.career', career);

    // match over?
    if (game.target && (game.you >= game.target || game.cpu >= game.target)) {
      game.over = true;
      await wait(900);
      endMatch();
    }
    game.busy = false;
    document.body.classList.remove('busy');
  }

  function bump(node) {
    if (!node) return;
    node.classList.remove('bump');
    void node.offsetWidth;
    node.classList.add('bump');
  }

  // ---------- rendering ----------
  function renderBoard() {
    el.youScore.textContent = game.you;
    el.cpuScore.textContent = game.cpu;
    el.round.textContent = game.over ? 'Match over' : `Round ${game.round}`;
    el.target.textContent = game.target ? `First to ${game.target} wins` : `Endless · ${game.draws} draw${game.draws === 1 ? '' : 's'}`;
    const s = game.streak;
    el.streak.className = `streak ${s >= 2 ? 'hot' : s <= -2 ? 'cold' : ''}`;
    el.streak.textContent = s >= 2 ? `🔥 ${s} wins in a row` : s <= -2 ? `🥶 ${-s} losses in a row` : '';
    const total = career.won + career.lost;
    el.career.textContent = total ? `All-time matches: ${career.won} won · ${career.lost} lost · ${career.rounds} rounds played` : `${career.rounds} round${career.rounds === 1 ? "" : "s"} played so far`;
  }
  function renderHistory(animateLast = false) {
    const last = game.rounds.slice(-10);
    el.history.innerHTML = last.length ? last.map((r, i) => `<span class="chip ${r.result} ${animateLast && i === last.length - 1 ? 'new' : ''}" title="${escapeHTML(pname())} ${NAME[r.you]} vs CPU ${NAME[r.cpu]}">${EMOJI[r.you]}<i>${r.result === 'win' ? 'W' : r.result === 'lose' ? 'L' : 'D'}</i>${EMOJI[r.cpu]}</span>`).join('') : '<span class="none">Your last rounds show up here</span>';
  }

  // ---------- match end + restart ----------
  function endMatch() {
    const won = game.you > game.cpu;
    if (won) career.won += 1; else career.lost += 1;
    store.set('rps.career', career);
    $('#matchEmoji').textContent = won ? '🏆' : '🤖';
    $('#matchTitle').textContent = won ? `${hasName() ? pname() + ' wins' : 'You win'} the match!` : 'The computer wins this time';
    // winner photo with a crown
    const pic = $('#winnerPic');
    pic.hidden = !(won && profile.photo);
    pic.innerHTML = won && profile.photo ? `<img src="${profile.photo}" alt="${escapeHTML(pname())}" /><span class="crown">👑</span>` : '';
    $('#matchText').textContent = `${pname()} ${game.you} – ${game.cpu} CPU${game.draws ? `, with ${game.draws} draw${game.draws > 1 ? 's' : ''}` : ''}.`;
    const counts = MOVES.map((m) => [m, game.rounds.filter((r) => r.you === m).length]).sort((a, b) => b[1] - a[1]);
    $('#matchStats').innerHTML = `
      <div><b>${game.rounds.length}</b><span>rounds</span></div>
      <div><b>${game.bestStreak}</b><span>best streak</span></div>
      <div><b>${EMOJI[counts[0][0]]}</b><span>your favourite</span></div>`;
    $('#matchModal').hidden = false;
    $('#againBtn').focus();
    renderBoard();
    if (won) { sfx.champion(); confetti(); } else sfx.lose();
  }
  function restart() {
    Object.assign(game, { you: 0, cpu: 0, round: 1, streak: 0, bestStreak: 0, draws: 0, rounds: [], busy: false, over: false });
    $('#matchModal').hidden = true;
    el.arena.className = 'arena';
    el.youHand.textContent = '✊';
    el.cpuHand.textContent = '✊';
    el.youPick.textContent = hasName() ? pname() : 'Your pick';
    el.cpuPick.textContent = 'CPU';
    el.message.className = 'message';
    el.message.textContent = 'Choose rock, paper or scissors!';
    document.querySelectorAll('.choice').forEach((b) => b.classList.remove('picked'));
    renderBoard();
    renderHistory();
  }

  // ---------- confetti ----------
  function confetti() {
    const c = $('#confetti');
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const g = c.getContext('2d');
    const W = (c.width = innerWidth), H = (c.height = innerHeight);
    const colors = ['#ffd23f', '#ff5d8f', '#3ddc97', '#4cc9f0', '#ffffff', '#ff9f1c'];
    const bits = Array.from({ length: 160 }, () => ({ x: Math.random() * W, y: -20 - Math.random() * H * 0.5, vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 4, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, s: 6 + Math.random() * 7, c: colors[(Math.random() * colors.length) | 0] }));
    let f = 0;
    (function frame() {
      g.clearRect(0, 0, W, H);
      bits.forEach((b) => { b.x += b.vx + Math.sin((f + b.s) / 12); b.y += b.vy; b.r += b.vr; g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.fillStyle = b.c; g.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2); g.restore(); });
      if (++f < 220) requestAnimationFrame(frame); else g.clearRect(0, 0, W, H);
    })();
  }

  // ---------- profile (name + photo) ----------
  const avatarHTML = (photo) => (photo ? `<img src="${photo}" alt="" />` : '<svg class="i"><use href="#i-user"/></svg>');
  function paintProfile() {
    $('#youAvatar').innerHTML = avatarHTML(profile.photo);
    $('#youName').textContent = pname();
    $('#youName').title = pname();
    if (!game.busy && el.youPick.textContent !== '' && !el.arena.classList.contains('reveal')) el.youPick.textContent = hasName() ? pname() : 'Your pick';
    renderHistory();
  }
  let draftPhoto = '';
  function paintDraft() {
    const box = $('#photoPreview');
    box.querySelector('img')?.remove();
    box.querySelector(':scope > .i').style.display = draftPhoto ? 'none' : '';
    if (draftPhoto) box.insertAdjacentHTML('afterbegin', `<img src="${draftPhoto}" alt="Your photo" />`);
    $('#photoRemove').hidden = !draftPhoto;
  }
  function openProfile() {
    draftPhoto = profile.photo;
    $('#nameInput').value = profile.name;
    paintDraft();
    $('#profileModal').hidden = false;
    setTimeout(() => $('#nameInput').focus(), 50);
  }
  /** crop the chosen picture to a square and shrink it to 160×160 so it fits in localStorage */
  function shrinkPhoto(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const s = Math.min(img.width, img.height);
        const c = document.createElement('canvas');
        c.width = c.height = 160;
        c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 160, 160);
        URL.revokeObjectURL(img.src);
        resolve(c.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }
  $('#photoInput').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try { draftPhoto = await shrinkPhoto(f); paintDraft(); } catch { alert('That file is not an image.'); }
    e.target.value = '';
  });
  $('#photoRemove').addEventListener('click', () => { draftPhoto = ''; paintDraft(); });
  $('#profileForm').addEventListener('submit', (e) => {
    e.preventDefault();
    profile.name = $('#nameInput').value.trim().slice(0, 16);
    profile.photo = draftPhoto;
    store.set('rps.profile', profile);
    $('#profileModal').hidden = true;
    paintProfile();
    sfx.win();
    const btn = $('#profileBtn');
    btn.classList.remove('saved');
    void btn.offsetWidth;
    btn.classList.add('saved');
  });
  $('#profileBtn').addEventListener('click', openProfile);

  // ---------- controls ----------
  document.querySelectorAll('.choice').forEach((b) => b.addEventListener('click', () => play(b.dataset.move)));
  function segment(id, key, cast) {
    const root = $(id);
    root.querySelectorAll('button').forEach((b) => b.classList.toggle('on', String(cast(b.dataset.v)) === String(game[key])));
    root.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || game.busy) return;
      sfx.click();
      game[key] = cast(b.dataset.v);
      store.set(key === 'target' ? 'rps.target' : 'rps.level', game[key]);
      root.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
      restart(); // changing the rules starts a fresh match
    });
  }
  segment('#modeSeg', 'target', Number);
  segment('#levelSeg', 'level', String);
  $('#restartBtn').addEventListener('click', () => { if (!game.busy) { sfx.click(); restart(); } });
  $('#againBtn').addEventListener('click', restart);
  function paintSound() {
    $('#soundBtn use').setAttribute('href', soundOn ? '#i-sound' : '#i-mute');
    $('#soundBtn').setAttribute('aria-label', soundOn ? 'Mute sound' : 'Turn sound on');
  }
  $('#soundBtn').addEventListener('click', () => { soundOn = !soundOn; store.set('rps.sound', soundOn); paintSound(); sfx.click(); });
  $('#helpBtn').addEventListener('click', () => { $('#helpModal').hidden = false; $('#helpModal .close').focus(); });
  document.querySelectorAll('.modal').forEach((m) => m.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]') || (e.target === m && m.id !== 'matchModal')) m.hidden = true;
  }));
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (!$('#profileModal').hidden) { if (k === 'escape') $('#profileModal').hidden = true; return; }
    if (!$('#helpModal').hidden) { if (k === 'escape') $('#helpModal').hidden = true; return; }
    if (!$('#matchModal').hidden) { if (k === 'enter' || k === ' ') { e.preventDefault(); restart(); } return; }
    const map = { r: 'rock', p: 'paper', s: 'scissors', 1: 'rock', 2: 'paper', 3: 'scissors' };
    if (map[k]) {
      const b = document.querySelector(`.choice[data-move="${map[k]}"]`);
      b.classList.add('pressed');
      setTimeout(() => b.classList.remove('pressed'), 150);
      play(map[k]);
    }
  });

  paintSound();
  restart();
  paintProfile();
  if (!store.get('rps.profileAsked', false)) { store.set('rps.profileAsked', true); setTimeout(openProfile, 500); }
})();
