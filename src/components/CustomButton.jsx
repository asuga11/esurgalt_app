import React from 'react';
import colors from '../ui/colors.cjs';
import { ActivityIndicator, TouchableOpacity } from 'react-native';
import { Text } from '../ui/Typography';

export default function CustomButton({
  title,
  onPress,
  loading = false,
  disabled = false,
  variant = 'primary',
  className = '',
  compact = false,
}) {
  const baseClass =
    `min-h-[46px] items-center justify-center rounded-xl px-5 active:opacity-80 ${compact ? 'mt-1 py-2' : 'mt-3 py-3'}`;

  const variantClass =
    variant === 'outline'
      ? 'border border-line bg-white active:bg-slate-50'
      : variant === 'danger'
      ? 'bg-rose-700'
      : 'bg-brand-700 active:bg-brand-800';

  const textClass =
    variant === 'outline'
      ? 'text-slate-700'
      : 'text-white';

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: loading || disabled, busy: loading }}
      onPress={onPress}
      disabled={loading || disabled}
      className={`${baseClass} ${variantClass} ${loading || disabled ? 'opacity-[0.65]' : ''} ${className}`}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'outline' ? colors.brand[700] : '#ffffff'} />
      ) : (
        <Text className={`text-center text-base font-bold ${textClass}`}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}
