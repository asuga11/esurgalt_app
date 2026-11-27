import React, { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import colors from '../ui/colors.cjs';
import { useFocusEffect, usePreventRemove } from '@react-navigation/native';
import { ActivityIndicator, AppState, Image, Platform, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Text, TextInput } from '../ui/Typography';
import Ionicons from '../ui/Ionicons';
import { useAuth } from '../context/AuthContext';
import { useLearningActivity } from '../context/LearningActivityContext';
import API, { SERVER_URL } from '../services/api';
import ConfirmDialog from '../components/ConfirmDialog';
import QuestionNavigator from '../components/QuestionNavigator';
import InlineNotice from '../components/InlineNotice';
import CustomButton from '../components/CustomButton';
import ScreenWrapper from '../components/ScreenWrapper';
import useQuizDrafts from '../context/useQuizDrafts';
import { getQuizDeadline, readQuizDeadline } from '../services/quizDrafts';
import { readQuizMember } from '../services/quizEnrollment';
import { formatQuizDate, quizScore, readQuizDetails, readQuizResultQuestions } from '../services/quizDetails';

const unwrap = (response) => response?.data || response || {};
const decodeMarkup = (html = '') => String(html ?? '')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;|&#34;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");

const plainText = (html = '') =>
  decodeMarkup(html)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (entity, code) => Number(code) <= 0x10ffff ? String.fromCodePoint(Number(code)) : entity)
    .replace(/[ \t]+/g, ' ')
    .trim();
const extractImageUris = (html = '') => {
  const sources = [...decodeMarkup(html).matchAll(/<img[^>]+src=["']([^"']+)["'][^>]*>/gi)];
  return sources.flatMap(([, source]) => {
    try {
      const url = new URL(source, SERVER_URL + '/');
      return ['https:', 'http:'].includes(url.protocol) ? [url.toString()] : [];
    } catch {
      return [];
    }
  });
};
const formatTime = (seconds) => {
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  const rest = Math.max(0, seconds) % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
};
const schoolName = (school) =>
  typeof school === 'string' ? school : school?.ner || school?.name || '';

function ResultText({ markup }) {
  const text = plainText(markup);
  return (
    <>
      {!!text && <Text selectable className="leading-6 text-ink">{text}</Text>}
      {extractImageUris(markup).map((uri, index) => (
        <Image key={`${uri}:${index}`} source={{ uri }} resizeMode="contain" className="mt-2 h-40 w-full rounded-xl bg-canvas" />
      ))}
    </>
  );
}

