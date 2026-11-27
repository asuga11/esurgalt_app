import assert from 'node:assert/strict';
import { test } from 'node:test';
import API from '../src/services/api.js';
import getExamFromQr from '../src/services/examQr.js';
import { getQuizDeadline, parseQuizDrafts, readQuizDeadline } from '../src/services/quizDrafts.js';
import { activitySnapshot, collectNotices, readStoredNotices } from '../src/services/activity.js';
import { groupMyQuizzes } from '../src/services/quizEnrollment.js';
import { quizScore, readQuizDetails, readQuizResultQuestions } from '../src/services/quizDetails.js';

test('keeps a previous deadline when a delayed response would increase remaining time', () => {
  assert.equal(getQuizDeadline(null, 60_000, 1000), 61_000);
  assert.equal(getQuizDeadline(61_000, 60_000, 9000), 61_000);
  assert.equal(getQuizDeadline(61_000, 1000, 9000), 10_000);
  assert.equal(getQuizDeadline(61_000, '', 9000), 61_000);
  assert.equal(getQuizDeadline(null, 0, 9000), 9000);
  assert.equal(getQuizDeadline(readQuizDeadline('61000'), 60_000, 63_000), 61_000);
  assert.equal(readQuizDeadline('invalid'), null);
});

test('restores activity summaries without answers and keeps result links in notices', () => {
  const exams = [{ shalgalt: { _id: 'exam', name: 'Quiz', answers: ['answer'] },
    info: { examStatus: 'Дууссан', endTime: 1780000000000 }, shalgaltdun: [{ answer: 'draft' }] }];
  const courses = [{ surgalt: { _id: 'course', name: 'Course', video: 'signed URL' },
    suraltsagch: { status: 'Худалдаж авсан' } }];
  const snapshot = JSON.parse(JSON.stringify(activitySnapshot(exams, courses)));
  assert.equal(groupMyQuizzes(snapshot.exams).completed[0].completedAt, 1780000000000);
  assert.equal(snapshot.exams[0].shalgalt.answers, undefined);
  assert.equal(snapshot.exams[0].shalgaltdun, undefined);
  assert.equal(snapshot.courses[0].surgalt.video, undefined);
  const notices = readStoredNotices(JSON.stringify(collectNotices(exams, courses)));
  assert.equal(notices[0].view, 'result');
  assert.equal(notices[1].targetId, 'course');
});

test('restores text and multi-field drafts and discards invalid storage', () => {
  assert.deepEqual(parseQuizDrafts('{invalid'), {});
  assert.deepEqual(parseQuizDrafts(JSON.stringify({
    first: { text: '' }, second: { fields: { a: '5' } }, broken: { fields: { a: 5 } },
  })), { first: { text: '' }, second: { fields: { a: '5' } } });
});

test('lists completed private or closed exams by completion date and keeps other attempts separate', () => {
  const entry = (exam, examStatus, endTime) => ({ shalgalt: exam, info: { examStatus, endTime } });
  const groups = groupMyQuizzes([
    null,
    entry({ id: 'today', name: 'Өнөөдрийн сорил', isActive: false }, 'Дууссан', '2026-12-01T09:30:00Z'),
    entry({ _id: 'yesterday', name: 'Өмнөх сорил' }, 'Дууссан ', Date.parse('2026-11-30T08:00:00Z')),
    entry({ _id: 'today' }, 'Хуваарилсан'),
    entry({ _id: 'ongoing' }, 'Ажиллаж байна', '0'),
    entry({ _id: 'registered' }, 'Хуваарилсан', '0'),
    entry(null, 'Дууссан'),
  ]);
  assert.deepEqual(groups.completed.map((exam) => exam._id), ['today', 'yesterday']);
  assert.equal(groups.completed[0].isActive, false);
  assert.deepEqual(groups.working.map((exam) => exam._id), ['ongoing']);
  assert.deepEqual(groups.assigned.map((exam) => exam._id), ['registered']);
  assert.equal(groups.assigned[0].completedAt, 0);
});

test('combines details with the matching enrollment and counts questions from the response', () => {
  const response = { data: { shalgalt: { _id: 'exam-01', name: 'Математик' }, listTests: ['q1', 'q2'] } };
  const enrollment = { shalgalt: { id: 'exam-01', name: 'Өмнөх нэр', lessonName: 'Алгебр' } };

  const details = readQuizDetails('exam-01', response, enrollment);
  assert.equal(details.name, 'Математик');
  assert.equal(details.lessonName, 'Алгебр');
  assert.equal(details.questionCount, 2);
  assert.equal(readQuizDetails('exam-01', undefined, enrollment).lessonName, 'Алгебр');
  assert.equal(readQuizDetails('exam-02', response, enrollment), null);
});

