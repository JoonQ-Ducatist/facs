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

test('translucent feed rating choices meet normal text contrast over the darkest photo', async () => {
  const styles = await readFile(new URL('../../styles/global.css', import.meta.url), 'utf8');
  const shared = styles.match(/^\.rating-demo__mode, \.rating-demo__choice, \.feed-rating-choice \{([^}]+)\}/m)?.[1];
  assert.match(shared, /background: var\(--rating-control-tint\)/);
  assert.match(shared, /color: var\(--rating-control-accent\)/);
  const feed = styles.match(/^\.feed-rating-choice \{([^}]+)\}/m)?.[1];
  const opacity = Number(feed.match(/var\(--rating-control-tint\) (\d+)%, transparent/)[1]) / 100;
  assert.ok(opacity > 0 && opacity < 1);
  const luminance = (hex, alpha = 1) => {
    const components = hex.match(/../g).map(channel => parseInt(channel, 16) * alpha / 255)
      .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return 0.2126 * components[0] + 0.7152 * components[1] + 0.0722 * components[2];
  };
  for (const choice of ['yes', 'no']) {
    const declaration = styles.split(`.feed-rating-choice[data-choice="${choice}"] {`)[1]?.split('}')[0];
    const foreground = luminance(declaration.match(/--rating-control-accent: #([a-f\d]{6});/i)[1]);
    const background = luminance(declaration.match(/--rating-control-tint: #([a-f\d]{6});/i)[1], opacity);
    assert.ok((background + 0.05) / (foreground + 0.05) >= 4.5);
  }
});
