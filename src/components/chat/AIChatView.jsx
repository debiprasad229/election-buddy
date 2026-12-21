import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Bot, 
  Send, 
  Mic, 
  MicOff, 
  Sparkles, 
  RefreshCw, 
  Copy, 
  Check, 
  UserPlus, 
  MapPin, 
  ShieldCheck, 
  BookOpen, 
  FileText,
  Compass,
  CornerDownLeft,
  Loader2
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useElectionStore } from '../../store/useElectionStore';
import { sendChatMessage } from '../../services/chatService';
import { cn } from '../../utils/cn';

const languageMap = {
  en: 'English',
  hi: 'Hindi (हिंदी)',
  te: 'Telugu (తెలుగు)',
  ta: 'Tamil (தமிழ்)',
  or: 'Odia (ଓଡ଼ିଆ)'
};

const speechLangMap = {
  en: 'en-IN',
  hi: 'hi-IN',
  te: 'te-IN',
  ta: 'ta-IN',
  or: 'or-IN'
};

/**
 * Parses markdown syntax (headers, bold, lists) into clean React elements
 */
function FormattedMessage({ content }) {
  if (!content) return null;

  const parseInline = (text) => {
    if (!text) return text;
    const parts = [];
    // Matches either [label](https://...) markdown links or **bold** spans
    const inlineRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*(.*?)\*\*/g;
    let lastIndex = 0;
    let match;

    while ((match = inlineRegex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parts.push(text.substring(lastIndex, match.index));
      }
      if (match[1] && match[2]) {
        parts.push(
          <a
            key={match.index}
            href={match[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-governance-600 dark:text-governance-400 underline hover:opacity-80 break-words"
          >
            {match[1]}
          </a>
        );
      } else {
        parts.push(
          <strong key={match.index} className="font-semibold text-slate-900 dark:text-white">
            {match[3]}
          </strong>
        );
      }
      lastIndex = inlineRegex.lastIndex;
    }
    if (lastIndex < text.length) {
      parts.push(text.substring(lastIndex));
    }
    return parts.length > 0 ? parts : text;
  };

  const lines = content.split('\n');
  const elements = [];
  let currentList = [];
  let listType = null;

  const flushList = () => {
    if (currentList.length > 0) {
      if (listType === 'ul') {
        elements.push(
          <ul key={`ul-${elements.length}`} className="my-2 space-y-1.5 pl-5 list-disc marker:text-governance-500">
            {currentList.map((item, i) => (
              <li key={i} className="leading-relaxed">{parseInline(item)}</li>
            ))}
          </ul>
        );
      } else if (listType === 'ol') {
        elements.push(
          <ol key={`ol-${elements.length}`} className="my-2 space-y-1.5 pl-5 list-decimal marker:text-governance-500">
            {currentList.map((item, i) => (
              <li key={i} className="leading-relaxed">{parseInline(item)}</li>
            ))}
          </ol>
        );
      }
      currentList = [];
      listType = null;
    }
  };

  lines.forEach((line, idx) => {
    const trimmed = line.trim();

    if (trimmed.startsWith('### ')) {
      flushList();
      elements.push(
        <h4 key={idx} className="text-base font-bold text-governance-900 dark:text-white mt-3 mb-1.5">
          {parseInline(trimmed.replace(/^###\s+/, ''))}
        </h4>
      );
    } else if (trimmed.startsWith('## ')) {
      flushList();
      elements.push(
        <h3 key={idx} className="text-lg font-bold text-governance-900 dark:text-white mt-4 mb-2">
          {parseInline(trimmed.replace(/^##\s+/, ''))}
        </h3>
      );
    } else if (trimmed.startsWith('# ')) {
      flushList();
      elements.push(
        <h2 key={idx} className="text-xl font-bold text-governance-900 dark:text-white mt-4 mb-2">
          {parseInline(trimmed.replace(/^#\s+/, ''))}
        </h2>
      );
    } else if (/^(\*|-)\s+/.test(trimmed)) {
      if (listType !== 'ul') flushList();
      listType = 'ul';
      currentList.push(trimmed.replace(/^(\*|-)\s+/, ''));
    } else if (/^\d+\.\s+/.test(trimmed)) {
      if (listType !== 'ol') flushList();
      listType = 'ol';
      currentList.push(trimmed.replace(/^\d+\.\s+/, ''));
    } else if (trimmed === '') {
      flushList();
      elements.push(<div key={idx} className="h-1.5" />);
    } else {
      flushList();
      elements.push(
        <p key={idx} className="leading-relaxed my-1">
          {parseInline(trimmed)}
        </p>
      );
    }
  });

  flushList();
  return <div className="space-y-1">{elements}</div>;
}

const starterPrompts = [
  {
    icon: UserPlus,
    title: "Voter Registration (Form 6)",
    prompt: "How do I register as a new voter and what documents do I need for Form 6?",
    color: "from-blue-500/10 to-indigo-500/10 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300",
    actionView: "registration",
    actionLabel: "Open Registration Wizard"
  },
  {
    icon: Compass,
    title: "Check Eligibility",
    prompt: "What are the exact eligibility criteria for Indian citizens to vote in the upcoming elections?",
    color: "from-emerald-500/10 to-teal-500/10 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300",
    actionView: "registration",
    actionLabel: "Verify My Eligibility"
  },
  {
    icon: MapPin,
    title: "Find My Polling Booth",
    prompt: "How can I locate my designated polling station and what should I carry on voting day?",
    color: "from-amber-500/10 to-orange-500/10 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300",
    actionView: "booth",
    actionLabel: "Open Polling Map"
  },
  {
    icon: ShieldCheck,
    title: "AI Security & Safety Index",
    prompt: "How does Matdan Mitra use AI predictive modeling to ensure election security?",
    color: "from-rose-500/10 to-pink-500/10 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300",
    actionView: "security",
    actionLabel: "View Security Intelligence"
  }
];

export default function AIChatView() {
  const { t } = useTranslation();
  const { language, setActiveView, isDarkMode } = useElectionStore();
  
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState(null);
  
  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);
  const inputRef = useRef(null);
  const hasInteractedRef = useRef(false);

  // Initialize speech recognition
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        setIsListening(false);
      };

      recognition.onerror = () => {
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }
  }, []);

  const toggleVoiceInput = () => {
    if (!recognitionRef.current) {
      alert("Voice input is not supported in this browser. Please use Google Chrome or Edge.");
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      try {
        recognitionRef.current.lang = speechLangMap[language] || 'en-IN';
        recognitionRef.current.start();
        setIsListening(true);
      } catch (err) {
        console.error("Speech recognition start error:", err);
      }
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Only scroll to bottom after user sends a query or receives response, NOT on initial page load
  useEffect(() => {
    if (hasInteractedRef.current && (messages.length > 1 || isLoading)) {
      scrollToBottom();
    }
  }, [messages.length, isLoading]);

  // Initial welcome message
  useEffect(() => {
    if (messages.length === 0) {
      setMessages([
        {
          role: 'assistant',
          content: t('assistant_welcome'),
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    }
  }, [language, t]);

  const handleSend = async (textToSend) => {
    const query = typeof textToSend === 'string' ? textToSend : input;
    if (!query.trim() || isLoading) return;

    hasInteractedRef.current = true;
    const userMessage = query.trim();
    setInput('');
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    setMessages((prev) => [
      ...prev,
      { role: 'user', content: userMessage, timestamp: timeStr }
    ]);
    setIsLoading(true);

    try {
      const apiMessages = [
        {
          role: 'system',
          content: `You are Matdan Mitra, an authoritative and friendly National Voter Education AI Assistant for India. 
You educate voters on registration procedures, Form 6/6A, EPIC voter ID, eligibility laws (18+ citizen), polling booth navigation, and election security.
Format your responses neatly with clear bullet points, bold key terms, and concise paragraphs.
IMPORTANT: You MUST respond exclusively in ${languageMap[language] || 'English'}.`
        },
        ...messages.map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: userMessage }
      ];

      const data = await sendChatMessage(apiMessages);

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.reply,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } catch (error) {
      console.error('Chat error:', error);
      if (error.status === 429) {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: t('rate_limit_error'), timestamp: timeStr }
        ]);
      } else {
        const errorContent = error.message
          ? `${t('analysis_failed')}: ${error.message}`
          : t('analysis_failed');
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: errorContent, timestamp: timeStr }
        ]);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = (text, idx) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const handleClearChat = () => {
    hasInteractedRef.current = false;
    setMessages([
      {
        role: 'assistant',
        content: t('assistant_welcome'),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ]);
  };

  return (
    <div className="flex flex-col h-full flex-1 w-full max-w-4xl mx-auto min-h-0">
      
      {/* Top Banner / Header */}
      <div className="flex items-center justify-between pb-3 sm:pb-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-tr from-governance-700 via-governance-600 to-indigo-600 flex items-center justify-center shadow-md shadow-governance-600/20 shrink-0">
            <Sparkles className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <h1 className="text-base sm:text-xl font-bold text-slate-900 dark:text-white leading-tight">
                {t('assistant_name')}
              </h1>
            </div>
            <p className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              ECI Guided &bull; {languageMap[language]}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleClearChat}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
            title="Reset conversation"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden xs:inline">Reset</span>
          </button>
        </div>
      </div>

      {/* Messages Stream Area */}
      <div 
        className="flex-1 overflow-y-auto py-4 sm:py-6 space-y-4 sm:space-y-6 pr-1 sm:pr-2 scrollbar-thin scrollbar-thumb-slate-200 dark:scrollbar-thumb-slate-800"
        role="log"
        aria-live="polite"
      >
        {/* If only welcome message is present, show Starter Chips Grid */}
        {messages.length <= 1 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="my-2 sm:my-4"
          >
            <div className="text-center max-w-md mx-auto mb-4 sm:mb-6 px-2">
              <h2 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-200 leading-tight">
                How can Matdan Mitra assist you today?
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-1">
                Select a quick prompt or type your query in {languageMap[language]}.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3 max-w-3xl mx-auto">
              {starterPrompts.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <motion.div
                    key={idx}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => handleSend(item.prompt)}
                    className={cn(
                      "p-3 sm:p-4 rounded-xl border bg-gradient-to-br cursor-pointer transition-all shadow-xs hover:shadow-sm flex flex-col justify-between group",
                      item.color
                    )}
                  >
                    <div className="flex items-start gap-2.5 sm:gap-3">
                      <div className="p-1.5 sm:p-2 rounded-lg bg-white dark:bg-slate-900 shadow-xs shrink-0 mt-0.5">
                        <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-xs sm:text-sm leading-snug group-hover:underline truncate">
                          {item.title}
                        </h3>
                        <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-snug line-clamp-2">
                          {item.prompt}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        )}

        {/* Message bubbles */}
        {messages.map((msg, index) => {
          const isUser = msg.role === 'user';
          return (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className={cn("flex gap-3 max-w-3xl", isUser ? "ml-auto justify-end" : "mr-auto justify-start")}
            >
              {!isUser && (
                <div className="w-8 h-8 rounded-xl bg-governance-600 text-white flex items-center justify-center shrink-0 mt-1 shadow-sm">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div className="flex flex-col space-y-1 max-w-[88%] sm:max-w-[80%]">
                <div
                  className={cn(
                    "p-4 rounded-2xl text-sm leading-relaxed transition-all shadow-xs",
                    isUser
                      ? "bg-governance-600 text-white rounded-tr-xs whitespace-pre-wrap"
                      : "bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-tl-xs"
                  )}
                >
                  {isUser ? msg.content : <FormattedMessage content={msg.content} />}
                </div>

                {/* Assistant message footer actions */}
                {!isUser && (
                  <div className="flex items-center justify-between px-2 pt-1 text-[11px] text-slate-400">
                    <span>{msg.timestamp}</span>
                    <button
                      onClick={() => handleCopy(msg.content, index)}
                      className="flex items-center gap-1 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                      title="Copy response"
                    >
                      {copiedIndex === index ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-500" />
                          <span className="text-emerald-500">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>

              {isUser && (
                <div className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 mt-1">
                  <span className="text-xs font-bold">You</span>
                </div>
              )}
            </motion.div>
          );
        })}

        {/* Loading Spinner */}
        {isLoading && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex gap-3 items-center mr-auto max-w-xl"
          >
            <div className="w-8 h-8 rounded-xl bg-governance-600 text-white flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm rounded-2xl rounded-tl-xs p-3.5 flex items-center gap-3">
              <Loader2 className="w-4 h-4 text-governance-600 animate-spin" />
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {t('gemini_analyzing')}
              </span>
            </div>
          </motion.div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Form Bar */}
      <div className="pt-2 sm:pt-3 pb-0.5 sm:pb-1 border-t border-slate-200 dark:border-slate-800 shrink-0">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="relative flex items-center bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl sm:rounded-2xl shadow-xs focus-within:ring-2 focus-within:ring-governance-500 focus-within:border-transparent transition-all p-1 sm:p-1.5"
        >
          {/* Voice Input Button */}
          <button
            type="button"
            onClick={toggleVoiceInput}
            className={cn(
              "p-2 sm:p-2.5 rounded-lg sm:rounded-xl transition-all flex items-center justify-center shrink-0",
              isListening
                ? "bg-rose-500 text-white animate-pulse shadow-md"
                : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            )}
            title={isListening ? "Listening... Click to stop" : "Voice input (Speak in your language)"}
            aria-label="Voice input"
          >
            {isListening ? <MicOff className="w-4 h-4 sm:w-5 sm:h-5" /> : <Mic className="w-4 h-4 sm:w-5 sm:h-5" />}
          </button>

          {/* Text Input */}
          <input
            ref={inputRef}
            id="chat-message-input"
            name="chatMessage"
            aria-label={t('type_message')}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={isListening ? "Listening to voice..." : `${t('type_message')} (${languageMap[language] || 'English'})...`}
            className="flex-1 bg-transparent px-2 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 outline-none min-w-0"
            disabled={isLoading}
          />

          {/* Send Button */}
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="bg-governance-600 hover:bg-governance-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-600 text-white p-2 sm:p-2.5 rounded-lg sm:rounded-xl transition-all flex items-center justify-center shrink-0 shadow-xs"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>

        {/* Footnote */}
        <div className="flex items-center justify-center gap-2 sm:gap-4 text-[10px] sm:text-[11px] text-slate-400 mt-1.5 flex-wrap">
          <span>Official ECI Info</span>
          <span>&bull;</span>
          <span>5 Indian Languages</span>
          <span className="hidden xs:inline">&bull;</span>
          <span className="hidden xs:inline">Press Enter to send</span>
        </div>
      </div>

    </div>
  );
}
