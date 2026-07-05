/**
 * Subsystem.js — base class (UE equivalent: UEngineSubsystem)
 *
 * A subsystem is a modular engine service with a managed lifecycle.
 * The Engine creates them, initialises them in registration order,
 * ticks them every frame, and shuts them down in reverse order.
 *
 * Override what you need:
 *   async init()        — setup (renderer exists for subsystems registered after it)
 *   tick(dt)            — per-frame logic, before render
 *   postRender()        — per-frame, after the main scene render (overlays)
 *   shutdown()          — cleanup
 */

export class Subsystem {
  /**
   * @param {import('./Engine.js').Engine} engine
   */
  constructor(engine) {
    this.engine = engine
  }

  async init()  {}
  tick(dt)      {}
  postRender()  {}
  shutdown()    {}
}
