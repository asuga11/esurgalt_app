export function readQuizDetails(examId, response, memberExam) {
  const data = response?.data ?? response;
  const exam = data?.shalgalt ?? data?.exam ?? data;
  const memberDetails = memberExam?.shalgalt;
  const publicDetails = String(exam?._id ?? exam?.id ?? '') === String(examId) ? exam : null;
  const registeredDetails = String(memberDetails?._id ?? memberDetails?.id ?? '') === String(examId) ? memberDetails : null;
  if (!publicDetails && !registeredDetails) return null;

  const details = { ...registeredDetails, ...publicDetails };
  const questions = (publicDetails && Array.isArray(data?.listTests) ? data.listTests : null) ?? details.listTests;
  return { ...details, questionCount: Array.isArray(questions) ? questions.length : null };
}

export function formatQuizDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('mn-MN', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).format(date);
}

export function quizScore(value) {
  if (!['number', 'string'].includes(typeof value) || !String(value).trim()) return null;
  const score = Number(value);
  return Number.isFinite(score) && score >= 0 ? score : null;
}

export function readQuizResultQuestions(result, published) {
  if (published !== true || !Array.isArray(result?.contentQuiz)) return [];
  return result.contentQuiz.filter(Boolean).map((item) => {
    const template = item.testsan_id ?? {};
    const answers = Array.isArray(template.answers) ? template.answers.filter(Boolean) : [];
    const submitted = Array.isArray(item.studAnswers) ? item.studAnswers.filter(Boolean) : [];
    const type = template.testType;
    const choice = ['Нэг сонголттой', 'Олон сонголттой'].includes(type);
    const selected = new Set(submitted.map((answer) => String(answer._id ?? '')).filter(Boolean));
    return {
      type,
      prompt: template.question,
      earned: quizScore(item.onoo),
      possible: quizScore(template.points),
      choice,
      options: choice ? answers.map((answer) => ({
        text: answer.answer,
        selected: selected.has(String(answer._id ?? '')),
        correct: answer.correct === true,
      })) : [],
      written: submitted.filter(({ value }) => String(value ?? '').trim()),
      expected: choice ? [] : answers.filter((answer) => answer.correct === true),
    };
  });
}
