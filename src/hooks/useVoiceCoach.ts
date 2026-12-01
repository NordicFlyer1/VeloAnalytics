import { useState, useEffect, useRef, useCallback } from 'react';

// TypeScript declarations for Web Speech API
interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  }
}

export interface VoiceOption {
  uri: string;
  name: string;
  lang: string;
  qualityLabel: string;
  source: 'native' | 'web';
  score: number;
}

interface NativeVoiceDTO {
  name: string;
  lang: string;
  isEnhanced: boolean;
}

function isTauriEnvironment(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.__TAURI_INTERNALS__ || w.__TAURI__);
}

const NOVELTY_VOICE_NAMES = new Set([
  'albert', 'bad news', 'bahh', 'bells', 'boing', 'bubbles', 'cellos',
  'deranged', 'eddy', 'flo', 'fred', 'good news', 'grandma', 'grandpa',
  'hysterical', 'jester', 'junior', 'kathy', 'organ', 'princess', 'ralph',
  'reed', 'rocko', 'sandy', 'shelley', 'superstar', 'trinoids', 'whisper',
  'wobble', 'zarvox',
]);

const CURATED_NATURAL_VOICES = new Set([
  'samantha', 'daniel', 'ava', 'allison', 'serena', 'karen', 'moira',
  'tessa', 'evan', 'zoe', 'nicky', 'aaron', 'alex', 'joelle', 'fiona',
  'victoria', 'oliver', 'kate', 'malcolm', 'stephanie', 'matilda', 'lee',
]);

function scoreVoice(name: string, lang: string, isEnhancedHint = false, localService = true): { score: number; qualityLabel: string } {
  const lower = name.toLowerCase();
  const baseName = lower.replace(/\s*\(.*?\)\s*/g, '').trim();
  const normLang = (lang || '').toLowerCase();

  if (NOVELTY_VOICE_NAMES.has(baseName)) {
    return { score: -100, qualityLabel: 'Novelty' };
  }

  let score = 0;
  let qualityLabel = 'Standard';

  if (normLang.startsWith('en')) {
    score += 40;
    if (normLang === 'en-us' || normLang === 'en_us') score += 4;
    else if (normLang === 'en-gb' || normLang === 'en_gb' || normLang === 'en-ca' || normLang === 'en-au') score += 2;
  } else {
    score -= 40;
  }

  if (lower.includes('premium')) {
    score += 120;
    qualityLabel = 'Premium';
  } else if (lower.includes('enhanced') || isEnhancedHint) {
    score += 95;
    qualityLabel = 'Enhanced';
  } else if (lower.includes('natural') || lower.includes('neural')) {
    score += 90;
    qualityLabel = 'Neural';
  } else if (lower.includes('google')) {
    score += 75;
    qualityLabel = 'Cloud HD';
  } else if (lower.includes('siri')) {
    score += 70;
    qualityLabel = 'Siri';
  } else if (!localService && normLang.startsWith('en')) {
    score += 45;
    qualityLabel = 'Cloud';
  }

  if (CURATED_NATURAL_VOICES.has(baseName)) {
    score += 25;
  }

  if (lower.includes('compact')) {
    score -= 20;
  }

  return { score, qualityLabel };
}

/**
 * Splits long speech strings into sentence-length chunks (~200 chars) so WebKit/Chromium
 * maintain consistent voice timbre and never hit browser single-utterance cutoffs.
 */
