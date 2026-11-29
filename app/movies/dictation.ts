// Framework-free dictation controller on top of the browser's Web Speech API.
//
// The API's default (non-continuous) mode ends the session at the first pause, which cuts
// people off mid-thought. Instead we run in continuous mode and decide when to stop
// ourselves: after SILENCE_MS without new speech, or when the user stops it.

/** How long a pause in speech is tolerated before listening ends. */
export const SILENCE_MS = 1250;
/** How long to wait for the first words before giving up. */
export const START_TIMEOUT_MS = 8000;

interface AlternativeLike {
  transcript: string;
}
interface ResultLike {
  isFinal: boolean;
  0: AlternativeLike;
}
export interface RecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<ResultLike>;
}
export interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
export type RecognitionCtor = new () => RecognitionLike;

export type DictationError = "denied" | "other" | null;

export interface DictationOptions {
  lang: string;
  /** Running transcript for this session (final + interim). */
  onText: (text: string) => void;
  onListeningChange: (listening: boolean) => void;
  onError: (error: DictationError) => void;
  silenceMs?: number;
  startTimeoutMs?: number;
}

export interface Dictation {
  start(): void;
  /** Finish gracefully; the browser still delivers any last words. */
  stop(): void;
  /** Tear down immediately (unmount). */
  abort(): void;
}

const tidy = (text: string) => text.replace(/\s+/g, " ").trim();

export function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function createDictation(Ctor: RecognitionCtor, opts: DictationOptions): Dictation {
  const silenceMs = opts.silenceMs ?? SILENCE_MS;
  const startTimeoutMs = opts.startTimeoutMs ?? START_TIMEOUT_MS;

  let rec: RecognitionLike | null = null;
  /** The user wants to keep listening (we restart if the browser ends a session early). */
  let wanted = false;
  let listening = false;
  let finalText = "";
  let timer: ReturnType<typeof setTimeout> | undefined;

  const setListening = (value: boolean) => {
    if (listening === value) return;
    listening = value;
    opts.onListeningChange(value);
  };

  const finish = () => {
    clearTimeout(timer);
    wanted = false;
    rec = null;
    setListening(false);
  };

  const stop = () => {
    wanted = false;
    clearTimeout(timer);
    if (rec) rec.stop();
    else finish();
  };

  const armTimer = (ms: number) => {
    clearTimeout(timer);
    timer = setTimeout(stop, ms);
  };

  const begin = () => {
    const r = new Ctor();
    r.lang = opts.lang;
    r.interimResults = true;
    r.continuous = true;

    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const result = e.results[i]!;
        const text = result[0].transcript;
        if (result.isFinal) finalText = tidy(`${finalText} ${text}`);
        else interim += ` ${text}`;
      }
      opts.onText(tidy(`${finalText} ${interim}`));
      // Any new speech, even a partial word, resets the pause allowance.
      armTimer(silenceMs);
    };

    r.onerror = (e) => {
      // "no-speech" just means a quiet stretch; our own timers decide when to stop.
      if (e.error === "no-speech" || e.error === "aborted") return;
      wanted = false;
      opts.onError(e.error === "not-allowed" || e.error === "service-not-allowed" ? "denied" : "other");
    };

    r.onend = () => {
      if (rec !== r) return;
      rec = null;
      // Chrome can end a continuous session on its own (e.g. after a long quiet stretch).
      // Keep going until our silence timer or the user says stop.
      if (wanted) {
        try {
          begin();
          return;
        } catch {
          /* fall through to finish */
        }
      }
      finish();
    };

    rec = r;
    r.start();
  };

  return {
    start() {
      if (wanted) return;
      wanted = true;
      finalText = "";
      opts.onError(null);
      setListening(true);
      armTimer(startTimeoutMs);
      try {
        begin();
      } catch {
        finish();
        opts.onError("other");
      }
    },
    stop,
    abort() {
      wanted = false;
      clearTimeout(timer);
      const r = rec;
      rec = null;
      r?.abort();
      setListening(false);
    },
  };
}
