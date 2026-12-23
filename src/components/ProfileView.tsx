import { ArrowLeft, Camera, CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { TEXT } from '../i18n';
import { ColorfulField } from './ColorfulField';

function resizeAvatarToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 240;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(String(reader.result));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function ProfileView() {
  const { lang, bundle, updateProfile, setSubPage } = useApp();
  const t = TEXT[lang];

  const [name, setName] = useState(bundle.profile.name || '');
  const [bio, setBio] = useState(bundle.profile.bio || '');
  const [phone, setPhone] = useState(bundle.profile.phone || '');
  const [companyName, setCompanyName] = useState(bundle.profile.companyName || '');
  const [designation, setDesignation] = useState(bundle.profile.designation || '');
  const [grade, setGrade] = useState(bundle.profile.grade || '');
  const [workerId, setWorkerId] = useState(bundle.profile.workerId || '');
  const [joiningDate, setJoiningDate] = useState(bundle.profile.joiningDate || '');
  const [photoDataUrl, setPhotoDataUrl] = useState(bundle.profile.photoDataUrl || '');
  const [saved, setSaved] = useState(false);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const resized = await resizeAvatarToDataUrl(file);
    setPhotoDataUrl(resized);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfile({
      name,
      bio,
      phone,
      companyName,
      designation,
      grade,
      workerId,
      joiningDate,
      photoDataUrl,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="space-y-6 pb-8 max-w-3xl">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setSubPage(null)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t.profile}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'আপনার ব্যক্তিগত ও চাকরির তথ্য সংরক্ষণ করুন' : 'Personal and employment details'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        {/* Avatar Section */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex items-center gap-4">
          {photoDataUrl ? (
            <img
              src={photoDataUrl}
              alt={name}
              referrerPolicy="no-referrer"
              className="w-20 h-20 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
          ) : (
            <div className="w-20 h-20 rounded-2xl bg-[#0F4C5C] text-white flex items-center justify-center text-2xl font-bold shrink-0">
              {(name || 'W').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div>
            <label className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-white cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700">
              <Camera className="w-4 h-4" />
              <span>{lang === 'bn' ? 'প্রোফাইল ছবি পরিবর্তন' : 'Upload Photo'}</span>
              <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
            </label>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {bundle.profile.email || (lang === 'bn' ? 'অফলাইন অ্যাকাউন্ট' : 'Offline Account')}
            </p>
          </div>
        </div>

        {/* Fields */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {lang === 'bn' ? 'আপনার নাম *' : 'Full Name *'}
            </label>
            <ColorfulField emoji="👤" color="emerald">
              <input
                type="text"
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-sm text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {lang === 'bn' ? 'মোবাইল নাম্বার' : 'Phone Number'}
            </label>
            <ColorfulField emoji="📞" color="blue">
              <input
                type="tel"
                maxLength={30}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full min-w-0 bg-transparent border-0 outline-none text-sm text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {lang === 'bn' ? 'পরিচয় / ঠিকানা' : 'Bio / Identity'}
            </label>
            <ColorfulField emoji="📍" color="purple">
              <input
                type="text"
                maxLength={250}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder={lang === 'bn' ? 'যেমন: সুইং অপারেটর, গাজীপুর' : 'e.g. Sewing Operator, Gazipur'}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-sm text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {lang === 'bn' ? 'কোম্পানির নাম' : 'Company Name'}
            </label>
            <ColorfulField emoji="🏭" color="teal">
              <input
                type="text"
                maxLength={120}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-sm text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {lang === 'bn' ? 'পদবি' : 'Designation'}
            </label>
            <ColorfulField emoji="💼" color="yellow">
              <input
                type="text"
                maxLength={80}
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder={lang === 'bn' ? 'যেমন: সিনিয়র অপারেটর' : 'e.g. Senior Operator'}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-sm text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {lang === 'bn' ? 'গ্রেড' : 'Grade'}
            </label>
            <ColorfulField emoji="🏷️" color="orange">
              <input
                type="text"
                maxLength={40}
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                placeholder={lang === 'bn' ? 'যেমন: গ্রেড ৩' : 'e.g. Grade 3'}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-sm text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {lang === 'bn' ? 'আইডি নাম্বার' : 'Worker ID Number'}
            </label>
            <ColorfulField emoji="🆔" color="pink">
              <input
                type="text"
                maxLength={60}
                value={workerId}
                onChange={(e) => setWorkerId(e.target.value)}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-sm text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {lang === 'bn' ? 'যোগদানের তারিখ' : 'Joining Date'}
            </label>
            <ColorfulField emoji="📅" color="indigo">
              <input
                type="date"
                value={joiningDate}
                onChange={(e) => setJoiningDate(e.target.value)}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-sm text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4">
          {saved ? (
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
              <span>{lang === 'bn' ? 'প্রোফাইল সেভ হয়েছে!' : 'Profile saved!'}</span>
            </div>
          ) : (
            <div />
          )}
          <button
            type="submit"
            className="min-h-[48px] px-8 rounded-xl bg-[#0F4C5C] text-white text-sm font-semibold hover:bg-[#0c3c49]"
          >
            {t.save}
          </button>
        </div>
      </form>
    </div>
  );
}
