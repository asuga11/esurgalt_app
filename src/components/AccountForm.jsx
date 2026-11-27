import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import ScreenWrapper from './ScreenWrapper';
import { Text } from '../ui/Typography';
import InlineNotice from './InlineNotice';
import CustomButton from './CustomButton';

export default function AccountForm({ description, submitLabel, onSubmit, children }) {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const locked = useRef(false);

  const submit = async () => {
    if (locked.current) return;
    locked.current = true;
    setPending(true);
    setError('');
    try {
      setResult(await onSubmit());
    } catch (reason) {
      setError(reason?.message || 'Хүсэлт илгээж чадсангүй.');
    } finally {
      locked.current = false;
      setPending(false);
    }
  };

  return (
    <ScreenWrapper scroll centered>
      <View className="mx-auto w-full max-w-[480px]">
        <View className="rounded-[24px] border border-line bg-white p-4">
          {result ? (
            <>
              <InlineNotice success message={result.message} />
              <CustomButton title={result.actionLabel} onPress={result.action} />
            </>
          ) : (
            <>
              {!!description && <Text className="mb-3 text-sm leading-5 text-slate-600">{description}</Text>}
              {children({ pending, clearError: () => setError(''), submit })}
              <InlineNotice message={error} />
              <CustomButton title={submitLabel} onPress={submit} loading={pending} />
            </>
          )}
        </View>
      </View>
    </ScreenWrapper>
  );
}
