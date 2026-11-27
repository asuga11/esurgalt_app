import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import colors from '../ui/colors.cjs';
import { ActivityIndicator, Image, Pressable, View } from 'react-native';
import { Text } from '../ui/Typography';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from '../ui/Ionicons';
import ScreenWrapper from '../components/ScreenWrapper';
import CollectionState from '../components/CollectionState';
import InlineNotice from '../components/InlineNotice';
import CustomButton from '../components/CustomButton';
import { useAuth } from '../context/AuthContext';
import API, { SERVER_URL } from '../services/api';
import { coursePricing, findCourseEnrollment, findResumeLesson, formatAmount, getCourseLessonRows, getLessonMedia, lastLessonKey, readLearningCourse } from '../services/courses';

function PaymentDetails({ course, amount, submitted, busy, error, onRequest, onRefresh }) {
  const [confirm, setConfirm] = useState(false);
  const fields = [
    ['Мөнгөн дүн', formatAmount(amount)],
    ['Банк', course.tulbur_bank],
    ['Дансны дугаар', course.tulbur_dans],
    ['Данс эзэмшигч', course.tulbur_ezen],
    ['Гүйлгээний утга', course.tulbur_utga],
  ];
  return (
    <View className="mb-4 rounded-xl2 border border-brand-200 bg-brand-50 p-4">
      <Text accessibilityRole="header" className="text-lg font-extrabold text-brand-950">Сургалт худалдаж авах</Text>
      {submitted && <Text accessibilityLiveRegion="polite" className="mt-2 font-bold text-brand-900">Хүсэлт илгээсэн · Эрх идэвхжихийг хүлээж байна</Text>}
      <Text className="mt-2 leading-6 text-slate-700">
        Төлбөрөө доорх данс руу шилжүүлж, сургалтын эрх идэвхжүүлэх хүсэлт илгээнэ үү.
      </Text>
      <View className="mt-2">
        {fields.map(([label, value]) => (value == null || value === '' ? null : (
          <View key={label} className="border-b border-brand-100 py-2">
            <Text className="text-sm text-slate-600">{label}</Text>
            <Text selectable className="font-bold text-slate-900">{String(value)}</Text>
          </View>
        )))}
      </View>
      {!!course.tulbur_info && <Text className="mt-3 leading-6 text-slate-700">{course.tulbur_info}</Text>}
      {!!error && <View className="mt-3"><InlineNotice message={error} /></View>}
      {submitted ? (
        <CustomButton title="Эрх шинэчлэх" variant="outline" onPress={onRefresh} />
      ) : confirm ? (
        <>
          <Text className="mt-4 font-semibold text-slate-900">Төлбөрийн мэдээллээ шалгасан бол хүсэлтээ илгээнэ үү.</Text>
          <CustomButton title="Хүсэлт баталгаажуулах" loading={busy} onPress={onRequest} />
          <CustomButton title="Буцах" variant="outline" disabled={busy} onPress={() => setConfirm(false)} />
        </>
      ) : (
        <CustomButton title="Худалдан авах хүсэлт илгээх" onPress={() => setConfirm(true)} />
      )}
    </View>
  );
}

