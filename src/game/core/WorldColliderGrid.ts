export interface SolidBox {
  cx: number;
  cz: number;
  hx: number;
  hz: number;
  minY: number;
  maxY: number;
  kind: 'building' | 'vehicle' | 'prop' | 'landmark';
}

export interface ResolveResult {
  x: number;
  z: number;
  hit: boolean;
  kind: SolidBox['kind'] | null;
}

/**
 * Fast O(1) spatial-hash AABB collider grid for the entire Coimbatore–Chennai–Ooty Open World.
 * Zero allocations during per-frame queries so driving & walking stay silky-smooth at 60 FPS!
 */
export class WorldColliderGrid {
  private readonly cellSize: number;
  private readonly cells = new Map<number, SolidBox[]>();

  constructor(cellSize = 32) {
    this.cellSize = cellSize;
  }

  private hash(gx: number, gz: number): number {
    return ((gx + 2048) << 12) ^ (gz + 2048);
  }

  public addBox(
    cx: number,
    cz: number,
    hx: number,
    hz: number,
    minY = 0,
    maxY = 30,
    kind: SolidBox['kind'] = 'building',
  ): void {
    const box: SolidBox = { cx, cz, hx, hz, minY, maxY, kind };
    const x0 = Math.floor((cx - hx) / this.cellSize);
    const x1 = Math.floor((cx + hx) / this.cellSize);
    const z0 = Math.floor((cz - hz) / this.cellSize);
    const z1 = Math.floor((cz + hz) / this.cellSize);
    for (let gx = x0; gx <= x1; gx++) {
      for (let gz = z0; gz <= z1; gz++) {
        const key = this.hash(gx, gz);
        let list = this.cells.get(key);
        if (!list) {
          list = [];
          this.cells.set(key, list);
        }
        list.push(box);
      }
    }
  }

  public resolve(
    x: number,
    z: number,
    y: number,
    radius: number,
    isOnFoot = false,
  ): ResolveResult {
    let outX = x;
    let outZ = z;
    let hit = false;
    let hitKind: SolidBox['kind'] | null = null;

    const x0 = Math.floor((outX - radius) / this.cellSize);
    const x1 = Math.floor((outX + radius) / this.cellSize);
    const z0 = Math.floor((outZ - radius) / this.cellSize);
    const z1 = Math.floor((outZ + radius) / this.cellSize);

    // 2 quick passes smoothly slide along corners without getting trapped inside intersecting AABBs
    for (let pass = 0; pass < 2; pass++) {
      for (let gx = x0; gx <= x1; gx++) {
        for (let gz = z0; gz <= z1; gz++) {
          const list = this.cells.get(this.hash(gx, gz));
          if (!list) continue;
          for (let i = 0; i < list.length; i++) {
            const b = list[i];
            if (y < b.minY - 1.2 || y > b.maxY) continue;
            // Let on-foot hero get slightly closer to props/doorways
            const pad = isOnFoot && b.kind === 'prop' ? radius * 0.7 : radius;
            const dx = outX - b.cx;
            const dz = outZ - b.cz;
            const ox = b.hx + pad - Math.abs(dx);
            const oz = b.hz + pad - Math.abs(dz);
            if (ox > 0 && oz > 0) {
              hit = true;
              hitKind = b.kind;
              if (ox < oz) {
                outX += (dx >= 0 ? 1 : -1) * ox;
              } else {
                outZ += (dz >= 0 ? 1 : -1) * oz;
              }
            }
          }
        }
      }
    }

    return { x: outX, z: outZ, hit, kind: hitKind };
  }
}
