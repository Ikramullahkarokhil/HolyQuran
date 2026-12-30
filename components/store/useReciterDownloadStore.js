import { create } from "zustand";

const initialBulkDownload = {
  status: "idle",
  total: 0,
  completed: 0,
  failed: 0,
  transferredBytes: 0,
  totalBytes: null,
  speed: 0,
};

export const useReciterDownloadStore = create((set) => ({
  bulkDownload: initialBulkDownload,
  activeDownloads: [],
  controls: null,
  setBulkDownload: (updater) =>
    set((state) => ({
      bulkDownload:
        typeof updater === "function" ? updater(state.bulkDownload) : updater,
    })),
  setActiveDownloads: (activeDownloads) => set({ activeDownloads }),
  setControls: (controls) => set({ controls }),
}));
