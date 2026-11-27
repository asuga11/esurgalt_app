export function parseQuizDrafts(value) {
  try {
    const drafts = JSON.parse(value);
    if (!drafts || typeof drafts !== 'object' || Array.isArray(drafts)) return {};
    return Object.fromEntries(Object.entries(drafts).filter(([, draft]) =>
      draft && (typeof draft.text === 'string' || (
        draft.fields && typeof draft.fields === 'object' && !Array.isArray(draft.fields) &&
        Object.values(draft.fields).every((field) => typeof field === 'string')
      ))
    ));
  } catch {
    return {};
  }
}

export function getQuizDeadline(previousDeadline, duration, now) {
  if (duration == null || String(duration).trim() === '') return previousDeadline;
  const milliseconds = Number(duration);
  if (!Number.isFinite(milliseconds)) return previousDeadline;
  const reportedDeadline = now + Math.max(0, milliseconds);
  return Math.min(previousDeadline ?? reportedDeadline, reportedDeadline);
}

export function readQuizDeadline(raw) {
  const deadline = Number(raw);
  return Number.isSafeInteger(deadline) && deadline > 0 ? deadline : null;
}
