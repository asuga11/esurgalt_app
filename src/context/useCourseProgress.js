import { useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const emptyProgress = { done: [], notes: {} };

export default function useCourseProgress(key) {
  const [state, setState] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const pending = useRef(false);
  useEffect(() => {
    if (!key) return;
    let active = true;
    AsyncStorage.getItem(key).then((value) => {
      if (!active) return;
      const saved = JSON.parse(value);
      setState({ key, value: { done: Array.isArray(saved?.done) ? saved.done : [], notes: saved?.notes ?? {} } });
    }).catch(() => {
      if (active) {
        setState({ key, value: emptyProgress });
        setError(true);
      }
    });
    return () => { active = false; };
  }, [key]);

  const ready = !!key && state?.key === key;
  const save = async (value) => {
    if (!ready || pending.current) return false;
    pending.current = true;
    setSaving(true);
    try {
      await AsyncStorage.setItem(key, JSON.stringify(value));
      setState({ key, value });
      setError(false);
      return true;
    } catch {
      setError(true);
      return false;
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };
  return { progress: ready ? state.value : emptyProgress, ready, saving, error, save };
}
