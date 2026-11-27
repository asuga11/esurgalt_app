import React, { useCallback } from 'react';
import colors from '../ui/colors.cjs';
import { ImageBackground, Platform, Pressable, View, useWindowDimensions } from 'react-native';
import { Text } from '../ui/Typography';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from '../ui/Ionicons';
import ScreenWrapper from '../components/ScreenWrapper';
import BottomNavigationBar from '../components/BottomNavigationBar';
import { useAuth } from '../context/AuthContext';
import { useLearningActivity } from '../context/LearningActivityContext';
import { hasCourseAccess } from '../services/courses';
import CustomButton from '../components/CustomButton';

function ActivityCard({ title, value, icon, onPress }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title + (value == null ? '' : ' ' + value)}
      onPress={onPress} className="min-w-0 flex-1 rounded-[20px] border border-line bg-white p-3.5 active:bg-brand-50">
      <View className="flex-row items-center justify-between gap-2">
        <View className="h-9 w-9 items-center justify-center rounded-xl bg-brand-50">
          <Ionicons name={icon} size={20} color={colors.brand[800]} />
        </View>
        <Text className="text-2xl font-extrabold text-ink">{value ?? '—'}</Text>
      </View>
      <Text className="mt-2 text-sm font-bold text-slate-700">{title}</Text>
    </Pressable>
  );
}

function HomeRow({ title, detail, icon, label, onPress }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label || title} onPress={onPress}
      className="mb-2 flex-row items-center gap-3 rounded-[20px] border border-line bg-white p-3.5 active:bg-brand-50">
      <View className="h-11 w-11 items-center justify-center rounded-xl bg-brand-100">
        <Ionicons name={icon} size={22} color={colors.brand[800]} />
      </View>
      <View className="min-w-0 flex-1">
        <Text className="font-extrabold text-ink">{title}</Text>
        <Text className="mt-0.5 text-sm leading-5 text-slate-600">{detail}</Text>
      </View>
      <Ionicons name="chevron-forward" size={17} color="#64748b" />
    </Pressable>
  );
}

export default function MainScreen({ navigation }) {
  const { user } = useAuth();
  const { exams, courses, entries, refresh, loading, error } = useLearningActivity();
  const { width, fontScale } = useWindowDimensions();
  const roomy = width >= 720;
  const name = typeof user?.firstname === 'string' ? user.firstname.trim() : '';
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const available = exams?.filter((entry) => ['Хуваарилсан', 'Ажиллаж байна'].includes(entry?.info?.examStatus));
  const inProgress = available?.find((entry) => entry.info.examStatus === 'Ажиллаж байна' && entry.shalgalt?._id)?.shalgalt;
  const activeCourses = courses?.filter(({ surgalt, suraltsagch }) => hasCourseAccess(surgalt, suraltsagch));
  const myCourse = activeCourses?.find(({ surgalt }) => surgalt?._id)?.surgalt;
  const newest = entries.find((entry) => !entry.read);

  const open = (route, params) => {
    if (Platform.OS === 'web') document.activeElement?.blur?.();
    navigation.navigate(route, params, { pop: true });
  };

  return (
    <ScreenWrapper scroll bottomBar={<BottomNavigationBar active="home" navigation={navigation} />}>
      <ImageBackground source={require('../../assets/campus.jpg')} resizeMode="cover"
        style={{ marginBottom: 16, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.hero }}
        imageStyle={{ width: '100%', height: '100%', opacity: 0.36 }}>
        <View className={roomy ? 'px-8 py-10' : 'p-5'}>
          {!!name && <Text className="mb-2 text-sm font-bold text-brand-200">Сайн байна уу, {name}</Text>}
          <Text accessibilityRole="header" className={`${roomy ? 'text-4xl' : 'text-3xl'} max-w-xl font-extrabold text-white`}>
            Цахим сургалт, сорил
          </Text>
          <View className="mt-4 flex-row flex-wrap gap-2">
            <Pressable accessibilityRole="button" accessibilityLabel="Сургалтууд"
              onPress={() => open('Training', { tab: 'all' })}
              className="min-h-[44px] flex-row items-center gap-2 rounded-xl bg-brand-700 px-3 py-2 active:bg-brand-800">
              <Ionicons name="book-outline" size={18} color={colors.surface} />
              <Text className="font-bold text-white">Сургалт үзэх</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => open('QuizList')}
              className="min-h-[44px] flex-row items-center gap-2 rounded-xl border border-white/40 bg-slate-950/40 px-3 py-2 active:bg-slate-800">
              <Ionicons name="clipboard-outline" size={18} color={colors.surface} />
              <Text className="font-bold text-white">Сорил үзэх</Text>
            </Pressable>
          </View>
        </View>
      </ImageBackground>

      <View className={`mb-5 gap-2 ${width >= 350 && fontScale <= 1.3 ? 'flex-row' : 'flex-col'}`}>
        <ActivityCard title="Миний сургалт" value={activeCourses?.length} icon="library-outline"
          onPress={() => open('Training', { tab: 'mine' })} />
        <ActivityCard title="Оролцох сорил" value={available?.length} icon="clipboard-outline"
          onPress={() => inProgress ? open('Quiz', { examId: inProgress._id }) : open('QuizList')} />
      </View>

      {error && !loading && <View className="mb-4 rounded-xl2 border border-amber-200 bg-amber-50 p-4">
        <Text accessibilityLiveRegion="polite" className="font-semibold text-amber-900">
          Сорил эсвэл сургалтын мэдээллийг шинэчилж чадсангүй.
        </Text>
        <CustomButton title="Дахин шалгах" variant="outline" compact onPress={() => refresh()} />
      </View>}

      {(inProgress || myCourse) && (
        <View className="mb-4">
          <Text accessibilityRole="header" className="mb-2 text-lg font-extrabold text-ink">Үргэлжлүүлэх</Text>
          {!!inProgress && <HomeRow title="Сорил үргэлжлүүлэх" detail={inProgress.name || 'Сорил'} icon="play-outline"
            onPress={() => open('Quiz', { examId: inProgress._id })} />}
          {!!myCourse && <HomeRow title="Миний сургалт үзэх" detail={myCourse.name || 'Сургалт'} icon="book-outline"
            onPress={() => open('Course', { courseId: myCourse._id })} />}
        </View>
      )}

      <View className="mb-3">
        <Text accessibilityRole="header" className="mb-2 text-lg font-extrabold text-ink">Сорилын үйлдлүүд</Text>
        <HomeRow title="Миний сорил" detail="Дуусгасан сорил, дүн харах" icon="time-outline"
          onPress={() => open('QuizList', { tab: 'mine' })} />
        <HomeRow title="QR кодоор сорилд орох" detail="Багшийн хуваалцсан кодыг уншуулах" icon="qr-code-outline"
          onPress={() => open('QRScanner')} />
      </View>
      {!!newest && <HomeRow title={newest.title} detail={newest.name} icon="notifications-outline"
        label="Сүүлийн мэдэгдлийг харах" onPress={() => open('Notifications')} />}
    </ScreenWrapper>
  );
}
