/**
 * Ice Circuit — Keyboard & Pedal Input Handler
 * Tracks continuous held state for smooth driving, acceleration/boost, and braking.
 */
window.IceCircuit = window.IceCircuit || {};

window.IceCircuit.InputHandler = class InputHandler {
  constructor(handlers) {
    this.handlers = handlers || {};
    this.controls = {
      up: false,
      down: false,
      left: false,
      right: false,
      boost: false,
      brake: false
    };

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onBlur = this._onBlur.bind(this);
  }

  attach() {
    window.addEventListener("keydown", this._onKeyDown);
    window.addEventListener("keyup", this._onKeyUp);
    window.addEventListener("blur", this._onBlur);
  }

  detach() {
    window.removeEventListener("keydown", this._onKeyDown);
    window.removeEventListener("keyup", this._onKeyUp);
    window.removeEventListener("blur", this._onBlur);
  }

  getControls() {
    return this.controls;
  }

  setControl(name, value) {
    if (name in this.controls) {
      this.controls[name] = !!value;
    }
  }

  clearControls() {
    this.controls.up = false;
    this.controls.down = false;
    this.controls.left = false;
    this.controls.right = false;
    this.controls.boost = false;
    this.controls.brake = false;
  }

  _onKeyDown(event) {
    const key = event.key.toLowerCase();

    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
      event.preventDefault();
    }

    switch (key) {
      case "arrowup":
      case "w":
        this.controls.up = true;
        break;
      case "arrowdown":
      case "s":
        this.controls.down = true;
        break;
      case "arrowleft":
      case "a":
        this.controls.left = true;
        break;
      case "arrowright":
      case "d":
        this.controls.right = true;
        break;
      case "shift":
        this.controls.boost = true;
        break;
      case " ":
        this.controls.brake = true;
        break;
      case "t":
        if (!event.repeat) this.handlers.onToggleTCS?.();
        break;
      case "r":
        if (!event.repeat) this.handlers.onReset?.();
        break;
      case "p":
      case "escape":
        if (!event.repeat) this.handlers.onTogglePause?.();
        break;
      default:
        break;
    }
  }

  _onKeyUp(event) {
    const key = event.key.toLowerCase();

    switch (key) {
      case "arrowup":
      case "w":
        this.controls.up = false;
        break;
      case "arrowdown":
      case "s":
        this.controls.down = false;
        break;
      case "arrowleft":
      case "a":
        this.controls.left = false;
        break;
      case "arrowright":
      case "d":
        this.controls.right = false;
        break;
      case "shift":
        this.controls.boost = false;
        break;
      case " ":
        this.controls.brake = false;
        break;
      default:
        break;
    }
  }

  _onBlur() {
    this.clearControls();
  }
};
