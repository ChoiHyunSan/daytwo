import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { emptyJournal } from './model';
import type { Journal } from './model';

const key = 'dotoriday.journal.v1';

export function useJournal() {
  const [journal, setJournal] = useState(emptyJournal);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const current = useRef(emptyJournal);
  const writes = useRef<Promise<unknown>>(Promise.resolve());

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const saved = await AsyncStorage.getItem(key);
      if (saved) current.current = JSON.parse(saved) as Journal;
      setJournal(current.current);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const update = useCallback((mutate: (value: Journal) => Journal) => {
    const write = writes.current.then(async () => {
      const next = mutate(current.current);
      await AsyncStorage.setItem(key, JSON.stringify(next));
      current.current = next;
      setJournal(next);
    });
    writes.current = write.catch(() => {});
    return write;
  }, []);

  return { journal, loading, loadError, load, update };
}