function CourseDetails({ courseId, user, token, navigation }) {
  const memberId = user?._id || user?.id;
  const [course, setCourse] = useState(null);
  const [courseError, setCourseError] = useState('');
  const [access, setAccess] = useState({ status: 'loading', enrollment: null });
  const [attempt, setAttempt] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [purchaseError, setPurchaseError] = useState('');
  const [lastLocalLesson, setLastLocalLesson] = useState(null);
  const sending = useRef(false);
  const reload = () => setAttempt((value) => value + 1);

  const courseTitle = course?.name || 'Сургалт';
  useLayoutEffect(() => {
    navigation.setOptions({ title: courseTitle });
  }, [navigation, courseTitle]);

  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    setCourseError('');
    setAccess({ status: 'loading', enrollment: null });
    const { signal } = controller;
    if (memberId) AsyncStorage.getItem(lastLessonKey(memberId, courseId)).then((id) => {
      if (!signal.aborted) setLastLocalLesson(id);
    }).catch(() => {});
    API.getCourse(courseId, token, signal).then((result) => {
      if (!signal.aborted) setCourse((current) => ({ ...current, ...result }));
    }).catch((error) => {
      if (!signal.aborted) setCourseError(error.message || 'Сургалт ачаалж чадсангүй.');
    });

    const loadAccess = async () => {
      let learning;
      try {
        const response = await API.getLearningCourse(courseId, token, signal);
        if (signal.aborted) return;
        learning = readLearningCourse(response, courseId, SERVER_URL);
        setCourse((current) => ({ ...learning.course, ...current }));
        setAccess({ status: learning.full ? 'ready' : 'loading', learning, enrollment: null });
        if (learning.full) return;
      } catch (error) {
        if (signal.aborted) return;
        if (error.status === 403) {
          learning = { full: false };
        } else if (![404, 405, 501].includes(error.status)) {
          setAccess({ status: 'error', enrollment: null });
          return;
        }
      }

      try {
        const response = await API.getMemberCourses(memberId, token, signal);
        if (signal.aborted) return;
        const enrollment = findCourseEnrollment(response, courseId);
        setAccess({ status: 'ready', learning, enrollment, legacy: !learning });
      } catch {
        if (!signal.aborted) setAccess({ status: 'error', learning, enrollment: null, legacy: !learning });
      }
    };
    if (memberId && token) loadAccess();
    else {
      setAccess({ status: 'error', enrollment: null });
    }
    return () => controller.abort();
  }, [courseId, memberId, token, attempt]));

  if (!course) {
    return (
      <ScreenWrapper scroll>
        {courseError ? (
          <CollectionState state="error" title="Сургалт ачаалж чадсангүй" detail={courseError} action={reload} />
        ) : <CollectionState state="loading" title="Сургалт ачаалж байна…" />}
      </ScreenWrapper>
    );
  }

  const memberStatus = String(access.enrollment?.suraltsagch?.status ?? '').trim();
  const owned = access.learning?.full === true || (access.legacy && memberStatus === 'Худалдаж авсан');
  const free = course.isTulbur === false;
  const canWatch = owned || (access.legacy && free);
  const canRequest = !canWatch && !free && memberStatus !== 'Худалдаж авсан';
  const waiting = canRequest && (submitted || memberStatus === 'Хүсэлт илгээсэн');
  const { amount, previous } = coursePricing(course);
  const hasPaymentDetails = course.isTulbur === true && amount > 0 &&
    [course.tulbur_bank, course.tulbur_dans, course.tulbur_ezen].every((value) => String(value ?? '').trim());
  const preview = getLessonMedia(course.video, SERVER_URL);
  const lessonRows = access.learning?.lessonRows ?? getCourseLessonRows(course,
    owned ? access.enrollment?.surgalt : null, canWatch, SERVER_URL);
  const playlist = lessonRows.filter((lesson) => !lesson.locked && (lesson.media || lesson.description || lesson.materials.length));
  const lastLessonId = access.learning?.lastLessonId;
  const resumeIndex = findResumeLesson(playlist, lastLocalLesson, lastLessonId);
  const openLesson = (initialIndex) => navigation.navigate('Lesson', { courseTitle, courseId, playlist, initialIndex });

  const submitRequest = async () => {
    if (sending.current || !memberId || !token || waiting || !canRequest || !hasPaymentDetails || access.status !== 'ready') return;
    sending.current = true;
    setBusy(true);
    setPurchaseError('');
    try {
      const university = user.role === 'Student';
      const school = university ? user.school_id : user.surguuli;
      await API.requestCourseAccess(courseId, {
        _id: memberId,
        member_name: user.butenNer || user.name || [user.lastname, user.firstname].filter(Boolean).join(' '),
        member_role: user.role || 'suragch',
        member_school: school?._id || school?.id || user.surguuli_id || (typeof school === 'string' ? school : ''),
        member_class: (university ? user.class_id?.name : user.angi?.butenNer || user.angi?.name || (typeof user.angi === 'string' ? user.angi : user.class)) || '',
        startTime: new Date().toISOString().slice(0, 10),
        tulbur: amount,
        status: 'Хүсэлт илгээсэн',
      }, token);
      setSubmitted(true);
    } catch (error) {
      setPurchaseError(error.message || 'Сургалтын хүсэлт илгээж чадсангүй.');
      reload();
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };

  return (
    <ScreenWrapper scroll>
      <View className="mb-4 overflow-hidden rounded-xl2 border border-line bg-surface">
        {!!course.photo && (
          <Image source={{ uri: SERVER_URL + '/upload/lms/' + encodeURIComponent(course.photo) }}
            className="aspect-video w-full bg-brand-50" resizeMode="cover" />
        )}
        <View className="p-4">
          {!!course.angilal_id?.name && <Text className="font-semibold text-brand-700">{course.angilal_id.name}</Text>}
          <View className="mt-3 flex-row flex-wrap items-baseline gap-2 rounded-[16px] bg-canvas px-3 py-2">
            <Text className="font-semibold text-slate-600">Үнэ</Text>
            {previous !== null && <Text className="text-sm text-slate-600 line-through">{formatAmount(previous)}</Text>}
            <Text className="text-xl font-extrabold text-ink">{formatAmount(amount) ?? 'Тодорхойгүй'}</Text>
          </View>
          {owned && <Text className="mt-1 font-semibold text-emerald-700">Үзэх эрх идэвхтэй</Text>}
          {playlist.length > 0 && <CustomButton title={resumeIndex >= 0 ? 'Сургалтаа үргэлжлүүлэх' : 'Сургалт үзэх'}
            onPress={() => openLesson(Math.max(resumeIndex, 0))} />}
          {!!preview && <CustomButton title="Танилцуулга үзэх" variant="outline"
            onPress={() => navigation.navigate('Lesson', { title: 'Танилцуулга', media: preview, courseTitle })} />}
        </View>
      </View>

      {access.status === 'loading' && !playlist.length && (
        <ActivityIndicator accessibilityLabel="Үзэх эрх шалгаж байна" color={colors.brand[700]} />
      )}
      {access.status === 'error' && !canWatch && (
        <View className="mb-4 rounded-2xl bg-rose-50 p-4">
          <Text accessibilityRole="alert" className="text-rose-800">Сургалтын эрх шалгаж чадсангүй.</Text>
          <CustomButton title="Дахин шалгах" variant="outline" onPress={reload} />
        </View>
      )}
      {access.status === 'ready' && canRequest && (hasPaymentDetails || waiting) && (
        <PaymentDetails course={course} amount={amount} submitted={waiting} busy={busy} error={purchaseError} onRequest={submitRequest}
          onRefresh={() => { setPurchaseError(''); reload(); }} />
      )}
      {access.status === 'ready' && !canWatch && !(canRequest && (hasPaymentDetails || waiting)) && !playlist.length && (
        <Text className="mb-4 rounded-2xl bg-amber-50 p-4 text-amber-900">
          {free || memberStatus === 'Худалдаж авсан' ? 'Одоогоор үзэх боломжтой хичээл алга.' : 'Төлбөрийн мэдээлэл одоогоор байхгүй байна.'}
        </Text>
      )}
      {!!purchaseError && (access.status !== 'ready' || !canRequest || !(hasPaymentDetails || waiting)) &&
        <InlineNotice message={purchaseError} />}

      <View className="rounded-xl2 border border-line bg-surface p-4">
        <Text accessibilityRole="header" className="mb-2 text-lg font-extrabold text-slate-900">Хичээлүүд</Text>
        {canWatch && !playlist.length ? (
          <>
            <Text className="py-2 text-slate-600">Одоогоор нээх боломжтой хичээл алга.</Text>
            <CustomButton title="Хичээлүүдийг дахин ачаалах" variant="outline" compact onPress={reload} />
          </>
        ) : !lessonRows.length && <Text className="py-2 text-slate-600">Хичээл хараахан нэмэгдээгүй байна.</Text>}
        {lessonRows.map((lesson, index) => {
          const { title, media, lessonId, duration } = lesson;
          const position = playlist.indexOf(lesson);
          return (
            <Pressable key={lessonId || index} accessibilityRole="button" accessibilityLabel={title}
              accessibilityHint={lesson.locked ? 'Үзэх эрх шаардлагатай' : undefined}
              accessibilityState={{ disabled: position < 0 }} disabled={position < 0}
              onPress={() => openLesson(position)}
              className="min-h-[52px] flex-row items-center gap-3 border-b border-slate-100 py-2">
              <Ionicons name={media ? 'play-circle-outline' : lesson.locked ? 'lock-closed-outline' : 'document-text-outline'}
                size={23} color={position >= 0 ? colors.brand[700] : colors.mutedText} />
              <View className="flex-1">
                <Text className="font-semibold text-slate-900">{title}</Text>
                {!!duration && <Text className="text-sm text-slate-500">{duration}</Text>}
                {!media && <Text className="text-sm text-slate-500">{lesson.locked ? 'Үзэх эрх шаардлагатай' : position >= 0 ? 'Тайлбар, материал' : 'Хичээлийн агуулга алга'}</Text>}
              </View>
            </Pressable>
          );
        })}
      </View>
    </ScreenWrapper>
  );
}

export default function CourseScreen({ route, navigation }) {
  const { user, token } = useAuth();
  const courseId = route.params?.courseId;
  if (!courseId) return <ScreenWrapper scroll><Text>Сургалтын мэдээлэл олдсонгүй.</Text></ScreenWrapper>;
  return <CourseDetails key={courseId} courseId={courseId} user={user} token={token} navigation={navigation} />;
}
