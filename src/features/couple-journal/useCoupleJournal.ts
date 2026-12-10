import { useCallback, useEffect, useRef, useState } from 'react';
import type { JournalRepository } from '../../services/repository/journalRepository';
import { defaultJournalRepository } from '../../services/repository/localJournalRepository';
import { emptyCoupleJournal, type CoupleJournal } from './coupleJournal';

export function useCoupleJournal(repository: JournalRepository = defaultJournalRepository) {
  const [data, setData] = useState(emptyCoupleJournal);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const current = useRef(emptyCoupleJournal);
  const pending = useRef<Promise<void>>(Promise.resolve());

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const next = await repository.load();
      current.current = next;
      setData(next);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [repository]);

  useEffect(() => { void load(); }, [load]);

  function update(mutate: (data: CoupleJournal) => CoupleJournal) {
    const write = pending.current.then(async () => {
      const next = mutate(current.current);
      await repository.save(next);
      current.current = next;
      setData(next);
    });
    pending.current = write.catch(() => {});
    return write;
  }

  return { data, loading, failed, load, update, mode: repository.mode };
}
