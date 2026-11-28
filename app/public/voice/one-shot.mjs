import { state, localOnly, speechPath } from '../state.mjs';
import { api } from '../sync.mjs';
import { record, stopReading } from '../audio.mjs';
import { recognize, recognitionConstructor } from './browser.mjs';
export function listenOnce() {
  stopReading();
  state.stopMic?.(true);
  const session = state.session;
  return new Promise((resolve, reject) => {
    const done = (text) => {
      if (session !== state.session) return;
      state.stopMic = null;
      resolve(text);
    };
    if ((!state.providers.sarvam || localOnly()) && recognitionConstructor() && navigator.onLine) {
      state.stopMic = recognize(state.language, {
        interim: () => {},
        result: done,
        failed: reject,
      });
      return;
    }
    record(
      () => {},
      async (blob, heard) => {
        try {
          if (!heard) throw Error();
          const { text } = await api(speechPath(state.language, localOnly()), {
            method: 'POST',
            body: blob,
          });
          done(text);
        } catch (err) {
          reject(err);
        }
      },
    ).then((stop) => {
      if (session === state.session) state.stopMic = stop;
      else stop(true);
    }, reject);
  });
}
