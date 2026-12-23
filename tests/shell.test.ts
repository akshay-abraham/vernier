import { describe, expect, it } from 'vitest';
import { MOBILE_NAV_LINKS, NAV_LINKS, isNavActive } from '@/data/navigation';
import { sampleNeedleField, type FieldNode, type Shockwave } from '@/lib/field';
import { getFoley } from '@/lib/foley';

describe('Vernier shell navigation & choreography', () => {
  it('matches active routes cleanly including nested slugs', () => {
    expect(isNavActive('/', '/')).toBe(true);
    expect(isNavActive('/projects', '/')).toBe(false);
    expect(isNavActive('/projects', '/projects')).toBe(true);
    expect(isNavActive('/projects/lyra', '/projects')).toBe(true);
    expect(isNavActive('/watch/', '/watch')).toBe(true);
  });

  it('orders mobile fan-out icons with strictly decreasing stagger delays', () => {
    expect(NAV_LINKS.length).toBe(6);
    expect(MOBILE_NAV_LINKS.length).toBe(5);
    const delays = MOBILE_NAV_LINKS.map((l) => l.mobileDelayMs ?? 0);
    for (let i = 1; i < delays.length; i++) {
      expect(delays[i]).toBeLessThan(delays[i - 1]);
    }
  });
});

describe('Unified orchestrated field physics', () => {
  it('bows compass needles toward nearby Resonance Nodes and shockwaves', () => {
    const node: FieldNode = {
      x: 160,
      y: 100,
      vx: 0.4,
      vy: 0,
      charge: 1,
      radius: 2,
      phase: 0,
    };
    const neutral = sampleNeedleField(
      100,
      100,
      0,
      [],
      { x: -999, y: -999, active: false },
      []
    );
    const influenced = sampleNeedleField(
      100,
      100,
      0,
      [node],
      { x: -999, y: -999, active: false },
      []
    );
    expect(influenced.intensity).toBeGreaterThan(neutral.intensity);
    expect(influenced.dominantCharge).toBe(1);

    const pulse: Shockwave = {
      x: 50,
      y: 100,
      radius: 50,
      alpha: 0.8,
      strength: 1,
    };
    const pulsed = sampleNeedleField(
      100,
      100,
      0,
      [],
      { x: -999, y: -999, active: false },
      [pulse]
    );
    expect(pulsed.intensity).toBeGreaterThan(0.5);
  });
});

describe('Physically modeled foley engine SSR safety', () => {
  it('initializes enabled by default and executes safely without AudioContext', () => {
    const foley = getFoley();
    expect(foley.isEnabled()).toBe(true);
    expect(() => foley.detent()).not.toThrow();
    expect(() => foley.paperSweep()).not.toThrow();
    expect(() => foley.harmonic(2)).not.toThrow();
  });
});
