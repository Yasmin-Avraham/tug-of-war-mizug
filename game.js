/**
 * לוגיקת המשחק "משוך בחבל – פיצוח שאלות בגרות"
 * מנהל תורות, ניקוד 0–10, הנפשת SVG, סימון חזותי על גבי השאלה וקונפטי ניצחון.
 */

(function () {
  "use strict";

  const WIN_SCORE = 10;
  const HEBREW_LETTERS = ["א", "ב", "ג", "ד"];

  const TEAM_META = {
    blue: {
      name: "קבוצת הכחולים",
      winTitle: "קבוצת הכחולים ניצחה!",
      direction: 1 // ימין ב-SVG
    },
    red: {
      name: "קבוצת האדומים",
      winTitle: "קבוצת האדומים ניצחה!",
      direction: -1 // שמאל ב-SVG
    }
  };

  const state = {
    scores: { blue: 0, red: 0 },
    currentTurn: "blue",
    decks: { easy: [], medium: [] },
    lastQuestionId: { easy: null, medium: null },
    activeRound: null,
    winner: null,
    victoryTimerId: null
  };

  // אלמנטים בדף
  const dom = {
    btnSwitchTurn: document.getElementById("btn-switch-turn"),
    btnResetGame: document.getElementById("btn-reset-game"),
    btnMute: document.getElementById("btn-mute"),
    muteIcon: document.getElementById("mute-icon"),
    muteLabel: document.getElementById("mute-label"),

    panelBlue: document.getElementById("panel-blue"),
    panelRed: document.getElementById("panel-red"),
    scoreBlue: document.getElementById("score-blue"),
    scoreRed: document.getElementById("score-red"),
    meterBlue: document.getElementById("meter-blue"),
    meterRed: document.getElementById("meter-red"),

    turnPill: document.getElementById("turn-pill"),
    turnTeamName: document.getElementById("turn-team-name"),

    tugMovableGroup: document.getElementById("tug-movable-group"),
    tugStudentsImg: document.getElementById("tug-students-img"),

    difficultyView: document.getElementById("difficulty-view"),
    difficultyTurnBadge: document.getElementById("difficulty-turn-badge"),
    btnChooseEasy: document.getElementById("btn-choose-easy"),
    btnChooseMedium: document.getElementById("btn-choose-medium"),
    remainingEasy: document.getElementById("remaining-easy"),
    remainingMedium: document.getElementById("remaining-medium"),

    questionView: document.getElementById("question-view"),
    questionLevelBadge: document.getElementById("question-level-badge"),
    questionTeamBadge: document.getElementById("question-team-badge"),
    btnBackToLevels: document.getElementById("btn-back-to-levels"),

    passageWrap: document.getElementById("question-passage-wrap"),
    passageLabel: document.getElementById("question-passage-label"),
    passageText: document.getElementById("question-passage"),
    annotationLegend: document.getElementById("annotation-legend"),
    legendMarker1: document.getElementById("legend-marker1"),
    legendMarker2: document.getElementById("legend-marker2"),
    legendCircle: document.getElementById("legend-circle"),
    legendUnderline: document.getElementById("legend-underline"),

    questionPrompt: document.getElementById("question-prompt"),
    optionsGrid: document.getElementById("options-grid"),

    feedbackBar: document.getElementById("feedback-bar"),
    feedbackMessage: document.getElementById("feedback-message"),
    btnToggleHighlights: document.getElementById("btn-toggle-highlights"),
    highlightBtnText: document.getElementById("highlight-btn-text"),
    btnNextTurn: document.getElementById("btn-next-turn"),

    victoryModal: document.getElementById("victory-modal"),
    confettiCanvas: document.getElementById("confetti-canvas"),
    victoryTitle: document.getElementById("victory-title"),
    finalScoreBlue: document.getElementById("final-score-blue"),
    finalScoreRed: document.getElementById("final-score-red"),
    btnVictoryNewGame: document.getElementById("btn-victory-new-game"),
    btnVictoryInspect: document.getElementById("btn-victory-inspect")
  };

  /* ---------- כלי עזר ---------- */
  function shuffle(array) {
    const copy = array.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function refillDeck(difficulty) {
    const source = (window.QUESTIONS_DATA && window.QUESTIONS_DATA[difficulty]) || [];
    let shuffled = shuffle(source);
    const lastId = state.lastQuestionId[difficulty];
    // מונע מאותה שאלה בדיוק להופיע פעמיים ברצף בעת ערבוב מחדש
    if (shuffled.length > 1 && lastId && shuffled[0].id === lastId) {
      const first = shuffled.shift();
      shuffled.push(first);
    }
    state.decks[difficulty] = shuffled;
  }

  function drawQuestion(difficulty) {
    if (!state.decks[difficulty] || state.decks[difficulty].length === 0) {
      refillDeck(difficulty);
    }
    const question = state.decks[difficulty].shift();
    if (question) {
      state.lastQuestionId[difficulty] = question.id;
    }
    return question;
  }

  /* ---------- בניית מדי הניקוד 0–10 ---------- */
  function initScoreMeters() {
    [dom.meterBlue, dom.meterRed].forEach((meter) => {
      meter.innerHTML = "";
      for (let i = 0; i < WIN_SCORE; i++) {
        const seg = document.createElement("span");
        seg.className = "meter-segment";
        meter.appendChild(seg);
      }
    });
  }

  function updateScoreUI(scoringTeam = null) {
    dom.scoreBlue.textContent = String(state.scores.blue);
    dom.scoreRed.textContent = String(state.scores.red);

    updateSingleMeter(dom.meterBlue, state.scores.blue, scoringTeam === "blue");
    updateSingleMeter(dom.meterRed, state.scores.red, scoringTeam === "red");
    updateRopePosition(scoringTeam);
  }

  function updateSingleMeter(meterEl, score, animateLatest) {
    meterEl.setAttribute("aria-valuenow", String(score));
    const segments = meterEl.querySelectorAll(".meter-segment");
    segments.forEach((seg, idx) => {
      const wasFilled = seg.classList.contains("meter-segment--filled");
      const shouldFill = idx < score;
      seg.classList.toggle("meter-segment--filled", shouldFill);

      seg.classList.remove("meter-segment--just-filled");
      if (animateLatest && shouldFill && !wasFilled) {
        void seg.offsetWidth;
        seg.classList.add("meter-segment--just-filled");
        setTimeout(() => seg.classList.remove("meter-segment--just-filled"), 450);
      }
    });
  }

  function updateRopePosition(scoringTeam = null) {
    let offsetPct = 0;

    if (state.winner === "blue") {
      offsetPct = 24;
    } else if (state.winner === "red") {
      offsetPct = -24;
    } else {
      const diff = state.scores.blue - state.scores.red;
      offsetPct = Math.max(-20, Math.min(20, diff * 2.2));
    }

    dom.tugMovableGroup.style.transform = `translateX(${offsetPct}%)`;

    if (scoringTeam && dom.tugStudentsImg) {
      const cls =
        scoringTeam === "blue" ? "heave-pull-blue" : "heave-pull-red";
      dom.tugStudentsImg.classList.remove("heave-pull-blue", "heave-pull-red");
      void dom.tugStudentsImg.getBoundingClientRect();
      dom.tugStudentsImg.classList.add(cls);
      setTimeout(() => dom.tugStudentsImg.classList.remove(cls), 620);
    }
  }

  /* ---------- עדכון חיווי תור נוכחי ---------- */
  function updateTurnUI() {
    const isBlue = state.currentTurn === "blue";
    const teamName = TEAM_META[state.currentTurn].name;

    dom.panelBlue.classList.toggle("team-panel--active", isBlue);
    dom.panelRed.classList.toggle("team-panel--active", !isBlue);

    dom.turnPill.classList.toggle("turn-pill--blue", isBlue);
    dom.turnPill.classList.toggle("turn-pill--red", !isBlue);
    dom.turnTeamName.textContent = teamName;

    dom.difficultyTurnBadge.textContent = `תור ${teamName}`;
    dom.difficultyTurnBadge.className = `turn-chip ${
      isBlue ? "turn-chip--blue" : "turn-chip--red"
    }`;

    if (state.activeRound && !state.activeRound.answered) {
      dom.questionTeamBadge.textContent = `תור ${teamName}`;
      dom.questionTeamBadge.className = `turn-chip ${
        isBlue ? "turn-chip--blue" : "turn-chip--red"
      }`;
    }
  }

  function updateRemainingBadges() {
    const totalEasy = (window.QUESTIONS_DATA.easy || []).length;
    const totalMedium = (window.QUESTIONS_DATA.medium || []).length;
    const remEasy = state.decks.easy.length || totalEasy;
    const remMedium = state.decks.medium.length || totalMedium;

    dom.remainingEasy.textContent =
      state.decks.easy.length > 0
        ? `${remEasy} שאלות חדשות`
        : `סבב חזרה (${totalEasy} שאלות)`;
    dom.remainingMedium.textContent =
      state.decks.medium.length > 0
        ? `${remMedium} שאלות חדשות`
        : `סבב חזרה (${totalMedium} שאלות)`;
  }

  /* ---------- מעבר בין תצוגת בחירת רמה לתצוגת שאלה ---------- */
  function showDifficultyView() {
    state.activeRound = null;
    dom.questionView.classList.add("hidden");
    dom.difficultyView.classList.remove("hidden");
    updateTurnUI();
    updateRemainingBadges();
  }

  function startRound(difficulty) {
    if (state.winner) return;
    window.SoundEffects.playSoftPop();

    const question = drawQuestion(difficulty);
    if (!question) return;

    const points = difficulty === "medium" ? 2 : 1;
    const indexedOptions = question.options.map((text, idx) => ({
      text,
      isCorrect: idx === question.correctIndex
    }));

    state.activeRound = {
      difficulty,
      points,
      question,
      shuffledOptions: shuffle(indexedOptions),
      answered: false,
      highlightsVisible: false
    };

    renderQuestionView();
  }

  function renderQuestionView() {
    const round = state.activeRound;
    if (!round) return;

    const isBlue = state.currentTurn === "blue";
    const isMedium = round.difficulty === "medium";

    dom.difficultyView.classList.add("hidden");
    dom.questionView.classList.remove("hidden");

    // תגיות עליונות
    dom.questionLevelBadge.textContent = isMedium
      ? "שאלה בינונית · 2 נקודות"
      : "שאלה קלה · 1 נקודה";
    dom.questionLevelBadge.className = `difficulty-badge ${
      isMedium ? "difficulty-badge--medium" : "difficulty-badge--easy"
    }`;

    dom.questionTeamBadge.textContent = `תור ${TEAM_META[state.currentTurn].name}`;
    dom.questionTeamBadge.className = `turn-chip ${
      isBlue ? "turn-chip--blue" : "turn-chip--red"
    }`;

    dom.btnBackToLevels.classList.remove("hidden");

    // קטע שאלת הבגרות (אם קיים בשאלה)
    if (round.question.passage) {
      dom.passageWrap.classList.remove("hidden");
      dom.passageLabel.textContent = round.question.examTag
        ? `קטע שאלת הבגרות · ${round.question.examTag}`
        : "קטע שאלת הבגרות:";
      renderPassageText(round.question.passage, null);
    } else {
      dom.passageWrap.classList.add("hidden");
    }

    dom.annotationLegend.classList.add("hidden");
    dom.questionPrompt.textContent = round.question.question;

    // 4 אפשרויות בחירה
    dom.optionsGrid.innerHTML = "";
    round.shuffledOptions.forEach((opt, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn";
      btn.dataset.index = String(idx);

      const letterSpan = document.createElement("span");
      letterSpan.className = "option-letter";
      letterSpan.textContent = HEBREW_LETTERS[idx] || String(idx + 1);

      const textSpan = document.createElement("span");
      textSpan.className = "option-text";
      textSpan.textContent = opt.text;

      btn.appendChild(letterSpan);
      btn.appendChild(textSpan);
      btn.addEventListener("click", () => handleOptionSelect(idx));

      dom.optionsGrid.appendChild(btn);
    });

    // איפוס פס משוב
    dom.feedbackBar.classList.add("hidden");
    dom.feedbackBar.classList.remove("feedback-bar--correct", "feedback-bar--wrong");
    dom.btnToggleHighlights.classList.add("hidden");
    dom.btnToggleHighlights.setAttribute("aria-pressed", "false");
    dom.highlightBtnText.textContent = "הצג סימון חזותי בשאלה";
    dom.btnNextTurn.textContent = "לתור הבא ←";
  }

  /* ---------- סימון חזותי בטוח על גבי קטע השאלה ---------- */
  function renderPassageText(passage, annotations) {
    dom.passageText.innerHTML = "";

    if (!annotations) {
      dom.passageText.textContent = passage;
      return;
    }

    const specs = [
      { key: "marker1", className: "hl-marker1" },
      { key: "marker2", className: "hl-marker2" },
      { key: "circle", className: "hl-circle" },
      { key: "underline", className: "hl-underline" }
    ];

    const ranges = [];
    specs.forEach(({ key, className }) => {
      const phrase = annotations[key];
      if (!phrase) return;
      const start = passage.indexOf(phrase);
      if (start !== -1) {
        ranges.push({
          start,
          end: start + phrase.length,
          className
        });
      }
    });

    ranges.sort((a, b) => a.start - b.start);

    let cursor = 0;
    ranges.forEach((range) => {
      if (range.start < cursor) return; // מניעת חפיפה
      if (range.start > cursor) {
        dom.passageText.appendChild(
          document.createTextNode(passage.slice(cursor, range.start))
        );
      }
      const span = document.createElement("span");
      span.className = range.className;
      span.textContent = passage.slice(range.start, range.end);
      dom.passageText.appendChild(span);
      cursor = range.end;
    });

    if (cursor < passage.length) {
      dom.passageText.appendChild(document.createTextNode(passage.slice(cursor)));
    }
  }

  function toggleVisualHighlights() {
    const round = state.activeRound;
    if (!round || !round.question.passage || !round.question.annotations) return;

    round.highlightsVisible = !round.highlightsVisible;
    window.SoundEffects.playSoftPop();

    if (round.highlightsVisible) {
      const ann = round.question.annotations;
      renderPassageText(round.question.passage, ann);

      dom.legendMarker1.classList.toggle("hidden", !ann.marker1);
      dom.legendMarker2.classList.toggle("hidden", !ann.marker2);
      dom.legendCircle.classList.toggle("hidden", !ann.circle);
      dom.legendUnderline.classList.toggle("hidden", !ann.underline);
      dom.annotationLegend.classList.remove("hidden");

      dom.btnToggleHighlights.setAttribute("aria-pressed", "true");
      dom.highlightBtnText.textContent = "הסתר סימון חזותי";
    } else {
      renderPassageText(round.question.passage, null);
      dom.annotationLegend.classList.add("hidden");
      dom.btnToggleHighlights.setAttribute("aria-pressed", "false");
      dom.highlightBtnText.textContent = "הצג סימון חזותי בשאלה";
    }
  }

  /* ---------- טיפול בבחירת תשובה ---------- */
  function handleOptionSelect(selectedIndex) {
    const round = state.activeRound;
    if (!round || round.answered) return;

    round.answered = true;
    dom.btnBackToLevels.classList.add("hidden");

    const chosen = round.shuffledOptions[selectedIndex];
    const buttons = dom.optionsGrid.querySelectorAll(".option-btn");

    buttons.forEach((btn, idx) => {
      btn.disabled = true;
      const opt = round.shuffledOptions[idx];
      if (opt.isCorrect) {
        btn.classList.add("option-btn--correct");
      } else if (idx === selectedIndex && !opt.isCorrect) {
        btn.classList.add("option-btn--wrong");
      } else {
        btn.classList.add("option-btn--dimmed");
      }
    });

    const team = state.currentTurn;
    const teamName = TEAM_META[team].name;

    if (chosen.isCorrect) {
      const points = round.points;
      state.scores[team] = Math.min(WIN_SCORE, state.scores[team] + points);

      const didWin = state.scores[team] >= WIN_SCORE;
      if (didWin) {
        state.winner = team;
      }

      updateScoreUI(team);

      dom.feedbackBar.classList.add("feedback-bar--correct");
      const ptsText = points === 1 ? "נקודה אחת" : `${points} נקודות`;
      dom.feedbackMessage.textContent = didWin
        ? `🎉 כל הכבוד! ${teamName} הגיעה ל-10 נקודות וניצחה במשחק!`
        : `✓ תשובה נכונה! +${ptsText} ל${teamName}!`;

      if (didWin) {
        window.SoundEffects.playVictory();
        dom.btnNextTurn.textContent = "למסך הניצחון 🏆";
        clearTimeout(state.victoryTimerId);
        state.victoryTimerId = setTimeout(openVictoryModal, 1250);
      } else {
        window.SoundEffects.playTugPull(points);
      }
    } else {
      window.SoundEffects.playWrong();
      dom.feedbackBar.classList.add("feedback-bar--wrong");
      dom.feedbackMessage.textContent =
        "לא נורא, לומדים מהטעות! התשובה הנכונה מסומנת בירוק.";
    }

    // הצגת כפתור הסימון החזותי אם יש לשאלה סימונים מוגדרים
    if (round.question.passage && round.question.annotations) {
      dom.btnToggleHighlights.classList.remove("hidden");
    }

    dom.feedbackBar.classList.remove("hidden");
  }

  function handleNextTurn() {
    if (state.winner) {
      openVictoryModal();
      return;
    }
    window.SoundEffects.playSoftPop();
    state.currentTurn = state.currentTurn === "blue" ? "red" : "blue";
    showDifficultyView();
  }

  function handleSwitchTurnManual() {
    if (state.winner) return;
    window.SoundEffects.playSoftPop();
    state.currentTurn = state.currentTurn === "blue" ? "red" : "blue";
    updateTurnUI();
  }

  function handleBackToLevels() {
    if (!state.activeRound || state.activeRound.answered) return;
    // מחזירים את השאלה לראש החבילה כדי שלא תתבזבז
    state.decks[state.activeRound.difficulty].unshift(state.activeRound.question);
    window.SoundEffects.playSoftPop();
    showDifficultyView();
  }

  /* ---------- מסך ניצחון וקונפטי רגוע ---------- */
  let confettiAnimId = null;

  function openVictoryModal() {
    if (!state.winner) return;

    const isBlue = state.winner === "blue";
    dom.victoryTitle.textContent = TEAM_META[state.winner].winTitle;
    dom.victoryTitle.className = `victory-title ${
      isBlue ? "victory-title--blue" : "victory-title--red"
    }`;

    dom.finalScoreBlue.textContent = String(state.scores.blue);
    dom.finalScoreRed.textContent = String(state.scores.red);

    dom.victoryModal.classList.remove("hidden");
    startConfetti();
  }

  function closeVictoryModal() {
    dom.victoryModal.classList.add("hidden");
    stopConfetti();
  }

  function startConfetti() {
    stopConfetti();
    const canvas = dom.confettiCanvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    resize();

    const colors = [
      "#2563EB",
      "#60A5FA",
      "#DC2626",
      "#F59E0B",
      "#10B981",
      "#8B5CF6",
      "#FEF08A"
    ];

    const pieces = Array.from({ length: 85 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height - canvas.height,
      w: 8 + Math.random() * 8,
      h: 5 + Math.random() * 6,
      color: colors[Math.floor(Math.random() * colors.length)],
      speedY: 1.8 + Math.random() * 2.4,
      speedX: (Math.random() - 0.5) * 1.4,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.08
    }));

    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach((p) => {
        p.y += p.speedY;
        p.x += p.speedX + Math.sin(p.angle) * 0.4;
        p.angle += p.spin;

        if (p.y > canvas.height + 20) {
          p.y = -16;
          p.x = Math.random() * canvas.width;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });

      confettiAnimId = requestAnimationFrame(draw);
    }

    draw();
  }

  function stopConfetti() {
    if (confettiAnimId !== null) {
      cancelAnimationFrame(confettiAnimId);
      confettiAnimId = null;
    }
    const ctx = dom.confettiCanvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, dom.confettiCanvas.width, dom.confettiCanvas.height);
    }
  }

  /* ---------- איפוס משחק חדש ---------- */
  function resetGame() {
    clearTimeout(state.victoryTimerId);
    closeVictoryModal();

    state.scores.blue = 0;
    state.scores.red = 0;
    state.currentTurn = "blue";
    state.winner = null;
    state.activeRound = null;
    state.lastQuestionId = { easy: null, medium: null };

    refillDeck("easy");
    refillDeck("medium");

    updateScoreUI(null);
    showDifficultyView();
  }

  /* ---------- השתקת צליל ---------- */
  function handleToggleMute() {
    const isMuted = window.SoundEffects.toggleMute();
    dom.btnMute.setAttribute("aria-pressed", String(isMuted));
    dom.btnMute.classList.toggle("control-btn--muted", isMuted);
    dom.muteIcon.textContent = isMuted ? "🔇" : "🔊";
    dom.muteLabel.textContent = isMuted ? "מושתק" : "צליל פעיל";
  }

  /* ---------- חיבור אירועים ואתחול ---------- */
  function bindEvents() {
    dom.btnChooseEasy.addEventListener("click", () => startRound("easy"));
    dom.btnChooseMedium.addEventListener("click", () => startRound("medium"));
    dom.btnBackToLevels.addEventListener("click", handleBackToLevels);
    dom.btnToggleHighlights.addEventListener("click", toggleVisualHighlights);
    dom.btnNextTurn.addEventListener("click", handleNextTurn);

    dom.btnSwitchTurn.addEventListener("click", handleSwitchTurnManual);
    dom.btnResetGame.addEventListener("click", () => {
      window.SoundEffects.playSoftPop();
      resetGame();
    });
    dom.btnMute.addEventListener("click", handleToggleMute);

    dom.btnVictoryNewGame.addEventListener("click", () => {
      window.SoundEffects.playSoftPop();
      resetGame();
    });
    dom.btnVictoryInspect.addEventListener("click", closeVictoryModal);

    // קיצור מקשים 1–4 לבחירת תשובה על הלוח (נוח למורה)
    document.addEventListener("keydown", (event) => {
      if (!state.activeRound || state.activeRound.answered) return;
      if (["1", "2", "3", "4"].includes(event.key)) {
        const idx = Number(event.key) - 1;
        handleOptionSelect(idx);
      }
    });
  }

  function init() {
    initScoreMeters();
    bindEvents();
    resetGame();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
