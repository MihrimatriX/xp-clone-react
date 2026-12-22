import { createJSONStorage } from "zustand/middleware";

/**
 * localStorage holds ~5 MB. A failed write keeps the change in memory and asks the shell to warn.
 * For whatever can grow without limit: files and mail.
 */
export const diskStorage = createJSONStorage<unknown>(() => ({
  getItem: (k) => localStorage.getItem(k),
  setItem: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      dispatchEvent(new Event("storage-full"));
    }
  },
  removeItem: (k) => localStorage.removeItem(k),
}));
