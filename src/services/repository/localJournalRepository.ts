import AsyncStorage from '@react-native-async-storage/async-storage';
import { isDemo } from '../../config/appVariant';
import {
  emptyCoupleJournal,
  normalizeJournal,
  seedCoupleJournal,
  type CoupleJournal,
} from '../../features/couple-journal/coupleJournal';
import type { JournalRepository } from './journalRepository';

const storageKey = isDemo ? 'daytwo.demo.v1' : 'daytwo.journal.v1';

export class LocalJournalRepository implements JournalRepository {
  readonly mode = 'local' as const;

  constructor(private readonly key = storageKey, private readonly demo = isDemo) {}

  async load(): Promise<CoupleJournal> {
    const stored = await AsyncStorage.getItem(this.key);
    if (stored) return normalizeJournal(JSON.parse(stored) as Partial<CoupleJournal>);
    if (this.demo) {
      const seeded = seedCoupleJournal();
      await AsyncStorage.setItem(this.key, JSON.stringify(seeded));
      return seeded;
    }
    return { ...emptyCoupleJournal };
  }

  async save(journal: CoupleJournal): Promise<void> {
    await AsyncStorage.setItem(this.key, JSON.stringify(journal));
  }
}

export const defaultJournalRepository: JournalRepository = new LocalJournalRepository();
