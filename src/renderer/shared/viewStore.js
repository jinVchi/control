// Which tab is open.
import { create } from 'zustand';

export const VIEWS = [
  ['today', '今天'],
  ['plans', '計劃'],
  ['history', '歷史'],
  ['precepts', '戒律'],
  ['rewards', '獎勵'],
  ['manage', '管理'],
];

export const useView = create((set) => ({
  view: 'today',
  open: (view) => set({ view }),
}));
