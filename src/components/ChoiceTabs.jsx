import React from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../ui/Typography';

export default function ChoiceTabs({ label, options, value, onChange, disabled = false }) {
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label}
      className="mb-4 flex-row gap-1 rounded-[20px] border border-line bg-white p-1.5">
      {options.map(([key, title]) => {
        const selected = value === key;
        return (
          <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected, disabled }} disabled={disabled}
            aria-selected={selected} onPress={() => onChange(key)}
            className={`min-h-[44px] flex-1 items-center justify-center rounded-xl px-2 py-1 ${selected ? 'bg-brand-100' : 'active:bg-brand-50'}`}>
            <Text className={`text-center text-sm font-bold ${selected ? 'text-brand-800' : 'text-slate-700'}`}>{title}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
