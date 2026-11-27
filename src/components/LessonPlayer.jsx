import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Linking, Platform, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Text } from '../ui/Typography';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '../ui/Ionicons';
import { StatusBar } from 'expo-status-bar';
import { useEvent, useEventListener } from 'expo';
import { VideoView, useVideoPlayer } from 'expo-video';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { lastLessonKey } from '../services/courses';
import colors from '../ui/colors.cjs';
import CustomButton from './CustomButton';
import YoutubePlayer from './YoutubePlayer';
import LessonStudyPanel from './LessonStudyPanel';
import { useAuth } from '../context/AuthContext';
import useCourseProgress from '../context/useCourseProgress';

const lessonVideoAspectRatio = 16 / 9;

function DirectVideo({ uri, progressKey, onError, onAspectRatio }) {
  const player = useVideoPlayer(uri, (instance) => { instance.timeUpdateEventInterval = 5; });
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  const [resumeAt, setResumeAt] = useState(null);
  const restored = useRef(false);
  const lastSavedAt = useRef(0);

  useEffect(() => {
    if (!progressKey) return;
    let active = true;
    AsyncStorage.getItem(progressKey).then((value) => {
      if (active) setResumeAt(Number(value) || 0);
    }).catch(() => { if (active) setResumeAt(0); });
    return () => { active = false; };
  }, [progressKey]);

  useEffect(() => {
    if (status !== 'readyToPlay' || resumeAt === null || restored.current) return;
    restored.current = true;
    if (player.currentTime < 2 && resumeAt > 0 && resumeAt < player.duration - 5) {
      player.currentTime = resumeAt;
      lastSavedAt.current = resumeAt;
    }
  }, [player, resumeAt, status]);

  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    if (!progressKey || !restored.current || Math.abs(currentTime - lastSavedAt.current) < 4) return;
    lastSavedAt.current = currentTime;
    const position = player.duration - currentTime <= 5 ? 0 : currentTime;
    AsyncStorage.setItem(progressKey, String(position)).catch(() => {});
  });

  useEffect(() => {
    if (status === 'error') onError();
  }, [status, onError]);

  useEventListener(player, 'videoTrackChange', ({ videoTrack }) => {
    const { width, height } = videoTrack?.size ?? {};
    if (width > 0 && height > 0) onAspectRatio(width / height);
  });

  return (
    <VideoView player={player} style={{ width: '100%', height: '100%', backgroundColor: colors.canvas }} nativeControls playsInline
      contentFit="contain" fullscreenOptions={{ enable: true, orientation: 'landscape' }} />
  );
}

function ViewerButton({ icon, label, caption, onPress, disabled = false, expanded, variant = 'outline' }) {
  const primary = variant === 'primary';
  const surface = primary ? 'border-brand-200 bg-brand-100 active:bg-brand-200'
    : 'border-line bg-surface active:bg-brand-50';
  const iconColor = disabled ? colors.mutedText : colors.brand[800];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, expanded }}
      disabled={disabled} onPress={onPress}
      className={`min-h-[44px] min-w-[44px] flex-row items-center justify-center gap-2 rounded-xl border px-2.5 ${surface} ${disabled ? 'opacity-50' : ''}`}>
      <Ionicons name={icon} size={20} color={iconColor} />
      {!!caption && <Text className="text-sm font-extrabold text-brand-950">{caption}</Text>}
    </Pressable>
  );
}

