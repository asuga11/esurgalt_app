import React, { useCallback, useState } from 'react';
import colors from '../ui/colors.cjs';
import { Pressable, View } from 'react-native';
import { Text } from '../ui/Typography';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from '../ui/Ionicons';
import CollectionState from '../components/CollectionState';
import FormInput from '../components/FormInput';
import BottomNavigationBar from '../components/BottomNavigationBar';
import ScreenWrapper from '../components/ScreenWrapper';
import InlineNotice from '../components/InlineNotice';
import ChoiceTabs from '../components/ChoiceTabs';
import CustomButton from '../components/CustomButton';
import { useAuth } from '../context/AuthContext';
import { useLearningActivity } from '../context/LearningActivityContext';
import API from '../services/api';
import { groupMyQuizzes } from '../services/quizEnrollment';
import { formatQuizDate } from '../services/quizDetails';

const EXAM_TYPE = 'ЭЕШ-ын сорил';
const statusLabels = { 'Хуваарилсан': 'Бүртгүүлсэн', 'Ажиллаж байна': 'Ажиллаж байна', 'Дууссан': 'Дууссан' };
const quizTabs = [['all', 'Бүх сорил'], ['mine', 'Миний сорил']];
const newestFirst = (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0);

export default function QuizListScreen({ navigation, route }) {
  const { token } = useAuth();
  const { exams: myExams, refresh, loading, examError } = useLearningActivity();
  const requestedTab = route.params?.tab;
  const [tab, setTab] = useState(requestedTab === 'mine' ? 'mine' : 'all');
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));
  useFocusEffect(useCallback(() => {
    if (requestedTab !== 'mine' && requestedTab !== 'all') return;
    setTab(requestedTab);
    navigation.setParams({ tab: undefined });
  }, [navigation, requestedTab]));

  return (
    <ScreenWrapper scroll bottomBar={<BottomNavigationBar active="quiz" navigation={navigation} />}>
      <ChoiceTabs label="Сорилын жагсаалт" options={quizTabs} value={tab} onChange={setTab} />
      {tab === 'mine' ? (
        <MyQuizzes exams={myExams} loading={loading} error={examError} refresh={refresh}
          onBrowse={() => setTab('all')} onOpen={(examId) => navigation.navigate('Quiz', { examId })} />
      ) : <PublicQuizzes navigation={navigation} token={token} myExams={myExams} />}
    </ScreenWrapper>
  );
}

function MyQuizzes({ exams, loading, error, refresh, onBrowse, onOpen }) {
  const { completed, working, assigned } = groupMyQuizzes(exams);
  if (!exams && loading) return <CollectionState state="loading" title="Миний сорилыг ачаалж байна…" />;
  if (!exams && error) return <CollectionState state="error" title="Миний сорилыг ачаалж чадсангүй" action={() => refresh()} />;

  return (
    <>
      {error && <CollectionState state="error" title="Сорилуудыг шинэчилж чадсангүй"
        detail="Сүүлд ачаалсан жагсаалтыг харуулж байна." action={() => refresh()} />}
      <Text accessibilityRole="header" className="mb-2 text-lg font-extrabold text-ink">Дууссан сорил ({completed.length})</Text>
      {completed.length ? (
        <View className="mb-4 gap-3">
          {completed.map((exam) => <QuizCard key={exam._id} exam={exam} status={exam.status} onOpen={onOpen} showCompletion />)}
        </View>
      ) : (
        <CollectionState state="empty" title="Одоогоор дуусгасан сорил алга"
          actionLabel={working.length || assigned.length ? undefined : 'Бүх сорил үзэх'}
          action={working.length || assigned.length ? undefined : onBrowse} />
      )}
      {[[working, 'Үргэлжлүүлэх сорил'], [assigned, 'Бүртгүүлсэн сорил']].map(([items, title]) => items.length > 0 && (
        <View key={title} className="mb-4 gap-3">
          <Text accessibilityRole="header" className="text-lg font-extrabold text-ink">{title} ({items.length})</Text>
          {items.map((exam) => <QuizCard key={exam._id} exam={exam} status={exam.status} onOpen={onOpen} />)}
        </View>
      ))}
      {!error && <CustomButton compact title="Жагсаалт шинэчлэх" variant="outline" onPress={() => refresh()} loading={loading} />}
    </>
  );
}

