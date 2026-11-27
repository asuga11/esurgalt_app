const currency = new Intl.NumberFormat('en-US');

function parseAmount(value) {
  const text = String(value ?? '').trim();
  if (!/^(?:\d+|\d{1,3}(?:[,\s]\d{3})+)(?:\.\d+)?(?:\s*₮)?$/.test(text)) return null;
  const amount = Number(text.replace(/[,\s₮]/g, ''));
  return Number.isFinite(amount) ? amount : null;
}

export function coursePricing(course) {
  if (course.isTulbur === false) return { amount: 0, previous: null };
  const listed = parseAmount(course.price);
  const sale = Number(course.sale);
  const discounted = sale > 0 ? parseAmount(course.info?.sellingPrice) : null;
  const amount = discounted ?? listed;
  const previous = listed !== null && amount !== null && amount < listed ? listed : null;
  return { amount, previous };
}

export function formatAmount(amount) {
  if (amount === null) return null;
  return amount === 0 ? 'Үнэгүй' : `${currency.format(amount)} ₮`;
}

export function findCourseEnrollment(response, courseId) {
  const courses = (response?.data ?? response)?.surgaltuud;
  if (!Array.isArray(courses)) throw new Error('Сургалтын эрх шалгаж чадсангүй.');
  return courses.find((item) => String(item?.surgalt?._id ?? item?.surgalt?.id) === String(courseId)) ?? null;
}

export function hasCourseAccess(course, enrollment) {
  return course?.isTulbur === false || String(enrollment?.status ?? '').trim() === 'Худалдаж авсан';
}

export const lastLessonKey = (memberId, courseId) =>
  `course-last-lesson:${[memberId, courseId].map(encodeURIComponent).join(':')}`;

export function findResumeLesson(playlist, ...candidateIds) {
  for (const id of candidateIds) {
    if (id == null) continue;
    const index = playlist.findIndex((lesson) => lesson.lessonId != null && String(lesson.lessonId) === String(id));
    if (index >= 0) return index;
  }
  return -1;
}

const videoExtension = /\.(mp4|m4v|webm|mov|ogv|m3u8|mpd)$/i;

