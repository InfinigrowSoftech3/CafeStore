import test from 'node:test';
import assert from 'node:assert/strict';

import {
  THEME_IDS,
  CAFE_THEMES,
  CAFE_THEME_LIST,
  getThemeTokens,
  buildCssVariablesFromBranding,
  applyThemeToDocument,
  readCachedBranding,
  writeCachedBranding,
} from '../../../packages/shared/src/themes.js';

import {
  VALID_THEMES,
  BACKEND_THEME_PALETTES,
  normalizeCafeBranding,
} from '../../../server/config/themes.js';

test('Stone Grey theme configuration, CSS variables, persistence, and multi-cafe isolation', async (t) => {
  const storage = new Map();
  globalThis.localStorage = {
    getItem: (k) => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: (k) => storage.delete(k),
  };

  const attrs = new Map();
  const props = new Map();
  const classes = new Set();
  globalThis.document = {
    documentElement: {
      style: {
        setProperty: (k, v) => props.set(k, v),
        colorScheme: '',
      },
      setAttribute: (k, v) => attrs.set(k, v),
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
      },
    },
  };

  await t.test('preserves all 12 presets (plus custom on backend) and Stone Grey', () => {
    const expectedPresets = [
      'emerald',
      'ocean',
      'purple',
      'sunset',
      'rose',
      'stone',
      'green',
      'teal',
      'cyan',
      'amber',
      'red',
      'pink',
    ];
    assert.deepEqual(THEME_IDS, expectedPresets);
    assert.deepEqual(VALID_THEMES, [...expectedPresets, 'custom']);
    assert.equal(CAFE_THEME_LIST.length, 12);

    const stone = CAFE_THEMES.stone;
    assert.equal(stone.name, 'Stone Grey');
    assert.equal(stone.description, 'Modern neutral grey with clean contrast and a professional look.');
    assert.equal(stone.light.primary, '#374151');
    assert.equal(stone.light.secondary, '#6B7280');
    assert.equal(stone.light.background, '#F3F4F6');
    assert.equal(stone.light.accent, '#9CA3AF');

    assert.equal(BACKEND_THEME_PALETTES.stone.primaryColor, '#374151');
    assert.equal(BACKEND_THEME_PALETTES.stone.secondaryColor, '#6B7280');
    assert.equal(BACKEND_THEME_PALETTES.stone.backgroundColor, '#F3F4F6');
    assert.equal(BACKEND_THEME_PALETTES.stone.accentColor, '#9CA3AF');
  });

  await t.test('applies Stone Grey CSS variables and switches themes without reload', () => {
    const vars = buildCssVariablesFromBranding({ theme: 'stone', appearance: 'light' });
    assert.equal(vars['--primary'], '#374151');
    assert.equal(vars['--secondary'], '#6B7280');
    assert.equal(vars['--background'], '#F3F4F6');
    assert.equal(vars['--accent'], '#9CA3AF');

    applyThemeToDocument({ theme: 'stone', appearance: 'light' });
    assert.equal(attrs.get('data-cafe-theme'), 'stone');
    assert.equal(attrs.get('data-theme'), 'light');
    assert.equal(props.get('--primary'), '#374151');
    assert.equal(props.get('--background'), '#F3F4F6');

    applyThemeToDocument({ theme: 'ocean', appearance: 'light' });
    assert.equal(attrs.get('data-cafe-theme'), 'ocean');
    assert.equal(props.get('--primary'), '#1D4ED8');
    assert.equal(getThemeTokens('stone', 'light').palette.primary, '#374151');
  });

  await t.test('persists Stone Grey per cafe independently across reloads', () => {
    writeCachedBranding('cafe-alpha', { theme: 'stone', appearance: 'light', primaryColor: '#374151' });
    writeCachedBranding('cafe-beta', { theme: 'rose', appearance: 'light', primaryColor: '#BE185D' });

    assert.equal(readCachedBranding('cafe-alpha')?.theme, 'stone');
    assert.equal(readCachedBranding('cafe-beta')?.theme, 'rose');

    const normalized = normalizeCafeBranding({
      name: 'Alpha Roastery',
      branding: { theme: 'stone', appearance: 'light' },
    });
    assert.equal(normalized.theme, 'stone');
    assert.equal(normalized.primaryColor, '#374151');
    assert.equal(normalized.secondaryColor, '#6B7280');
    assert.equal(normalized.accentColor, '#9CA3AF');
  });
});
