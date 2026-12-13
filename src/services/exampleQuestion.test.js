import test from 'node:test';
import assert from 'node:assert/strict';
import { localizeExampleQuestion } from './exampleQuestion.js';
import { uiText } from './uiText.js';

test('localizes the official fitness example in all supported locales', () => {
  const question = 'Does this olive tee and grey leggings combination work for the gym?';
  assert.equal(localizeExampleQuestion(question, 'zh', 'lucas_demo10'), '这件橄榄绿 T 恤配灰色紧身裤，适合去健身房吗？');
  assert.match(localizeExampleQuestion(question, 'es', 'lucas_demo10'), /camiseta verde oliva/);
  assert.match(localizeExampleQuestion(question, 'ko', 'lucas_demo10'), /올리브색/);
  assert.equal(localizeExampleQuestion(question, 'en', 'lucas_demo10'), question);
  assert.equal(localizeExampleQuestion(question, 'zh', 'regular_member'), question);
});

test('formats app copy with the selected language and keeps the original user handle', () => {
  assert.equal(uiText('zh', '{author}의 {index}번째 사진', { author: 'stylefan', index: 2 }), 'stylefan 的第 2 张照片');
  assert.equal(uiText('ko', '{count}일', { count: 7 }), '7일');
});
