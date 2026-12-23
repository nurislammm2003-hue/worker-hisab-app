import {
  Camera,
  Download,
  FileText,
  Image as ImageIcon,
  Mic,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { TEXT } from '../i18n';

interface PendingAttachment {
  mimeType: string;
  data: string; // raw base64
  name: string;
  kind: 'image' | 'pdf' | 'file';
  previewUrl?: string;
}

const QUICK_PROMPTS_BN = [
  'আজকে আমার ২ ঘণ্টা ওভারটাইম, কত টাকা হবে?',
  'আমার এই মাসে কত টাকা বাকি আছে?',
  'একটা মসজিদের ছবি বানিয়ে দাও',
  'ইংরেজি থেকে বাংলায় অনুবাদ করো: I need one day leave tomorrow.',
  'একটা সুন্দর কবিতা ও গজল লিখে দাও',
  'ছুটির আবেদন পত্র লিখে দাও',
];

const QUICK_PROMPTS_EN = [
  'I worked 2 hours overtime today, how much will I earn?',
  'How much balance and dues do I have this month?',
  'Create an image of a peaceful mosque at sunset',
  'Translate to Bengali: Please approve my overtime allowance.',
  'Write a short heartfelt poem',
  'Write a leave application for my factory manager',
];

function processImageFile(file: File): Promise<{
  base64: string;
  mimeType: string;
  previewUrl: string;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 1400;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const fullUrl = String(reader.result);
          const base64 = fullUrl.split(',')[1] || '';
          resolve({ base64, mimeType: file.type || 'image/jpeg', previewUrl: fullUrl });
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const fullDataUrl = canvas.toDataURL('image/jpeg', 0.84);
        const base64 = fullDataUrl.split(',')[1] || '';

        // Compact preview thumbnail for localStorage
        const thumbMax = 380;
        const tScale = Math.min(1, thumbMax / Math.max(img.width, img.height));
        const tw = Math.max(1, Math.round(img.width * tScale));
        const th = Math.max(1, Math.round(img.height * tScale));
        const tCanvas = document.createElement('canvas');
        tCanvas.width = tw;
        tCanvas.height = th;
        const tCtx = tCanvas.getContext('2d');
        let previewUrl = fullDataUrl;
        if (tCtx) {
          tCtx.drawImage(img, 0, 0, tw, th);
          previewUrl = tCanvas.toDataURL('image/jpeg', 0.72);
        }

        resolve({ base64, mimeType: 'image/jpeg', previewUrl });
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function readGenericFileBase64(file: File): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.split(',')[1] || '';
      const mimeType =
        file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'text/plain');
      resolve({ base64, mimeType });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function downloadGeneratedImage(imageDataUrl: string, filenameBase: string) {
  const safeName =
    filenameBase
      .replace(/[^a-zA-Z0-9\u0980-\u09FF_-]+/g, '_')
      .slice(0, 32) || 'worker_hisab_art';

  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = reject;
      img.src = imageDataUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0, 1024, 1024);
      const pngUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = pngUrl;
      a.download = `${safeName}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }
  } catch {
    // Fallback to direct data URL download below
  }

  const a = document.createElement('a');
  a.href = imageDataUrl;
  a.download = `${safeName}.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function AiChatView() {
  const {
    lang,
    aiMessages,
    aiSending,
    aiGeneratingImage,
    aiError,
    canRetryAi,
    sendAiMessage,
    retryLastAiRequest,
    regenerateAiImage,
    clearAiChat,
  } = useApp();
  const t = TEXT[lang];

  const [input, setInput] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [imageMode, setImageMode] = useState(false);
  const [pendingAttachment, setPendingAttachment] = useState<PendingAttachment | null>(null);
  const [localError, setLocalError] = useState('');

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  // TTS playback state
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [ttsLoadingId, setTtsLoadingId] = useState<string | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  // Hidden file inputs
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [aiMessages.length, aiSending, aiGeneratingImage]);

  useEffect(() => {
    return () => {
      audioPlayerRef.current?.pause();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  const handlePickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setAttachMenuOpen(false);
    setLocalError('');
    if (!file) return;

    if (file.size > 6 * 1024 * 1024) {
      setLocalError(
        lang === 'bn' ? 'ফাইলটি ৬ মেগাবাইটের কম হতে হবে।' : 'File must be under 6 MB.'
      );
      return;
    }

    try {
      if (file.type.startsWith('image/')) {
        const processed = await processImageFile(file);
        setPendingAttachment({
          mimeType: processed.mimeType,
          data: processed.base64,
          name: file.name,
          kind: 'image',
          previewUrl: processed.previewUrl,
        });
        setImageMode(false);
      } else {
        const { base64, mimeType } = await readGenericFileBase64(file);
        const isPdf = mimeType === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        setPendingAttachment({
          mimeType,
          data: base64,
          name: file.name,
          kind: isPdf ? 'pdf' : 'file',
        });
        setImageMode(false);
      }
    } catch {
      setLocalError(lang === 'bn' ? 'ফাইলটি পড়া যায়নি, আবার চেষ্টা করুন।' : 'Could not read file.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (aiSending || transcribing) return;
    const text = input.trim();
    if (!text && !pendingAttachment) return;

    const attachmentToSend = pendingAttachment || undefined;
    const useImageMode = imageMode && !attachmentToSend;

    setInput('');
    setPendingAttachment(null);
    setImageMode(false);
    setAttachMenuOpen(false);
    setLocalError('');

    await sendAiMessage(text, attachmentToSend, { forceImage: useImageMode });
  };

  const handleQuickPrompt = async (prompt: string) => {
    if (aiSending || transcribing) return;
    setLocalError('');
    await sendAiMessage(prompt);
  };

  const stopRecordingTracks = () => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
  };

  const startVoiceRecording = async () => {
    if (isRecording || aiSending || transcribing) return;
    setLocalError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setLocalError(
        lang === 'bn'
          ? 'এই ব্রাউজারে ভয়েস রেকর্ডিং সাপোর্ট করছে না।'
          : 'Voice recording is not supported in this browser.'
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      audioChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stopRecordingTracks();
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        audioChunksRef.current = [];
        if (blob.size < 400) {
          setLocalError(lang === 'bn' ? 'কোনো কথা রেকর্ড হয়নি।' : 'No audio recorded.');
          return;
        }
        setTranscribing(true);
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
          const res = await fetch('/api/ai/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64: base64, mimeType }),
          });
          const data = (await res.json()) as { transcript?: string; error?: string };
          if (!res.ok || !data.transcript) {
            throw new Error(data.error || 'ভয়েস বোঝা যায়নি, আবার বলুন।');
          }
          await sendAiMessage(data.transcript);
        } catch {
          setLocalError(
            lang === 'en'
              ? 'Sorry, I am a little busy right now. Please try again in 1 minute 😊'
              : 'দুঃখিত, এখন একটু ব্যস্ত আছি। ১ মিনিট পরে আবার চেষ্টা করো 😊'
          );
        } finally {
          setTranscribing(false);
        }
      };

      recorder.start();
      setIsRecording(true);
    } catch {
      stopRecordingTracks();
      setLocalError(
        lang === 'bn'
          ? 'ভয়েস পাঠাতে মাইক্রোফোন অনুমতি (Allow) দিন।'
          : 'Please allow microphone access.'
      );
    }
  };

  const stopAndSendVoice = () => {
    if (!mediaRecorderRef.current || !isRecording) return;
    setIsRecording(false);
    mediaRecorderRef.current.stop();
  };

  const cancelVoiceRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.onstop = null;
      mediaRecorderRef.current.stop();
    }
    audioChunksRef.current = [];
    stopRecordingTracks();
    setIsRecording(false);
  };

  const stopSpeaking = () => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMsgId(null);
    setTtsLoadingId(null);
  };

  const handleSpeakMessage = async (msgId: string, text: string) => {
    if (speakingMsgId === msgId || ttsLoadingId === msgId) {
      stopSpeaking();
      return;
    }
    stopSpeaking();
    setTtsLoadingId(msgId);
    setLocalError('');

    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text.slice(0, 1800) }),
      });
      const payload = (await res.json()) as { audioDataUrl?: string; error?: string };
      if (!res.ok || !payload.audioDataUrl) {
        throw new Error(payload.error || 'TTS error');
      }
      const audio = new Audio(payload.audioDataUrl);
      audioPlayerRef.current = audio;
      setTtsLoadingId(null);
      setSpeakingMsgId(msgId);
      audio.onended = () => {
        setSpeakingMsgId(null);
        audioPlayerRef.current = null;
      };
      audio.onerror = () => {
        setSpeakingMsgId(null);
        audioPlayerRef.current = null;
      };
      await audio.play();
    } catch {
      setTtsLoadingId(null);
      // Browser SpeechSynthesis fallback
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const utter = new SpeechSynthesisUtterance(text.slice(0, 1000));
        utter.lang = lang === 'bn' ? 'bn-BD' : 'en-US';
        utter.onend = () => setSpeakingMsgId(null);
        utter.onerror = () => setSpeakingMsgId(null);
        setSpeakingMsgId(msgId);
        window.speechSynthesis.speak(utter);
      } else {
        setLocalError(lang === 'bn' ? 'ভয়েস প্লে করা যায়নি।' : 'Could not play voice.');
      }
    }
  };

  const quickPrompts = lang === 'bn' ? QUICK_PROMPTS_BN : QUICK_PROMPTS_EN;
  const rawError = localError || aiError;
  const activeError = !rawError
    ? ''
    : rawError.trim().startsWith('{') || /503|unavailable|overload|quota|failed to fetch/i.test(rawError)
      ? lang === 'en'
        ? 'Sorry, I am a little busy right now. Please try again in 1 minute 😊'
        : 'দুঃখিত, এখন একটু ব্যস্ত আছি। ১ মিনিট পরে আবার চেষ্টা করো 😊'
      : rawError;

  return (
    <div className="flex flex-col h-[calc(100vh-146px)] lg:h-[calc(100vh-110px)] max-w-3xl mx-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
      {/* Messenger / Meta AI Header */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-full bg-emerald-100 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-2xl shrink-0">
            🤖
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
              {t.aiChatTitle}
            </h2>
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
              {lang === 'bn'
                ? 'ছবি দেখা, ছবি বানানো, ভয়েস, ফাইল পড়া ও অনুবাদ'
                : 'Vision, image art, voice, PDF reading & translation'}
            </p>
          </div>
        </div>

        {aiMessages.length > 0 && (
          <div className="shrink-0">
            {confirmClear ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    stopSpeaking();
                    await clearAiChat();
                    setConfirmClear(false);
                  }}
                  className="min-h-[36px] px-2.5 rounded-xl bg-[#F42A41] text-white text-xs font-bold inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'নিশ্চিত ডিলিট' : 'Confirm'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-[36px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  {t.cancel}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#006A4E] dark:text-emerald-400" />
                <span className="hidden sm:inline">
                  {lang === 'bn' ? 'নতুন চ্যাট / ডিলিট' : 'New / Clear'}
                </span>
                <span className="sm:hidden">{lang === 'bn' ? 'ডিলিট' : 'Clear'}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Chat Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#F6F7F9] dark:bg-slate-950/60">
        {aiMessages.length === 0 ? (
          <div className="py-4 px-1 max-w-lg mx-auto space-y-4 text-center">
            <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-3xl mx-auto">
              🤖
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'আসসালামু আলাইকুম! আমি আপনার AI সহকারী' : 'Hello! I am your AI Assistant'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {lang === 'bn'
                  ? 'ছবি বা খাতার হিসাব পাঠান, নতুন ছবি বানাতে বলুন, মুখে ভয়েস দিন অথবা PDF, অনুবাদ, কবিতা, গজল ও বেতন-ওটির প্রশ্ন করুন।'
                  : 'Send photos or PDFs, generate illustrations, speak with voice, translate, or ask about salary & OT.'}
              </p>
            </div>

            {/* Quick Capability Cards */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5 flex flex-col items-center gap-1 hover:border-[#006A4E]"
              >
                <span className="w-9 h-9 rounded-full bg-blue-100 dark:bg-blue-950/60 flex items-center justify-center text-lg">
                  📷
                </span>
                <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                  {lang === 'bn' ? 'ছবি দেখান' : 'Analyze Photo'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setImageMode(true);
                  setInput(lang === 'bn' ? 'একটা সুন্দর মসজিদের ছবি বানিয়ে দাও' : 'Draw a peaceful mosque');
                }}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5 flex flex-col items-center gap-1 hover:border-[#006A4E]"
              >
                <span className="w-9 h-9 rounded-full bg-purple-100 dark:bg-purple-950/60 flex items-center justify-center text-lg">
                  🎨
                </span>
                <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                  {lang === 'bn' ? 'ছবি বানান' : 'Create Art'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => docInputRef.current?.click()}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5 flex flex-col items-center gap-1 hover:border-[#006A4E]"
              >
                <span className="w-9 h-9 rounded-full bg-amber-100 dark:bg-amber-950/60 flex items-center justify-center text-lg">
                  📄
                </span>
                <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                  {lang === 'bn' ? 'PDF / ফাইল' : 'Read PDF'}
                </span>
              </button>
            </div>

            <div className="space-y-2 text-left">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 px-1">
                <Sparkles className="w-3.5 h-3.5 text-[#006A4E] dark:text-emerald-400" />
                <span>{lang === 'bn' ? 'উদাহরণ প্রশ্ন — ট্যাপ করুন:' : 'Tap an example prompt:'}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {quickPrompts.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={aiSending}
                    onClick={() => handleQuickPrompt(q)}
                    className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-[#006A4E] transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          aiMessages.map((msg) => {
            const isUser = msg.role === 'user';
            const isSpeaking = speakingMsgId === msg.id;
            const isTtsLoading = ttsLoadingId === msg.id;

            return (
              <div
                key={msg.id}
                className={`flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div
                    aria-hidden="true"
                    className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-base shrink-0"
                  >
                    🤖
                  </div>
                )}

                <div
                  className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed space-y-2 ${
                    isUser
                      ? 'bg-[#006A4E] text-white rounded-br-sm'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 rounded-bl-sm'
                  }`}
                >
                  {/* User uploaded image thumbnail */}
                  {msg.attachmentPreview && (
                    <img
                      src={msg.attachmentPreview}
                      alt={msg.attachmentName || 'Uploaded'}
                      className="max-h-56 w-auto rounded-xl border border-white/20 object-contain"
                    />
                  )}

                  {/* User uploaded PDF / doc badge */}
                  {!msg.attachmentPreview && msg.attachmentName && (
                    <div className="inline-flex items-center gap-1.5 rounded-xl bg-black/15 px-2.5 py-1.5 text-xs font-semibold">
                      <FileText className="w-4 h-4 shrink-0" />
                      <span className="truncate max-w-[200px]">{msg.attachmentName}</span>
                    </div>
                  )}

                  {/* Generated Artwork Image */}
                  {msg.generatedImageUrl && (
                    <div className="space-y-2">
                      <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                        <img
                          src={msg.generatedImageUrl}
                          alt={msg.text}
                          className="w-full max-w-[320px] aspect-square object-contain mx-auto"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            downloadGeneratedImage(
                              msg.generatedImageUrl || '',
                              msg.imagePrompt || msg.text
                            )
                          }
                          className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl bg-[#006A4E] text-white px-3 text-xs font-bold hover:bg-[#005840]"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>
                            {lang === 'bn' ? '⬇️ ডাউনলোড / সেভ করো' : 'Download / Save'}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={aiSending}
                          onClick={() => regenerateAiImage(msg.imagePrompt || msg.text)}
                          className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-3 text-xs font-bold hover:bg-slate-100 disabled:opacity-50"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>{lang === 'bn' ? '🔄 আবার বানাও' : 'Regenerate'}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Text content */}
                  <p className="whitespace-pre-wrap break-words">{msg.text}</p>

                  {/* Read Aloud (🔊 শুনুন) button on AI messages */}
                  {!isUser && !msg.generatedImageUrl && (
                    <div className="pt-1 flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => handleSpeakMessage(msg.id, msg.text)}
                        className={`min-h-[32px] inline-flex items-center gap-1.5 rounded-xl px-2.5 text-[11px] font-bold border transition-colors ${
                          isSpeaking
                            ? 'bg-[#006A4E] text-white border-[#006A4E]'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#006A4E]'
                        }`}
                      >
                        {isSpeaking ? (
                          <>
                            <Square className="w-3 h-3" />
                            <span>{lang === 'bn' ? '⏹️ থামুন' : 'Stop'}</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3.5 h-3.5 text-[#006A4E] dark:text-emerald-400" />
                            <span>
                              {isTtsLoading
                                ? lang === 'bn'
                                  ? 'তৈরি হচ্ছে...'
                                  : 'Loading...'
                                : lang === 'bn'
                                  ? '🔊 শুনুন'
                                  : 'Listen'}
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}

        {/* Loading indicator: Special Image Generation message OR Typing dots */}
        {(aiSending || transcribing) && (
          <div className="flex items-end gap-2 justify-start">
            <div
              aria-hidden="true"
              className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-base shrink-0"
            >
              🤖
            </div>
            <div className="rounded-2xl rounded-bl-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center gap-2">
              {aiGeneratingImage ? (
                <span className="text-xs sm:text-sm font-bold text-[#006A4E] dark:text-emerald-400">
                  🎨 {lang === 'bn' ? 'তোমার ছবি বানাচ্ছি, একটু অপেক্ষা করো...' : 'Creating your image, please wait...'}
                </span>
              ) : transcribing ? (
                <span className="text-xs font-bold text-[#006A4E] dark:text-emerald-400">
                  🎤 {lang === 'bn' ? 'আপনার কথা শুনছি...' : 'Transcribing your voice...'}
                </span>
              ) : (
                <>
                  <span className="w-2 h-2 rounded-full bg-[#006A4E] animate-bounce [animation-delay:0ms]" />
                  <span className="w-2 h-2 rounded-full bg-[#006A4E] animate-bounce [animation-delay:150ms]" />
                  <span className="w-2 h-2 rounded-full bg-[#006A4E] animate-bounce [animation-delay:300ms]" />
                  <span className="sr-only">Typing...</span>
                </>
              )}
            </div>
          </div>
        )}

        {activeError && (
          <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-4 py-3 space-y-2.5">
            <p className="text-sm font-bold text-slate-800 dark:text-slate-100 leading-relaxed">
              {activeError}
            </p>
            {(canRetryAi || Boolean(localError)) && (
              <button
                type="button"
                disabled={aiSending || transcribing}
                onClick={() => {
                  if (localError) {
                    setLocalError('');
                  } else {
                    void retryLastAiRequest();
                  }
                }}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#006A4E] hover:bg-[#005840] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <span>🔄 {lang === 'bn' ? 'আবার চেষ্টা করো' : 'Try Again'}</span>
              </button>
            )}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Attachment Quick Menu Drawer (+ button tray) */}
      {attachMenuOpen && (
        <div className="px-3 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => galleryInputRef.current?.click()}
            className="min-h-[44px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100 hover:border-[#006A4E]"
          >
            <ImageIcon className="w-4 h-4 text-blue-600 shrink-0" />
            <span>{lang === 'bn' ? 'গ্যালারি ছবি' : 'Gallery Photo'}</span>
          </button>
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            className="min-h-[44px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100 hover:border-[#006A4E]"
          >
            <Camera className="w-4 h-4 text-[#006A4E] shrink-0" />
            <span>{lang === 'bn' ? 'ক্যামেরা' : 'Camera'}</span>
          </button>
          <button
            type="button"
            onClick={() => docInputRef.current?.click()}
            className="min-h-[44px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100 hover:border-[#006A4E]"
          >
            <FileText className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{lang === 'bn' ? 'PDF / ফাইল' : 'PDF / File'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setImageMode((v) => !v);
              setAttachMenuOpen(false);
            }}
            className={`min-h-[44px] rounded-xl border px-3 flex items-center gap-2 text-xs font-bold ${
              imageMode
                ? 'bg-[#006A4E] text-white border-[#006A4E]'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100'
            }`}
          >
            <Palette className="w-4 h-4 shrink-0" />
            <span>{lang === 'bn' ? 'ছবি বানান' : 'Create Image'}</span>
          </button>
        </div>
      )}

      {/* Pending Attachment / Image Mode Preview Strip */}
      {(pendingAttachment || imageMode) && (
        <div className="px-3 py-2 border-t border-slate-200 dark:border-slate-800 bg-emerald-50/70 dark:bg-emerald-950/30 flex items-center justify-between gap-2 shrink-0">
          {pendingAttachment ? (
            <div className="flex items-center gap-2.5 min-w-0">
              {pendingAttachment.previewUrl ? (
                <img
                  src={pendingAttachment.previewUrl}
                  alt={pendingAttachment.name}
                  className="w-10 h-10 rounded-lg object-cover border border-slate-300 dark:border-slate-700 shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-amber-100 dark:bg-amber-950 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5 text-amber-700" />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {pendingAttachment.name}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300">
                  {lang === 'bn'
                    ? 'প্রশ্ন লিখুন অথবা সরাসরি পাঠান চাপুন'
                    : 'Add a question or press Send'}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs font-bold text-[#006A4E] dark:text-emerald-300">
              <Palette className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'bn'
                  ? '🎨 ছবি তৈরির মোড চালু — কী ছবি চান লিখুন (যেমন: মসজিদ, ফুল)'
                  : '🎨 Image Mode Active — Describe what to draw'}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setPendingAttachment(null);
              setImageMode(false);
            }}
            aria-label="Remove attachment"
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-white dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Hidden File Inputs */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handlePickFile}
        className="hidden"
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handlePickFile}
        className="hidden"
      />
      <input
        ref={docInputRef}
        type="file"
        accept="application/pdf,.txt,.csv,.md,image/*"
        onChange={handlePickFile}
        className="hidden"
      />

      {/* Bottom Message Composer or Voice Recording Bar */}
      {isRecording ? (
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-rose-50 dark:bg-rose-950/40 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-3 h-3 rounded-full bg-[#F42A41] animate-pulse shrink-0" />
            <span className="text-xs sm:text-sm font-bold text-[#F42A41] dark:text-rose-300 truncate">
              {lang === 'bn' ? 'কথা বলুন... শেষ হলে পাঠান চাপুন' : 'Listening... Tap Send when done'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={cancelVoiceRecording}
              className="min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              {t.cancel}
            </button>
            <button
              type="button"
              onClick={stopAndSendVoice}
              className="min-h-[42px] px-4 rounded-xl bg-[#006A4E] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Send className="w-4 h-4" />
              <span>{lang === 'bn' ? 'থামুন ও পাঠান' : 'Send Voice'}</span>
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="p-2.5 sm:p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-1.5 sm:gap-2 shrink-0"
        >
          <button
            type="button"
            disabled={aiSending || transcribing}
            onClick={() => setAttachMenuOpen((v) => !v)}
            aria-label={lang === 'bn' ? 'ছবি বা ফাইল যোগ করুন' : 'Add photo or file'}
            className={`min-h-[44px] min-w-[44px] rounded-2xl border flex items-center justify-center transition-colors shrink-0 ${
              attachMenuOpen
                ? 'bg-[#006A4E] text-white border-[#006A4E]'
                : 'bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#006A4E]'
            }`}
          >
            <Plus className="w-5 h-5" />
          </button>

          <button
            type="button"
            disabled={aiSending || transcribing}
            onClick={() => galleryInputRef.current?.click()}
            aria-label={lang === 'bn' ? 'ছবি পাঠান' : 'Send Photo'}
            className="min-h-[44px] min-w-[44px] rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:border-[#006A4E] shrink-0"
          >
            <Camera className="w-5 h-5 text-[#006A4E] dark:text-emerald-400" />
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={aiSending || transcribing}
            placeholder={
              imageMode
                ? lang === 'bn'
                  ? 'কীসের ছবি বানাতে চান লিখুন...'
                  : 'Describe image to create...'
                : lang === 'bn'
                  ? 'লিখুন, ছবি দিন বা কথা বলুন...'
                  : 'Message, attach or speak...'
            }
            className="flex-1 min-w-0 min-h-[44px] rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#006A4E]"
          />

          <button
            type="button"
            disabled={aiSending || transcribing}
            onClick={startVoiceRecording}
            aria-label={lang === 'bn' ? 'ভয়েস মেসেজ' : 'Voice message'}
            className="min-h-[44px] min-w-[44px] rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:border-[#006A4E] shrink-0"
          >
            <Mic className="w-5 h-5 text-[#F42A41]" />
          </button>

          <button
            type="submit"
            disabled={aiSending || transcribing || (!input.trim() && !pendingAttachment)}
            aria-label={lang === 'bn' ? 'পাঠান' : 'Send'}
            className="min-h-[44px] px-3.5 sm:px-4 rounded-2xl bg-[#006A4E] hover:bg-[#005840] text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">{lang === 'bn' ? 'পাঠান' : 'Send'}</span>
          </button>
        </form>
      )}
    </div>
  );
}
