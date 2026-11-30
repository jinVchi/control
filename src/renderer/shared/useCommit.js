// Calls onCommit with the input's value when the user finishes an edit (the native `change`
// event: on blur or Enter). React's onChange fires on every keystroke instead.
import { useEffect, useRef } from 'react';

export function useCommit(onCommit) {
  const ref = useRef(null);
  const latest = useRef(onCommit);
  latest.current = onCommit;
  useEffect(() => {
    const input = ref.current;
    const handler = () => latest.current(input.value);
    input.addEventListener('change', handler);
    return () => input.removeEventListener('change', handler);
  }, []);
  return ref;
}
