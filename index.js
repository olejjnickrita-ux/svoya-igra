
(() => {
  const $ = (id) => document.getElementById(id);

  const introScreen = $("introScreen");
  const startGameBtn = $("startGameBtn");
  const gameScreen = $("gameScreen");

  const roundNameEl = $("roundName");
  const chooserNameEl = $("chooserName");
  const statusLineEl = $("statusLine");
  const prevRoundBtn = $("prevRoundBtn");
  const nextRoundBtn = $("nextRoundBtn");
  const resetBtn = $("resetBtn");

  const playersEl = $("players");
  const gridEl = $("grid");

  const modalOverlay = $("modalOverlay");
  const modalCloseBtn = $("modalCloseBtn");
  const qMeta1 = $("qMeta1");
  const qMeta2 = $("qMeta2");
  const questionTextEl = $("questionText");
  const mediaWrap = $("mediaWrap");

  const answerBox = $("answerBox");
  const answerTextEl = $("answerText");

  const timerBtn = $("timerBtn");
  const showAnswerBtn = $("showAnswerBtn");
  const whoAnswersSelect = $("whoAnswersSelect");
  const correctBtn = $("correctBtn");
  const wrongBtn = $("wrongBtn");
  const closeNoScoreBtn = $("closeNoScoreBtn");

  const auctionBlock = $("auctionBlock");
  const auctionNote = $("auctionNote");
  const auctionTeam = $("auctionTeam");
  const auctionBid = $("auctionBid");
  const auctionConfirmBtn = $("auctionConfirmBtn");

  const catOverlay = $("catOverlay");
  const catImage = $("catImage");
  const catTargetSelect = $("catTargetSelect");
  const catGiveBtn = $("catGiveBtn");

  const toastEl = $("toast");

  const TEAMS_SAFE = (Array.isArray(TEAMS) && TEAMS.length) ? TEAMS : [
    { id: "t1", name: "Команда 1" },
    { id: "t2", name: "Команда 2" },
    { id: "t3", name: "Команда 3" },
  ];

  const rounds = (GAME_DATA && Array.isArray(GAME_DATA.rounds)) ? GAME_DATA.rounds : [];
  if (!rounds.length) {
    console.error("GAME_DATA.rounds пустой или отсутствует. Проверь data.js");
  }

  // ---------- AUDIO ----------
  const audio = {
    cat: SPECIALS?.catSound ? new Audio(SPECIALS.catSound) : null,
    auction: SPECIALS?.auctionSound ? new Audio(SPECIALS.auctionSound) : null,
    categories: SPECIALS?.categoriesSound ? new Audio(SPECIALS.categoriesSound) : null,
    timer: SPECIALS?.timerSound ? new Audio(SPECIALS.timerSound) : null,
  };
  Object.values(audio).forEach(a => { if (a) a.preload = "auto"; });

  function unlockAllAudio() {
    // нужно из клика пользователя (кнопка "Начать игру"), иначе Safari/Chrome блокируют звук
    Object.values(audio).forEach(a => {
      if (!a) return;
      try {
        a.muted = true;
        const p = a.play();
        if (p && typeof p.then === "function") {
          p.then(() => {
            a.pause();
            a.currentTime = 0;
            a.muted = false;
          }).catch(() => {
            a.muted = false;
          });
        } else {
          a.muted = false;
        }
      } catch (_) {}
    });
  }

  function playSound(aud) {
    if (!aud) return;
    try {
      aud.currentTime = 0;
      const p = aud.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (_) {}
  }

  // ---------- STATE ----------
  const state = {
    roundIndex: 0,
    chooserTeamId: TEAMS_SAFE[0].id,
    scores: Object.fromEntries(TEAMS_SAFE.map(t => [t.id, 0])),
    used: {}, // used[round][cat][value] = true
    current: null, // { r, c, q, value }
    auction: { active: false, stake: null, teamId: null },
    timer: { left: 0, intervalId: null },
  };

  // ---------- HELPERS ----------
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    setTimeout(() => toastEl.classList.remove("show"), 1600);
  }

  function setStatus(msg) {
    if (statusLineEl) statusLineEl.textContent = msg;
  }

  function teamName(id) {
    return TEAMS_SAFE.find(t => t.id === id)?.name || "—";
  }

  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  function ensureUsedRound(r) {
    if (!state.used[r]) state.used[r] = {};
  }

  function isUsed(r, c, val) {
    return Boolean(state.used?.[r]?.[c]?.[val]);
  }

  function markUsed(r, c, val) {
    ensureUsedRound(r);
    if (!state.used[r][c]) state.used[r][c] = {};
    state.used[r][c][val] = true;
  }

  function leaderScore() {
    const vals = Object.values(state.scores);
    return vals.length ? Math.max(...vals) : 0;
  }

  function buildSelectOptions(selectEl, ids) {
    if (!selectEl) return;
    selectEl.innerHTML = "";
    ids.forEach(id => {
      const opt = document.createElement("option");
      opt.value = id;
      opt.textContent = teamName(id);
      selectEl.appendChild(opt);
    });
  }

  function roundTitle(r) {
    return rounds[r]?.name || `Раунд ${r + 1}`;
  }

  // ---------- RENDER ----------
  function renderHeader() {
    if (roundNameEl) roundNameEl.textContent = roundTitle(state.roundIndex);
    if (chooserNameEl) chooserNameEl.textContent = teamName(state.chooserTeamId);

    [...(playersEl?.querySelectorAll(".playerCard") || [])].forEach(card => {
      const id = card.getAttribute("data-team");
      card.classList.toggle("active", id === state.chooserTeamId);
    });
  }

  function renderPlayers() {
    if (!playersEl) return;
    playersEl.innerHTML = "";

    TEAMS_SAFE.forEach(team => {
      const card = document.createElement("div");
      card.className = "playerCard";
      card.setAttribute("data-team", team.id);

      const head = document.createElement("div");
      head.className = "playerHead";

      const name = document.createElement("div");
      name.className = "playerName";
      name.innerHTML = `<span class="dot"></span>${team.name}`;

      const score = document.createElement("div");
      score.className = "score";
      score.textContent = String(state.scores[team.id] ?? 0);

      head.appendChild(name);
      head.appendChild(score);

      const actions = document.createElement("div");
      actions.className = "playerActions";

      const chooseBtn = document.createElement("button");
      chooseBtn.className = "btn";
      chooseBtn.textContent = "Выбирает";
      chooseBtn.addEventListener("click", () => {
        state.chooserTeamId = team.id;
        renderHeader();
        toast(`Теперь выбирает: ${team.name}`);
      });

      const plusBtn = document.createElement("button");
      plusBtn.className = "btn";
      plusBtn.textContent = "+100";
      plusBtn.addEventListener("click", () => {
        state.scores[team.id] = (state.scores[team.id] ?? 0) + 100;
        renderPlayers();
      });

      actions.appendChild(chooseBtn);
      actions.appendChild(plusBtn);

      card.appendChild(head);
      card.appendChild(actions);
      playersEl.appendChild(card);
    });

    renderHeader();
  }

  // ВАЖНО: табло рисуем в формате как у тебя: темы слева, 100-500 сверху
  function renderBoard() {
    if (!gridEl) return;

    const round = rounds[state.roundIndex];
    const cats = round?.categories || [];
    const prices = [100, 200, 300, 400, 500];

    if (!cats.length) {
      gridEl.innerHTML = "";
      setStatus("В этом раунде нет categories. Проверь data.js");
      return;
    }

    // 1 колонка темы + 5 колонок цен
    gridEl.style.gridTemplateColumns = `2.7fr repeat(${prices.length}, 1fr)`;
    gridEl.innerHTML = "";

    // верхняя строка: пусто + цены
    const empty = document.createElement("div");
    empty.className = "cell header";
    empty.textContent = "";
    gridEl.appendChild(empty);

    prices.forEach(v => {
      const cell = document.createElement("div");
      cell.className = "cell header priceHeader";
      cell.textContent = String(v);
      gridEl.appendChild(cell);
    });

    // строки категорий
    cats.forEach((cat, cIndex) => {
      const topicCell = document.createElement("div");
      topicCell.className = "cell header topicCell";
      topicCell.textContent = String(cat.title || "ТЕМА").toUpperCase();
      gridEl.appendChild(topicCell);

      prices.forEach(val => {
        const q = (cat.questions || []).find(x => Number(x.value) === val);

        const cell = document.createElement("div");
        cell.className = "cell";

        if (!q) {
          gridEl.appendChild(cell);
          return;
        }

        const btn = document.createElement("button");
        btn.className = "questionBtn";
        btn.textContent = String(val);

        if (isUsed(state.roundIndex, cIndex, val)) {
          btn.classList.add("used");
          btn.disabled = true;
        }

        // ✅ КЛИК ДОЛЖЕН ОТКРЫВАТЬ ВОПРОС — ВОТ ЭТО ВАЖНО
        btn.addEventListener("click", () => openQuestion(state.roundIndex, cIndex, q));

        cell.appendChild(btn);
        gridEl.appendChild(cell);
      });
    });

    setStatus("Выберите вопрос.");
  }

  function renderAll() {
    renderPlayers();
    renderBoard();
    renderHeader();
  }

  // ---------- TIMER ----------
  function stopTimer() {
    if (state.timer.intervalId) {
      clearInterval(state.timer.intervalId);
      state.timer.intervalId = null;
    }
    state.timer.left = 0;
    if (timerBtn) timerBtn.textContent = "⏱ Размышление 30 сек";
    if (audio.timer) {
      try { audio.timer.pause(); audio.timer.currentTime = 0; } catch (_) {}
    }
  }

  function startTimer30() {
    if (!modalOverlay?.classList.contains("show")) {
      toast("Сначала открой вопрос.");
      return;
    }
    stopTimer();
    state.timer.left = 30;
    if (timerBtn) timerBtn.textContent = `⏱ Осталось: ${state.timer.left} сек`;
    playSound(audio.timer);

    state.timer.intervalId = setInterval(() => {
      state.timer.left -= 1;
      if (timerBtn) timerBtn.textContent = `⏱ Осталось: ${state.timer.left} сек`;
      if (state.timer.left <= 0) {
        stopTimer();
        toast("Время вышло!");
      }
    }, 1000);
  }

  // ---------- MODAL / MEDIA ----------
  function renderMedia(q) {
    if (!mediaWrap) return;
    mediaWrap.style.display = "none";
    mediaWrap.innerHTML = "";

    const m = q.media;
    if (!m || !m.kind || !m.src) return;

    mediaWrap.style.display = "grid";

    if (m.kind === "img") {
      const img = document.createElement("img");
      img.src = m.src;
      img.alt = "Картинка";
      mediaWrap.appendChild(img);
    }

    if (m.kind === "video") {
      const v = document.createElement("video");
      v.src = m.src;
      v.controls = true;
      v.playsInline = true;
      mediaWrap.appendChild(v);
    }
  }

  function closeQuestion() {
    stopTimer();
    modalOverlay?.classList.remove("show");
    catOverlay?.classList.remove("show");
    if (auctionBlock) auctionBlock.style.display = "none";
    answerBox?.classList.remove("show");
    state.current = null;
    state.auction = { active: false, stake: null, teamId: null };

    try {
      const v = mediaWrap?.querySelector("video");
      if (v) v.pause();
    } catch (_) {}
  }

  function openQuestion(rIndex, cIndex, q) {
    const round = rounds[rIndex];
    const cat = round.categories[cIndex];

    state.current = { rIndex, cIndex, q };

    // meta
    if (qMeta1) qMeta1.textContent = `${roundTitle(rIndex)} · ${cat.title}`;
    if (qMeta2) qMeta2.textContent = `Цена: ${q.value}`;

    if (questionTextEl) questionTextEl.textContent = q.text || "—";
    if (answerTextEl) answerTextEl.textContent = q.answer || "—";
    answerBox?.classList.remove("show");

    // кто отвечает: по умолчанию тот, кто выбирает
    buildSelectOptions(whoAnswersSelect, TEAMS_SAFE.map(t => t.id));
    if (whoAnswersSelect) whoAnswersSelect.value = state.chooserTeamId;

    // media
    renderMedia(q);

    // specials
    if (q.type === "cat") {
      showCatScreen(cat.title);
      return;
    }

    modalOverlay?.classList.add("show");

    if (q.type === "auction") {
      showAuctionSetup();
      return;
    }

    setStatus("Выберите команду и отметьте Верно/Неверно.");
  }

  // ---------- CAT ----------
  function showCatScreen(catTitleText) {
    // тема известна, цена скрыта
    if (qMeta1) qMeta1.textContent = `${roundTitle(state.roundIndex)} · ${catTitleText}`;
    if (qMeta2) qMeta2.textContent = "Цена скрыта (Кот в мешке)";

    // картинка кота
    if (catImage && SPECIALS?.catImage) catImage.src = SPECIALS.catImage;

    // звук кота
    playSound(audio.cat);

    // кому передать (всем, кроме выбирающего)
    const fromId = state.chooserTeamId;
    const targets = TEAMS_SAFE.map(t => t.id).filter(id => id !== fromId);
    buildSelectOptions(catTargetSelect, targets);
    if (catTargetSelect && targets.length) catTargetSelect.value = targets[0];

    catOverlay?.classList.add("show");
    setStatus("Кот в мешке: передайте вопрос сопернику.");
  }

  function giveCatQuestion() {
    if (!state.current) return;
    const targetId = catTargetSelect?.value;
    if (!targetId) return;

    catOverlay?.classList.remove("show");
    modalOverlay?.classList.add("show");

    // отвечает тот, кому передали
    if (whoAnswersSelect) whoAnswersSelect.value = targetId;

    setStatus(`Кот в мешке → отвечает ${teamName(targetId)}.`);
  }

  // ---------- AUCTION ----------
  function showAuctionSetup() {
    if (!state.current) return;

    playSound(audio.auction);

    const max = Math.max(0, leaderScore());
    if (auctionBlock) auctionBlock.style.display = "grid";
    if (auctionNote) auctionNote.textContent = `Максимальная ставка: ${max} (баллы лидера).`;

    buildSelectOptions(auctionTeam, TEAMS_SAFE.map(t => t.id));
    if (auctionTeam) auctionTeam.value = state.chooserTeamId;

    if (auctionBid) {
      auctionBid.value = "";
      auctionBid.min = "0";
      auctionBid.max = String(max);
    }

    if (questionTextEl) questionTextEl.textContent = "ВОПРОС-АУКЦИОН! Сначала зафиксируйте ставку.";
    setStatus("Аукцион: выбери команду и ставку, затем зафиксируй.");
  }

  function confirmAuction() {
    if (!state.current) return;
    const max = Math.max(0, leaderScore());
    const bid = Math.floor(Number(auctionBid?.value));

    if (!Number.isFinite(bid) || bid < 0) {
      toast("Введите корректную ставку.");
      return;
    }
    if (bid > max) {
      toast(`Ставка не может быть больше ${max}.`);
      return;
    }

    state.auction.active = true;
    state.auction.stake = bid;
    state.auction.teamId = auctionTeam?.value || state.chooserTeamId;

    if (whoAnswersSelect) whoAnswersSelect.value = state.auction.teamId;
    if (auctionBlock) auctionBlock.style.display = "none";
    if (qMeta2) qMeta2.textContent = `Ставка: ${bid}`;

    if (questionTextEl) questionTextEl.textContent = state.current.q.text || "—";
    setStatus(`Аукцион: отвечает ${teamName(state.auction.teamId)}.`);
  }

  // ---------- ANSWER / SCORE ----------
  function toggleAnswer() {
    if (!state.current) return;
    answerBox?.classList.toggle("show");
  }

  function applyResult(isCorrect) {
    if (!state.current) return;

    const teamId = whoAnswersSelect?.value;
    if (!teamId) {
      toast("Выберите команду.");
      return;
    }

    const q = state.current.q;
    let points = Number(q.value || 0);

    if (q.type === "auction") {
      if (!state.auction.active || state.auction.stake == null) {
        toast("Сначала зафиксируйте ставку аукциона.");
        return;
      }
      points = state.auction.stake;
    }

    state.scores[teamId] = (state.scores[teamId] ?? 0) + (isCorrect ? points : -points);

    // кто верно — тот выбирает дальше
    if (isCorrect) state.chooserTeamId = teamId;

    // пометить вопрос как использованный
    markUsed(state.current.rIndex, state.current.cIndex, q.value);

    closeQuestion();
    renderAll();

    setStatus(`${isCorrect ? "Верно" : "Неверно"}: ${teamName(teamId)} ${isCorrect ? "+" : "−"}${points}`);
  }

  // ---------- ROUND / RESET ----------
  function changeRound(delta) {
    const next = clamp(state.roundIndex + delta, 0, rounds.length - 1);
    if (next === state.roundIndex) return;
    state.roundIndex = next;
    playSound(audio.categories);
    renderAll();
    toast(`Раунд: ${next + 1}`);
  }

  function resetGame() {
    state.roundIndex = 0;
    state.chooserTeamId = TEAMS_SAFE[0].id;
    state.scores = Object.fromEntries(TEAMS_SAFE.map(t => [t.id, 0]));
    state.used = {};
    closeQuestion();
    renderAll();
    toast("Сброс выполнен.");
  }

  // ---------- INIT ----------
  document.addEventListener("DOMContentLoaded", () => {
    // start
    startGameBtn?.addEventListener("click", () => {
      unlockAllAudio();
      introScreen?.classList.remove("show");
      gameScreen?.classList.remove("hidden");
      playSound(audio.categories);
      renderAll();
      toast("Игра началась!");
    });

    prevRoundBtn?.addEventListener("click", () => changeRound(-1));
    nextRoundBtn?.addEventListener("click", () => changeRound(1));
    resetBtn?.addEventListener("click", resetGame);

    modalCloseBtn?.addEventListener("click", closeQuestion);
    modalOverlay?.addEventListener("click", (e) => {
      if (e.target === modalOverlay) closeQuestion();
    });

    timerBtn?.addEventListener("click", startTimer30);
    showAnswerBtn?.addEventListener("click", toggleAnswer);

    correctBtn?.addEventListener("click", () => applyResult(true));
    wrongBtn?.addEventListener("click", () => applyResult(false));
    closeNoScoreBtn?.addEventListener("click", closeQuestion);

    auctionConfirmBtn?.addEventListener("click", confirmAuction);
    catGiveBtn?.addEventListener("click", giveCatQuestion);

    document.addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      if (k === "escape") closeQuestion();
      if (k === "r") startTimer30();
      if (k === "a") toggleAnswer();
    });

    // стартовый статус
    setStatus("Нажмите «Начать игру».");
  });
})();
