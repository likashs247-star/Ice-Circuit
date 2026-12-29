/**
 * Ice Circuit — Application Entry Point
 */
(function () {
  const { Game, InputHandler, Config } = window.IceCircuit;

  const canvas = document.getElementById("game-canvas");
  const hudLap = document.getElementById("hud-lap");
  const hudScore = document.getElementById("hud-score");
  const hudTimer = document.getElementById("hud-timer");
  const hudSpeed = document.getElementById("hud-speed");

  const overlayMenu = document.getElementById("overlay-menu");
  const overlayPause = document.getElementById("overlay-pause");
  const overlayComplete = document.getElementById("overlay-complete");
  const overlayTimeout = document.getElementById("overlay-timeout");

  const btnContinue = document.getElementById("btn-continue");
  const levelButtons = Array.from(document.querySelectorAll("[data-level]"));
  const btnResume = document.getElementById("btn-resume");
  const btnMenu = document.getElementById("btn-menu");
  const btnReplay = document.getElementById("btn-replay");
  const btnNextLevel = document.getElementById("btn-next-level");
  const btnCompleteMenu = document.getElementById("btn-complete-menu");
  const btnRetry = document.getElementById("btn-retry");
  const btnTimeoutMenu = document.getElementById("btn-timeout-menu");
  const btnTcs = document.getElementById("btn-tcs");
  const btnReset = document.getElementById("btn-reset");
  const btnPause = document.getElementById("btn-pause");
  const btnBrake = document.getElementById("btn-brake");
  const btnBoost = document.getElementById("btn-boost");

  const winEyebrow = document.getElementById("win-eyebrow");
  const winTitle = document.getElementById("win-title");
  const winSubtitle = document.getElementById("win-subtitle");
  const winScore = document.getElementById("win-score");
  const winSpeed = document.getElementById("win-speed");
  const winDrifts = document.getElementById("win-drifts");
  const winHits = document.getElementById("win-hits");

  function formatTime(seconds) {
    const clamped = Math.max(0, Math.floor(seconds));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function syncUI(snapshot) {
    const {
      state,
      level,
      levelName,
      isChampionship,
      hasNextLevel,
      savedProgress,
      noTimer,
      timeRemaining,
      raceTime,
      score,
      tcsEnabled,
      lap,
      targetLaps,
      speedKmh,
      topSpeedKmh,
      driftCount,
      obstacleHits
    } = snapshot;

    hudLap.textContent = `${lap}/${targetLaps}`;
    hudScore.textContent = score.toLocaleString();
    hudTimer.textContent = noTimer ? formatTime(raceTime) : formatTime(Math.ceil(timeRemaining));
    hudSpeed.textContent = `${speedKmh} km/h`;

    btnTcs.textContent = tcsEnabled ? "TCS: ON" : "TCS: OFF";
    btnTcs.classList.toggle("is-on", tcsEnabled);
    btnTcs.classList.toggle("is-off", !tcsEnabled);

    if (savedProgress) {
      const cpNum = savedProgress.checkpointNumber || savedProgress.nextCheckpoint || 1;
      btnContinue.textContent = `Continue L${savedProgress.levelId} · CP ${cpNum}`;
      btnContinue.classList.remove("hidden");
    } else {
      btnContinue.classList.add("hidden");
    }

    if (state === Config.STATES.COMPLETE) {
      winEyebrow.textContent = isChampionship
        ? "FINAL CHAMPIONSHIP COMPLETE"
        : `LEVEL ${level} COMPLETE`;
      winTitle.textContent = isChampionship ? "CHAMPION!" : "YOU WIN!";
      winSubtitle.textContent = noTimer
        ? `You crossed the finish line and completed ${levelName}!`
        : isChampionship
          ? `You conquered the Final Championship with ${formatTime(Math.ceil(timeRemaining))} left!`
          : `You beat the clock with ${formatTime(Math.ceil(timeRemaining))} remaining on ${levelName}!`;
      winScore.textContent = score.toLocaleString();
      winSpeed.textContent = `${topSpeedKmh} km/h`;
      winDrifts.textContent = String(driftCount);
      winHits.textContent = String(obstacleHits);
      btnNextLevel.classList.toggle("hidden", !hasNextLevel);
    }

    const isMenu = state === Config.STATES.MENU;
    const isPlaying = state === Config.STATES.PLAYING;
    const isPaused = state === Config.STATES.PAUSED;
    const isComplete = state === Config.STATES.COMPLETE;
    const isTimeout = state === Config.STATES.TIMEOUT;

    overlayMenu.classList.toggle("hidden", !isMenu);
    overlayPause.classList.toggle("hidden", !isPaused);
    overlayComplete.classList.toggle("hidden", !isComplete);
    overlayTimeout.classList.toggle("hidden", !isTimeout);

    btnReset.disabled = isMenu || isComplete || isTimeout;
    btnPause.disabled = isMenu || isComplete || isTimeout;
    btnBrake.disabled = !isPlaying;
    btnBoost.disabled = !isPlaying;
    btnPause.textContent = isPaused ? "Resume" : "Pause";
  }

  function bindHoldButton(button, controlName, input) {
    const press = (event) => {
      if (button.disabled) return;
      event.preventDefault();
      input.setControl(controlName, true);
      button.classList.add("is-active");
    };
    const release = () => {
      input.setControl(controlName, false);
      button.classList.remove("is-active");
    };

    button.addEventListener("pointerdown", press);
    button.addEventListener("pointerup", release);
    button.addEventListener("pointerleave", release);
    button.addEventListener("pointercancel", release);
  }

  const game = new Game(canvas, syncUI);

  const input = new InputHandler({
    onToggleTCS: () => game.toggleTCS(),
    onReset: () => {
      if (game.state === Config.STATES.PLAYING) {
        game.resetCar(false);
      }
    },
    onTogglePause: () => game.togglePause()
  });

  game.setInput(input);

  btnContinue.addEventListener("click", () => game.resumeSavedProgress());
  for (const btn of levelButtons) {
    btn.addEventListener("click", () => {
      const levelId = Number(btn.getAttribute("data-level")) || 1;
      game.startGame(levelId);
    });
  }

  btnTcs.addEventListener("click", () => game.toggleTCS());
  btnResume.addEventListener("click", () => game.togglePause());
  btnMenu.addEventListener("click", () => game.returnToMenu());
  btnReplay.addEventListener("click", () => game.startGame(game.levelId));
  btnNextLevel.addEventListener("click", () => game.nextLevel());
  btnCompleteMenu.addEventListener("click", () => game.returnToMenu());
  btnRetry.addEventListener("click", () => game.startGame(game.levelId));
  btnTimeoutMenu.addEventListener("click", () => game.returnToMenu());
  btnReset.addEventListener("click", () => game.resetCar(false));
  btnPause.addEventListener("click", () => game.togglePause());

  bindHoldButton(btnBrake, "brake", input);
  bindHoldButton(btnBoost, "boost", input);

  input.attach();

  // Keep canvas crisp whenever the viewport or container resizes
  if (typeof ResizeObserver !== "undefined" && canvas.parentElement) {
    const observer = new ResizeObserver(() => game.resize());
    observer.observe(canvas.parentElement);
  }
  window.addEventListener("resize", () => game.resize());

  game.startLoop();

  // Expose game instance for debugging during development
  window.IceCircuit.instance = game;
})();
