import React from 'react';
import colors from '../ui/colors.cjs';
import { Platform, Pressable, View, useWindowDimensions } from 'react-native';
import { Text } from '../ui/Typography';
import Ionicons from '../ui/Ionicons';

const items = [
  { key: 'home', route: 'Main', label: 'Нүүр', icon: 'grid' },
  { key: 'training', route: 'Training', label: 'Сургалт', icon: 'library' },
  { key: 'quiz', route: 'QuizList', label: 'Сорил', icon: 'clipboard' },
  { key: 'scan', route: 'QRScanner', label: 'QR уншуулах', icon: 'qr-code' },
];

export default function BottomNavigationBar({ active, navigation }) {
  const { width, fontScale } = useWindowDimensions();
  const wrap = width / fontScale < 265;
  return (
    <View role="navigation" aria-label="Доод цэс" className="border-t border-line bg-white px-3 py-1.5">
      <View className="mx-auto w-full max-w-[856px] flex-row flex-wrap" style={{ gap: 4 }}>
        {items.map(({ key, route, label, icon }) => {
          const selected = active === key;
          const scan = key === 'scan';
          return (
            <Pressable key={key} accessibilityRole="button" accessibilityLabel={label}
              accessibilityState={{ selected }} aria-current={selected ? 'page' : undefined}
              style={{ flexBasis: wrap ? '48%' : 0 }}
              onPress={() => {
                if (selected) return;
                if (Platform.OS === 'web') document.activeElement?.blur?.();
                navigation.navigate(route, undefined, { pop: true, merge: true });
              }}
              className={`min-h-[54px] flex-1 items-center justify-center rounded-xl px-1 py-1 ${selected ? 'bg-brand-100' : 'active:bg-slate-100'}`}>
              <View className="h-7 min-w-[38px] items-center justify-center">
                <Ionicons name={selected || scan ? icon : icon + '-outline'} size={19}
                  color={selected ? colors.brand[800] : colors.mutedText} />
              </View>
              <Text className={`mt-0.5 text-center text-[11px] font-bold ${selected ? 'text-brand-800' : 'text-slate-600'}`}>
                {scan ? 'QR' : label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
