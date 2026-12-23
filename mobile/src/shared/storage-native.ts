import AsyncStorage from '@react-native-async-storage/async-storage';
import { PREFIX, type Persistence } from './storage';

/** Not valid JSON on purpose: `hydrate` then protects the key instead of treating it as empty. */
const UNREADABLE = '';

/** One by one, so a single unreadable value (Android cannot load a row over about 2 MB) does not
 * hide all the others. Still fails when nothing can be read. */
async function loadOneByOne(keys: readonly string[]): Promise<[string, string | null][]> {
  let failed = 0;
  const rows = await Promise.all(
    keys.map(async (key): Promise<[string, string | null]> => {
      try {
        return [key, await AsyncStorage.getItem(key)];
      } catch {
        failed += 1;
        return [key, UNREADABLE];
      }
    }),
  );
  if (failed === keys.length) throw new Error('Saved data could not be read.');
  return rows;
}

/** AsyncStorage-backed persistence for the shared storage cache. */
export const nativePersistence: Persistence = {
  async loadAll() {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX));
    try {
      return (await AsyncStorage.multiGet(keys)) as [string, string | null][];
    } catch {
      return loadOneByOne(keys);
    }
  },
  save: (key, value) => AsyncStorage.setItem(key, value),
  remove: (keys) => AsyncStorage.multiRemove(keys),
};
