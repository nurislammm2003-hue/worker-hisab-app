import { ArrowLeft, Check, Copy, Printer } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { TEXT } from '../i18n';
import { getTodayISO } from '../utils/salaryCalc';

type GuideTab = 'resign' | 'complaint' | 'leave' | 'law';

export function LaborLawView() {
  const { lang, bundle, setSubPage } = useApp();
  const t = TEXT[lang];
  const [tab, setTab] = useState<GuideTab>('resign');
  const [copied, setCopied] = useState(false);

  const workerName = bundle.profile.name || '................................';
  const workerId = bundle.profile.workerId || '..........';
  const designation = bundle.profile.designation || 'অপারেটর';
  const company = bundle.profile.companyName || '................................ গার্মেন্টস লিমিটেড';
  const today = getTodayISO();

  const templates = useMemo(() => {
    const resignText = `তারিখ: ${today}
বরাবর,
মানবসম্পদ ও প্রশাসন বিভাগ (HR & Admin)
${company}

বিষয়: চাকরি হতে অব্যাহতি (রিজাইন) প্রসঙ্গে।

মহোদয়,
বিনীত নিবেদন এই যে, আমি ${workerName}, আইডি নং: ${workerId}, পদবি: ${designation}, আপনার প্রতিষ্ঠানে নিষ্ঠার সাথে দায়িত্ব পালন করে আসছি। ব্যক্তিগত ও পারিবারিক জরুরি সমস্যার কারণে আমার পক্ষে উক্ত পদে চাকরি অব্যাহত রাখা সম্ভব হচ্ছে না।

অতএব, বাংলাদেশ শ্রম আইন অনুযায়ী আমার প্রাপ্য বকেয়া বেতন, ওভারটাইম, অর্জিত ছুটির টাকা ও সার্ভিস বেনিফিটসহ আমাকে চাকরি থেকে অব্যাহতি প্রদানের জন্য বিনীত অনুরোধ জানাচ্ছি।

বিনীত নিবেদক,
নাম: ${workerName}
আইডি নং: ${workerId}
পদবি: ${designation}
মোবাইল: ${bundle.profile.phone || '....................'}`;

    const complaintText = `তারিখ: ${today}
বরাবর,
ব্যবস্থাপনা পরিচালক / মানবসম্পদ বিভাগ / ওয়েলফেয়ার অফিসার
${company}

বিষয়: কর্মক্ষেত্রের সমস্যা / বকেয়া পাওনা সংক্রান্ত অভিযোগ পত্র।

মহোদয়,
সবিনয় নিবেদন এই যে, আমি ${workerName}, আইডি নং: ${workerId}, পদবি: ${designation}। আমি অত্যন্ত দুঃখের সাথে জানাচ্ছি যে, আমাদের সেকশন/লাইনে নিম্নোক্ত সমস্যার কারণে স্বাভাবিক কাজের পরিবেশ ব্যাহত হচ্ছে:
১. [এখানে আপনার মূল সমস্যাটি স্পষ্টভাবে লিখুন — যেমন: ওভারটাইম বা হাজিরা বোনাসের হিসাব, ছুটি না দেওয়া, বা সুপারভাইজারের অসদাচরণ]।

অতএব, বিষয়টি সুষ্ঠু তদন্ত করে ন্যায়বিচার ও সমাধান করার জন্য বিনীত অনুরোধ জানাচ্ছি।

বিনীত,
নাম: ${workerName}
আইডি নং: ${workerId}
পদবি: ${designation}`;

    const leaveText = `তারিখ: ${today}
বরাবর,
প্রশাসন / সেকশন ইনচার্জ
${company}

বিষয়: ........ দিনের ছুটির জন্য আবেদন।

মহোদয়,
বিনীত নিবেদন এই যে, আমি ${workerName}, আইডি নং: ${workerId}, পদবি: ${designation}। ব্যক্তিগত জরুরি প্রয়োজনে / অসুস্থতার কারণে আগামী ........ তারিখ থেকে ........ তারিখ পর্যন্ত মোট .... দিন কর্মস্থলে উপস্থিত থাকতে পারব না।

অতএব, উক্ত .... দিনের ছুটি মঞ্জুর করে বাধিত করবেন।

বিনীত,
নাম: ${workerName}
আইডি নং: ${workerId}
পদবি: ${designation}`;

    return { resign: resignText, complaint: complaintText, leave: leaveText };
  }, [today, company, workerName, workerId, designation, bundle.profile.phone]);

  const [customDraft, setCustomDraft] = useState<Record<'resign' | 'complaint' | 'leave', string>>({
    resign: templates.resign,
    complaint: templates.complaint,
    leave: templates.leave,
  });

  const activeText = tab === 'law' ? '' : customDraft[tab];

  const handleCopy = async () => {
    if (!activeText) return;
    await navigator.clipboard.writeText(activeText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="space-y-5 pb-8 max-w-4xl">
      <div className="no-print flex items-center gap-3">
        <button
          type="button"
          onClick={() => setSubPage(null)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t.laborLaw}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'রিজাইন লেটার, অভিযোগ পত্র, ছুটির দরখাস্ত ও বাংলাদেশ শ্রম আইন'
              : 'Resignation letter, complaint letter, leave application & Bangladesh labor rights'}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="no-print grid grid-cols-2 sm:grid-cols-4 gap-2">
        {(
          [
            { id: 'resign', label: lang === 'bn' ? 'রিজাইন লেটার' : 'Resignation' },
            { id: 'complaint', label: lang === 'bn' ? 'অভিযোগ পত্র' : 'Complaint' },
            { id: 'leave', label: lang === 'bn' ? 'ছুটির দরখাস্ত' : 'Leave Letter' },
            { id: 'law', label: lang === 'bn' ? 'শ্রমিক আইন ও অধিকার' : 'Labor Law' },
          ] as { id: GuideTab; label: string }[]
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
              tab === item.id
                ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab !== 'law' ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="no-print flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {lang === 'bn'
                ? 'আপনার প্রোফাইলের নাম, আইডি ও কোম্পানি অনুযায়ী নিচের দরখাস্ত তৈরি হয়েছে। প্রয়োজনে এডিট করে কপি বা প্রিন্ট করুন।'
                : 'Auto-filled from your profile. Edit as needed, copy, or print.'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-white"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : lang === 'bn' ? 'কপি করুন' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#0F4C5C] px-4 py-2 text-xs font-semibold text-white"
              >
                <Printer className="w-4 h-4" />
                <span>{lang === 'bn' ? 'প্রিন্ট / PDF' : 'Print / PDF'}</span>
              </button>
            </div>
          </div>

          <textarea
            rows={15}
            value={activeText}
            onChange={(e) =>
              setCustomDraft((prev) => ({
                ...prev,
                [tab]: e.target.value,
              }))
            }
            className="print-sheet w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 text-sm leading-relaxed text-slate-900 dark:text-slate-100"
          />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <h3 className="text-base font-bold text-[#0F4C5C] dark:text-teal-300">
              ১. রিজাইন বা চাকরি ছাড়ার নিয়ম (বাংলাদেশ শ্রম আইন ২০০৬, ধারা ২৭)
            </h3>
            <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5 leading-relaxed">
              <li>একজন স্থায়ী শ্রমিক চাকরি ছাড়তে চাইলে কমপক্ষে <strong>৬০ দিনের লিখিত নোটিশ</strong> দিতে হবে। অথবা নোটিশ না দিলে ৬০ দিনের মূল মজুরির সমপরিমাণ টাকা সমন্বয় করতে হয়।</li>
              <li>অস্থায়ী (মাসিক ভিত্তিক) শ্রমিকের ক্ষেত্রে <strong>৩০ দিনের</strong> নোটিশ প্রযোজ্য।</li>
              <li>রিজাইনের রিসিভ কপি (স্বাক্ষর ও সিলসহ) অবশ্যই নিজের কাছে রাখবেন।</li>
              <li>চাকরি ছাড়ার পর <strong>৩০ কর্মদিবসের মধ্যে</strong> কোম্পানি আপনার সব বকেয়া বেতন, ওভারটাইম, জমা থাকা অর্জিত ছুটির টাকা এবং সার্ভিস বেনিফিট (৫ বছর পূর্ণ হলে প্রতি বছরের জন্য ১৪ দিন এবং ১০ বছর হলে ৩০ দিনের মূল মজুরি) পরিশোধ করতে বাধ্য।</li>
            </ul>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <h3 className="text-base font-bold text-[#0F4C5C] dark:text-teal-300">
              ২. ছুটির নিয়মাবলি (শ্রম আইন ধারা ১০৩, ১১৫, ১১৬, ১১৭, ১১৮)
            </h3>
            <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5 leading-relaxed">
              <li><strong>সাপ্তাহিক ছুটি:</strong> প্রতি সপ্তাহে ১ দিন পূর্ণ বেতনে ছুটি।</li>
              <li><strong>নৈমিত্তিক ছুটি (Casual Leave):</strong> বছরে ১০ দিন পূর্ণ বেতনে (একবারে সাধারণত ৩ দিন)।</li>
              <li><strong>অসুস্থতাজনিত ছুটি (Sick Leave):</strong> বছরে ১৪ দিন পূর্ণ বেতনে (ডাক্তারি সনদ প্রয়োজন হতে পারে)।</li>
              <li><strong>বার্ষিক অর্জিত ছুটি (Annual Earned Leave):</strong> এক বছর পূর্ণ হলে প্রতি ১৮ দিন কাজের বিনিময়ে ১ দিন সবেতন ছুটি।</li>
              <li><strong>উৎসব ছুটি (Festival Holiday):</strong> বছরে কমপক্ষে ১১ দিন পূর্ণ বেতনে উৎসব ছুটি। উৎসব ছুটিতে কাজ করলে ২ দিনের সমপরিমাণ মজুরি ও ১টি বিকল্প ছুটি প্রাপ্য।</li>
              <li><strong>মাতৃত্বকালীন ছুটি:</strong> নারী শ্রমিকের জন্য সন্তান প্রসবের আগে ৮ সপ্তাহ ও পরে ৮ সপ্তাহ — মোট ১৬ সপ্তাহ সবেতন ছুটি।</li>
            </ul>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <h3 className="text-base font-bold text-[#0F4C5C] dark:text-teal-300">
              ৩. ওভারটাইম ও বেতনের নিয়ম (ধারা ১০০, ১০৮ ও ১২৩)
            </h3>
            <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5 leading-relaxed">
              <li>সাধারণ কর্মঘন্টা দৈনিক <strong>৮ ঘন্টা</strong> এবং সপ্তাহে <strong>৪৮ ঘন্টা</strong>। এর অতিরিক্ত কাজ করলে ওভারটাইম হিসেবে গণ্য হবে।</li>
              <li>ওভারটাইম ভাতার হার হবে স্বাভাবিক মূল মজুরির ঘন্টাপ্রতি হারের <strong>দ্বিগুণ (২×)</strong>। (মূল বেতন ÷ ২০৮ × ২ = ১ ঘন্টার ওভারটাইম)।</li>
              <li>প্রতি মাসের বেতন পরবর্তী মাসের <strong>৭ কর্মদিবসের মধ্যে</strong> পরিশোধ করতে হবে।</li>
            </ul>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <h3 className="text-base font-bold text-[#0F4C5C] dark:text-teal-300">
              ৪. অভিযোগ ও ন্যায়বিচার পাওয়ার উপায়
            </h3>
            <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5 leading-relaxed">
              <li>প্রথমে লিখিতভাবে কারখানার <strong>ওয়েলফেয়ার অফিসার</strong>, HR বিভাগ বা অংশগ্রহণকারী কমিটিকে (PC) জানান এবং রিসিভ কপি রাখুন।</li>
              <li>কারখানার ভেতরে সমাধান না হলে সরকারি <strong>কলকারখানা ও প্রতিষ্ঠান পরিদর্শন অধিদপ্তর (DIFE)</strong>-এর টোল-ফ্রি হেল্পলাইন <strong>১৬৩৫৭</strong> নাম্বারে কল করে বিনামূল্যে আইনি সহায়তা ও অভিযোগ জানাতে পারেন।</li>
              <li>অন্যায়ভাবে চাকরিচ্যুত হলে বা বকেয়া না দিলে শ্রম আদালতে (ধারা ৩৩ অনুযায়ী ৩০ দিনের মধ্যে) লিখিত অভিযোগ দায়ের করা যায়।</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