function LessonMedia({ media, title, progressKey, onOpenSource, full }) {
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [bounds, setBounds] = useState(null);
  const [aspectRatio, setAspectRatio] = useState(lessonVideoAspectRatio);
  const isVideo = media?.kind === 'youtube' || media?.kind === 'video';
  const onPlaybackError = useCallback((message = 'Видеог тоглуулж чадсангүй.') => setError(message), []);

  if (isVideo && !error) {
    const fillBrowserVideo = full && Platform.OS === 'web' && media.kind === 'video';
    const frameWidth = bounds ? Math.min(bounds.width, bounds.height * aspectRatio) : '100%';
    const frameStyle = fillBrowserVideo ? { width: '100%', height: '100%' }
      : { width: frameWidth, aspectRatio, maxHeight: '100%' };
    return (
      <View onLayout={({ nativeEvent }) => {
        const { width, height } = nativeEvent.layout;
        setBounds({ width, height });
      }} className={`min-h-0 flex-1 items-center ${full ? 'justify-center' : 'justify-start'}`}>
        <View style={frameStyle} className={full ? 'overflow-hidden' : 'overflow-hidden rounded-xl2 border border-line bg-surface'}>
          {media.kind === 'youtube'
            ? <YoutubePlayer key={retry} videoId={media.id} title={title} onError={onPlaybackError} />
            : <DirectVideo key={retry} uri={media.url} progressKey={progressKey} onError={onPlaybackError} onAspectRatio={setAspectRatio} />}
        </View>
      </View>
    );
  }

  return (
    <ScrollView className="min-h-0 flex-1" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 16 }}>
      <View className="mx-auto w-full max-w-[440px] rounded-2xl border border-line bg-surface p-5">
        <View className="mx-auto mb-3 h-11 w-11 items-center justify-center rounded-xl bg-brand-100">
          <Ionicons name={error ? 'alert-circle-outline' : media?.url ? 'link-outline' : 'videocam-off-outline'} size={23} color={colors.brand[800]} />
        </View>
        <Text accessibilityRole={error ? 'alert' : undefined} className="text-center font-bold text-ink">
          {error || (media?.url ? 'Энэ хичээлийг холбоосоор үзэх боломжтой.' : 'Энэ хичээлд үзэх холбоос алга.')}
        </Text>
        {!!error && <CustomButton title="Видео дахин ачаалах" variant="outline" compact
          onPress={() => { setError(''); setRetry((value) => value + 1); }} />}
        {!!media?.url && <CustomButton title={media.kind === 'youtube' ? 'YouTube дээр нээх' : 'Холбоосоор нээх'}
          compact onPress={onOpenSource} />}
      </View>
    </ScrollView>
  );
}

