import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkle, Brain, X, Send, History, Trash2, 
  ArrowRight, Info, Activity, TrendingUp, Zap, AlertCircle,
  Download, Command, Mic, MicOff, Volume2, VolumeX, Square
} from 'lucide-react';
import Markdown from 'react-markdown';
import { cn, formatLocalDate } from '../../lib/utils';
import { saveAs } from '../../lib/fileSystem';
import { AISettings, ChatMessage, ActivitySummary, PMCDataPoint, HistoricalActivity, SleepMetric, HRVMetric, PmcIncludedSports, CyclingDataPoint } from '../../types';
import { streamCoachResponse, buildCoachContext } from '../../services/intelligenceService';
import { useVoiceCoach } from '../../hooks/useVoiceCoach';
import { DialogFocusButton, PanelPinButton, useDialogFullscreen, useMediaQuery } from '../ui/PanelFrame';

interface IntelligenceDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  aiSettings: AISettings;
  updateAiSettings: (updates: Partial<AISettings>) => void;
  summary: ActivitySummary | null;
  data?: CyclingDataPoint[];
  currentPMC: PMCDataPoint | null;
  predictedPMC: PMCDataPoint | null;
  pmcData: PMCDataPoint[];
  history: HistoricalActivity[];
  sleepHistory: SleepMetric[];
  hrvHistory: HRVMetric[];
  cp: number;
  wPrime: number;
  userWeight?: number | null;
  weightUnit?: 'kg' | 'lbs';
  pmcIncludedSports?: PmcIncludedSports;
  pendingPrompt?: string | null;
  onClearPendingPrompt?: () => void;
  isDocked?: boolean;
  canDock?: boolean;
  isPinned?: boolean;
  onTogglePin?: () => void;
  isHeaderPinned?: boolean;
}

