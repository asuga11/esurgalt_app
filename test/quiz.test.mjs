import assert from 'node:assert/strict';
import { test } from 'node:test';
import API from '../src/services/api.js';
import getExamFromQr from '../src/services/examQr.js';
import { getQuizDeadline, parseQuizDrafts } from '../src/services/quizDrafts.js';

test('keeps a previous deadline when a delayed response would increase remaining time', () => {
  assert.equal(getQuizDeadline(null, 60_000, 1000), 61_000);
  assert.equal(getQuizDeadline(61_000, 60_000, 9000), 61_000);
  assert.equal(getQuizDeadline(61_000, 1000, 9000), 10_000);
  assert.equal(getQuizDeadline(61_000, '', 9000), 61_000);
  assert.equal(getQuizDeadline(null, 0, 9000), 9000);
});

test('restores text and multi-field drafts and discards invalid storage', () => {
  assert.deepEqual(parseQuizDrafts('{invalid'), {});
  assert.deepEqual(parseQuizDrafts(JSON.stringify({
    first: { text: '' }, second: { fields: { a: '5' } }, broken: { fields: { a: 5 } },
  })), { first: { text: '' }, second: { fields: { a: '5' } } });
});

test('accepts valid exam links and rejects malformed QR content', () => {
  assert.equal(getExamFromQr(' https://example.test/e/exam-01/?qr=1 '), 'exam-01');
  assert.equal(getExamFromQr('https://example.test/e/first%2Fsecond'), null);
  assert.equal(getExamFromQr('https://example.test/training/exam-01'), null);
  assert.equal(getExamFromQr('ftp://example.test/e/exam-01'), null);
});

test('loads server categories, shows a first page and keeps every unique exam', async (context) => {
  context.mock.method(globalThis, 'fetch', async (url) => {
    const { pathname, searchParams } = new URL(url);
    if (pathname.endsWith('/groupType')) return Response.json({ content: [{ examType: 'Олимпиад' }] });
    assert.equal(searchParams.get('examType'), 'Олимпиад');
    const ids = searchParams.get('page') === '1' ? ['a'] : ['a', 'b'];
    return Response.json({ shalgalt: ids.map((_id) => ({ _id })), pagination: { pageCount: 2 } });
  });

  assert.deepEqual(await API.getExamTypes('test'), ['Олимпиад']);
  const firstPages = [];
  const exams = await API.getExamsByType('Олимпиад', 'test', undefined, (page) => firstPages.push(page.map((exam) => exam._id)));
  assert.deepEqual(firstPages, [['a']]);
  assert.deepEqual(exams.map((exam) => exam._id), ['a', 'b']);
});
