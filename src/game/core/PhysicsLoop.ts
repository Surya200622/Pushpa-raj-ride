import type RAPIER from '@dimforge/rapier3d-compat';

/**
 * Fixed-timestep physics accumulator independent of render FPS (30/60/90/120 Hz).
 * Caps frame delta so tab switches or stalls never launch vehicles through terrain.
 */
export class PhysicsLoop {
  public readonly world: RAPIER.World;
  public readonly fixedStep: number;
  public readonly maxSubSteps: number;
  private accumulator = 0;

  constructor(world: RAPIER.World, fixedStep = 1 / 60, maxSubSteps = 4) {
    this.world = world;
    this.fixedStep = fixedStep;
    this.maxSubSteps = maxSubSteps;
  }

  public update(frameDelta: number, beforeStep?: (dt: number) => void): number {
    const safeDelta = Math.min(Math.max(frameDelta, 0), 0.08);
    this.accumulator += safeDelta;

    let steps = 0;
    while (this.accumulator >= this.fixedStep && steps < this.maxSubSteps) {
      beforeStep?.(this.fixedStep);
      this.world.timestep = this.fixedStep;
      this.world.step();
      this.accumulator -= this.fixedStep;
      steps++;
    }

    if (steps === this.maxSubSteps) {
      this.accumulator = Math.min(this.accumulator, this.fixedStep);
    }

    return this.accumulator / this.fixedStep;
  }

  public reset(): void {
    this.accumulator = 0;
  }
}
