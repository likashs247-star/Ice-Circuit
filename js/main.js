/**
 * Ice Circuit — Application Entry Point
 */
(function () {
  const { Game, InputHandler, Config } = window.IceCircuit;

  const canvas = document.getElementById("game-canvas");
  const hudStatus = document.getElementById("hud-status");
  const hudLap = document.getElementById("hud-lap");
  const hudSpeed = document.getElementById("hud-speed");

  const overlayMenu = document.getElementById("overlay-menu");
  const overlayPause = document.getElementById("overlay-pause");
  const overlayComplete = document.getElementById("overlay-complete");
  const overlayTimeout = document.getElementById("overlay-timeout");

  const btnStart = document.getElementById("btn-start");
  const btnStartL2 = document.getElementById("btn-start-l2");
  const btnResume = document.getElementById("btn-resume");
  const btnMenu = document.getElementById("btn-menu");
  const btnReplay = document.getElementById("btn-replay");
  const btnNextLevel = document.getElementById("btn-next-level");
  const btnCompleteMenu = document.getElementById("btn-complete-menu");
  const btnRetry = document.getElementById("btn-retry");
  const btnTimeoutMenu = document.getElementById("btn-timeout-menu");
  const btnReset = document.getElementById("btn-reset");
  const btnPause = document.getElementById("btn-pause");
  const btnBrake = document.getElementById("btn-brake");
  const btnBoost = document.getElementById("btn-boost");

  const winEyebrow = document.getElementById("win-eyebrow");
  const winSubtitle = document.getElementById("win-subtitle");
  const winLaps = document.getElementById("win-laps");
  const winSpeed = document.getElementById("win-speed");
  const winDrifts = document.getElementById("win-drifts");
  const winHits = document.getElementById("win-hits");

  function formatTime(seconds) {
    const clamped = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function syncUI(snapshot) {
    const {
      state,
      level,
      levelName,
      hasNextLevel,
      noTimer,
      timeRemaining,
      lap,
      targetLaps,
      speedKmh,
      topSpeedKmh,
      driftCount,
      obstacleHits
    } = snapshot;

    hudStatus.textContent = state;
    hudLap.textContent = `${lap}/${targetLaps}`;
    hudSpeed.textContent = `${speedKmh} km/h`;

    if (state === Config.STATES.COMPLETE) {
      winEyebrow.textContent = `LEVEL ${level} COMPLETE`;
      winSubtitle.textContent = noTimer
        ? `You crossed the finish line and completed ${levelName}!`
        : `You beat the clock with ${formatTime(timeRemaining)} remaining on ${levelName}!`;
      winLaps.textContent = `${targetLaps}/${targetLaps}`;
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
    onReset: () => {
      if (game.state === Config.STATES.PLAYING) {
        game.resetCar(false);
      }
    },
    onTogglePause: () => game.togglePause()
  });

  game.setInput(input);

  btnStart.addEventListener("click", () => game.startGame(1));
  btnStartL2.addEventListener("click", () => game.startGame(2));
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
