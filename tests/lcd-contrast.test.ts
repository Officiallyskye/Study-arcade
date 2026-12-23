import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  GBA_LCD_PRESETS,
  getGbaLcdPalette,
  normalizeGbaLcd,
} from '../src/lib/subject-note.ts';

type RGB = [number, number, number];
type RGBA = [number, number, number, number];

function parseHex(hex: string): RGB {
  const clean = hex.replace('#', '');
  assert.match(clean, /^[0-9a-fA-F]{6}$/, `Expected 6-digit hex color, got: ${hex}`);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function parseRgba(value: string): RGBA {
  const match = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
  assert.ok(match, `Expected rgb/rgba color, got: ${value}`);
  return [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
    match[4] === undefined ? 1 : Number(match[4]),
  ];
}

function blendOver(fg: RGBA, bg: RGB): RGB {
  const a = fg[3];
  return [
    fg[0] * a + bg[0] * (1 - a),
    fg[1] * a + bg[1] * (1 - a),
    fg[2] * a + bg[2] * (1 - a),
  ];
}

function luminance([r, g, b]: RGB): number {
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrastRatio(c1: RGB, c2: RGB): number {
  const l1 = luminance(c1);
  const l2 = luminance(c2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe('GBA_LCD_PRESETS contrast and normalization', () => {
  it('has unique preset ids and valid normalization fallbacks', () => {
    const ids = GBA_LCD_PRESETS.map((p) => p.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(ids.length, 12);

    assert.equal(normalizeGbaLcd('  OLED '), 'oled');
    assert.equal(normalizeGbaLcd('unknown-preset'), 'green');
    assert.equal(normalizeGbaLcd(undefined), 'green');
    assert.equal(getGbaLcdPalette('cream').id, 'cream');
  });

  it('meets WCAG AA (>= 4.5:1) for ink and mutedInk across all LCD gradient stops', () => {
    for (const preset of GBA_LCD_PRESETS) {
      const stopHexes = preset.bg.match(/#[0-9A-Fa-f]{6}/g) ?? [];
      assert.ok(stopHexes.length >= 2, `${preset.id} should define at least 2 gradient stops`);

      const stops = stopHexes.map(parseHex);
      const ink = parseHex(preset.ink);
      const muted = parseRgba(preset.mutedInk);

      for (const stop of stops) {
        const inkContrast = contrastRatio(ink, stop);
        assert.ok(
          inkContrast >= 4.5,
          `${preset.id} ink contrast ${inkContrast.toFixed(2)} < 4.5`,
        );

        const mutedContrast = contrastRatio(blendOver(muted, stop), stop);
        assert.ok(
          mutedContrast >= 4.5,
          `${preset.id} mutedInk contrast ${mutedContrast.toFixed(2)} < 4.5`,
        );
      }
    }
  });

  it('meets WCAG AA (>= 4.5:1) for SubjectNote completion badge pairs', () => {
    for (const preset of GBA_LCD_PRESETS) {
      // Mirrors SubjectInventoryBinder.tsx completion color pairing
      const isDarkLcd = preset.id === 'indigo' || preset.id === 'oled';
      const completeFill = parseHex(isDarkLcd ? preset.ink : preset.swatch);
      const completeInk = parseHex(isDarkLcd ? preset.swatch : preset.barFill);
      const badgeContrast = contrastRatio(completeInk, completeFill);

      assert.ok(
        badgeContrast >= 4.5,
        `${preset.id} completion badge contrast ${badgeContrast.toFixed(2)} < 4.5`,
      );
    }
  });
});