export const IntelligenceDrawer: React.FC<IntelligenceDrawerProps> = ({
  isOpen,
  onClose,
  aiSettings,
  updateAiSettings,
  summary,
  data,
  currentPMC,
  predictedPMC,
  pmcData,
  history,
  sleepHistory,
  hrvHistory,
  cp,
  wPrime,
  userWeight,
  weightUnit = 'kg',
  pmcIncludedSports,
  pendingPrompt,
  onClearPendingPrompt,
  isDocked = false,
  canDock = false,
  isPinned = false,
  onTogglePin,
  isHeaderPinned = true,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isSmUp = useMediaQuery('(min-width: 640px)');
  const { isFullscreen: rawFullscreen, toggleFullscreen } = useDialogFullscreen('velo-coach', isOpen && isSmUp);
  const isFullscreen = isOpen && rawFullscreen && isSmUp;

  const {
    isListening,
    speakingMessageId,
    speechError,
    clearSpeechError,
    toggleListening,
    stopListening,
    toggleSpeak,
    stopSpeaking,
    speak,
    isSpeechSynthesisSupported
  } = useVoiceCoach({
    autoSpeak: aiSettings.autoSpeakResponses,
    preferredVoiceURI: aiSettings.preferredVoiceURI || '',
    voiceRate: aiSettings.voiceRate ?? 1.0,
    onTranscript: (transcript) => {
      setInputValue(transcript);
    }
  });

  const stopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  };

  const handleClose = () => {
    stopGeneration();
    stopSpeaking();
    stopListening();
    onClose();
  };

  // Auto-scroll to bottom as messages or streamed tokens arrive
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const handleSend = async (textOverride?: string) => {
    const text = textOverride || inputValue;
    if (!text.trim() || isTyping) return;

    // Stop listening when sending
    stopListening();
    setError(null);
    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: text,
      timestamp: new Date()
    };

    const newMessages = [...messages, userMessage];
    const assistantId = (Date.now() + 1).toString();
    const placeholderAssistantMessage: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      timestamp: new Date()
    };

    setMessages([...newMessages, placeholderAssistantMessage]);
    setInputValue('');
    setIsTyping(true);
    setStreamingMessageId(assistantId);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const context = buildCoachContext(
        summary,
        currentPMC,
        predictedPMC,
        pmcData,
        history,
        sleepHistory,
        hrvHistory,
        cp,
        wPrime,
        aiSettings,
        aiSettings.wellnessContextDays || 7,
        pmcIncludedSports,
        data,
        userWeight,
        weightUnit
      );

      let latestFullText = '';
      const finalResponse = await streamCoachResponse(aiSettings, newMessages, context, {
        signal: controller.signal,
        onToken: (_delta, fullText) => {
          latestFullText = fullText;
          setMessages(prev =>
            prev.map(msg =>
              msg.id === assistantId ? { ...msg, content: fullText } : msg
            )
          );
        }
      });

      const completedText = finalResponse || latestFullText;
      setMessages(prev =>
        prev.map(msg =>
          msg.id === assistantId ? { ...msg, content: completedText, timestamp: new Date() } : msg
        )
      );

      // Automatically speak verbal response once the full stream finishes
      if (aiSettings.autoSpeakResponses && completedText.trim()) {
        speak(completedText, assistantId);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        // Keep whatever partial tokens were streamed, or remove empty placeholder
        setMessages(prev =>
          prev.filter(msg => !(msg.id === assistantId && !msg.content.trim()))
        );
      } else {
        console.error('Coach Error:', err);
        setMessages(prev =>
          prev.filter(msg => !(msg.id === assistantId && !msg.content.trim()))
        );
        setError(err instanceof Error ? err.message : 'Failed to connect to Velo Coach brain.');
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setStreamingMessageId(null);
      setIsTyping(false);
    }
  };

  const clearChat = () => {
    stopGeneration();
    stopSpeaking();
    stopListening();
    setMessages([]);
    setError(null);
  };

  useEffect(() => {
    if (isOpen && pendingPrompt && pendingPrompt.trim() && !isTyping) {
      const promptToSend = pendingPrompt.trim();
      onClearPendingPrompt?.();
      void handleSend(promptToSend);
    }
  }, [isOpen, pendingPrompt]);

  const downloadResponse = async (content: string, timestamp: Date) => {
    const dateStr = formatLocalDate(timestamp);
    const timeStr = timestamp.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit' }).replace(':', '');
    const filename = `velo-coach-insight-${dateStr}-${timeStr}.md`;
    
    await saveAs(content, filename, {
      description: 'Markdown File',
      accept: { 'text/markdown': ['.md'] }
    });
  };

  const downloadContext = async () => {
    const context = buildCoachContext(
      summary, 
      currentPMC, 
      predictedPMC,
      pmcData,
      history, 
      sleepHistory, 
      hrvHistory, 
      cp, 
      wPrime,
      aiSettings,
      aiSettings.wellnessContextDays || 7,
      pmcIncludedSports,
      data,
      userWeight,
      weightUnit
    );
    
    const filename = `velo-ai-context-${new Date().toISOString().split('T')[0]}.json`;

    await saveAs(context, filename, {
      description: 'JSON File',
      accept: { 'application/json': ['.json'] }
    });
  };

  const activeSport = summary?.sportCategory || 'cycling';
  const sessionLabel =
    activeSport === 'cycling'
      ? 'Analyze This Ride'
      : activeSport === 'strength'
      ? 'Analyze Strength Session'
      : activeSport === 'skiing'
      ? 'Analyze XC Ski Session'
      : 'Analyze This Workout';
  const sessionPrompt =
    activeSport === 'cycling'
      ? 'Please provide a clinical analysis of my latest ride metrics, focusing on power zones and aerobic efficiency.'
      : activeSport === 'strength'
      ? 'Please analyze my strength session (exercises, movement patterns, sets, reps, tonnage, rest, RPE) relative to my strength training goal, current phase, and concurrent endurance load.'
      : activeSport === 'skiing'
      ? 'Please analyze my XC Ski session (pace, speed, ascent, HR zones, pace efficiency, Pa:HR decoupling, and HRSS) alongside my current training phase and strength balance.'
      : `Please analyze my latest ${activeSport} session, focusing on pacing, heart rate zones, training stress, and aerobic efficiency.`;

  const quickActions = [
    { label: 'Morning Briefing & Readiness', icon: Sparkle, prompt: 'Give me a concise Morning Briefing based on my latest sleep, HRV, readiness score, Form (SB), 7-day Time-in-Zone polarization, and recent aerobic efficiency trends. What intensity is best today?' },
    { label: sessionLabel, icon: Activity, prompt: sessionPrompt },
    { label: 'Check 6-Week Trend', icon: TrendingUp, prompt: 'How is my 6-week fitness (LTS), aerobic efficiency (EF), and weekly Time-in-Zone balance trending across my logged sports?' },
    { label: 'Fatigue Watch', icon: Zap, prompt: 'Looking at my current form (SB), ACWR, decoupling drift, and recovery metrics, am I at risk of overtraining or ready for a hard session?' },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop (hidden when docked or focused) */}
          {!isDocked && !isFullscreen && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={handleClose}
              className="fixed inset-0 bg-black/40 backdrop-blur-[2px] z-[110]"
            />
          )}

          {/* Drawer / Docked Right Column / Full-Screen Focus */}
          <motion.aside
            aria-label="Velo Coach"
            initial={isDocked ? { opacity: 0 } : { x: '100%' }}
            animate={{ x: 0, opacity: 1 }}
            exit={isDocked ? { opacity: 0 } : { x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 260 }}
            className={cn(
              "flex flex-col min-h-0",
              isFullscreen
                ? "fixed inset-0 m-0! w-screen h-screen bg-app-bg border-0 z-[125]"
                : isDocked
                  ? cn(
                      "sticky w-[320px] 2xl:w-[350px] shrink-0 bg-app-card border-l border-app-border z-20",
                      isHeaderPinned ? "top-16 h-[calc(100vh-4rem)]" : "top-0 h-screen"
                    )
                  : "fixed right-0 top-0 bottom-0 w-full sm:w-[520px] lg:w-[600px] bg-app-card border-l border-app-border z-[120] shadow-2xl"
            )}
          >
            {/* Header */}
            <div className={cn(
              "shrink-0 border-b border-app-border bg-app-card/50 backdrop-blur-md",
              isFullscreen ? "px-6 py-4 sm:px-8" : isDocked ? "p-3.5" : "p-5 sm:p-6"
            )}>
              <div className={cn(
                "flex flex-col",
                isDocked && !isFullscreen ? "gap-2.5" : "gap-3",
                isFullscreen && "max-w-5xl mx-auto w-full lg:flex-row lg:items-center lg:justify-between lg:gap-4"
              )}>
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={cn(
                      "rounded-2xl bg-orange-500/10 flex items-center justify-center border border-orange-500/20 shrink-0",
                      isDocked && !isFullscreen ? "w-8 h-8" : "w-10 h-10"
                    )}>
                      <Brain className={cn("text-orange-500", isDocked && !isFullscreen ? "w-4 h-4" : "w-5 h-5")} />
                    </div>
                    <div className="min-w-0">
                      <h2 className={cn("font-bold tracking-tight text-app-text", isFullscreen ? "text-base" : "text-sm")}>Velo Coach</h2>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <div className="w-1.5 h-1.5 rounded-full bg-green-500 shrink-0" />
                        <span className="text-[10px] text-app-muted uppercase font-bold tracking-widest truncate">
                          {aiSettings.provider === 'omlx' ? 'oMLX' : aiSettings.provider === 'apple-fm' ? 'Apple FM' : aiSettings.provider} • {
                            aiSettings.provider === 'gemini' ? aiSettings.geminiModel : 
                            aiSettings.provider === 'openai' ? aiSettings.openaiModel :
                            aiSettings.provider === 'anthropic' ? aiSettings.anthropicModel :
                            aiSettings.provider === 'groq' ? aiSettings.groqModel :
                            aiSettings.provider === 'ollama' ? aiSettings.ollamaModel :
                            aiSettings.provider === 'omlx' ? aiSettings.omlxModel :
                            aiSettings.provider === 'apple-fm' ? (aiSettings.appleFmModel || 'system') :
                            aiSettings.lmStudioModel
                          }
                        </span>
                      </div>
                    </div>
                  </div>
                  {!isFullscreen && isDocked && (
                    <button 
                      onClick={handleClose}
                      className="p-1.5 hover:bg-app-bg/50 rounded-full text-app-muted hover:text-app-text transition-colors cursor-pointer shrink-0"
                      title="Close Velo Coach"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  {!isFullscreen && !isDocked && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {canDock && onTogglePin && (
                        <PanelPinButton
                          isPinned={isPinned}
                          onToggle={onTogglePin}
                          label="Velo Coach"
                        />
                      )}
                      <DialogFocusButton
                        isFullscreen={isFullscreen}
                        onToggle={toggleFullscreen}
                        label="Velo Coach"
                        className="hidden sm:flex"
                      />
                      <button 
                        onClick={downloadContext}
                        className="p-1.5 hover:bg-app-bg/50 rounded-full text-app-muted hover:text-orange-500 transition-colors cursor-pointer"
                        title="Export Internal AI Context (JSON)"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={handleClose}
                        className="p-1.5 hover:bg-app-bg/50 rounded-full text-app-muted hover:text-app-text transition-colors cursor-pointer"
                        title="Close Velo Coach"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {!isFullscreen && isDocked && (
                  <div className="flex items-center justify-end gap-1.5">
                    {canDock && onTogglePin && (
                      <PanelPinButton
                        isPinned={isPinned}
                        onToggle={onTogglePin}
                        label="Velo Coach"
                      />
                    )}
                    <DialogFocusButton
                      isFullscreen={isFullscreen}
                      onToggle={toggleFullscreen}
                      label="Velo Coach"
                      className="hidden sm:flex"
                    />
                    <button 
                      onClick={downloadContext}
                      className="p-1.5 hover:bg-app-bg/50 rounded-full text-app-muted hover:text-orange-500 transition-colors cursor-pointer"
                      title="Export Internal AI Context (JSON)"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <div className={cn(
                  "flex items-center justify-between gap-3 flex-wrap",
                  isFullscreen ? "lg:justify-end shrink-0" : "hidden sm:flex pt-2 border-t border-app-border/60"
                )}>
                  <div className="flex items-center gap-3 flex-wrap">
                    {/* Voice Audio Capsule */}
                    {isSpeechSynthesisSupported && (
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-app-muted font-bold uppercase tracking-widest">Voice</span>
                        <div className="flex bg-app-bg/50 p-0.5 rounded-full border border-app-border">
                          <button
                            type="button"
                            onClick={() => {
                              updateAiSettings({ autoSpeakResponses: false });
                              stopSpeaking();
                            }}
                            className={cn(
                              "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all",
                              !aiSettings.autoSpeakResponses 
                                ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20" 
                                : "text-app-muted hover:text-app-text"
                            )}
                            title="Mute voice auto-speak (Click speaker on message to listen on demand)"
                          >
                            Off
                          </button>
                          <button
                            type="button"
                            onClick={() => updateAiSettings({ autoSpeakResponses: true })}
                            className={cn(
                              "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all flex items-center gap-1",
                              aiSettings.autoSpeakResponses 
                                ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20" 
                                : "text-app-muted hover:text-app-text"
                            )}
                            title="Automatically speak coach responses aloud"
                          >
                            <Volume2 className="w-3 h-3" />
                            Auto
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Context Window Capsule */}
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-app-muted font-bold uppercase tracking-widest">Context</span>
                      <div className="flex bg-app-bg/50 p-0.5 rounded-full border border-app-border">
                        {[7, 14, 21, 28].map((days) => (
                          <button
                            key={days}
                            type="button"
                            onClick={() => updateAiSettings({ wellnessContextDays: days })}
                            className={cn(
                              "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all",
                              aiSettings.wellnessContextDays === days 
                                ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20" 
                                : "text-app-muted hover:text-app-text"
                            )}
                          >
                            {days}D
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {isFullscreen && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <DialogFocusButton
                        isFullscreen={isFullscreen}
                        onToggle={toggleFullscreen}
                        label="Velo Coach"
                        className="hidden sm:flex"
                      />
                      <button 
                        onClick={downloadContext}
                        className="p-2 hover:bg-app-bg/50 rounded-full text-app-muted hover:text-orange-500 transition-colors"
                        title="Export Internal AI Context (JSON)"
                      >
                        <Download className="w-5 h-5" />
                      </button>
                      <button 
                        onClick={handleClose}
                        className="p-2 hover:bg-app-bg/50 rounded-full text-app-muted transition-colors"
                        title="Close Velo Coach"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Chat Area */}
            <div 
              ref={scrollRef}
              className={cn(
                "flex-1 overflow-y-auto custom-scrollbar bg-app-bg/10",
                isFullscreen ? "p-6 sm:p-8" : "p-5 sm:p-6"
              )}
            >
              <div className={cn(
                "space-y-6",
                isFullscreen && "max-w-4xl mx-auto w-full",
                messages.length === 0 && "h-full"
              )}>
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center space-y-6 opacity-0 animate-in fade-in duration-700 delay-300 fill-mode-forwards">
                  <div className="w-16 h-16 rounded-3xl bg-orange-500/5 flex items-center justify-center border border-orange-500/10">
                    <Sparkle className="w-8 h-8 text-orange-500/40" />
                  </div>
                  <div className="space-y-2">
                    <h3 className={cn("font-bold text-app-text", isFullscreen ? "text-2xl" : "text-lg")}>Ready to analyze</h3>
                    <p className={cn(
                      "text-app-muted leading-relaxed",
                      isFullscreen ? "text-sm max-w-md" : "text-xs max-w-[300px]"
                    )}>
                      Your multisport, strength, and recovery telemetry is parsed and formatted. Ask me anything about your sessions, training phase, or load balance.
                    </p>
                  </div>
                  
                  <div className={cn(
                    "grid gap-2.5 w-full",
                    isFullscreen ? "grid-cols-1 sm:grid-cols-2 max-w-2xl" : "grid-cols-1 max-w-[340px]"
                  )}>
                    {quickActions.map(action => (
                      <button
                        key={action.label}
                        onClick={() => handleSend(action.prompt)}
                        className="flex items-center gap-3 p-3.5 rounded-2xl bg-app-card border border-app-border hover:border-orange-500/30 transition-all text-left group"
                      >
                        <action.icon className="w-4 h-4 text-orange-500 shrink-0" />
                        <span className="text-[10px] font-bold uppercase tracking-widest text-app-text">{action.label}</span>
                        <ArrowRight className="w-3 h-3 ml-auto text-app-muted group-hover:translate-x-1 transition-transform shrink-0" />
                      </button>
                    ))}
                  </div>

                  <div className={cn(
                    "p-3.5 rounded-2xl bg-app-card/60 border border-app-border/70 text-left flex items-start gap-2.5",
                    isFullscreen ? "max-w-lg" : "max-w-[340px]"
                  )}>
                    <Command className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
                    <p className={cn("text-app-muted leading-relaxed", isFullscreen ? "text-xs" : "text-[10px]")}>
                      <strong className="text-app-text">macOS Tip:</strong> Ask Siri or press <kbd className="px-1 py-0.2 rounded bg-app-bg border border-app-border text-[9px]">⌘ Space</kbd> and type <span className="text-orange-500 font-semibold">"Ask Velo Coach"</span> to open this assistant from anywhere on your Mac.
                    </p>
                  </div>
                </div>
              ) : (
                messages.map((m) => {
                  const isActivelyStreaming = streamingMessageId === m.id;
                  const isAwaitingFirstToken = isActivelyStreaming && !m.content;

                  if (isAwaitingFirstToken) {
                    return (
                      <div key={m.id} className="flex gap-1.5 items-center p-4 bg-app-card border border-app-border rounded-2xl rounded-tl-none w-16">
                        <div className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-bounce" />
                        <div className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-bounce [animation-delay:0.2s]" />
                        <div className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-bounce [animation-delay:0.4s]" />
                      </div>
                    );
                  }

                  return (
                    <div 
                      key={m.id}
                      className={cn(
                        "flex flex-col animate-in fade-in slide-in-from-bottom-2 duration-300",
                        isFullscreen ? "max-w-[85%]" : "max-w-[90%]",
                        m.role === 'user' ? "ml-auto items-end" : "mr-auto items-start"
                      )}
                    >
                      <div className={cn(
                        "rounded-2xl leading-relaxed prose prose-invert prose-orange max-w-none group relative",
                        isFullscreen ? "p-5 text-sm sm:text-base prose-base" : "p-4 text-sm prose-sm",
                        m.role === 'user' 
                          ? "bg-orange-500 text-black font-bold shadow-lg shadow-orange-500/10 rounded-tr-none" 
                          : "bg-app-card border border-app-border text-app-text rounded-tl-none"
                      )}>
                        {m.role === 'user' ? (
                          <p>{m.content.includes('Context Info:') ? m.content.split('\n\nUser Question: ')[1] : m.content}</p>
                        ) : (
                          <>
                            <Markdown>{m.content}</Markdown>
                            {isActivelyStreaming && (
                              <span className="inline-block w-1.5 h-3.5 bg-orange-500 animate-pulse align-middle ml-1 rounded-sm" />
                            )}
                            {!isActivelyStreaming && (
                              <div className="absolute -bottom-3 -right-3 flex items-center gap-1.5 z-10">
                                {isSpeechSynthesisSupported && (
                                  <button
                                    type="button"
                                    onClick={() => toggleSpeak(m.content, m.id)}
                                    className={cn(
                                      "p-2 bg-app-card border border-app-border rounded-xl text-app-muted hover:text-orange-500 hover:border-orange-500/50 shadow-lg transition-all",
                                      speakingMessageId === m.id
                                        ? "text-orange-500 border-orange-500/60 bg-orange-500/15 opacity-100 scale-100 ring-2 ring-orange-500/30"
                                        : "opacity-0 group-hover:opacity-100 scale-90 group-hover:scale-100"
                                    )}
                                    title={speakingMessageId === m.id ? "Stop reading aloud" : "Read insight aloud"}
                                  >
                                    {speakingMessageId === m.id ? (
                                      <Square className="w-3.5 h-3.5 fill-orange-500 text-orange-500 animate-pulse" />
                                    ) : (
                                      <Volume2 className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => downloadResponse(m.content, m.timestamp)}
                                  className="p-2 bg-app-card border border-app-border rounded-xl text-app-muted hover:text-orange-500 hover:border-orange-500/50 shadow-lg transition-all opacity-0 group-hover:opacity-100 scale-90 group-hover:scale-100"
                                  title="Download as Markdown"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                      <span className="text-[9px] text-app-muted font-bold mt-1.5 uppercase tracking-widest">
                        {isActivelyStreaming
                          ? 'Streaming...'
                          : m.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  );
                })
              )}
              {isTyping && !streamingMessageId && (
                <div className="flex gap-1.5 items-center p-4 bg-app-card border border-app-border rounded-2xl rounded-tl-none w-16">
                  <div className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-bounce" />
                  <div className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-bounce [animation-delay:0.2s]" />
                  <div className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-bounce [animation-delay:0.4s]" />
                </div>
              )}
              {error && (
                <div className="flex items-center gap-3 p-4 bg-red-500/10 border border-red-500/20 rounded-2xl animate-in fade-in zoom-in duration-300">
                  <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-red-400 uppercase tracking-widest">Coach Encountered a Problem</p>
                    <p className="text-[11px] text-app-secondary-text leading-relaxed">{error}</p>
                  </div>
                </div>
              )}
              </div>
            </div>

            {/* Input Area */}
            <div className={cn(
              "border-t border-app-border bg-app-card/50 backdrop-blur-md",
              isFullscreen ? "px-6 py-5 sm:px-8" : "p-5 sm:p-6"
            )}>
              <div className={cn("space-y-2", isFullscreen && "max-w-4xl mx-auto w-full")}>
              {/* Active Listening Indicator */}
              {isListening && (
                <motion.div 
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-orange-500/10 border border-orange-500/30 text-orange-500"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-orange-500 animate-ping" />
                    <span className="text-[11px] font-bold tracking-tight">Listening to your voice... Speak your question now</span>
                  </div>
                  <button 
                    type="button"
                    onClick={stopListening}
                    className="text-[10px] font-bold uppercase tracking-wider hover:underline text-orange-400"
                  >
                    Done Speaking
                  </button>
                </motion.div>
              )}

              {/* Speech Error Banner if permission denied */}
              {speechError && (
                <div className="px-3.5 py-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-[11px] flex items-center justify-between animate-in fade-in duration-200">
                  <span className="leading-tight pr-2">{speechError}</span>
                  <button 
                    type="button" 
                    onClick={clearSpeechError} 
                    className="text-[10px] font-bold uppercase tracking-wider text-red-400 hover:text-red-300 hover:underline shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              <div className="flex items-center gap-2 bg-app-bg border border-app-border rounded-2xl p-1.5 focus-within:border-orange-500/50 transition-colors shadow-inner">
                {/* Voice Input Microphone Button */}
                <button
                  type="button"
                  onClick={toggleListening}
                  className={cn(
                    "p-3 rounded-xl transition-all flex items-center justify-center shrink-0 active:scale-95",
                    isListening
                      ? "bg-orange-500 text-black shadow-lg shadow-orange-500/25 ring-2 ring-orange-500/40"
                      : "text-app-muted hover:text-orange-500 hover:bg-app-card/80"
                  )}
                  title={isListening ? "Listening... Click to stop" : "Speak your question via microphone"}
                >
                  {isListening ? (
                    <MicOff className="w-4 h-4 animate-bounce" />
                  ) : (
                    <Mic className="w-4 h-4" />
                  )}
                </button>

                <input 
                  type="text" 
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                  placeholder={isListening ? "Listening to your voice..." : "Ask your coach (or click mic to speak)..."}
                  className={cn(
                    "bg-transparent flex-1 px-2 focus:outline-none placeholder:text-app-muted",
                    isFullscreen ? "py-2.5 text-base" : "py-2 text-sm"
                  )}
                />
                {isTyping ? (
                  <button
                    type="button"
                    onClick={stopGeneration}
                    className="p-3 bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-red-400 rounded-xl transition-all active:scale-95 shrink-0"
                    title="Stop Generating"
                  >
                    <Square className="w-4 h-4 fill-current" />
                  </button>
                ) : (
                  <button 
                    type="button"
                    onClick={() => handleSend()}
                    disabled={!inputValue.trim()}
                    className="p-3 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 disabled:hover:bg-orange-500 text-black rounded-xl transition-all active:scale-95 shrink-0"
                    title="Send Question"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between mt-4 px-1">
                <button 
                  onClick={clearChat}
                  className="flex items-center gap-2 text-[10px] text-app-muted hover:text-red-400 font-bold uppercase tracking-widest transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear Conversation
                </button>
                <div className="flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-app-muted" />
                  <span className="text-[10px] text-app-muted font-bold uppercase tracking-widest">
                    Privacy Enabled
                  </span>
                </div>
              </div>
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};
