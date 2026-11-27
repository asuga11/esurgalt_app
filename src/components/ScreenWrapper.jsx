import React from 'react';
import colors from '../ui/colors.cjs';
import { KeyboardAvoidingView, Platform, ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function ScreenWrapper({ children, scroll = false, bottomBar, headerHidden = false, centered = false, pinnedHeader, scrollRef }) {
  const { width } = useWindowDimensions();
  const gutter = width >= 720 ? 24 : 16;
  return (
    <SafeAreaView
      edges={headerHidden ? ['top', 'left', 'right', 'bottom'] : ['left', 'right', 'bottom']}
      style={{ flex: 1, backgroundColor: colors.canvas }}
    >
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {!!pinnedHeader && <View className="mx-auto w-full max-w-[904px] pt-2" style={{ paddingHorizontal: gutter }}>{pinnedHeader}</View>}
        {scroll ? (
          <ScrollView
            ref={scrollRef}
            style={{ flex: 1 }}
            contentContainerStyle={{ flexGrow: 1, paddingHorizontal: gutter, paddingTop: pinnedHeader ? 8 : 16, paddingBottom: 24 }}
            keyboardShouldPersistTaps="handled"
          >
            <View className={`mx-auto w-full max-w-[856px] ${centered ? 'my-auto' : ''}`}>{children}</View>
          </ScrollView>
        ) : (
          <View className="mx-auto w-full max-w-[820px] flex-1 justify-center px-4">{children}</View>
        )}
        {bottomBar}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
