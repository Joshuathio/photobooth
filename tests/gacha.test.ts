import { describe, expect, it } from 'vitest';
import { FRAMES, FRAME_SETS, frameById, isFrameId, odds, roll } from '../src/booth/gacha';

/** Small seeded PRNG so the distribution test is deterministic. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('frames', () => {
  it('offers the two LC5LC frames first, then the five Dearly frames', () => {
    expect(FRAMES.map((f) => f.id)).toEqual(['b1', 'b2', 'a1', 'a2', 'a3', 'a4', 'a5']);
    expect(FRAMES.map((f) => f.name)).toEqual(['LC5LC 1', 'LC5LC 2', 'Frame 1', 'Frame 2', 'Frame 3', 'Frame 4', 'Frame 5']);
  });

  it('groups the frames into themes, every frame in exactly one', () => {
    expect(FRAME_SETS.map((s) => s.id)).toEqual(['lc5lc', 'dearly']);
    expect(FRAMES.filter((f) => f.set === 'lc5lc').map((f) => f.id)).toEqual(['b1', 'b2']);
    expect(FRAMES.filter((f) => f.set === 'dearly').map((f) => f.id)).toEqual(['a1', 'a2', 'a3', 'a4', 'a5']);
  });

  it('uses the designer artwork for every frame', () => {
    FRAMES.slice(2).forEach((f, i) => {
      expect(f.art?.sheet).toBe(`/frames/minimal/minimal-${i + 1}.png`);
      expect(f.art?.thumb).toBe(`/frames/minimal/minimal-${i + 1}-thumb.jpg`);
    });
    [1, 2].forEach((n) => {
      expect(frameById(`b${n}`).art).toEqual({ sheet: `/frames/lc5lc/lc5lc-${n}.png`, thumb: `/frames/lc5lc/lc5lc-${n}-thumb.jpg` });
    });
  });

  it('recognises frame ids and falls back to the first frame for unknown ones', () => {
    expect(isFrameId('a3')).toBe(true);
    expect(isFrameId('b1')).toBe(true);
    expect(isFrameId('b2')).toBe(true);
    expect(isFrameId('b3')).toBe(false);
    expect(isFrameId('ai4')).toBe(false);
    expect(isFrameId(undefined)).toBe(false);
    expect(frameById('a5').name).toBe('Frame 5');
    expect(frameById('nope').id).toBe('b1');
  });
});

describe('weighted pick (kept for a future random frame)', () => {
  it('maps the random number onto the weights', () => {
    expect(roll(FRAMES, 0).id).toBe('b1');
    expect(roll(FRAMES, 0.14).id).toBe('b1');
    expect(roll(FRAMES, 0.15).id).toBe('b2');
    expect(roll(FRAMES, 0.5).id).toBe('a2');
    expect(roll(FRAMES, 0.9999).id).toBe('a5');
  });

  it('gives every frame the same odds', () => {
    for (const p of odds(FRAMES)) expect(p).toBeCloseTo(100 / FRAMES.length);
  });

  it('respects uneven weights', () => {
    const pool = [
      { id: 'common', weight: 60 },
      { id: 'rare', weight: 30 },
      { id: 'legendary', weight: 10 },
    ];
    expect(odds(pool)).toEqual([60, 30, 10]);
    expect(roll(pool, 0.59).id).toBe('common');
    expect(roll(pool, 0.6).id).toBe('rare');
    expect(roll(pool, 0.95).id).toBe('legendary');
  });

  it('comes out an equal share each over many rolls', () => {
    const rand = mulberry32(42);
    const counts = new Map<string, number>();
    const n = 30_000;
    for (let i = 0; i < n; i++) {
      const id = roll(FRAMES, rand()).id;
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    for (const f of FRAMES) {
      const share = (counts.get(f.id) ?? 0) / n;
      expect(Math.abs(share - 1 / FRAMES.length)).toBeLessThan(0.02);
    }
  });

  it('rejects an empty pool', () => {
    expect(() => roll([], 0.5)).toThrow();
  });
});
