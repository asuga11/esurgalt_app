import React, { useState } from 'react';
import colors from '../ui/colors.cjs';
import { View } from 'react-native';
import { Text, TextInput } from '../ui/Typography';
import Ionicons from '../ui/Ionicons';

export default function FormInput({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry = false,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
  autoCorrect = false,
  accessory,
  icon,
  compact = false,
  onFocus,
  onBlur,
  ...inputProps
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View className={compact ? "mb-2" : "mb-4"}>
      <Text className={compact ? "mb-1 text-sm font-semibold text-slate-700" : "mb-2 text-sm font-semibold text-slate-700"}>{label}</Text>
      <View className={`flex-row items-center rounded-xl border bg-white ${focused ? 'border-brand-500' : 'border-line'} ${compact ? "min-h-[44px]" : "min-h-[50px]"}`}>
        {!!icon && (
          <View pointerEvents="none" className="pl-3">
            <Ionicons name={icon} size={19} color={focused ? colors.brand[800] : '#64748b'} />
          </View>
        )}
        <TextInput
          className={`min-w-0 flex-1 pr-3 ${icon ? 'pl-2' : 'pl-4'} text-base text-slate-900 ${compact ? "py-2" : "py-3"}`}
          accessibilityLabel={label}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#64748b"
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCorrect}
          {...inputProps}
          onFocus={(event) => { setFocused(true); onFocus?.(event); }}
          onBlur={(event) => { setFocused(false); onBlur?.(event); }}
        />
        {accessory}
      </View>
    </View>
  );
}
