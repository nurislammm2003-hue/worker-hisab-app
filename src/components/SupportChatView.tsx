import { ArrowLeft, MessageCircle, Send } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { WHATSAPP_NUMBER } from '../firebase';
import { TEXT } from '../i18n';
import { ColorfulField } from './ColorfulField';

export function SupportChatView() {
  const {
    lang,
    authUser,
    isVerifiedUser,
    supportMessages,
    sendSupportMessage,
    setSubPage,
    signInWithGoogle,
  } = useApp();
  const t = TEXT[lang];

  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser || !isVerifiedUser || !text.trim()) return;
    setSending(true);
    try {
      await sendSupportMessage(authUser.uid, text, false);
      setText('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5 pb-8 max-w-3xl">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setSubPage(null)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t.support}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'যেকোনো সমস্যা, অভিযোগ বা পরামর্শ সরাসরি সাপোর্ট টিমকে জানান'
              : 'Send complaints or suggestions directly to Support'}
          </p>
        </div>
      </div>

      {/* WhatsApp Direct Card */}
      <div className="rounded-2xl bg-emerald-700 text-white p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs text-emerald-100">
            {lang === 'bn' ? 'হোয়াটসঅ্যাপ সহায়তা নাম্বার' : 'WhatsApp Support Number'}
          </div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums">{WHATSAPP_NUMBER}</div>
        </div>
        <a
          href={`https://wa.me/88${WHATSAPP_NUMBER}`}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-white text-emerald-800 px-4 py-2 text-xs sm:text-sm font-bold hover:bg-emerald-50 transition-colors"
        >
          <MessageCircle className="w-4 h-4" />
          <span>{lang === 'bn' ? 'WhatsApp-এ মেসেজ দিন' : 'Chat on WhatsApp'}</span>
        </a>
      </div>

      {/* In-App Chat with Admin */}
      {!authUser || !isVerifiedUser ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-center space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {lang === 'bn'
              ? 'অ্যাপের ভেতরে সরাসরি সাপোর্ট টিমকে মেসেজ পাঠাতে এবং রিপ্লাই পেতে অনুগ্রহ করে আপনার জিমেইল (Google) অ্যাকাউন্ট দিয়ে লগইন করুন।'
              : 'Please sign in with your verified Google/Gmail account to message Support directly and receive replies.'}
          </p>
          <button
            type="button"
            onClick={() => signInWithGoogle()}
            className="min-h-[48px] px-6 rounded-xl bg-[#0F4C5C] text-white text-sm font-semibold"
          >
            {lang === 'bn' ? 'Google / Gmail দিয়ে লগইন করুন' : 'Sign in with Google'}
          </button>
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
            {lang === 'bn' ? 'সাপোর্ট টিমের সাথে কথোপকথন' : 'Conversation with Support'}
          </div>

          <div className="p-4 space-y-3 min-h-[260px] max-h-[420px] overflow-y-auto bg-slate-50/50 dark:bg-slate-950/40">
            {supportMessages.length === 0 ? (
              <p className="text-center text-xs text-slate-500 dark:text-slate-400 py-10">
                {lang === 'bn'
                  ? 'এখনো কোনো মেসেজ নেই। নিচে আপনার সমস্যা বা পরামর্শ লিখে পাঠান।'
                  : 'No messages yet. Write your question or feedback below.'}
              </p>
            ) : (
              supportMessages.map((msg) => {
                const isMine = msg.senderRole === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                        isMine
                          ? 'bg-[#0F4C5C] text-white'
                          : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white'
                      }`}
                    >
                      <div className="text-[10px] opacity-75 mb-0.5 font-semibold">
                        {isMine
                          ? lang === 'bn'
                            ? 'আপনি'
                            : 'You'
                          : lang === 'bn'
                            ? 'সহায়তা (নূর ইসলাম)'
                            : 'Support'}
                      </div>
                      <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleSend}
            className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 bg-white dark:bg-slate-900"
          >
            <ColorfulField emoji="💬" color="teal" className="flex-1 min-w-0">
              <input
                type="text"
                maxLength={1000}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={
                  lang === 'bn' ? 'আপনার অভিযোগ বা পরামর্শ লিখুন...' : 'Type your message...'
                }
                className="w-full min-w-0 bg-transparent border-0 outline-none text-sm text-slate-900 dark:text-white placeholder:text-slate-400"
              />
            </ColorfulField>
            <button
              type="submit"
              disabled={sending || !text.trim()}
              className="min-h-[44px] px-4 rounded-xl bg-[#0F4C5C] text-white text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{lang === 'bn' ? 'পাঠান' : 'Send'}</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
