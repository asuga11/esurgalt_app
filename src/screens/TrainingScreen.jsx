import React, { useCallback, useState } from 'react';
import colors from '../ui/colors.cjs';
import { Image, Pressable, View } from 'react-native';
import { Text } from '../ui/Typography';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from '../ui/Ionicons';
import ScreenWrapper from '../components/ScreenWrapper';
import BottomNavigationBar from '../components/BottomNavigationBar';
import ChoiceTabs from '../components/ChoiceTabs';
import CourseCatalog from '../components/CourseCatalog';
import CollectionState from '../components/CollectionState';
import CustomButton from '../components/CustomButton';
import { useLearningActivity } from '../context/LearningActivityContext';
import { SERVER_URL } from '../services/api';
import { hasCourseAccess } from '../services/courses';

const trainingTabs = [['all', 'Бүх сургалт'], ['mine', 'Миний сургалт']];

export default function TrainingScreen({ navigation, route }) {
  const requestedTab = route.params?.tab;
  const [tab, setTab] = useState(requestedTab === 'mine' ? 'mine' : 'all');
  useFocusEffect(useCallback(() => {
    if (requestedTab !== 'all' && requestedTab !== 'mine') return;
    setTab(requestedTab);
    navigation.setParams({ tab: undefined });
  }, [navigation, requestedTab]));
  const [query, setQuery] = useState('');
  const [priceFilter, setPriceFilter] = useState('all');
  const openCourse = (courseId) => navigation.navigate('Course', { courseId });

  return (
    <ScreenWrapper scroll bottomBar={<BottomNavigationBar active="training" navigation={navigation} />}>
      <ChoiceTabs label="Сургалтын жагсаалт" options={trainingTabs} value={tab} onChange={setTab} />
      {tab === 'all' ? (
        <CourseCatalog onSelect={openCourse} query={query} setQuery={setQuery}
          priceFilter={priceFilter} setPriceFilter={setPriceFilter} />
      ) : (
        <MemberCourses onSelect={openCourse} onBrowse={() => setTab('all')} />
      )}
    </ScreenWrapper>
  );
}

function MemberCourses({ onSelect, onBrowse }) {
  const { courses, loading, courseError, refresh } = useLearningActivity();
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  if (!courses?.length) {
    if (loading) return <CollectionState state="loading" title="Сургалт ачаалж байна…" />;
    if (courseError) return <CollectionState state="error" title="Сургалтыг ачаалж чадсангүй" action={() => refresh()} />;
    return <CollectionState state="empty" title="Бүртгүүлсэн сургалт алга"
      actionLabel="Бүх сургалт үзэх" action={onBrowse} />;
  }

  return (
    <>
      {courseError && <View className="mb-3 rounded-xl2 border border-amber-200 bg-amber-50 p-3">
        <Text accessibilityLiveRegion="polite" className="font-semibold text-amber-900">Сүүлд ачаалсан жагсаалтыг харуулж байна.</Text>
        <CustomButton title="Дахин шалгах" variant="outline" compact onPress={() => refresh()} />
      </View>}
      {courses.map(({ surgalt: course, suraltsagch }) => {
        const active = hasCourseAccess(course, suraltsagch);
        return (
          <View key={course._id} className="mb-3 overflow-hidden rounded-2xl border border-line bg-white">
            <Pressable accessibilityRole="button" accessibilityLabel={course.name || 'Сургалт'}
              onPress={() => onSelect(course._id)}
              className="flex-row items-center gap-3 p-4">
              {course.photo ? (
                <Image source={{ uri: SERVER_URL + '/upload/lms/' + encodeURIComponent(course.photo) }} className="h-14 w-14 rounded-xl bg-brand-50" />
              ) : (
                <View className="h-14 w-14 items-center justify-center rounded-xl bg-brand-100">
                  <Ionicons name="book-outline" size={24} color={colors.brand[700]} />
                </View>
              )}
              <View className="flex-1">
                <Text className="text-lg font-bold text-slate-900">{course.name || 'Сургалт'}</Text>
                <Text className={active ? 'font-semibold text-emerald-700' : 'font-semibold text-amber-800'}>
                  {active ? 'Хичээл үзэх' : suraltsagch?.status || 'Идэвхжээгүй'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#475569" />
            </Pressable>
          </View>
        );
      })}
    </>
  );
}