test('accepts valid exam links and rejects malformed QR content', () => {
  assert.equal(getExamFromQr(' https://example.test/e/exam-01/?qr=1 '), 'exam-01');
  assert.equal(getExamFromQr('HTTP://10.0.2.2:3000/esurgalt/e/exam-01?qr=1#top'), 'exam-01');
  assert.equal(getExamFromQr('https://example.test/e/first%2Fsecond'), null);
  assert.equal(getExamFromQr('https://example.test/training/exam-01'), null);
  assert.equal(getExamFromQr('https://example.test/?next=/e/exam-01'), null);
  assert.equal(getExamFromQr('ftp://example.test/e/exam-01'), null);
});

test('parses an exam QR without native URL accessors', (context) => {
  context.mock.method(globalThis, 'URL', () => { throw new Error('URL accessors unavailable'); });
  assert.equal(getExamFromQr('https://example.test/e/exam-01'), 'exam-01');
});

test('opens a scanned exam with the existing participant status and loads questions after starting', async (context) => {
  const examId = getExamFromQr('https://example.test/e/exam-01');
  const shalgalt = { _id: examId, isActive: true };
  let started = false;
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    const { pathname } = new URL(url);
    if (pathname.endsWith(`/findOne/${examId}/student-1`)) {
      if (!started) return Response.json({ success: false }, { status: 404 });
      return Response.json({ data: { memberExam: { shalgalt, info: { examStatus: 'Ажиллаж байна ' }, shalgaltdun: [{ _id: 'q1' }] } } });
    }
    if (pathname.endsWith('/shalgalt/member/student-1')) {
      return Response.json({ shalgaltuud: [{ shalgalt, info: { examStatus: 'Хуваарилсан' } }] });
    }
    assert.ok(pathname.endsWith(`/startTest/${examId}`));
    assert.equal(options.method, 'PUT');
    assert.deepEqual(JSON.parse(options.body), { _id: 'student-1', examStatus: 'Ажиллаж байна' });
    started = true;
    return Response.json({ success: true });
  });

  assert.equal((await API.getQuizMember(examId, 'student-1', 'test')).info.examStatus, 'Хуваарилсан');
  await API.startExam(examId, { _id: 'student-1', examStatus: 'Ажиллаж байна' }, 'test');
  const attempt = await API.getQuizMember(examId, 'student-1', 'test');
  assert.equal(attempt.info.examStatus, 'Ажиллаж байна');
  assert.deepEqual(attempt.shalgaltdun, [{ _id: 'q1' }]);
});

test('distinguishes an unregistered student from a denied request', async (context) => {
  let status = 404;
  const fetch = context.mock.method(globalThis, 'fetch', async (url) => {
    if (new URL(url).pathname.includes('/findOne/')) return Response.json({ success: false }, { status });
    return Response.json({ shalgaltuud: [] });
  });
  assert.equal(await API.getQuizMember('exam-01', 'student-1', 'test'), null);
  status = 403;
  const beforeDeniedLookup = fetch.mock.callCount();
  await assert.rejects(API.getQuizMember('exam-01', 'student-1', 'test'), { status: 403 });
  assert.equal(fetch.mock.callCount(), beforeDeniedLookup + 1);
});

test('routes university credentials and profile lookups separately from school pupils', async (context) => {
  const calls = [];
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push([new URL(url).pathname, options.body ? JSON.parse(options.body) : options.headers.Authorization]);
    return Response.json({ success: true });
  });

  await API.login('  UNI-204  ', 'password', 'Student');
  await API.getStudentById('uni-1', 'university-token', 'Student');
  await API.login(' Learner@Example.test ', 'password');
  await API.getStudentById('pupil-1', 'pupil-token');

  assert.deepEqual(calls, [
    ['/api/v1/students/login', { email: 'UNI-204', loginName: 'UNI-204', password: 'password' }],
    ['/api/v1/students/uni-1', 'Bearer university-token'],
    ['/api/v1/suragch/login', { email: 'learner@example.test', loginName: 'learner@example.test', password: 'password' }],
    ['/api/v1/suragch/pupil-1', 'Bearer pupil-token'],
  ]);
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
test('reviews a submitted quiz only after publication and distinguishes earned points from missing scores', () => {
  const result = { contentQuiz: [
    { onoo: 0, testsan_id: { testType: 'Нэг сонголттой', points: 2, answers: [
      { _id: 'right', answer: 'Correct', correct: true }, { _id: 'wrong', answer: 'Selected', correct: false },
    ] }, studAnswers: [{ _id: 'wrong' }] },
    { testsan_id: { testType: 'Задгай даалгавар', points: '3', answers: [
      { _id: 'field', answer: 'а', value: 0, correct: true },
    ] }, studAnswers: [{ _id: 'field', value: 0 }] },
  ] };
  assert.deepEqual(readQuizResultQuestions(result, false), []);
  const [choice, written] = readQuizResultQuestions(result, true);
  assert.equal(choice.earned, 0);
  assert.deepEqual(choice.options.map(({ selected, correct }) => [selected, correct]), [[false, true], [true, false]]);
  assert.equal(written.earned, null);
  assert.equal(written.possible, 3);
  assert.equal(written.written[0].value, 0);
  assert.equal(written.expected[0].value, 0);
  assert.equal(quizScore(''), null);
});