function PublicQuizzes({ navigation, token, myExams }) {
  const [types, setTypes] = useState([EXAM_TYPE]);
  const [category, setCategory] = useState(EXAM_TYPE);
  const [typeError, setTypeError] = useState(false);
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('');
  const [retry, setRetry] = useState(0);
  const loadExams = () => setRetry((value) => value + 1);
  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    API.getExamTypes(token, controller.signal).then((items) => {
      if (controller.signal.aborted) return;
      const next = [...new Set([EXAM_TYPE, ...items])];
      setTypes(next);
      setCategory((current) => next.includes(current) ? current : EXAM_TYPE);
      setTypeError(false);
    }).catch(() => {
      if (!controller.signal.aborted) setTypeError(true);
    });
    return () => controller.abort();
  }, [token, retry]));

  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    setLoading(true);
    setExams([]);
    setError('');
    const showItems = (items) => {
      if (!controller.signal.aborted) setExams(items.sort(newestFirst));
    };
    API.getExamsByType(category, token, controller.signal, showItems)
      .then((items) => {
        showItems(items);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [category, token, retry]));

  const subjects = [...new Set(exams.map((exam) => exam.lessonName?.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'mn'));
  const myStatuses = new Map((myExams || []).map((entry) => [String(entry.shalgalt?._id), entry.info?.examStatus]));
  const terms = query.normalize('NFKC').trim().toLocaleLowerCase('mn').split(/\s+/).filter(Boolean);
  const filtered = exams.filter(({ name, lessonName }) =>
    (!subject || lessonName?.trim() === subject) &&
    terms.every((term) => `${name || ''} ${lessonName || ''}`.normalize('NFKC').toLocaleLowerCase('mn').includes(term))
  );

  return (
    <>
      <FilterChoices label="Сорилын ангилал" options={types} value={category} onChange={(value) => {
        if (value === category) return;
        setExams([]);
        setLoading(true);
        setCategory(value);
        setSubject('');
      }} />
      <InlineNotice message={typeError ? 'Бусад ангиллыг ачаалж чадсангүй.' : ''} />
      {typeError && <Pressable accessibilityRole="button" onPress={loadExams} className="mb-2 min-h-[44px] justify-center">
        <Text className="font-bold text-brand-700">Ангилал дахин ачаалах</Text>
      </Pressable>}

      <Pressable accessibilityRole="button" accessibilityLabel="QR код уншуулах"
        onPress={() => navigation.navigate('QRScanner')}
        className="mb-4 min-h-[58px] flex-row items-center gap-3 rounded-[20px] border border-brand-200 bg-brand-50 px-3">
        <View className="h-10 w-10 items-center justify-center rounded-[14px] bg-brand-700">
          <Ionicons name="qr-code-outline" size={21} color="#ffffff" />
        </View>
        <Text className="min-w-0 flex-1 font-extrabold text-brand-950">QR кодоор сорилд орох</Text>
        <Ionicons name="arrow-forward" size={19} color={colors.brand[800]} />
      </Pressable>

      {exams.length > 0 && (
        <View className="mb-3">
          <FormInput icon="search-outline" label="Сорил хайх" value={query} onChangeText={setQuery} placeholder="Нэр эсвэл хичээлээр хайх" />
          {subjects.length > 0 && <FilterChoices label="Хичээл" options={['', ...subjects]} value={subject} onChange={setSubject} />}
          <Text accessibilityLiveRegion="polite" className="text-sm font-semibold text-slate-600">
            {filtered.length} / {exams.length} сорил{loading ? ' · Үргэлжлүүлэн ачаалж байна…' : ''}
          </Text>
        </View>
      )}
      {!!error && (
        <CollectionState state="error" title="Сорил ачаалж чадсангүй" detail={error} action={loadExams} />
      )}
      {loading && !exams.length ? (
        <CollectionState state="loading" title={`${category} ачаалж байна…`} />
      ) : !error && exams.length === 0 ? (
        <CollectionState state="empty" title="Энэ ангилалд одоогоор сорил алга"
          actionLabel="Шинэчилж шалгах" action={loadExams} />
      ) : !loading && !error && filtered.length === 0 ? (
        <CollectionState state="empty" title="Хайлттай тохирох сорил олдсонгүй"
          actionLabel="Шүүлтүүр арилгах" action={() => { setQuery(''); setSubject(''); }} />
      ) : (
        <View className="gap-3">
          {filtered.map((exam) => <QuizCard key={exam._id} exam={exam} fallbackTitle={category}
            status={myStatuses.get(String(exam._id))} onOpen={(examId) => navigation.navigate('Quiz', { examId })} />)}
        </View>
      )}

    </>
  );
}

