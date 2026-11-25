import { useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { parseQuizDrafts } from '../services/quizDrafts';

// Finish queued writes before reopening an attempt in the same app session.
let pendingWrite = Promise.resolve();
const userDraftPrefix = (userId) => `quiz-drafts:${encodeURIComponent(userId)}:`;

export async function removeUserQuizDrafts(userId) {
  if (!userId) return;
  const removal = pendingWrite.then(async () => {
    const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(userDraftPrefix(userId)));
    if (keys.length) await AsyncStorage.multiRemove(keys);
  });
  pendingWrite = removal.catch(() => {});
  await removal;
}

export default function useQuizDrafts(examId, userId) {
  const key = examId && userId ? `${userDraftPrefix(userId)}${encodeURIComponent(examId)}` : null;
  const [state, setState] = useState(() => ({ drafts: {}, ready: !key, storageError: false }));
  const currentDrafts = useRef({});

  useEffect(() => {
    if (!key) return;
    let active = true;
    pendingWrite.then(() => AsyncStorage.getItem(key)).then((value) => {
      if (!active) return;
      currentDrafts.current = parseQuizDrafts(value);
      setState({ drafts: currentDrafts.current, ready: true, storageError: false });
    }).catch(() => {
      if (active) setState({ drafts: {}, ready: true, storageError: true });
    });
    return () => { active = false; };
  }, [key]);

  const store = (drafts) => {
    currentDrafts.current = drafts;
    setState((current) => ({ ...current, drafts }));
    if (!key) return;
    pendingWrite = pendingWrite.then(() => Object.keys(drafts).length
      ? AsyncStorage.setItem(key, JSON.stringify(drafts))
      : AsyncStorage.removeItem(key)
    ).then(() => {
      setState((current) => current.storageError ? { ...current, storageError: false } : current);
    }).catch(() => {
      setState((current) => current.storageError ? current : { ...current, storageError: true });
    });
  };

  return {
    ...state,
    clearDrafts: () => store({}),
    updateDraft: (id, draft) => {
      const next = { ...currentDrafts.current };
      if (draft) next[id] = draft;
      else delete next[id];
      store(next);
    },
  };
}
