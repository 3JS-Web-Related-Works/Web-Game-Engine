// debug/FPS.js
export class FPS {
  constructor() {
    this.frames = 0;
    this.lastTime = performance.now();

    this.el = document.createElement('div');
    Object.assign(this.el.style, {
      position: 'fixed', top: '12px', left: '12px',
      color: '#fff', fontFamily: 'monospace', fontSize: '14px',
      background: 'rgba(0,0,0,0.45)', padding: '4px 10px',
      borderRadius: '6px', pointerEvents: 'none', zIndex: 999,
    });
    document.body.appendChild(this.el);
  }

  update() {
    const frameStart = performance.now();

    this.frames++;
    const delta = frameStart - this.lastTime;

    if (delta >= 500) {
      const fps     = Math.round((this.frames / delta) * 1000);
      const latency = (delta / this.frames).toFixed(1);
      this.el.textContent = `FPS: ${fps}  |  ${latency} ms`;
      this.frames   = 0;
      this.lastTime = frameStart;
    }
  }

  dispose() {
    this.el.remove();
  }
}