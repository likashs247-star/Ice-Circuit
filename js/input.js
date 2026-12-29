/**
 * Ice Circuit — Keyboard Input Handler
 * Maps directional keys and action shortcuts to callbacks.
 */
window.IceCircuit = window.IceCircuit || {};

window.IceCircuit.InputHandler = class InputHandler {
  constructor(handlers) {
    this.handlers = handlers || {};
    this._onKeyDown = this._onKeyDown.bind(this);
  }

  attach() {
    window.addEventListener("keydown", this._onKeyDown);
  }

  detach() {
    window.removeEventListener("keydown", this._onKeyDown);
  }

  _onKeyDown(event) {
    const key = event.key.toLowerCase();

    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
      event.preventDefault();
    }

    switch (key) {
      case "arrowup":
      case "w":
        this.handlers.onMove?.(0, -1);
        break;
      case "arrowdown":
      case "s":
        this.handlers.onMove?.(0, 1);
        break;
      case "arrowleft":
      case "a":
        this.handlers.onMove?.(-1, 0);
        break;
      case "arrowright":
      case "d":
        this.handlers.onMove?.(1, 0);
        break;
      case "r":
        this.handlers.onReset?.();
        break;
      case "p":
      case "escape":
        this.handlers.onTogglePause?.();
        break;
      default:
        break;
    }
  }
};
