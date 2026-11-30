import { useFlash } from './flashStore';

export function Flash() {
  const message = useFlash((s) => s.message);
  return (
    <div id="flash" className="flash" hidden={!message}>
      {message}
    </div>
  );
}
