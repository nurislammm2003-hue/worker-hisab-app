import { ArrowLeft } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { TEXT } from '../i18n';

export function CreatorPageView() {
  const { lang, setSubPage } = useApp();
  const t = TEXT[lang];

  return (
    <div className="space-y-6 pb-10 max-w-3xl mx-auto">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setSubPage(null)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t.creator}</h2>
      </div>

      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-10 shadow-sm">
        <div className="border-b border-slate-200 dark:border-slate-800 pb-5">
          <h3 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            নূর ইসলাম
          </h3>
          <p className="mt-1 text-sm font-semibold text-[#0F4C5C] dark:text-teal-300">
            নির্মাতা ও উদ্যোক্তা
          </p>
        </div>

        <div className="mt-6 space-y-3.5 text-[15px] sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
          <p>আসসালামু আলাইকুম।</p>
          <p>
            আমি নূর ইসলাম। পেশায় একজন গার্মেন্টস কর্মী। নিজের কর্মজীবনের পাশাপাশি নতুন কিছু শেখা, প্রযুক্তি সম্পর্কে জ্ঞান অর্জন করা এবং প্রযুক্তির মাধ্যমে নিজেকে এগিয়ে নেওয়ার চেষ্টা করি।
          </p>
          <p>
            সেই আগ্রহ থেকেই সাধারণ শ্রমজীবী মানুষের দৈনন্দিন আয়-ব্যয়, বেতন, হাজিরা ও ওভারটাইমের হিসাব সহজে রাখার উদ্দেশ্যে তৈরি করেছি Worker Hisab।
          </p>
          <p>
            আমার লক্ষ্য হলো, একজন শ্রমিক যেন খুব সহজেই নিজের প্রতিদিনের হিসাব নিজে সংরক্ষণ ও পরিচালনা করতে পারেন।
          </p>
          <p>
            আমি বিশ্বাস করি, শেখার কোনো শেষ নেই। ছোট ছোট চেষ্টা থেকেই একদিন বড় কিছু করা সম্ভব।
          </p>
          <p>সবার সহযোগিতা, দোয়া ও ভালোবাসা কামনা করছি।</p>
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 font-semibold text-slate-900 dark:text-white space-y-0.5">
            <p>WhatsApp - 01616786681</p>
            <p>নূর ইসলাম</p>
            <p className="text-sm font-normal text-slate-600 dark:text-slate-400">
              নির্মাতা ও উদ্যোক্তা
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
