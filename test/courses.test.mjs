import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findResumeLesson, getCourseLessonRows, getLessonMedia, hasCourseAccess, lastLessonKey, readLearningCourse } from '../src/services/courses.js';

const server = 'https://example.test';

test('resumes the device lesson first and skips an ID missing from the current playable list', () => {
  const playlist = [{ lessonId: 'first' }, { lessonId: 'second' }];
  assert.equal(findResumeLesson(playlist, 'second', 'first'), 1);
  assert.equal(findResumeLesson(playlist, 'locked', 'first'), 0);
  assert.equal(findResumeLesson(playlist, 'deleted'), -1);
  assert.notEqual(lastLessonKey('a:b', 'c'), lastLessonKey('a', 'b:c'));
});

test('counts free and purchased enrollments as active on the home and training screens', () => {
  assert.equal(hasCourseAccess({ isTulbur: false }), true);
  assert.equal(hasCourseAccess({ isTulbur: true }, { status: ' Худалдаж авсан ' }), true);
  assert.equal(hasCourseAccess({ isTulbur: true }, { status: 'Хүсэлт илгээсэн' }), false);
});

test('resolves uploaded lesson names and server-relative video paths', () => {
  assert.deepEqual(getLessonMedia('lesson 1.mp4', server, false), {
    kind: 'video', url: `${server}/upload/surgalt/videos/lesson%201.mp4`,
  });
  const expected = { kind: 'video', url: `${server}/upload/surgalt/videos/lesson-2.mp4?key=abc` };
  for (const path of ['lesson-2.mp4?key=abc', 'surgalt/videos/lesson-2.mp4?key=abc', '/upload/surgalt/videos/lesson-2.mp4?key=abc']) {
    assert.deepEqual(getLessonMedia(path, server, null), expected);
  }
  assert.deepEqual(getLessonMedia('https://youtu.be/TJnNbOfcBM4', server, true), {
    kind: 'youtube', id: 'TJnNbOfcBM4', url: 'https://www.youtube.com/watch?v=TJnNbOfcBM4',
  });
});

test('recovers playable URLs from either course response while preserving access and lesson state', () => {
  const course = { lessons: [
    { _id: 'a', lessonName: 'First', number: 1, url: 'first.mp4' },
    { _id: 'b', lessonName: 'Second', number: 2 },
    { _id: 'c', lessonName: 'Inactive', number: 3, isActive: false },
  ] };
  const enrollment = { lessons: [
    { _id: 'a', number: 1, url: '' },
    { _id: 'b', number: 2, url: 'member.mp4', lessonType: false },
    { _id: 'c', number: 3, url: 'inactive.mp4' },
  ] };
  const playable = getCourseLessonRows(course, enrollment, true, server);
  assert.deepEqual(playable.map((lesson) => [lesson.title, lesson.media?.url]), [
    ['First', `${server}/upload/surgalt/videos/first.mp4`],
    ['Second', `${server}/upload/surgalt/videos/member.mp4`],
  ]);
  assert.ok(getCourseLessonRows(course, enrollment, false, server).every((lesson) => lesson.media === null));
});

test('uses links and saved position from the learning endpoint while respecting individual lesson locks', () => {
  const response = { data: {
    surgalt: { _id: 'course', name: 'Course' },
    access: { full: true },
    progress: { lastLesson_id: 'open' },
    lessons: [
      { _id: 'locked', number: 2, locked: true, videoUrl: 'private.mp4', files: ['/upload/private.pdf'] },
      { _id: 'open', number: 1, locked: false, videoUrl: '/upload/surgalt/videos/signed.mp4?ticket=test',
        files: [{ url: '/upload/handout.pdf', title: 'Handout' }] },
      { _id: 'draft', number: 3, isActive: false, locked: false, videoUrl: 'draft.mp4' },
      { _id: 'legacy', number: 4, videoUrl: 'lesson.mp4' },
    ],
  } };
  const result = readLearningCourse(response, 'course', server);
  assert.equal(result.full, true);
  assert.equal(result.lastLessonId, 'open');
  assert.deepEqual(result.lessonRows.map(({ lessonId }) => lessonId), ['open', 'locked', 'legacy']);
  assert.equal(result.lessonRows[0].media.url, `${server}/upload/surgalt/videos/signed.mp4?ticket=test`);
  assert.deepEqual(result.lessonRows[0].materials, [{ url: `${server}/upload/handout.pdf`, title: 'Handout' }]);
  assert.equal(result.lessonRows[1].media, null);
  assert.deepEqual(result.lessonRows[1].materials, []);
  response.data.access.full = false;
  const partial = readLearningCourse(response, 'course', server);
  assert.ok(partial.lessonRows[0].media);
  assert.equal(partial.lessonRows[2].media, null);
  assert.throws(() => readLearningCourse(response, 'another-course', server));
});