function QuizCard({ exam, status, fallbackTitle = 'Сорил', onOpen, showCompletion = false }) {
  const date = formatQuizDate(showCompletion ? exam.completedAt : exam.examDate);
  const closed = status !== 'Дууссан' && status !== 'Ажиллаж байна' && exam.isActive === false;
  const statusLabel = closed ? 'Хаалттай' : statusLabels[status];
  const title = exam.name || fallbackTitle;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={[title, statusLabel, 'Дэлгэрэнгүй'].filter(Boolean).join('. ')}
      onPress={() => onOpen(exam._id)} className="rounded-2xl border border-line bg-white p-4 active:bg-brand-50">
      <View className="flex-row items-start justify-between gap-3">
        <View className="min-w-0 flex-1">
          <Text className="text-lg font-extrabold text-ink">{title}</Text>
          {!!exam.lessonName && <Text className="mt-1 text-sm font-semibold text-brand-700">{exam.lessonName}</Text>}
        </View>
        <View className="h-9 w-9 items-center justify-center rounded-full bg-brand-50">
          <Ionicons name={showCompletion ? 'checkmark-done-outline' : 'arrow-forward'} size={19} color={colors.brand[800]} />
        </View>
      </View>
      {(!!exam.examTime || !!date) && <View className="mt-3 flex-row flex-wrap gap-x-5 gap-y-2">
        {!!exam.examTime && <Text className="text-sm text-slate-600">
          <Ionicons name="time-outline" size={14} color="#64748b" /> {exam.examTime} минут
        </Text>}
        {!!date && <Text className="text-sm text-slate-600">
          <Ionicons name="calendar-outline" size={14} color="#64748b" /> {showCompletion ? `Дуусгасан ${date}` : date}
        </Text>}
      </View>}
      <View className="mt-3 flex-row items-center justify-between gap-2">
        <Text className="text-sm font-extrabold text-brand-800">Дэлгэрэнгүй</Text>
        {!!statusLabel && <Text className={`rounded-full px-2.5 py-1 text-xs font-bold ${closed ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'}`}>
          {statusLabel}
        </Text>}
      </View>
    </Pressable>
  );
}

function FilterChoices({ label, options, value, onChange }) {
  return (
    <View className="mb-4">
      <Text className="mb-1 text-sm font-bold text-slate-700">{label}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} className="flex-row flex-wrap gap-2">
        {options.map((option) => (
          <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked: option === value }}
            onPress={() => onChange(option)} className={`min-h-[44px] justify-center rounded-xl border px-3 ${option === value ? 'border-brand-200 bg-brand-100' : 'border-line bg-white'}`}>
            <Text className={`text-sm font-bold ${option === value ? 'text-brand-800' : 'text-slate-700'}`}>{option || 'Бүгд'}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