export function getLessonMedia(source, baseUrl, lessonType = true) {
  if (typeof source !== 'string' || !source.trim()) return null;
  try {
    const value = source.trim().replaceAll(' ', '%20');
    const filename = /^[^/\\:?#]+(?:[?#].*)?$/.test(value);
    const relativeUpload = value.startsWith('surgalt/videos/');
    const storedUpload = filename && (lessonType === false || (lessonType !== true && videoExtension.test(value.split(/[?#]/)[0])));
    const path = relativeUpload ? `/upload/${value}` : storedUpload ? `/upload/surgalt/videos/${value}` : value;
    const address = path.startsWith('//') ? `${new URL(baseUrl).protocol}${path}` : path;
    const url = new URL(address, baseUrl + '/');
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com', 'youtu.be'].includes(url.hostname)) {
      const segments = url.pathname.split('/').filter(Boolean);
      const candidate = url.hostname === 'youtu.be'
        ? segments[0]
        : url.searchParams.get('v') || (['embed', 'shorts', 'live'].includes(segments[0]) ? segments[1] : null);
      if (candidate && /^[a-zA-Z0-9_-]{11}$/.test(candidate)) {
        return { kind: 'youtube', id: candidate, url: `https://www.youtube.com/watch?v=${candidate}` };
      }
    }
    if (relativeUpload || storedUpload || videoExtension.test(url.pathname)) {
      return { kind: 'video', url: url.toString() };
    }
    return { kind: 'link', url: url.toString() };
  } catch {
    return null;
  }
}

export function getCourseLessonRows(course, enrolledCourse, canWatch, baseUrl) {
  const published = Array.isArray(course?.lessons) ? course.lessons.filter(Boolean) : [];
  const enrolled = Array.isArray(enrolledCourse?.lessons) ? enrolledCourse.lessons.filter(Boolean) : [];
  const idOf = (lesson) => lesson._id ?? lesson.id;
  const pairs = published.map((lesson) => ({ lesson, enrolledLesson: null }));

  for (const memberLesson of enrolled) {
    const id = idOf(memberLesson);
    const match = id == null ? null : pairs.find(({ lesson }) => String(idOf(lesson)) === String(id));
    const sameNumber = memberLesson.number == null || memberLesson.number === '' ? [] : pairs.filter(({ lesson, enrolledLesson }) =>
      !enrolledLesson && (id == null || idOf(lesson) == null) && String(lesson.number) === String(memberLesson.number));
    const pair = match ?? (sameNumber.length === 1 ? sameNumber[0] : null);
    if (pair) pair.enrolledLesson = memberLesson;
    else pairs.push({ lesson: memberLesson, enrolledLesson: null });
  }

  return pairs.filter(({ lesson, enrolledLesson }) => lesson.isActive !== false && enrolledLesson?.isActive !== false)
    .sort((a, b) => Number(a.lesson.number ?? a.enrolledLesson?.number) - Number(b.lesson.number ?? b.enrolledLesson?.number))
    .map(({ lesson, enrolledLesson }, index) => {
      const memberMedia = canWatch ? getLessonMedia(enrolledLesson?.url, baseUrl, enrolledLesson?.lessonType ?? lesson.lessonType ?? null) : null;
      const courseMedia = canWatch ? getLessonMedia(lesson.url, baseUrl, lesson.lessonType ?? enrolledLesson?.lessonType ?? null) : null;
      return {
        title: lesson.lessonName || lesson.name || enrolledLesson?.lessonName || enrolledLesson?.name || `Хичээл ${index + 1}`,
        lessonId: idOf(lesson) ?? (enrolledLesson ? idOf(enrolledLesson) : undefined),
        duration: lesson.lessonTime ?? enrolledLesson?.lessonTime,
        description: lesson.introduction || enrolledLesson?.introduction || lesson.description || enrolledLesson?.description,
        locked: !canWatch,
        materials: canWatch ? getLessonMaterials(lesson.materials ?? enrolledLesson?.materials, baseUrl) : [],
        media: memberMedia?.kind === 'link' ? courseMedia ?? memberMedia : memberMedia ?? courseMedia,
      };
    });
}

export function readLearningCourse(response, courseId, baseUrl) {
  const data = response?.data ?? response;
  const course = data?.surgalt;
  if (data?.success === false || String(course?._id ?? course?.id) !== String(courseId) || !Array.isArray(data?.lessons)) {
    throw new Error('Сургалтын хичээлийн мэдээлэл дутуу байна.');
  }
  const full = data.access?.full === true;
  const lessonRows = data.lessons.filter((lesson) => lesson && lesson.isActive !== false)
    .sort((a, b) => (Number(a.number) || 0) - (Number(b.number) || 0))
    .map((lesson, index) => {
      const locked = lesson.locked !== false && !(lesson.locked == null && full);
      return {
        title: lesson.lessonName || lesson.name || `Хичээл ${index + 1}`,
        lessonId: lesson._id ?? lesson.id,
        duration: lesson.lessonTime,
        description: locked ? null : lesson.introduction || lesson.description,
        locked,
        media: locked ? null : getLessonMedia(lesson.videoUrl, baseUrl, lesson.lessonType ?? null),
        materials: locked ? [] : getLessonMaterials(lesson.files ?? lesson.materials, baseUrl),
      };
    });
  return { course, full, lessonRows, lastLessonId: data.progress?.lastLesson_id };
}

function getLessonMaterials(materials, baseUrl) {
  if (!Array.isArray(materials)) return [];
  return materials.flatMap((entry, index) => {
    const media = getLessonMedia(typeof entry === 'string' ? entry : entry?.url, baseUrl);
    return media ? [{ url: media.url, title: entry?.title || entry?.name || `Материал ${index + 1}` }] : [];
  });
}
