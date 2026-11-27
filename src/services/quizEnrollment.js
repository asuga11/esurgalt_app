export function readQuizMember(response) {
  const data = response?.data ?? response;
  const member = data?.memberExam ?? data;
  const status = member?.info?.examStatus;
  return typeof status === 'string' && status.trim()
    ? { ...member, info: { ...member.info, examStatus: status.trim() } }
    : null;
}

function completionTime(value) {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) return Date.parse(value) || 0;
  if (typeof value !== 'number' && typeof value !== 'string') return 0;
  const numeric = Number(value);
  // Ignore duration values and placeholders such as 0.
  return Number.isFinite(numeric) && numeric >= 1e11 && numeric <= 8.64e15 ? numeric : 0;
}

export function groupMyQuizzes(entries) {
  const statuses = { 'Ажиллаж байна': 'working', 'Хуваарилсан': 'assigned', 'Дууссан': 'completed' };
  const groups = { completed: [], working: [], assigned: [] };
  const unique = new Map();

  for (const entry of entries ?? []) {
    const member = readQuizMember(entry);
    const exam = member?.shalgalt;
    const examId = exam?._id ?? exam?.id;
    const status = member?.info.examStatus;
    if (!examId || !Object.hasOwn(statuses, status)) continue;
    const completedAt = completionTime(member.info.endTime);
    const item = { ...exam, _id: String(examId), status, completedAt };
    const previous = unique.get(item._id);
    if (!previous || (status === 'Дууссан' && (previous.status !== status || completedAt > previous.completedAt))) {
      unique.set(item._id, item);
    }
  }

  for (const item of unique.values()) groups[statuses[item.status]].push(item);
  groups.completed.sort((a, b) => (b.completedAt || Date.parse(b.examDate) || 0) - (a.completedAt || Date.parse(a.examDate) || 0));
  return groups;
}
