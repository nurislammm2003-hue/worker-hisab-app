import { ArrowLeft, CheckCircle2, MailCheck } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { ColorfulField } from './ColorfulField';

export function AdminLoginView() {
  const {
    lang,
    authUser,
    isVerifiedUser,
    signInWithEmail,
    sendPasswordReset,
    resendVerification,
    claimSingleAdmin,
    markAdminSessionVerified,
    setSubPage,
  } = useApp();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [awaitingVerification, setAwaitingVerification] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      const res = await signInWithEmail(email, password);
      if (res.needsVerification) {
        setAwaitingVerification(true);
        setInfo(
          lang === 'bn'
            ? 'আপনার জিমেইলে পাঠানো ভেরিফিকেশন লিংকে ক্লিক করে নিচের বাটনে চাপ দিন।'
            : 'Please click the verification link in your Gmail inbox, then press Verify below.'
        );
      } else {
        const claim = await claimSingleAdmin();
        if (claim.ok) {
          markAdminSessionVerified();
          setSubPage('admin');
        } else if (claim.alreadyClaimed) {
          setError(
            lang === 'bn'
              ? 'এই অ্যাকাউন্টটি অ্যাডমিন নয়। শুধুমাত্র নির্ধারিত অ্যাডমিন অ্যাকাউন্ট দিয়ে প্রবেশ করুন।'
              : 'This account is not the designated Admin.'
          );
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('operation-not-allowed') || msg.includes('PASSWORD_LOGIN_DISABLED')) {
        setError(
          lang === 'bn'
            ? 'ইমেইল ও পাসওয়ার্ড লগইন বর্তমানে বন্ধ আছে। অনুগ্রহ করে পরে আবার চেষ্টা করুন।'
            : 'Email/Password sign-in is currently disabled.'
        );
      } else if (
        msg.includes('invalid-credential') ||
        msg.includes('wrong-password') ||
        msg.includes('user-not-found')
      ) {
        setError(
          lang === 'bn'
            ? 'জিমেইল বা পাসওয়ার্ড সঠিক নয়। পাসওয়ার্ড ভুলে গেলে বা সেট না করা থাকলে নিচের "পাসওয়ার্ড ভুলে গেছেন? রিসেট করুন" বাটনে চাপ দিন।'
            : 'Invalid email or password. Use "Forgot password? Reset" below if needed.'
        );
      } else {
        setError(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordReset = async () => {
    setError('');
    setInfo('');
    if (!email.trim() || !email.includes('@')) {
      setError(
        lang === 'bn'
          ? 'পাসওয়ার্ড রিসেট করতে প্রথমে উপরের ঘরে আপনার জিমেইল লিখুন।'
          : 'Enter your Gmail address above first to reset password.'
      );
      return;
    }
    setBusy(true);
    try {
      await sendPasswordReset(email);
      setInfo(
        lang === 'bn'
          ? `${email.trim()} ঠিকানায় পাসওয়ার্ড সেট/রিসেট করার লিংক পাঠানো হয়েছে! আপনার জিমেইল ইনবক্স বা স্প্যাম চেক করুন।`
          : `Password reset link sent to ${email.trim()}. Check your Gmail inbox or spam.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('operation-not-allowed')) {
        setError(
          lang === 'bn'
            ? 'ইমেইল ও পাসওয়ার্ড সেবা বর্তমানে বন্ধ আছে।'
            : 'Email/Password service is currently disabled.'
        );
      } else {
        setError(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyAndClaim = async () => {
    setError('');
    setBusy(true);
    try {
      const claim = await claimSingleAdmin();
      if (claim.needsVerification) {
        setError(
          lang === 'bn'
            ? 'জিমেইল ভেরিফিকেশন এখনো সম্পন্ন হয়নি। আপনার জিমেইল ইনবক্স/স্প্যাম ফোল্ডার থেকে লিংকে ক্লিক করে আবার চেষ্টা করুন।'
            : 'Email not verified yet. Click the link in your Gmail inbox and try again.'
        );
      } else if (claim.alreadyClaimed) {
        setError(
          lang === 'bn'
            ? 'ইতিমধ্যেই একটি অ্যাডমিন অ্যাকাউন্ট নির্ধারিত রয়েছে।'
            : 'An admin account is already registered.'
        );
      } else if (claim.ok) {
        markAdminSessionVerified();
        setSubPage('admin');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 pb-10 max-w-lg mx-auto">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setSubPage(null)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'এডমিন অ্যাকাউন্ট লগইন' : 'Admin Account Login'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'আপনার এডমিন জিমেইল ও পাসওয়ার্ড দিয়ে প্রবেশ করুন'
              : 'Sign in with your Admin Gmail & Password'}
          </p>
        </div>
      </div>

      {(awaitingVerification || (authUser && !isVerifiedUser)) && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-[#0F4C5C]/30 p-6 space-y-4">
          <div className="flex items-center gap-3 text-[#0F4C5C] dark:text-teal-300">
            <MailCheck className="w-6 h-6 shrink-0" />
            <h3 className="text-base font-bold">
              {lang === 'bn' ? 'জিমেইল ভেরিফিকেশন সম্পন্ন করুন' : 'Verify Your Gmail'}
            </h3>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {lang === 'bn'
              ? `${authUser?.email || email} ঠিকানায় একটি ভেরিফিকেশন লিংক পাঠানো হয়েছে। আপনার জিমেইল খুলে লিংকে ক্লিক করুন, তারপর নিচের বাটনে চাপ দিন।`
              : `A verification link was sent to ${authUser?.email || email}. Click it in your inbox, then tap the button below.`}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleVerifyAndClaim}
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#0F4C5C] text-white text-xs sm:text-sm font-semibold"
            >
              {lang === 'bn'
                ? 'ভেরিফিকেশন যাচাই ও অ্যাডমিন চালু করুন'
                : 'I Verified — Open Admin Panel'}
            </button>
            <button
              type="button"
              onClick={() => resendVerification()}
              className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              {lang === 'bn' ? 'আবার লিংক পাঠান' : 'Resend'}
            </button>
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {lang === 'bn' ? 'জিমেইল' : 'Gmail'}
            </label>
            <ColorfulField emoji="📧" color="teal">
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nurislammm2003@gmail.com"
                className="w-full min-w-0 bg-transparent border-0 outline-none text-sm text-slate-900 dark:text-white placeholder:text-slate-400"
              />
            </ColorfulField>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {lang === 'bn' ? 'পাসওয়ার্ড' : 'Password'}
            </label>
            <ColorfulField emoji="🔑" color="purple">
              <input
                type="password"
                required
                minLength={6}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full min-w-0 bg-transparent border-0 outline-none text-sm text-slate-900 dark:text-white placeholder:text-slate-400"
              />
            </ColorfulField>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[48px] rounded-xl bg-[#0F4C5C] text-white text-sm font-semibold hover:bg-[#0c3c49] disabled:opacity-60"
          >
            {busy
              ? lang === 'bn'
                ? 'প্রবেশ করা হচ্ছে...'
                : 'Signing in...'
              : lang === 'bn'
                ? 'এডমিন প্যানেলে প্রবেশ করুন'
                : 'Login to Admin Panel'}
          </button>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={busy}
              onClick={handlePasswordReset}
              className="text-xs font-semibold text-[#0F4C5C] dark:text-teal-300 hover:underline"
            >
              {lang === 'bn' ? 'পাসওয়ার্ড ভুলে গেছেন? রিসেট করুন' : 'Forgot password? Reset'}
            </button>
          </div>
        </form>

        {info && (
          <div className="flex items-start gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{info}</span>
          </div>
        )}
        {error && <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p>}
      </div>
    </div>
  );
}