export default function LessonPlayer({ route, navigation }) {
  const params = route.params ?? {};
  const { courseTitle, courseId, playlist = [] } = params;
  const [selectedIndex, setSelectedIndex] = useState(params.initialIndex ?? 0);
  const [showLessons, setShowLessons] = useState(false);
  const [linkError, setLinkError] = useState('');
  const lesson = playlist[selectedIndex] ?? params;
  const { media, title = 'Хичээл', lessonId, duration } = lesson;
  const { user } = useAuth();
  const userId = user?._id || user?.id;
  const lastLessonWrite = useRef(Promise.resolve());
  useEffect(() => {
    if (!userId || !courseId || lessonId == null) return;
    lastLessonWrite.current = lastLessonWrite.current.then(() =>
      AsyncStorage.setItem(lastLessonKey(userId, courseId), String(lessonId))).catch(() => {});
  }, [userId, courseId, lessonId]);
  const progressKey = userId && courseId && lessonId
    ? `lesson-position:${[userId, courseId, lessonId].map(encodeURIComponent).join(':')}` : null;
  const courseProgressKey = userId && courseId && playlist.length
    ? `course-progress:${[userId, courseId].map(encodeURIComponent).join(':')}` : null;
  const { progress, ready, saving, error: progressError, save } = useCourseProgress(courseProgressKey);
  const lessonKey = String(lessonId ?? `lesson-${selectedIndex}`);
  const completed = playlist.filter((entry, index) => progress.done.includes(String(entry.lessonId ?? `lesson-${index}`))).length;
  const marked = progress.done.includes(lessonKey);
  const [full, setFull] = useState(false);
  const fullscreenRequested = useRef(false);
  const root = useRef(null);
  const studyScroll = useRef(null);
  const { width, height } = useWindowDimensions();
  const isVideo = media?.kind === 'youtube' || media?.kind === 'video';

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const element = root.current;
    let entered = false;
    const sync = () => {
      if (document.fullscreenElement === element) {
        entered = true;
      } else if (entered && !document.fullscreenElement) {
        entered = false;
        fullscreenRequested.current = false;
        screen.orientation?.unlock?.();
        setFull(false);
      }
    };

    document.addEventListener('fullscreenchange', sync);
    return () => {
      fullscreenRequested.current = false;
      document.removeEventListener('fullscreenchange', sync);
      if (document.fullscreenElement === element) {
        screen.orientation?.unlock?.();
        document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  const exitFullscreen = useCallback(() => {
    fullscreenRequested.current = false;
    setFull(false);
    if (Platform.OS !== 'web') {
      navigation.setOptions({ orientation: 'portrait_up' });
    } else if (root.current && document.fullscreenElement === root.current) {
      screen.orientation?.unlock?.();
      document.exitFullscreen().catch(() => {});
    }
  }, [navigation]);

  useEffect(() => {
    if (!full) return;
    if (Platform.OS === 'web') {
      const onEscape = (event) => {
        if (event.key === 'Escape' && !document.fullscreenElement) exitFullscreen();
      };
      window.addEventListener('keydown', onEscape);
      return () => window.removeEventListener('keydown', onEscape);
    }
    const back = BackHandler.addEventListener('hardwareBackPress', () => { exitFullscreen(); return true; });
    return () => back.remove();
  }, [full, exitFullscreen]);

  const toggleFullscreen = () => {
    if (full) {
      exitFullscreen();
      return;
    }

    fullscreenRequested.current = true;
    studyScroll.current?.scrollTo({ y: 0, animated: false });
    setShowLessons(false);
    setFull(true);
    if (Platform.OS !== 'web') {
      navigation.setOptions({ orientation: 'landscape_right' });
      return;
    }
    const element = root.current;
    element?.requestFullscreen?.()?.then(async () => {
      if (document.fullscreenElement !== element) return;
      if (!fullscreenRequested.current) {
        await document.exitFullscreen();
        return;
      }
      await screen.orientation?.lock?.('landscape');
      if (document.fullscreenElement !== element) screen.orientation?.unlock?.();
    }).catch(() => {});
  };

  const close = () => {
    exitFullscreen();
    navigation.goBack();
  };

  const selectLesson = (index) => {
    setSelectedIndex(index);
    setShowLessons(false);
    setLinkError('');
    studyScroll.current?.scrollTo({ y: 0, animated: false });
  };

  const openSource = async () => {
    setLinkError('');
    try {
      await Linking.openURL(media.url);
    } catch {
      setLinkError('Видеоны холбоосыг нээж чадсангүй.');
    }
  };

  const fullscreenLabel = full ? 'Бүтэн дэлгэцээс гарах' : 'Бүтэн дэлгэцээр үзэх';
  const showButtonCaptions = width >= 620;
  const sidebar = !full && playlist.length > 0 && width >= 940;
  const videoHeight = Math.min((width - (sidebar ? 300 : 16)) / lessonVideoAspectRatio, height * 0.67);

  return (
    <View ref={root} className="flex-1 bg-canvas">
      <StatusBar style="dark" hidden={full} />
      <SafeAreaView className="flex-1 bg-canvas">
        <View className={`flex-row items-center gap-2 border-b border-line bg-surface px-2 sm:px-4 ${full ? 'py-1' : 'py-2'}`}>
          <ViewerButton icon="arrow-back" label="Сургалт руу буцах" onPress={close} />
          <View className="min-w-0 flex-1">
            {!!courseTitle && !full && <Text numberOfLines={1} className="text-xs font-bold text-brand-800">{courseTitle}</Text>}
            <Text accessibilityRole="header" numberOfLines={full ? 1 : 2} className="text-base font-extrabold text-ink">{title}</Text>
          </View>
          {!full && isVideo && !!media.url && <ViewerButton icon="open-outline"
            label={media.kind === 'youtube' ? 'YouTube дээр нээх' : 'Видео холбоосоор нээх'} onPress={openSource} />}
          {isVideo && (
            <ViewerButton icon={full ? 'contract-outline' : 'expand-outline'} label={fullscreenLabel}
              variant="primary" onPress={toggleFullscreen} />
          )}
        </View>

        <ScrollView ref={studyScroll} scrollEnabled={!full} keyboardShouldPersistTaps="handled" className="min-h-0 flex-1"
          contentContainerStyle={full ? { flexGrow: 1 } : { flexGrow: 1, padding: 12 }}>
          <View className={`mx-auto w-full ${full ? 'flex-1' : 'max-w-[1360px] gap-4'} ${sidebar ? 'flex-row items-start' : ''}`}>
            <View className={full || sidebar ? 'min-w-0 flex-1' : 'w-full'}>
              {!!linkError && <Text accessibilityRole="alert" className="mb-2 rounded-xl bg-rose-50 px-3 py-2 font-semibold text-rose-800">{linkError}</Text>}
              {(media || !playlist.length) && <View style={full ? { flex: 1 } : { height: videoHeight }} className="min-h-0">
                <LessonMedia key={`${selectedIndex}:${media?.url}`} media={media} title={title} progressKey={progressKey}
                  onOpenSource={openSource} full={full} />
              </View>}
              {!full && !!playlist.length && <View className="mt-3 rounded-2xl border border-line bg-surface px-3 pb-3 pt-2">
                <View className="flex-row flex-wrap items-center justify-between gap-2">
                  <View className="min-w-0 flex-1">
                    <Text className="font-extrabold text-ink">{title}</Text>
                    {!!duration && <Text className="mt-0.5 text-xs text-mutedText">{duration}</Text>}
                  </View>
                  {courseProgressKey && <ViewerButton icon={marked ? 'checkmark-circle-outline' : 'checkmark'}
                    label={marked ? 'Үзсэн тэмдэглэгээг арилгах' : 'Үзсэнээр тэмдэглэх'} caption={marked ? 'Үзсэн' : 'Тэмдэглэх'}
                    variant={marked ? 'primary' : 'outline'} disabled={!ready || saving} onPress={() => save({ ...progress,
                      done: marked ? progress.done.filter((key) => key !== lessonKey) : [...progress.done, lessonKey],
                    })} />}
                </View>
                <View className="flex-row items-center justify-between gap-2 pt-3">
                  <ViewerButton icon="chevron-back" label="Өмнөх хичээл" caption={showButtonCaptions ? 'Өмнөх' : undefined}
                    disabled={selectedIndex === 0} onPress={() => selectLesson(selectedIndex - 1)} />
                  {sidebar ? <Text className="text-sm font-bold text-mutedText">Хичээл {selectedIndex + 1} / {playlist.length}</Text> : (
                    <ViewerButton icon={showLessons ? 'chevron-up' : 'list-outline'} label={`Хичээлийн жагсаалт, ${selectedIndex + 1} / ${playlist.length}`}
                      caption={`Хичээл ${selectedIndex + 1} / ${playlist.length}`} variant="primary"
                      expanded={showLessons} onPress={() => setShowLessons((value) => !value)} />
                  )}
                  <ViewerButton icon="chevron-forward" label="Дараагийн хичээл" caption={showButtonCaptions ? 'Дараах' : undefined}
                    disabled={selectedIndex >= playlist.length - 1} onPress={() => selectLesson(selectedIndex + 1)} />
                </View>
                {!!courseProgressKey && <View className="mt-3">
                  <Text className="mb-1 text-xs font-bold text-mutedText">Үзсэн {completed} / {playlist.length}</Text>
                  <View accessibilityRole="progressbar" accessibilityLabel="Сургалтын ахиц"
                    accessibilityValue={{ min: 0, max: playlist.length, now: completed }} className="h-1.5 overflow-hidden rounded-full bg-brand-100">
                    <View className="h-full bg-brand-700" style={{ width: `${completed / playlist.length * 100}%` }} />
                  </View>
                  {progressError && <Text accessibilityRole="alert" className="mt-2 text-sm text-rose-700">Ахиц, тэмдэглэл хадгалахад алдаа гарлаа.</Text>}
                </View>}
              </View>}
              {!!playlist.length && <View className="mt-3" style={{ display: full || (!sidebar && showLessons) ? 'none' : 'flex' }}>
                <LessonStudyPanel key={lessonKey} lesson={lesson} pending={saving || !ready}
                  note={typeof progress.notes[lessonKey] === 'string' ? progress.notes[lessonKey] : ''}
                  onSave={courseProgressKey ? (value) => save({ ...progress, notes: { ...progress.notes, [lessonKey]: value } }) : undefined} />
              </View>}
            </View>
            {!full && (sidebar || showLessons) && <View className={`rounded-2xl border border-line bg-surface p-2 ${sidebar ? 'w-[17rem]' : 'w-full'}`}>
              <Text accessibilityRole="header" className="px-2 py-2 font-extrabold text-ink">Сургалтын агуулга</Text>
              <ScrollView nestedScrollEnabled className="w-full" style={{ maxHeight: Math.min(560, height * 0.6), flexGrow: 0 }}
                contentContainerStyle={{ padding: 4, gap: 3 }}>
                {playlist.map((lesson, index) => {
                  const selected = index === selectedIndex;
                  const done = progress.done.includes(String(lesson.lessonId ?? `lesson-${index}`));
                  return (
                    <Pressable key={lesson.lessonId || index} accessibilityRole="button" accessibilityState={{ selected }}
                      onPress={() => selectLesson(index)} className={`min-h-[46px] flex-row items-center gap-2 rounded-xl px-3 py-2 ${selected ? 'bg-brand-100' : 'active:bg-brand-50'}`}>
                      <Ionicons name={done ? 'checkmark-circle-outline' : selected ? 'play-circle' : 'play-circle-outline'} size={22} color={colors.brand[800]} />
                      <View className="min-w-0 flex-1">
                        <Text className={selected ? 'font-extrabold text-brand-950' : 'font-semibold text-ink'}>{lesson.title}</Text>
                        {!!lesson.duration && <Text className="text-xs text-mutedText">{lesson.duration}</Text>}
                      </View>
                      {selected && <Ionicons name="checkmark" size={18} color={colors.brand[800]} />}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>}
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}
