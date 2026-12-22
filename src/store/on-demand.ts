import { create } from "zustand";
import { OnDemandAvailability } from "@/service/types/OnDemand";

interface OnDemandStore {
  /** Última situação conhecida por serviço + escritório. */
  statuses: Record<string, OnDemandAvailability>;
  setStatus: (id: string, status: OnDemandAvailability) => void;
  clear: () => void;
}

// Fora do componente porque cada aba do serviço é uma página própria: sem isto o botão sumiria e
// voltaria a cada troca de aba. Não persistido.
export const useOnDemandStore = create<OnDemandStore>((set) => ({
  statuses: {},
  setStatus: (id, status) => set((s) => ({ statuses: { ...s.statuses, [id]: status } })),
  clear: () => set({ statuses: {} }),
}));
