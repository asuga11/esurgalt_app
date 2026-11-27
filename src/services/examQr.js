export default function getExamFromQr(value) {
  if (typeof value !== 'string') return null;

  // Read the shared exam route without relying on native URL accessors.
  const match = value.trim().match(/^https?:\/\/[^/?#\s\\]+(\/[^?#\s\\]*)(?:[?#][^\s]*)?$/i);
  const examPath = match?.[1].match(/\/e\/([^/]+)\/?$/);
  if (!examPath) return null;

  try {
    const examId = decodeURIComponent(examPath[1]);
    return /^[a-z0-9_-]{1,128}$/i.test(examId) ? examId : null;
  } catch {
    return null;
  }
}
