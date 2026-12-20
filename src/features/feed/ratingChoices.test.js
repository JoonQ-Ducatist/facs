import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { binaryLabels, CHINESE_RATING_CHOICES } from '../growth/comparison.js';

test('Chinese rating labels preserve arbitrary binary questions and comparison choices', () => {
  assert.deepEqual(binaryLabels({}, 'zh'), ['是的', '不是']);
  assert.deepEqual(binaryLabels({ comparisonMode: 'A_B' }, 'zh'), ['A', 'B']);
  assert.deepEqual(binaryLabels({}, 'ko'), ['YES', 'NO']);
  assert.deepEqual(binaryLabels({}, 'en'), ['YES', 'NO']);
  assert.deepEqual(CHINESE_RATING_CHOICES.outfit, ['这套可以', '换套试试']);
  assert.deepEqual(CHINESE_RATING_CHOICES.profile, ['这张可以', '换张试试']);
});

test('translucent photo rating controls and result panel guarantee readable text over bright photos', async () => {
  const styles = await readFile(new URL('../../styles/global.css', import.meta.url), 'utf8');
  const scrim = styles.match(/--xc-photo-scrim: ([\d ]+);/)[1].trim().split(/ +/).map(Number);
  const scrimOpacity = Number(styles.match(/--xc-photo-scrim-opacity: ([\d.]+);/)[1]);
  const panelOpacity = Number(styles.match(/--xc-photo-panel-opacity: ([\d.]+);/)[1]);
  const buttonOpacity = Number(styles.match(/--xc-photo-button-opacity: ([\d.]+);/)[1]);
  const rgb = hex => hex.match(/../g).map(channel => parseInt(channel, 16));
  const luminance = channels => channels.map(channel => channel / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
    .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
  const contrast = (foreground, alpha) => {
    const background = scrim.map(channel => channel * alpha + 255 * (1 - alpha));
    return (luminance(foreground) + 0.05) / (luminance(background) + 0.05);
  };
  assert.equal(panelOpacity, .24);
  assert.ok(buttonOpacity > 0 && buttonOpacity < 1);
  assert.ok(contrast([255, 255, 255], scrimOpacity) >= 4.5);
  const buttonAlpha = 1 - (1 - scrimOpacity) * (1 - buttonOpacity);
  const panelAlpha = 1 - (1 - scrimOpacity) * (1 - panelOpacity);
  for (const choice of ['yes', 'no']) {
    const foreground = rgb(styles.match(new RegExp('--xc-photo-' + choice + ': #([a-f0-9]{6});', 'i'))[1]);
    assert.ok(contrast(foreground, buttonAlpha) >= 4.5);
    assert.ok(contrast(foreground, panelAlpha) >= 4.5);
  }
  assert.match(styles, /background: rgb\(var\(--xc-photo-scrim\) \/ var\(--xc-photo-panel-opacity\)\)/);
  assert.match(styles, /--xc-touch-target: 44px/);
});