function splitSpeechChunks(text: string, maxLen = 200): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  if (normalized.length <= maxLen) return [normalized];

  const sentences = normalized.match(/[^.!?]+(?:[.!?]+|$)/g) || [normalized];
  const chunks: string[] = [];
  let current = '';

  const pushOversized = (segment: string) => {
    const clauses = segment.split(/(?<=[,;:])\s+/);
    let sub = '';
    for (const clause of clauses) {
      if ((sub + ' ' + clause).trim().length <= maxLen) {
        sub = (sub + ' ' + clause).trim();
      } else {
        if (sub) chunks.push(sub);
        if (clause.length <= maxLen) {
          sub = clause.trim();
        } else {
          const words = clause.trim().split(/\s+/);
          let line = '';
          for (const w of words) {
            if ((line + ' ' + w).trim().length <= maxLen) {
              line = (line + ' ' + w).trim();
            } else {
              if (line) chunks.push(line);
              line = w;
            }
          }
          sub = line;
        }
      }
    }
    if (sub) chunks.push(sub);
  };

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;
    if ((current + ' ' + sentence).trim().length <= maxLen) {
      current = (current + ' ' + sentence).trim();
    } else {
      if (current) {
        chunks.push(current);
        current = '';
      }
      if (sentence.length <= maxLen) {
        current = sentence;
      } else {
        pushOversized(sentence);
      }
    }
  }
  if (current) chunks.push(current);

  return chunks;
}

/**
 * Sanitizes markdown, symbols, and sports-science abbreviations into natural spoken English
 * for both native macOS TTS and Web Speech synthesis.
 */
