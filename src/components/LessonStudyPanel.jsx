import React, { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Text, TextInput } from '../ui/Typography';
import ChoiceTabs from './ChoiceTabs';
import CustomButton from './CustomButton';

const tabs = [['description', 'Тайлбар'], ['materials', 'Материал'], ['notes', 'Тэмдэглэл']];

function lessonText(value) {
  return typeof value === 'string' ? value.replace(/<br\s*\/?>|<\/(p|div|li)>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&amp;/gi, '&').trim() : '';
}

export default function LessonStudyPanel({ lesson, note, onSave, pending }) {
  const [tab, setTab] = useState('description');
  const [draft, setDraft] = useState(null);
  const [message, setMessage] = useState('');

  return (
    <View className="rounded-2xl border border-line bg-surface p-3">
      <ChoiceTabs label="Хичээлийн мэдээлэл" options={onSave ? tabs : tabs.slice(0, 2)} value={tab} onChange={setTab} />
      {tab === 'description' && <Text className="px-1 pb-2 leading-6 text-mutedText">
        {lessonText(lesson.description) || 'Энэ хичээлд тайлбар нэмээгүй байна.'}
      </Text>}
      {tab === 'materials' && (lesson.materials?.length ? lesson.materials.map((material, index) => (
        <Pressable accessibilityRole="link" key={`${material.url}:${index}`} className="min-h-[44px] justify-center rounded-xl px-3 active:bg-brand-50"
          onPress={() => Linking.openURL(material.url).catch(() => setMessage('Материалын холбоосыг нээж чадсангүй.'))}>
          <Text className="font-bold text-brand-800">{material.title}</Text>
        </Pressable>
      )) : <Text className="px-1 pb-2 text-mutedText">Энэ хичээлд материал хавсаргаагүй байна.</Text>)}
      {tab === 'notes' && (
        <>
          <TextInput accessibilityLabel="Хувийн тэмдэглэл" placeholder="Хувийн тэмдэглэл бичих" multiline maxLength={4000}
            textAlignVertical="top" className="min-h-[96px] rounded-xl border border-line bg-canvas p-3 text-base text-ink"
            value={draft ?? note} onChangeText={(value) => { setDraft(value); setMessage(''); }} />
          <CustomButton title="Хадгалах" compact loading={pending} disabled={draft == null || draft === note} onPress={async () => {
            if (await onSave(draft)) {
              setDraft(null);
              setMessage('Тэмдэглэл хадгалагдлаа.');
            } else setMessage('Тэмдэглэл хадгалж чадсангүй.');
          }} />
          <Text className="mt-2 text-xs text-mutedText">Энэ төхөөрөмж дээр хадгална.</Text>
        </>
      )}
      {!!message && <Text accessibilityLiveRegion="polite" className="mt-2 text-sm font-semibold text-mutedText">{message}</Text>}
    </View>
  );
}
