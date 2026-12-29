/**
 * Ice Circuit — Application Entry Point
 */
(function () {
  const { Game, InputHandler, Config } = window.IceCircuit;

  const canvas = document.getElementById("game-canvas");
  const hudStatus = document.getElementById("hud-status");
  const hudLevel = document.getElementById("hud-level");
  const hudSpeed = document.getElementById("hud-speed");

  const overlayMenu = document.getElementById("overlay-menu");
  const overlayPause = document.getElementById("overlay-pause");

  const btnStart = document.getElementById("btn-start");
  const btnResume = document.getElementById("btn-resume");
  const btnMenu = document.getElementById("btn-menu");
  const btnReset = document.getElementById("btn-reset");
  const btnPause = document.getElementById("btn-pause");

  function syncUI(snapshot) {
    const { state, level, speedKmh } = snapshot;

    hudStatus.textContent = state;
    hudLevel.textContent = String(level).padStart(2, "0");
    hudSpeed.textContent = `${speedKmh} km/h`;

    const isMenu = state === Config.STATES.MENU;
    const isPaused = state === Config.STATES.PAUSED;

    overlayMenu.classList.toggle("hidden", !isMenu);
    overlayPause.classList.toggle("hidden", !isPaused);

    btnReset.disabled = isMenu;
    btnPause.disabled = isMenu;
    btnPause.textContent = isPaused ? "Resume" : "Pause";
  }

  const game = new Game(canvas, syncUI);

  const input = new InputHandler({
    onReset: () => {
      if (game.state === Config.STATES.PLAYING) {
        game.resetCar();
      }
    },
    onTogglePause: () => game.togglePause()
  });

  game.setInput(input);

  btnStart.addEventListener("click", () => game.startGame());
  btnResume.addEventListener("click", () => game.togglePause());
  btnMenu.addEventListener("click", () => game.returnToMenu());
  btnReset.addEventListener("click", () => game.resetCar());
  btnPause.addEventListener("click", () => game.togglePause());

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
