import { describe, expect, it } from 'vitest';
import {
  loadExtensionState,
  type StorageAreaLike,
  saveNotifiedIds,
  setGameClaimState,
} from '../src/storage/store';

function createMemoryStorage(): StorageAreaLike {
  const data: Record<string, unknown> = {};
  return {
    async get(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      const out: Record<string, unknown> = {};
      for (const key of list) {
        if (key in data) out[key] = data[key];
      }
      return out;
    },
    async set(items) {
      Object.assign(data, items);
    },
  };
}

describe('storage store', () => {
  it('loads default state when empty and toggles claimed/ignored mutually exclusively', async () => {
    const storage = createMemoryStorage();
    const initial = await loadExtensionState(storage);
    expect(initial.claimedIds).toEqual([]);
    expect(initial.ignoredIds).toEqual([]);

    await setGameClaimState('pc:1', 'claimed', storage);
    let state = await loadExtensionState(storage);
    expect(state.claimedIds).toEqual(['pc:1']);
    expect(state.ignoredIds).toEqual([]);

    await setGameClaimState('pc:1', 'ignored', storage);
    state = await loadExtensionState(storage);
    expect(state.claimedIds).toEqual([]);
    expect(state.ignoredIds).toEqual(['pc:1']);

    await setGameClaimState('pc:1', 'unclaimed', storage);
    state = await loadExtensionState(storage);
    expect(state.claimedIds).toEqual([]);
    expect(state.ignoredIds).toEqual([]);
  });

  it('caps notified IDs to keep local storage lean', async () => {
    const storage = createMemoryStorage();
    const manyIds = Array.from({ length: 150 }, (_, idx) => `pc:${idx}`);
    await saveNotifiedIds(manyIds, storage);
    const state = await loadExtensionState(storage);
    expect(state.notifiedIds).toHaveLength(100);
    expect(state.notifiedIds[0]).toBe('pc:50');
  });
});
