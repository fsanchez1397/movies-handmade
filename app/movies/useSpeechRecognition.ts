import { useCallback, useEffect, useRef, useState } from "react";
import { createDictation, getRecognitionCtor, type Dictation, type DictationError } from "./dictation";

export type SpeechError = DictationError;

/**
 * Browser speech-to-text (Chrome, Edge, Safari). Keeps listening through short pauses and
 * stops after a ~1.25 s pause or when `stop()` is called. `onText` receives the running
 * transcript for the current listening session.
 */
export function useSpeechRecognition(lang: string, onText: (transcript: string) => void) {
  const [supported] = useState(() => getRecognitionCtor() !== null);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<SpeechError>(null);
  const dictationRef = useRef<Dictation | null>(null);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  useEffect(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) return;
    const dictation = createDictation(Ctor, {
      lang,
      onText: (t) => onTextRef.current(t),
      onListeningChange: setListening,
      onError: setError,
    });
    dictationRef.current = dictation;
    return () => {
      dictation.abort();
      if (dictationRef.current === dictation) dictationRef.current = null;
    };
  }, [lang]);

  const start = useCallback(() => dictationRef.current?.start(), []);
  const stop = useCallback(() => dictationRef.current?.stop(), []);

  return { supported, listening, error, start, stop };
}
