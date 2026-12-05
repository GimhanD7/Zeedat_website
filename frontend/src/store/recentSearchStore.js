import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { addRecentSearch, removeRecentSearch } from '../utils/recentSearches.js';

/** Recent search terms, kept in this browser only (localStorage). */
export const useRecentSearchStore = create(persist(set => ({
  terms: [],
  add: term => set(state => ({ terms: addRecentSearch(state.terms, term) })),
  remove: term => set(state => ({ terms: removeRecentSearch(state.terms, term) })),
  clear: () => set({ terms: [] }),
}), { name: 'zeedat-recent-searches', version: 1, storage: createJSONStorage(() => localStorage) }));
