/**
 * Handles keyboard input state and one-shot action callbacks.
 */
class InputHandler {
  constructor() {
    this.keys = new Set();
    this.listeners = {
      pause: null,
      restart: null,
    };

    this._onKeyDown = (e) => {
      const code = e.code;

      if (
        code === "ArrowUp" ||
        code === "ArrowDown" ||
        code === "ArrowLeft" ||
        code === "ArrowRight" ||
        code === "Space"
      ) {
        e.preventDefault();
      }

      if (!e.repeat) {
        if ((code === "KeyP" || code === "Escape") && this.listeners.pause) {
          this.listeners.pause();
        } else if (code === "KeyR" && this.listeners.restart) {
          this.listeners.restart();
        }
      }

      this.keys.add(code);
    };

    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    this._onBlur = () => {
      this.keys.clear();
    };
  }

  attach() {
    window.addEventListener("keydown", this._onKeyDown);
    window.addEventListener("keyup", this._onKeyUp);
    window.addEventListener("blur", this._onBlur);
    this._bindTouchControls();
  }

  _bindTouchControls() {
    const buttons = document.querySelectorAll(".touch-btn[data-key]");
    buttons.forEach((btn) => {
      const code = btn.getAttribute("data-key");
      const press = (e) => {
        e.preventDefault();
        this.keys.add(code);
        btn.classList.add("active");
      };
      const release = (e) => {
        e.preventDefault();
        this.keys.delete(code);
        btn.classList.remove("active");
      };

      btn.addEventListener("pointerdown", press);
      btn.addEventListener("pointerup", release);
      btn.addEventListener("pointercancel", release);
      btn.addEventListener("pointerleave", release);
    });
  }

  detach() {
    window.removeEventListener("keydown", this._onKeyDown);
    window.removeEventListener("keyup", this._onKeyUp);
    window.removeEventListener("blur", this._onBlur);
  }

  on(action, callback) {
    if (action in this.listeners) {
      this.listeners[action] = callback;
    }
  }

  /**
   * Returns a normalized 2D movement vector { x, y }.
   */
  getMovementVector() {
    let x = 0;
    let y = 0;

    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) x -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) x += 1;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) y -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) y += 1;

    const length = Math.hypot(x, y);
    if (length > 1) {
      x /= length;
      y /= length;
    }

    return { x, y };
  }

  isDrifting() {
    return this.keys.has("Space");
  }
}
