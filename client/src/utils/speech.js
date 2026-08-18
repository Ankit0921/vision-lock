// Browser speech synthesis. No external TTS service: the platform already ships one.
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;

export const speechSupported = () => Boolean(synth);

let lastSpoken = '';

export function speak(text, { force = false } = {}) {
  if (!synth || !text) return;
  if (!force && text === lastSpoken && synth.speaking) return;
  lastSpoken = text;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 1.05;
  utterance.pitch = 1;
  synth.speak(utterance);
}

export function stopSpeaking() {
  synth?.cancel();
  lastSpoken = '';
}
