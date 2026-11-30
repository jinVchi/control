// `window.api` is exposed by src/main/preload.js (contextBridge); every call goes to the main process.
import { flash } from './flashStore';

export const api = window.api;

const errorText = (err) => String(err?.message ?? err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');

// Runs a call and shows its error at the top instead of throwing. Returns undefined on failure.
export async function attempt(fn) {
  try {
    return await fn();
  } catch (err) {
    flash(errorText(err));
    return undefined;
  }
}

// Like attempt, for calls that return nothing: true when the call succeeded.
export const succeeded = (fn) =>
  attempt(async () => {
    await fn();
    return true;
  }).then(Boolean);
