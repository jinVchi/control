// A short message at the top instead of alert(), which would block.
import { create } from 'zustand';

export const useFlash = create(() => ({ message: null }));

let timer;
export function flash(message) {
  useFlash.setState({ message });
  clearTimeout(timer);
  timer = setTimeout(() => useFlash.setState({ message: null }), 3500);
}