export function sanitizeMarkdownForSpeech(markdown: string): string {
  if (!markdown) return '';

  let text = markdown;

  // Strip code blocks, inline code, links, images, and markdown structural tokens
  text = text.replace(/```[\s\S]*?```/g, ' Code snippet omitted. ');
  text = text.replace(/`([^`]+)`/g, '$1');
  text = text.replace(/!\[([^\]]*)\]\([^)]*\)/g, '');
  text = text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
  text = text.replace(/^#+\s+/gm, '');
  text = text.replace(/^>\s+/gm, '');
  text = text.replace(/^[-*+]\s+/gm, '');
  text = text.replace(/^\d+\.\s+/gm, '');
  text = text.replace(/[*_]{1,3}([^*_]+)[*_]{1,3}/g, '$1');
  text = text.replace(/^---+$/gm, '');
  text = text.replace(/[—–]/g, ', ');

  // Remove redundant parenthetical acronym echoes (e.g. "resting heart rate (RHR)" -> "resting heart rate")
  text = text.replace(/\b(resting heart rate)\s*\(RHR\)/gi, '$1');
  text = text.replace(/\b(heart rate variability)\s*\(HRV\)/gi, '$1');
  text = text.replace(/\b(lactate threshold heart rate)\s*\(LTHR\)/gi, '$1');
  text = text.replace(/\b(heart rate reserve)\s*\(HRR\)/gi, '$1');
  text = text.replace(/\b(heart rate stress score)\s*\(HRSS\)/gi, '$1');
  text = text.replace(/\b(Critical Power)\s*\(CP\)/gi, '$1');
  text = text.replace(/\b(Relative Intensity)\s*\(RI\)/gi, '$1');
  text = text.replace(/\b(Efficiency Factor)\s*\(EF\)/gi, '$1');
  text = text.replace(/\b(aerobic decoupling)\s*\((?:Pw:HR|Pa:HR)\)/gi, '$1');
  text = text.replace(/\b(Velo Readiness Score)\s*\(VRS\)/gi, '$1');
  text = text.replace(/\b(rate of perceived exertion|perceived exertion)\s*\(RPE\)/gi, '$1');
  text = text.replace(/\b(session perceived exertion|session RPE)\s*\(sRPE\)/gi, '$1');
  text = text.replace(/\b(Fitness)\s*\((?:LTS|CTL)\)/gi, '$1');
  text = text.replace(/\b(Fatigue)\s*\((?:STS|ATL)\)/gi, '$1');
  text = text.replace(/\b(Form)\s*\((?:SB|TSB)\)/gi, '$1');
  text = text.replace(/\b(Critical Swim Speed)\s*\(CSS\)/gi, '$1');
  text = text.replace(/\b(Grade-Adjusted Pace|grade adjusted pace)\s*\(GAP\)/gi, '$1');
  text = text.replace(/\b(Acute-to-Chronic Workload Ratio|acute to chronic workload ratio)\s*\(ACWR\)/gi, '$1');
  text = text.replace(/\b(Performance Management Chart)\s*\(PMC\)/gi, '$1');
  text = text.replace(/\b(Platform Center Offset)\s*\(PCO\)/gi, '$1');
  text = text.replace(/\b(one-rep max|one rep max)\s*\(1RM\)/gi, '$1');

  // Sports science & telemetry pronunciations
  text = text.replace(/\bxPower\b/gi, 'X-Power');
  text = text.replace(/\bBikeScore™?\b/gi, 'BikeScore');
  text = text.replace(/\bPaceLoad\b/gi, 'Pace Load');
  text = text.replace(/\bW'bal\b/gi, 'W prime balance');
  text = text.replace(/\bW' Balance\b/gi, 'W prime balance');
  text = text.replace(/\bW'\b/g, 'W prime');
  text = text.replace(/\bVO[2₂]\s*max\b/gi, 'V O 2 max');
  text = text.replace(/\bVO[2₂]\b/gi, 'V O 2');
  text = text.replace(/\bSpO[2₂]\b/gi, 'blood oxygen');
  text = text.replace(/\bPw:HR\b/gi, 'power-to-heart-rate aerobic decoupling');
  text = text.replace(/\bPa:HR\b/gi, 'pace-to-heart-rate aerobic decoupling');
  text = text.replace(/\bLTHR\b/g, 'lactate threshold heart rate');
  text = text.replace(/\bRHR\b/g, 'resting heart rate');
  text = text.replace(/\bMaxHR\b/gi, 'maximum heart rate');
  text = text.replace(/\bAvgHR\b/gi, 'average heart rate');
  text = text.replace(/\bHRR\b/g, 'heart rate reserve');
  text = text.replace(/\bHRSS\b/g, 'heart rate stress score');
  text = text.replace(/\bHRV\b/g, 'heart rate variability');
  text = text.replace(/\bTRIMP\b/g, 'training impulse');
  text = text.replace(/\bHR\b/g, 'heart rate');
  text = text.replace(/\bCP\b/g, 'Critical Power');
  text = text.replace(/\bFTP\b/g, 'functional threshold power');
  text = text.replace(/\bRI\b/g, 'Relative Intensity');
  text = text.replace(/\bEF\b/g, 'Efficiency Factor');
  text = text.replace(/\bVRS\b/g, 'Velo Readiness Score');
  text = text.replace(/\bACWR\b/g, 'acute-to-chronic workload ratio');
  text = text.replace(/\bPMC\b/g, 'Performance Management Chart');
  text = text.replace(/\bLTS\b/g, 'Fitness');
  text = text.replace(/\bSTS\b/g, 'Fatigue');
  text = text.replace(/\bSB\b/g, 'Form');
  text = text.replace(/\bCTL\b/g, 'Fitness');
  text = text.replace(/\bATL\b/g, 'Fatigue');
  text = text.replace(/\bTSB\b/g, 'Form');
  text = text.replace(/\bsRPE\b/g, 'session perceived exertion');
  text = text.replace(/\bRPE\b/g, 'rate of perceived exertion');
  text = text.replace(/\bGAP\b/g, 'grade-adjusted pace');
  text = text.replace(/\bCSS\b/g, 'critical swim speed');
  text = text.replace(/\bSWOLF\b/gi, 'swim efficiency score');
  text = text.replace(/\bXC\b/g, 'cross-country');
  text = text.replace(/\bPCO\b/g, 'platform center offset');
  text = text.replace(/\bL\/R\b/g, 'left-right');
  text = text.replace(/\b1RM\b/g, 'one-rep max');
  text = text.replace(/\bROM\b/g, 'range of motion');
  text = text.replace(/\bDOMS\b/g, 'delayed onset muscle soreness');
  text = text.replace(/\bHIIT\b/g, 'high-intensity interval training');
  text = text.replace(/\bZ([1-7])\b/g, 'Zone $1');

  // Composite & scalar unit expansions (case-aware where single letters could collide)
  text = text.replace(/\bmin\/km\b/gi, 'minutes per kilometer');
  text = text.replace(/\bmin\/100m\b/gi, 'minutes per hundred meters');
  text = text.replace(/\bm\/min\b/gi, 'meters per minute');
  text = text.replace(/\bkm\/h\b/gi, 'kilometers per hour');
  text = text.replace(/\/km\b/gi, ' per kilometer');
  text = text.replace(/\/100m\b/gi, ' per hundred meters');
  text = text.replace(/(\d+(?:\.\d+)?)\s*W\b/g, '$1 Watts');
  text = text.replace(/(\d+(?:\.\d+)?)\s*kJ\b/gi, '$1 kilojoules');
  text = text.replace(/(\d+(?:\.\d+)?)\s*kcal\b/gi, '$1 kilocalories');
  text = text.replace(/(\d+(?:\.\d+)?)\s*kg\b/gi, '$1 kilograms');
  text = text.replace(/(\d+(?:\.\d+)?)\s*lbs?\b/gi, '$1 pounds');
  text = text.replace(/(\d+(?:\.\d+)?)\s*bpm\b/gi, '$1 beats per minute');
  text = text.replace(/(\d+(?:\.\d+)?)\s*rpm\b/gi, '$1 revolutions per minute');
  text = text.replace(/(\d+(?:\.\d+)?)\s*km\b/gi, '$1 kilometers');
  text = text.replace(/(\d+(?:\.\d+)?)\s*mm\b/gi, '$1 millimeters');
  text = text.replace(/(\d+(?:\.\d+)?)\s*ms\b/gi, '$1 milliseconds');
  text = text.replace(/(\d+(?:\.\d+)?)\s*m\b/g, '$1 meters');

  return text.replace(/\s+/g, ' ').trim();
}

interface UseVoiceCoachOptions {
  onTranscript?: (transcript: string, isFinal: boolean) => void;
  autoSpeak?: boolean;
  preferredVoiceURI?: string;
  voiceRate?: number;
}

function getPermissionGuidance(): string {
  if (typeof window === 'undefined') return 'Microphone permission blocked.';
  if (isTauriEnvironment()) {
    return 'Microphone permission blocked. Enable in macOS System Settings > Privacy & Security > Microphone.';
  }
  const isSafari = typeof navigator !== 'undefined' && /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
  if (isSafari) {
    return 'Microphone access blocked. Enable in Safari Settings > Websites > Microphone or address bar.';
  }
  return 'Microphone access blocked. Click the lock/camera icon in your browser address bar to allow.';
}

export function useVoiceCoach(options: UseVoiceCoachOptions = {}) {
  const {
    onTranscript,
    autoSpeak = false,
    preferredVoiceURI = '',
    voiceRate = 1.0,
  } = options;

  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [availableVoices, setAvailableVoices] = useState<VoiceOption[]>([]);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const playbackTokenRef = useRef(0);
  const pendingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeNativeSpeechIdRef = useRef<number | null>(null);
  const nativeVoicesRef = useRef<VoiceOption[]>([]);
  const webVoicesRawRef = useRef<SpeechSynthesisVoice[]>([]);
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  const preferredVoiceURIRef = useRef(preferredVoiceURI);
  preferredVoiceURIRef.current = preferredVoiceURI;
  const voiceRateRef = useRef(voiceRate);
  voiceRateRef.current = Number.isFinite(voiceRate) && voiceRate > 0 ? Math.max(0.75, Math.min(1.5, voiceRate)) : 1.0;

  const isSpeechRecognitionSupported = typeof window !== 'undefined' &&
    !!(window.SpeechRecognition || window.webkitSpeechRecognition);

  const isWebSpeechSynthesisSupported = typeof window !== 'undefined' &&
    'speechSynthesis' in window;

  const isSpeechSynthesisSupported = isWebSpeechSynthesisSupported || isTauriEnvironment();

  const rebuildVoiceCatalog = useCallback(() => {
    const rawWeb = typeof window !== 'undefined' && window.speechSynthesis
      ? window.speechSynthesis.getVoices()
      : [];
    webVoicesRawRef.current = rawWeb;

    const webOpts: VoiceOption[] = rawWeb
      .filter((v) => v.lang && v.lang.toLowerCase().startsWith('en'))
      .map((v) => {
        const { score, qualityLabel } = scoreVoice(v.name, v.lang, false, v.localService);
        return {
          uri: `web:${v.voiceURI}`,
          name: v.name,
          lang: v.lang,
          qualityLabel,
          source: 'web' as const,
          score,
        };
      })
      .filter((v) => v.score > -50)
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

    const nativeOpts = [...nativeVoicesRef.current].sort(
      (a, b) => b.score - a.score || a.name.localeCompare(b.name)
    );

    setAvailableVoices([...nativeOpts, ...webOpts]);
  }, []);

  // Load Web Speech voices (async voiceschanged + boot retries) and Tauri native macOS voices
  useEffect(() => {
    if (typeof window === 'undefined') return;

    rebuildVoiceCatalog();

    const synth = window.speechSynthesis;
    const handleVoicesChanged = () => rebuildVoiceCatalog();
    if (synth) {
      synth.addEventListener?.('voiceschanged', handleVoicesChanged);
    }

    const t1 = setTimeout(rebuildVoiceCatalog, 250);
    const t2 = setTimeout(rebuildVoiceCatalog, 1000);

    let unlistenNativeEnded: (() => void) | null = null;
    let cancelled = false;

    if (isTauriEnvironment()) {
      (async () => {
        try {
          const [{ invoke }, { listen }] = await Promise.all([
            import('@tauri-apps/api/core'),
            import('@tauri-apps/api/event'),
          ]);
          if (cancelled) return;

          unlistenNativeEnded = await listen<number>('native-speech-ended', (event) => {
            if (activeNativeSpeechIdRef.current !== null && event.payload === activeNativeSpeechIdRef.current) {
              activeNativeSpeechIdRef.current = null;
              setIsSpeaking(false);
              setSpeakingMessageId(null);
            }
          });

          const rawNative = await invoke<NativeVoiceDTO[]>('list_native_voices');
          if (!cancelled && Array.isArray(rawNative) && rawNative.length > 0) {
            nativeVoicesRef.current = rawNative
              .filter((v) => v.lang && v.lang.toLowerCase().startsWith('en'))
              .map((v) => {
                const { score, qualityLabel } = scoreVoice(v.name, v.lang, v.isEnhanced, true);
                return {
                  uri: `native:${v.name}`,
                  name: v.name,
                  lang: v.lang,
                  qualityLabel: `${qualityLabel} · Native`,
                  source: 'native' as const,
                  score: score + 200, // Prefer zero-reverb native macOS speech over WKWebView bridge
                };
              })
              .filter((v) => v.score > 100)
              .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
            rebuildVoiceCatalog();
          }
        } catch {
          // Non-macOS Tauri target or command unavailable; Web Speech remains active
        }
      })();
    }

    return () => {
      cancelled = true;
      clearTimeout(t1);
      clearTimeout(t2);
      if (synth) {
        synth.removeEventListener?.('voiceschanged', handleVoicesChanged);
      }
      if (unlistenNativeEnded) {
        unlistenNativeEnded();
      }
    };
  }, [rebuildVoiceCatalog]);

  const stopNativeSpeechSync = useCallback(async () => {
    activeNativeSpeechIdRef.current = null;
    if (!isTauriEnvironment()) return;
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('stop_native_speech');
    } catch {
      // ignore if native command unavailable
    }
  }, []);

  // Clean up all speech & recognition on unmount
  useEffect(() => {
    return () => {
      playbackTokenRef.current += 1;
      if (pendingTimerRef.current) {
        clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      void stopNativeSpeechSync();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
    };
  }, [stopNativeSpeechSync]);

  const clearSpeechError = useCallback(() => {
    setSpeechError(null);
  }, []);

  const stopSpeaking = useCallback(() => {
    playbackTokenRef.current += 1;
    if (pendingTimerRef.current) {
      clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    void stopNativeSpeechSync();
    utteranceRef.current = null;
    setIsSpeaking(false);
    setSpeakingMessageId(null);
  }, [stopNativeSpeechSync]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(() => {
    if (!isSpeechRecognitionSupported) {
      setSpeechError('Speech recognition is not supported in this browser or webview.');
      return;
    }

    stopSpeaking();

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }

    try {
      setSpeechError(null);

      const SpeechRecognitionConstructor = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognitionConstructor) return;

      const recognition = new SpeechRecognitionConstructor();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
        setSpeechError(null);
      };

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const item = event.results[i];
          if (item.isFinal) {
            finalTranscript += item[0].transcript;
          } else {
            interimTranscript += item[0].transcript;
          }
        }

        const currentText = finalTranscript || interimTranscript;
        if (currentText && onTranscriptRef.current) {
          onTranscriptRef.current(currentText, Boolean(finalTranscript));
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        if (event.error === 'no-speech' || event.error === 'aborted') {
          setIsListening(false);
          return;
        }

        console.warn('SpeechRecognition error:', event.error);
        if (event.error === 'not-allowed') {
          setSpeechError(getPermissionGuidance());
        } else {
          setSpeechError(`Speech error: ${event.error}`);
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.warn('Failed to start SpeechRecognition:', err);
      setIsListening(false);
      recognitionRef.current = null;
      setSpeechError(getPermissionGuidance());
    }
  }, [isSpeechRecognitionSupported, stopSpeaking]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  const resolveBestWebVoice = useCallback((preferredUri: string): SpeechSynthesisVoice | undefined => {
    const freshList = typeof window !== 'undefined' && window.speechSynthesis
      ? window.speechSynthesis.getVoices()
      : [];
    const pool = freshList.length > 0 ? freshList : webVoicesRawRef.current;
    if (pool.length === 0) return undefined;

    if (preferredUri.startsWith('web:')) {
      const targetUri = preferredUri.slice(4);
      const exact = pool.find((v) => v.voiceURI === targetUri);
      if (exact) return exact;
    }

    let bestVoice: SpeechSynthesisVoice | undefined;
    let bestScore = -Infinity;
    for (const v of pool) {
      const { score } = scoreVoice(v.name, v.lang, false, v.localService);
      if (score > bestScore) {
        bestScore = score;
        bestVoice = v;
      }
    }
    return bestVoice || pool.find((v) => v.lang.startsWith('en')) || pool[0];
  }, []);

  const speak = useCallback((
    text: string,
    messageId?: string,
    overrideConfig?: { voiceURI?: string; rate?: number }
  ) => {
    if (!isSpeechSynthesisSupported) {
      setSpeechError('Speech synthesis is not supported in this browser.');
      return;
    }

    const cleanText = sanitizeMarkdownForSpeech(text);
    if (!cleanText) return;

    const token = ++playbackTokenRef.current;
    if (pendingTimerRef.current) {
      clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }

    const chosenURI = overrideConfig?.voiceURI !== undefined
      ? overrideConfig.voiceURI
      : preferredVoiceURIRef.current;
    const chosenRate = overrideConfig?.rate !== undefined
      ? Math.max(0.75, Math.min(1.5, overrideConfig.rate))
      : voiceRateRef.current;

    const nativePool = nativeVoicesRef.current;
    const shouldUseNative =
      isTauriEnvironment() &&
      nativePool.length > 0 &&
      (!chosenURI || chosenURI.startsWith('native:'));

    if (shouldUseNative) {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      const chosenNative = chosenURI.startsWith('native:')
        ? nativePool.find((v) => v.uri === chosenURI) || nativePool[0]
        : nativePool[0];
      const nativeVoiceName = chosenNative ? chosenNative.name : undefined;

      setIsSpeaking(true);
      setSpeakingMessageId(messageId || null);

      (async () => {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          if (token !== playbackTokenRef.current) return;
          const speechId = await invoke<number>('speak_native_speech', {
            text: cleanText,
            voice: nativeVoiceName,
            rate: chosenRate,
          });
          if (token !== playbackTokenRef.current) {
            await invoke('stop_native_speech').catch(() => {});
            return;
          }
          activeNativeSpeechIdRef.current = speechId;
        } catch {
          if (token !== playbackTokenRef.current) return;
          // Fall back gracefully to Web Speech if native invocation fails
          if (isWebSpeechSynthesisSupported) {
            const chunks = splitSpeechChunks(cleanText);
            const resolvedVoice = resolveBestWebVoice(chosenURI);
            const speakChunk = (idx: number) => {
              if (token !== playbackTokenRef.current || idx >= chunks.length) {
                if (token === playbackTokenRef.current) {
                  setIsSpeaking(false);
                  setSpeakingMessageId(null);
                }
                return;
              }
              const utterance = new SpeechSynthesisUtterance(chunks[idx]);
              utterance.rate = chosenRate;
              utterance.pitch = 1.0;
              if (resolvedVoice) {
                utterance.voice = resolvedVoice;
                utterance.lang = resolvedVoice.lang;
              }
              utterance.onend = () => {
                if (token !== playbackTokenRef.current) return;
                speakChunk(idx + 1);
              };
              utterance.onerror = () => {
                if (token !== playbackTokenRef.current) return;
                setIsSpeaking(false);
                setSpeakingMessageId(null);
              };
              utteranceRef.current = utterance;
              window.speechSynthesis.speak(utterance);
            };
            speakChunk(0);
          } else {
            setIsSpeaking(false);
            setSpeakingMessageId(null);
          }
        }
      })();
      return;
    }

    if (!isWebSpeechSynthesisSupported) {
      setSpeechError('Speech synthesis is not supported in this browser.');
      return;
    }

    const wasBusy = window.speechSynthesis.speaking || window.speechSynthesis.pending;
    if (wasBusy) {
      window.speechSynthesis.cancel();
    }
    void stopNativeSpeechSync();

    const startWebPlayback = () => {
      if (token !== playbackTokenRef.current) return;
      const chunks = splitSpeechChunks(cleanText);
      if (chunks.length === 0) return;

      const resolvedVoice = resolveBestWebVoice(chosenURI);
      setIsSpeaking(true);
      setSpeakingMessageId(messageId || null);

      const speakChunk = (idx: number) => {
        if (token !== playbackTokenRef.current) return;
        if (idx >= chunks.length) {
          setIsSpeaking(false);
          setSpeakingMessageId(null);
          utteranceRef.current = null;
          return;
        }

        const utterance = new SpeechSynthesisUtterance(chunks[idx]);
        utterance.rate = chosenRate;
        utterance.pitch = 1.0;

        // Re-verify pinned voice on every chunk so stop/restart never drops to the default voice
        const activeVoice = resolveBestWebVoice(chosenURI) || resolvedVoice;
        if (activeVoice) {
          utterance.voice = activeVoice;
          utterance.lang = activeVoice.lang;
        }

        utterance.onend = () => {
          if (token !== playbackTokenRef.current) return;
          speakChunk(idx + 1);
        };

        utterance.onerror = () => {
          if (token !== playbackTokenRef.current) return;
          setIsSpeaking(false);
          setSpeakingMessageId(null);
          utteranceRef.current = null;
        };

        utteranceRef.current = utterance;
        window.speechSynthesis.speak(utterance);
      };

      speakChunk(0);
    };

    // Give WebKit/Chromium ~75ms after cancel() so audio tails & voice handles never overlap or drop
    if (wasBusy) {
      pendingTimerRef.current = setTimeout(() => {
        pendingTimerRef.current = null;
        startWebPlayback();
      }, 75);
    } else {
      startWebPlayback();
    }
  }, [isSpeechSynthesisSupported, isWebSpeechSynthesisSupported, resolveBestWebVoice, stopNativeSpeechSync]);

  const toggleSpeak = useCallback((text: string, messageId: string) => {
    if (isSpeaking && speakingMessageId === messageId) {
      stopSpeaking();
    } else {
      speak(text, messageId);
    }
  }, [isSpeaking, speakingMessageId, speak, stopSpeaking]);

  return {
    isListening,
    isSpeaking,
    speakingMessageId,
    speechError,
    availableVoices,
    clearSpeechError,
    startListening,
    stopListening,
    toggleListening,
    speak,
    stopSpeaking,
    toggleSpeak,
    isSpeechRecognitionSupported,
    isSpeechSynthesisSupported,
    autoSpeak,
  };
}