function ResultQuestions({ result, published }) {
  const questions = readQuizResultQuestions(result, published);
  if (!published || !questions.length) return (
    <View className="mt-3 rounded-xl2 border border-line bg-surface p-4">
      <Text className="text-mutedText">{published ? 'Даалгаврын дэлгэрэнгүй мэдээлэл ирээгүй байна.' : 'Даалгаврын хариултууд нийтлэгдээгүй байна.'}</Text>
    </View>
  );

  return (
    <View className="mt-5 gap-3">
      <Text accessibilityRole="header" className="text-lg font-extrabold text-ink">Даалгавар бүрийн дүн</Text>
      {questions.map(({ type, prompt, earned, possible, choice, options, written, expected }, index) => (
        <View key={index} className="rounded-xl2 border border-line bg-surface p-4">
          <View className="mb-2 flex-row flex-wrap items-center justify-between gap-2">
            <Text accessibilityRole="header" className="font-extrabold text-ink">Даалгавар {index + 1}</Text>
            {type !== 'Текст' && <Text className="rounded-lg bg-brand-50 px-2 py-1 text-xs font-bold text-brand-900">
              {earned ?? '—'} / {possible ?? '—'} оноо
            </Text>}
          </View>
          <ResultText markup={prompt || 'Даалгаврын агуулга олдсонгүй.'} />
          {type !== 'Текст' && (choice ? (
            <View className="mt-2 gap-2">
              {options.map((option, optionIndex) => (
                <View key={optionIndex} className={`rounded-xl border p-3 ${option.correct ? 'border-emerald-200 bg-emerald-50'
                  : option.selected ? 'border-rose-200 bg-rose-50' : 'border-line bg-canvas'}`}>
                  <Text className="text-xs font-bold text-mutedText">
                    {[`Сонголт ${optionIndex + 1}`, option.selected && 'Таны сонголт', option.correct && 'Зөв хариулт'].filter(Boolean).join(' · ')}
                  </Text>
                  <ResultText markup={option.text} />
                </View>
              ))}
              {!options.some((option) => option.selected) && <Text className="text-sm text-mutedText">Сонгосон хариулт бүртгэгдээгүй.</Text>}
            </View>
          ) : (
            <View className="mt-2 gap-2">
              <View className="rounded-xl border border-line bg-canvas p-3">
                <Text className="font-bold text-ink">Таны хариулт</Text>
                {!written.length && <Text className="text-sm text-mutedText">Хариулаагүй.</Text>}
                {written.map((answer, answerIndex) => <Text selectable key={answerIndex} className="mt-1 text-ink">
                  {type === 'Задгай даалгавар' && answer.answer ? `${plainText(answer.answer)}: ` : ''}{String(answer.value)}
                </Text>)}
              </View>
              {!!expected.length && <View className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <Text className="font-bold text-emerald-900">Зөв хариулт</Text>
                {expected.map((answer, answerIndex) => <View key={answerIndex} className="mt-1">
                  <ResultText markup={answer.answer} />
                  {type === 'Задгай даалгавар' && answer.value != null && <Text selectable className="text-ink">{String(answer.value)}</Text>}
                </View>)}
              </View>}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

export default function QuizScreen({ route, navigation }) {
  const examId = route?.params?.examId;
  const { user } = useAuth();
  const userId = user?._id || user?.id;
  const initialView = route?.params?.view;
  return <QuizAttempt key={`${userId}:${examId}:${initialView ?? ''}`} examId={examId} initialView={initialView} navigation={navigation} />;
}

function QuizAttempt({ examId, initialView, navigation }) {
  const { user, token } = useAuth();
  const { refresh } = useLearningActivity();
  const userId = user?._id || user?.id;
  const [exam, setExam] = useState(null);
  const deadlineKey = examId && userId ? `quiz-deadline:${[userId, examId].map(encodeURIComponent).join(':')}` : null;
  const [memberExam, setMemberExam] = useState(null);
  const [showDetails, setShowDetails] = useState(initialView !== 'result');
  const [statusError, setStatusError] = useState('');
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [starting, setStarting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [finishError, setFinishError] = useState('');
  const [error, setError] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const questionScroll = useRef(null);
  const { drafts, ready: draftsReady, storageError, clearDrafts, updateDraft } = useQuizDrafts(examId, userId);
  const [answerStatus, setAnswerStatus] = useState(null);
  const [examResult, setExamResult] = useState(null);
  const [resultError, setResultError] = useState('');
  const [resultRetry, setResultRetry] = useState(0);
  const [leaveAction, setLeaveAction] = useState(null);
  const [questions, setQuestions] = useState({});
  const [questionError, setQuestionError] = useState(null);
  const [questionRetry, setQuestionRetry] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(null);
  const deadline = useRef(null);
  const pendingAnswer = useRef(null);
  const finishing = useRef(false);
  const finishedByTimer = useRef(false);
  const enrollmentPending = useRef(false);
  const [confirming, setConfirming] = useState(false);
  const [reloading, setReloading] = useState(0);

  const loadMemberExam = useCallback(async (signal) => {
    if (!examId || !userId || !token) return null;
    const member = await API.getQuizMember(examId, userId, token, signal);
    if (!signal?.aborted) setMemberExam(member);
    return member;
  }, [examId, token, userId]);

  useEffect(() => {
    const controller = new AbortController();
    if (!examId || !token) {
      setError('Сорилын холбоос эсвэл нэвтрэх мэдээлэл дутуу байна.');
      setLoading(false);
      return;
    }

    async function loadExam() {
      setLoading(true);
      setError('');
      setStatusError('');
      setExam(null);
      setMemberExam(null);
      setActiveIndex(0);
      setQuestions({});
      setQuestionError(null);
      setRemainingSeconds(null);
      try {
        const [details, registration] = await Promise.allSettled([
          API.getExamById(examId, token, controller.signal),
          loadMemberExam(controller.signal),
        ]);
        if (controller.signal.aborted) return;
        const examData = readQuizDetails(examId, details.value, registration.value);
        if (!examData) throw details.reason || registration.reason || new Error('Сорилын мэдээлэл олдсонгүй. Холбоосоо шалгана уу.');
        setExam(examData);
        if (initialView === 'result' && registration.value?.info?.examStatus !== 'Дууссан') setShowDetails(true);
        if (registration.status === 'rejected') {
          setStatusError(registration.reason?.message || 'Бүртгэлийн төлөвийг шалгаж чадсангүй.');
          setShowDetails(true);
        }
      } catch (reason) {
        if (!controller.signal.aborted) setError(reason?.message || 'Сорил ачаалж чадсангүй.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    loadExam();
    return () => controller.abort();
  }, [examId, initialView, loadMemberExam, token, reloading]);

  const attempts = useMemo(() => {
    return Array.isArray(memberExam?.shalgaltdun) ? memberExam.shalgaltdun.filter((item) => item?._id) : [];
  }, [memberExam]);
  const attemptId = attempts[activeIndex]?._id;
  useEffect(() => {
    questionScroll.current?.scrollTo({ y: 0, animated: false });
  }, [attemptId]);

  const currentQuestion = questions[attemptId] ?? null;
  const draft = drafts[attemptId];
  const savedText = String(currentQuestion?.studAnswers?.[0]?.value ?? '');
  const textAnswer = draft?.text ?? savedText;
  const answerValues = draft?.fields ?? {};
  const hasDrafts = Object.keys(drafts).length > 0;
  const hasQuestion = Boolean(currentQuestion);
  const questionType = currentQuestion?.testsan_id?.testType || '';
  const examStatus = memberExam?.info?.examStatus || '';
  const isClosed = (memberExam?.shalgalt?.isActive ?? exam?.isActive) === false;
  const isWorking = examStatus === 'Ажиллаж байна';
  const discardCompletedDrafts = useEffectEvent(clearDrafts);
  useEffect(() => {
    if (examStatus === 'Дууссан' && draftsReady && hasDrafts) discardCompletedDrafts();
  }, [examStatus, draftsReady, hasDrafts]);
  useEffect(() => {
    if (showDetails || examStatus !== 'Дууссан' || !examId || !userId || !token) return;
    const controller = new AbortController();
    setResultError('');
    API.getExamResult(examId, userId, token, controller.signal).then((response) => {
      const result = unwrap(response)?.shalgaltdun;
      if (!result) throw new Error('Дүн одоогоор гараагүй байна.');
      if (!controller.signal.aborted) setExamResult(result);
    }).catch((reason) => {
      if (!controller.signal.aborted) setResultError(reason.message);
    });
    return () => controller.abort();
  }, [showDetails, examStatus, examId, userId, token, resultRetry]);
  const progress = attempts.map((item) => questions[item._id] || item);
  const isAnswered = (item) => {
    const type = item.testsan_id?.testType;
    return type !== 'Текст' && item.studAnswers?.some((answer) =>
      ['Нэг сонголттой', 'Олон сонголттой'].includes(type) || String(answer.value ?? '').trim()
    );
  };
  const answeredCount = progress.filter(isAnswered).length;
  const answerableCount = progress.filter((item) => item.testsan_id?.testType !== 'Текст').length;
  const answerDisabled = !draftsReady || saving || remainingSeconds === 0;

  const loadQuestion = useCallback(async (id, signal) => {
    const question = await API.getExamQuestion(id, token, signal);
    if (!signal?.aborted) setQuestions((current) => ({ ...current, [id]: question }));
    return question;
  }, [token]);

  useEffect(() => {
    if (showDetails || !isWorking || !attemptId || !token || hasQuestion) return;
    const controller = new AbortController();
    setQuestionError(null);
    loadQuestion(attemptId, controller.signal).catch((reason) => {
      if (!controller.signal.aborted) setQuestionError({ attemptId, message: reason.message });
    });
    return () => controller.abort();
  }, [showDetails, isWorking, attemptId, token, loadQuestion, hasQuestion, questionRetry]);


  const finishExam = async (automatic = false) => {
    const memberId = memberExam?.info?.member_id || userId;
    if (!isWorking || finishing.current || !examId || !memberId || !token) return;
    finishing.current = true;
    setConfirming(false);
    setSaving(true);
    setError('');
    setFinishError('');
    try {
      const saved = await pendingAnswer.current;
      if (saved === false && !automatic) return;
      await API.finishExam(examId, memberId, token);
      clearDrafts();
      setLeaveAction(null);
      setMemberExam((current) => ({ ...current, info: { ...current.info, examStatus: 'Дууссан' } }));
      refresh({ restart: true });
    } catch (reason) {
      const latest = await loadMemberExam().catch(() => null);
      if (latest?.info?.examStatus === 'Дууссан') {
        clearDrafts();
        refresh({ restart: true });
      }
      else setFinishError(reason?.message || 'Сорил дуусгахад алдаа гарлаа.');
    } finally {
      finishing.current = false;
      setSaving(false);
    }
  };

  const expire = useEffectEvent(() => finishExam(true));
  const duration = memberExam?.info?.memberTime;
  useEffect(() => {
    if (loading || !isWorking) return;
    deadline.current = getQuizDeadline(deadline.current, duration, Date.now());
    let active = true;
    let interval;
    let appState;

    const sync = () => {
      const remaining = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
      setRemainingSeconds(remaining);
      if (remaining === 0 && !finishedByTimer.current) {
        finishedByTimer.current = true;
        expire();
      }
    };
    const restore = async () => {
      const stored = deadlineKey ? readQuizDeadline(await AsyncStorage.getItem(deadlineKey).catch(() => null)) : null;
      if (!active) return;
      if (stored !== null) deadline.current = Math.min(deadline.current ?? stored, stored);
      if (deadline.current === null) return;
      if (deadlineKey) AsyncStorage.setItem(deadlineKey, String(deadline.current)).catch(() => {});
      sync();
      interval = setInterval(sync, 1000);
      appState = AppState.addEventListener('change', (state) => { if (state === 'active') sync(); });
    };
    restore();
    return () => { active = false; clearInterval(interval); appState?.remove(); };
  }, [duration, isWorking, loading, deadlineKey]);

  const saveAnswer = (operation, clearDraft = false) => {
    if (pendingAnswer.current || finishing.current || answerDisabled || !attemptId) return;
    setSaving(true);
    setError('');
    setAnswerStatus({ id: attemptId, state: 'saving' });
    pendingAnswer.current = Promise.resolve().then(operation).then(async () => {
      if (clearDraft) updateDraft(attemptId, null);
      setAnswerStatus({ id: attemptId, state: 'saved' });
      try {
        await loadQuestion(attemptId);
      } catch {
        setQuestionError({ attemptId, message: 'Хариулт хадгалагдлаа. Асуултаа дахин ачаална уу.' });
      }
      return true;
    }).catch((reason) => {
      setAnswerStatus({ id: attemptId, state: 'failed' });
      setError(reason?.message || 'Хариултыг хадгалж чадсангүй.');
      return false;
    }).finally(() => {
      pendingAnswer.current = null;
      if (!finishing.current) setSaving(false);
    });
  };

  const handleRegister = async () => {
    if (enrollmentPending.current || isClosed) return;
    if (!userId || !token) {
      setError('Сорилд орохын тулд сурагчийн эрхээр нэвтэрнэ үү.');
      return;
    }

    const role = user?.role || 'suragch';
    const university = role === 'Student';
    const allowedAimag = Array.isArray(exam?.aimag) ? exam.aimag : [];
    if (!university && allowedAimag.length && !allowedAimag.includes(user?.city)) {
      setError('Таны аймаг энэ сорилд хамрагдах боломжгүй байна.');
      return;
    }

    const name = user?.butenNer || user?.name || `${user?.lastname || ''} ${user?.firstname || ''}`.trim() || user?.loginName || '';
    const school = schoolName((university ? user?.school_id?.name : user?.surguuli) || user?.school);
    const group = university ? user?.class_id?.name :
      user?.angi?.butenNer || user?.angi?.name || user?.buleg?.ner || (typeof user?.buleg === 'string' ? user.buleg : '');
    const memberData = {
      _id: userId,
      member_name: name,
      member_role: role,
      member_school: school,
      member_class: group || '',
      startTime: '',
      endTime: '',
      examStatus: 'Хуваарилсан',
    };

    try {
      enrollmentPending.current = true;
      setJoining(true);
      setError('');
      await API.registerExamMember(examId, memberData, token);
      if (!await loadMemberExam()) throw new Error('Бүртгэлийн төлөв шинэчлэгдээгүй байна. Дахин ачаална уу.');
    } catch (joinError) {
      if (String(joinError?.message).includes('Бүртгэлтэй')) {
        try {
          if (await loadMemberExam()) return;
        } catch {
          // Keep the original registration error below.
        }
      }
      setError(joinError?.message || 'Сорилд бүртгүүлэхэд алдаа гарлаа.');
    } finally {
      enrollmentPending.current = false;
      setJoining(false);
    }
  };

  const handleStart = async () => {
    if (enrollmentPending.current) return;
    const info = memberExam?.info;
    const memberId = info?.member_id || userId;
    if (!info || !memberId || !token) return;
    if ((memberExam?.shalgalt?.isActive ?? exam?.isActive) === false) {
      setError('Сорил одоогоор эхлээгүй байна.');
      return;
    }

    try {
      enrollmentPending.current = true;
      setStarting(true);
      setError('');
      const response = await API.startExam(examId, {
        _id: memberId,
        member_name: info.member_name,
        member_role: info.member_role,
        member_school: info.member_school,
        member_class: info.member_class,
        startTime: '0',
        endTime: '0',
        examStatus: 'Ажиллаж байна',
      }, token);
      if (deadlineKey) await AsyncStorage.removeItem(deadlineKey).catch(() => {});
      deadline.current = null;
      setRemainingSeconds(null);
      finishedByTimer.current = false;
      const startedFromResponse = readQuizMember(response);
      if (startedFromResponse?.info.examStatus === 'Ажиллаж байна' && startedFromResponse.shalgaltdun?.length) {
        setMemberExam(startedFromResponse);
        setShowDetails(false);
        return;
      }
      const started = await loadMemberExam();
      if (started?.info?.examStatus !== 'Ажиллаж байна' || !started.shalgaltdun?.length) {
        throw new Error('Сорилын төлөв шинэчлэгдэж байна. Түр хүлээгээд дахин шалгана уу.');
      }
      setShowDetails(false);
    } catch (startError) {
      if (startError?.status !== 401 && startError?.status !== 403) {
        const latest = await loadMemberExam().catch(() => null);
        if (latest?.info?.examStatus === 'Ажиллаж байна' && latest.shalgaltdun?.length) {
          setShowDetails(false);
          return;
        }
      }
      setError(startError?.message || 'Сорил эхлүүлэхэд алдаа гарлаа.');
    } finally {
      enrollmentPending.current = false;
      setStarting(false);
    }
  };

  const saveChoice = async (choice) => {
    if (!currentQuestion || answerDisabled) return;
    const answers = currentQuestion.studAnswers || [];
    let nextAnswers;
    if (questionType === 'Олон сонголттой') {
      const existing = answers.findIndex((item) => item._id === choice._id);
      nextAnswers = [...answers];
      if (existing >= 0) nextAnswers.splice(existing, 1);
      else nextAnswers.push({ _id: choice._id, value: '' });
      const max = Number(currentQuestion?.tooZuv || currentQuestion?.testsan_id?.tooZuv || 0);
      if (max > 0 && nextAnswers.length > max) {
        setError(`Энэ асуултад ${max} хариулт сонгоно уу.`);
        return;
      }
    } else {
      nextAnswers = [{ _id: choice._id, value: '' }];
    }

    saveAnswer(() => API.saveExamWork(currentQuestion._id, currentQuestion.testsan_id?._id, nextAnswers, token));
  };

  const saveWrittenAnswer = () => {
    if (!currentQuestion) return;
    const testId = currentQuestion.testsan_id?._id;
    const existing = currentQuestion.studAnswers?.[0];
    saveAnswer(() => existing?._id
      ? API.updateExamAnswer(currentQuestion._id, { _id: existing._id, value: textAnswer }, testId, token)
      : API.saveExamWork(currentQuestion._id, testId, [questionType === 'Эсээ' ? { _id: testId, value: textAnswer } : { value: textAnswer }], token), true);
  };

  const openFields = currentQuestion?.studAnswers?.length
    ? currentQuestion.studAnswers : currentQuestion?.testsan_id?.answers ?? [];

  const saveOpenAnswers = () => {
    if (!currentQuestion) return;
    const testId = currentQuestion.testsan_id?._id;
    saveAnswer(async () => {
      if (!currentQuestion.studAnswers?.length) {
        await API.saveExamWork(currentQuestion._id, testId, openFields.map(({ _id, answer }) => ({
          _id, answer, value: answerValues[_id] ?? '',
        })), token);
        return;
      }
      for (const answer of openFields) {
        if (!(answer._id in answerValues) || answerValues[answer._id] === String(answer.value ?? '')) continue;
        await API.updateExamAnswer(currentQuestion._id, { _id: answer._id, value: answerValues[answer._id] }, testId, token);
      }
    }, true);
  };

  const changeText = (value) => updateDraft(attemptId, value === savedText ? null : { text: value });
  const changeOpenField = (id, value, savedValue) => {
    const fields = { ...answerValues };
    if (value === savedValue) delete fields[id];
    else fields[id] = value;
    updateDraft(attemptId, Object.keys(fields).length ? { fields } : null);
  };

  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'web' || showDetails || !isWorking) return;

    const handleKeyDown = (event) => {
      const key = event.key.toLowerCase();
      const hasModifier = event.ctrlKey || event.metaKey;
      const opensDevTools = (event.ctrlKey && event.shiftKey) || (event.metaKey && event.altKey);
      const blocked = ['f5', 'f11', 'f12'].includes(key) ||
        (hasModifier && ['r', 's', 'p', 'u'].includes(key)) ||
        (opensDevTools && ['i', 'j', 'c'].includes(key)) ||
        (event.ctrlKey && event.metaKey && key === 'f');

      if (blocked) event.preventDefault();
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [showDetails, isWorking]));

  usePreventRemove(!showDetails && isWorking && (hasDrafts || saving), ({ data }) => {
    if (saving || pendingAnswer.current) {
      setError('Хариулт хадгалагдаж байна. Түр хүлээнэ үү.');
      return;
    }
    setLeaveAction(data.action);
  });

  const retryQuestion = () => {
    setQuestions((current) => {
      const next = { ...current };
      delete next[attemptId];
      return next;
    });
    setQuestionRetry((count) => count + 1);
  };
  const selectQuestion = (index) => {
    if (saving || pendingAnswer.current || index < 0 || index >= attempts.length) return;
    setError('');
    setActiveIndex(index);
  };

  const exitButton = (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={() => navigation.goBack()}
      className="mt-2 min-h-[48px] items-center justify-center px-4"
    >
      <Text className="text-sm font-semibold text-brand-800">{showDetails ? 'Буцах' : 'Сорилоос гарах'}</Text>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <ScreenWrapper headerHidden>
        <View className="items-center">
          <ActivityIndicator size="large" color={colors.brand[700]} />
          <Text className="mt-3 text-slate-600">Сорил ачаалж байна...</Text>
          {exitButton}
        </View>
      </ScreenWrapper>
    );
  }

  if (error && !exam) {
    return (
      <ScreenWrapper headerHidden scroll>
        <View className="rounded-3xl border border-rose-200 bg-white p-6">
          <Text className="text-xl font-extrabold text-slate-900">Сорил нээгдсэнгүй</Text>
          <Text className="mt-2 text-rose-700">{error}</Text>
          <CustomButton title="Дахин ачаалах" onPress={() => setReloading((value) => value + 1)} />
        </View>
        {exitButton}
      </ScreenWrapper>
    );
  }

  const examTitle = memberExam?.shalgalt?.name || exam?.name || 'Сорил';
  const detailHeader = (
    <View className="rounded-2xl bg-slate-950 px-4 py-3">
      <Text accessibilityRole="header" className="text-base font-extrabold text-white">{examTitle}</Text>
    </View>
  );

  if (showDetails || !memberExam || examStatus === 'Хуваарилсан') {
    const date = formatQuizDate(exam?.examDate);
    const schedule = exam?.isStartTime === false ? 'Хэзээ ч өгөх боломжтой'
      : date || (exam?.isStartTime ? 'Эхлэх цаг тодорхойгүй' : '');
    const examTime = exam?.examTime ?? memberExam?.shalgalt?.examTime;
    const questionCount = exam?.questionCount ?? (attempts.length || null);
    const introduction = plainText(exam?.introduction ?? memberExam?.shalgalt?.introduction);
    const facts = [
      ['Ангилал', exam?.examType],
      ['Хичээл', exam?.lessonName],
      ['Эхлэх цаг', schedule],
      ['Үргэлжлэх хугацаа', Number(examTime) > 0 ? `${examTime} минут` : ''],
      ['Даалгаврын тоо', questionCount],
    ].filter(([, value]) => value != null && value !== '');
    const reload = () => setReloading((value) => value + 1);

    let action;
    if (statusError) action = <CustomButton title="Төлөв дахин шалгах" variant="outline" onPress={reload} />;
    else if (isWorking) action = <CustomButton title="Сорил үргэлжлүүлэх" onPress={() => { setError(''); setShowDetails(false); }} />;
    else if (examStatus === 'Дууссан') action = <CustomButton title="Дүн харах" onPress={() => setShowDetails(false)} />;
    else if (examStatus === 'Хуваарилсан') action = <CustomButton title="Сорил эхлүүлэх" onPress={handleStart} loading={starting} disabled={isClosed} />;
    else if (!memberExam) action = <CustomButton title="Сорилд бүртгүүлэх" onPress={handleRegister} loading={joining} disabled={isClosed} />;
    else action = <CustomButton title="Төлөв шинэчлэх" variant="outline" onPress={reload} />;

    return (
      <ScreenWrapper headerHidden scroll pinnedHeader={detailHeader}>
        <View className="rounded-xl2 border border-line bg-surface p-5 shadow-card">
          <Text accessibilityRole="header" className="text-xl font-extrabold text-ink">Сорилын дэлгэрэнгүй</Text>
          {!!examStatus && <Text className="mt-1 text-sm font-bold text-brand-700">
            {examStatus === 'Хуваарилсан' ? 'Бүртгүүлсэн' : examStatus}
          </Text>}
          {facts.length > 0 && <View className="mt-4 rounded-2xl bg-slate-50 px-4">
            {facts.map(([label, value], index) => (
              <View key={label} className={`py-3 ${index ? 'border-t border-line' : ''}`}>
                <Text className="text-sm font-semibold text-slate-600">{label}</Text>
                <Text className="mt-0.5 font-extrabold text-ink">{value}</Text>
              </View>
            ))}
          </View>}
          {!!introduction && (
            <View className="mt-5">
              <Text accessibilityRole="header" className="mb-1 font-extrabold text-ink">Заавар</Text>
              <Text className="leading-6 text-slate-700">{introduction}</Text>
            </View>
          )}
          {(isClosed && !isWorking && examStatus !== 'Дууссан') && <Text className="mt-4 font-bold text-amber-800">Сорил одоогоор хаалттай байна.</Text>}
          <InlineNotice message={statusError || error} />
          {action}
          {!!error && !statusError && <CustomButton title="Төлөв шинэчлэх" variant="outline" onPress={reload} disabled={joining || starting || saving} />}
        </View>
        {exitButton}
      </ScreenWrapper>
    );
  }

  if (examStatus === 'Дууссан') {
    const earned = quizScore(examResult?.onooZuvHariu);
    const total = quizScore(examResult?.onooNiitTest);
    const score = quizScore(examResult?.unelgee?.dun) ?? (earned !== null && total > 0 ? earned / total * 100 : null);
    const percent = score === null ? null : Math.round(score * 100) / 100;
    const published = (memberExam?.shalgalt?.isOpenAnswer ?? exam?.isOpenAnswer) === true;
    const metrics = examResult ? [
      ['Авсан оноо', earned, 'Нийт оноо', total],
      ['Зөв хариулсан', examResult.tooZuvHariu, 'Нийт даалгавар', examResult.niitTest],
    ] : [];

    return (
      <ScreenWrapper headerHidden scroll pinnedHeader={detailHeader}>
        <View className="mb-3 rounded-xl2 bg-hero p-5">
          <Text className="text-sm font-bold text-brand-200">Сорил дууссан</Text>
          <View className="mt-1 flex-row flex-wrap items-center justify-between gap-2">
            <Text accessibilityRole="header" className="text-2xl font-extrabold text-white">Таны гүйцэтгэл</Text>
            {percent !== null && <Text className="text-3xl font-extrabold text-white">{percent}%</Text>}
          </View>
          {percent !== null && (
            <View accessibilityRole="progressbar" accessibilityLabel="Нийт гүйцэтгэлийн хувь"
              accessibilityValue={{ min: 0, max: 100, now: Math.min(percent, 100) }}
              className="mt-4 h-2 overflow-hidden rounded-full bg-slate-700">
              <View className="h-full rounded-full bg-brand-400" style={{ width: `${Math.min(percent, 100)}%` }} />
            </View>
          )}
        </View>
        {metrics.length > 0 ? (
          <View className="gap-3">
            {metrics.map(([leftLabel, leftValue, rightLabel, rightValue]) => (
              <View key={leftLabel} className="flex-row gap-3">
                {[[leftLabel, leftValue], [rightLabel, rightValue]].map(([label, value]) => (
                  <View key={label} className="min-w-0 flex-1 rounded-xl2 border border-line bg-surface p-3 shadow-card">
                    <Text className="text-sm font-bold text-mutedText">{label}</Text>
                    <Text className="mt-1 text-xl font-extrabold text-ink">{value ?? '—'}</Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        ) : (
          <View className="rounded-xl2 border border-line bg-surface p-4">
            {resultError ? (
              <>
                <InlineNotice message={resultError} />
                <CustomButton title="Дүн дахин ачаалах" variant="outline" onPress={() => setResultRetry((value) => value + 1)} />
              </>
            ) : <Text accessibilityLiveRegion="polite" className="text-mutedText">Дүн ачаалж байна…</Text>}
          </View>
        )}
        <View className="mt-2">
          <CustomButton title="Миний сорил" onPress={() => navigation.popTo('QuizList', { tab: 'mine' })} />
          <CustomButton title="Сорилын дэлгэрэнгүй" variant="outline" onPress={() => setShowDetails(true)} />
        </View>
        {!!examResult && <ResultQuestions result={examResult} published={published} />}
      </ScreenWrapper>
    );
  }

  if (!isWorking) {
    return (
      <ScreenWrapper headerHidden scroll>
        <View className="rounded-3xl border border-amber-200 bg-amber-50 p-5">
          <Text className="font-bold text-amber-900">Сорилын төлөв: {examStatus}</Text>
          <CustomButton title="Төлөв шинэчлэх" variant="outline" onPress={() => setReloading((value) => value + 1)} />
        </View>
        {exitButton}
      </ScreenWrapper>
    );
  }

  const pinnedHeader = (
    <View className="rounded-2xl bg-slate-950 px-4 py-3">
        <Text accessibilityRole="header" className="text-sm font-semibold text-brand-100">{examTitle}</Text>
        <View className="mt-1 flex-row items-center justify-between">
          <View>
            <Text className="text-xs font-semibold text-brand-200">Үлдсэн хугацаа</Text>
            <Text className={`mt-1 text-2xl font-extrabold ${remainingSeconds !== null && remainingSeconds <= 60 ? 'text-amber-200' : 'text-white'}`}>{remainingSeconds === null ? '—:—' : formatTime(remainingSeconds)}</Text>
          </View>
          <View className="items-end">
            <Text className="text-xs text-brand-200">Хариулсан</Text>
            <Text className="mt-1 text-lg font-bold text-white">{answeredCount}/{answerableCount}</Text>
          </View>
        </View>
        <View className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/20">
          <View style={{ width: `${answerableCount ? (answeredCount / answerableCount) * 100 : 0}%` }} className="h-full rounded-full bg-brand-300" />
        </View>
      </View>
  );
  return (
    <ScreenWrapper headerHidden scroll pinnedHeader={pinnedHeader} scrollRef={questionScroll}>
      <InlineNotice message={error} />
      <InlineNotice message={storageError ? 'Нооргийг төхөөрөмж дээр хадгалах боломжгүй байна. Хариултаа серверт хадгална уу.' : ''} />

      {attempts.length > 0 && (
        <QuestionNavigator current={activeIndex} blocked={saving} onSelect={selectQuestion}
          questions={progress.map((item) => ({
            id: item._id,
            state: drafts[item._id] ? 'draft' : isAnswered(item) ? 'saved' : '',
          }))} />
      )}

      {questionError && questionError.attemptId === attemptId ? (
        <View className="mt-3 rounded-3xl border border-rose-200 bg-white p-5">
          <Text accessibilityRole="alert" className="text-rose-700">{questionError.message || 'Асуулт ачаалж чадсангүй.'}</Text>
          <CustomButton title="Асуулт дахин ачаалах" onPress={retryQuestion} />
        </View>
      ) : attemptId && !currentQuestion ? (
        <ActivityIndicator size="large" color={colors.brand[700]} accessibilityLabel="Асуулт ачаалж байна" />
      ) : currentQuestion ? (
        <View className="mt-3 rounded-[24px] border border-line bg-white p-4">
          <View className="mb-4 flex-row flex-wrap items-center justify-between gap-2">
            <Text className="rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700">{questionType || 'Даалгавар'}</Text>
            {answerStatus?.id === attemptId && answerStatus.state === 'saving' ? (
              <Text accessibilityLiveRegion="polite" className="text-xs font-bold text-slate-600">Хадгалж байна…</Text>
            ) : !!draft ? (
              <Text accessibilityLiveRegion="polite" className="text-xs font-bold text-amber-800">Хадгалаагүй ноорог</Text>
            ) : answerStatus?.id === attemptId && answerStatus.state === 'failed' ? (
              <Text accessibilityLiveRegion="polite" className="text-xs font-bold text-rose-700">Хадгалж чадсангүй. Дахин оролдоно уу.</Text>
            ) : isAnswered(currentQuestion) && (
              <Text accessibilityLiveRegion="polite" className="text-xs font-bold text-emerald-700">Хадгалагдсан</Text>
            )}
          </View>
          <Text className="text-lg font-bold leading-7 text-slate-900">{plainText(currentQuestion.testsan_id?.question || 'Асуултын текст олдсонгүй')}</Text>
          {extractImageUris(currentQuestion.testsan_id?.question).map((uri, index) => (
            <Image key={`${uri}-${index}`} source={{ uri }} resizeMode="contain" className="mt-3 h-56 w-full rounded-xl bg-slate-50" />
          ))}

          {(questionType === 'Нэг сонголттой' || questionType === 'Олон сонголттой') && (
            <View className="mt-5">
              {(currentQuestion.testsan_id?.answers || []).map((choice, index) => {
                const selected = (currentQuestion.studAnswers || []).some((answer) => answer._id === choice._id);
                return (
                  <TouchableOpacity
                    key={choice._id || index}
                    accessibilityRole="button"
                    accessibilityState={{ selected, disabled: answerDisabled }}
                    disabled={answerDisabled}
                    onPress={() => saveChoice(choice)}
                    className={`mb-3 flex-row items-start rounded-2xl border p-4 ${selected ? 'border-brand-500 bg-brand-50' : 'border-line bg-white'}`}
                  >
                    <View className={`mr-3 mt-0.5 h-5 w-5 items-center justify-center rounded-full border ${selected ? 'border-brand-600 bg-brand-600' : 'border-slate-300 bg-white'}`}>
                      {selected && <Ionicons name="checkmark" size={14} color="#ffffff" />}
                    </View>
                    <View className="flex-1">
                      {!!plainText(choice.answer || '') && <Text className="leading-6 text-slate-800">{plainText(choice.answer || '')}</Text>}
                      {extractImageUris(choice.answer).map((uri, imageIndex) => (
                        <Image key={`${uri}-${imageIndex}`} source={{ uri }} resizeMode="contain" className="mt-2 h-32 w-full rounded-lg bg-slate-50" />
                      ))}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {['Нөхөх', 'Эсээ'].includes(questionType) && (
            <View className="mt-5">
              <TextInput
                accessibilityLabel="Сорилын хариулт"
                editable={!answerDisabled}
                value={textAnswer}
                onChangeText={changeText}
                multiline={questionType === 'Эсээ'}
                textAlignVertical={questionType === 'Эсээ' ? 'top' : 'center'}
                placeholder={questionType === 'Эсээ' ? 'Эсээгээ бичнэ үү...' : 'Хариултаа бичнэ үү...'}
                className={`rounded-2xl border border-line bg-slate-50 px-4 text-base text-slate-900 ${questionType === 'Эсээ' ? 'min-h-40 py-4' : 'h-14'}`}
              />
              <CustomButton title="Хариулт хадгалах" onPress={saveWrittenAnswer} loading={saving} disabled={answerDisabled || !draft} />
            </View>
          )}

          {questionType === 'Задгай даалгавар' && (
            <View className="mt-5">
              {openFields.length ? openFields.map((answer, index) => (
                <View key={answer._id || index} className="mb-3">
                  <Text className="mb-1 text-sm font-semibold text-slate-600">{plainText(answer.answer || `Хариулт ${index + 1}`)}</Text>
                  <TextInput
                    accessibilityLabel={plainText(answer.answer || 'Хариулт ' + (index + 1))}
                    editable={!answerDisabled}
                    value={answerValues[answer._id] ?? (currentQuestion.studAnswers?.length ? String(answer.value ?? '') : '')}
                    onChangeText={(value) => changeOpenField(answer._id, value, currentQuestion.studAnswers?.length ? String(answer.value ?? '') : '')}
                    placeholder="Хариултаа оруулна уу"
                    className="h-14 rounded-2xl border border-line bg-slate-50 px-4 text-base text-slate-900"
                  />
                </View>
              )) : (
                <Text className="leading-6 text-slate-600">Хариулах талбар олдсонгүй.</Text>
              )}
              <CustomButton title="Хариулт хадгалах" onPress={saveOpenAnswers} loading={saving} disabled={answerDisabled || !draft} />
            </View>
          )}

          {questionType === 'Текст' && (
            <View className="mt-4 rounded-2xl bg-slate-50 p-4">
              <Text className="text-sm leading-6 text-slate-600">Энэ хэсэг нь тайлбар мэдээлэл байна.</Text>
            </View>
          )}

          <View className="mt-6 flex-row gap-3">
            <TouchableOpacity
              accessibilityRole="button"
              disabled={saving || activeIndex <= 0}
              onPress={() => selectQuestion(activeIndex - 1)}
              className={`flex-1 items-center rounded-2xl py-3 ${activeIndex <= 0 ? 'bg-slate-100' : 'bg-slate-800'}`}
            >
              <Text className={`font-bold ${activeIndex <= 0 ? 'text-slate-400' : 'text-white'}`}>Өмнөх</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              disabled={saving || activeIndex >= attempts.length - 1}
              onPress={() => selectQuestion(activeIndex + 1)}
              className={`flex-1 items-center rounded-2xl py-3 ${activeIndex >= attempts.length - 1 ? 'bg-slate-100' : 'bg-brand-600'}`}
            >
              <Text className={`font-bold ${activeIndex >= attempts.length - 1 ? 'text-slate-400' : 'text-white'}`}>Дараах</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View className="rounded-3xl bg-white p-5">
          <Text className="text-slate-600">Сорилын даалгавар ачаалагдсангүй.</Text>
          <CustomButton title="Дахин ачаалах" variant="outline" onPress={() => setReloading((value) => value + 1)} />
        </View>
      )}

      {!!finishError && <InlineNotice message={`Сорил илгээгдсэн эсэхийг баталгаажуулж чадсангүй. ${finishError}`} />}
      <CustomButton title={finishError ? "Дахин илгээх" : "Сорил дуусгах"} variant="danger"
        onPress={() => remainingSeconds === 0 ? finishExam(true) : setConfirming(true)} loading={saving} />
      {exitButton}
      {confirming && (
        <ConfirmDialog title="Сорилыг дуусгах уу?"
          message={hasDrafts ? 'Хадгалаагүй ноорог байна. Зөвхөн хадгалсан хариулт илгээгдэнэ.' : 'Хадгалсан хариултыг илгээнэ.'}
          cancelLabel="Үргэлжлүүлэх" confirmLabel="Дуусгах"
          onCancel={() => setConfirming(false)} onConfirm={() => finishExam()} />
      )}
      {leaveAction && (
        <ConfirmDialog title="Сорилоос гарах уу?"
          message={storageError ? 'Сорилын хугацаа үргэлжилнэ. Хадгалаагүй ноорог алдагдаж болзошгүй.' : 'Сорилын хугацаа үргэлжилнэ. Ноорог энэ төхөөрөмж дээр үлдэнэ.'}
          cancelLabel="Сорилдоо үлдэх" confirmLabel="Сорилоос гарах" onCancel={() => setLeaveAction(null)}
          onConfirm={() => { setLeaveAction(null); navigation.dispatch(leaveAction); }} />
      )}
    </ScreenWrapper>
  );
}
