import { create } from 'zustand';

/** Shared open state so the header, mobile bottom bar and drawers stay in sync. */
export const useNavigationStore = create(set => ({
  mobileMenuOpen: false,
  searchOpen: false,
  openMobileMenu: () => set({ mobileMenuOpen: true, searchOpen: false }),
  openSearch: () => set({ searchOpen: true, mobileMenuOpen: false }),
  closeAll: () => set({ mobileMenuOpen: false, searchOpen: false }),
}));
