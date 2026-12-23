import { ArrowLeft, Download, FileIcon, Image as ImageIcon, Plus, Trash2, Video } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { TEXT } from '../i18n';
import { MediaFileItem } from '../types';
import { addMediaFile, deleteMediaFile, listMediaFiles } from '../utils/mediaDb';

export function FilesVaultView() {
  const { lang, setSubPage } = useApp();
  const t = TEXT[lang];

  const [files, setFiles] = useState<(MediaFileItem & { objectUrl: string })[]>([]);
  const [filter, setFilter] = useState<'all' | 'image' | 'video'>('all');

  const reload = async () => {
    const raw = await listMediaFiles();
    const mapped = raw.map((item) => ({
      ...item,
      objectUrl: URL.createObjectURL(item.blob),
    }));
    setFiles((prev) => {
      prev.forEach((p) => URL.revokeObjectURL(p.objectUrl));
      return mapped;
    });
  };

  useEffect(() => {
    reload();
    return () => {
      setFiles((prev) => {
        prev.forEach((p) => URL.revokeObjectURL(p.objectUrl));
        return [];
      });
    };
  }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const kind: 'image' | 'video' | 'file' = file.type.startsWith('image/')
        ? 'image'
        : file.type.startsWith('video/')
          ? 'video'
          : 'file';
      await addMediaFile({
        id: `media_${Date.now()}_${i}`,
        name: file.name,
        mimeType: file.type,
        size: file.size,
        kind,
        createdAt: new Date().toISOString(),
        blob: file,
      });
    }
    e.target.value = '';
    await reload();
  };

  const handleDelete = async (id: string) => {
    await deleteMediaFile(id);
    await reload();
  };

  const filtered = files.filter((f) => (filter === 'all' ? true : f.kind === filter));

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSubPage(null)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t.filesVault}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'ছবি, ভিডিও বা জরুরি ডকুমেন্ট ফোনে নিরাপদে সংরক্ষণ করুন'
                : 'Save photos, videos, and important files securely offline'}
            </p>
          </div>
        </div>

        <label className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#0F4C5C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0c3c49] cursor-pointer">
          <Plus className="w-4 h-4" />
          <span>{lang === 'bn' ? 'ফাইল যোগ করুন' : 'Upload File'}</span>
          <input
            type="file"
            multiple
            accept="image/*,video/*,.pdf,.doc,.docx"
            onChange={handleUpload}
            className="hidden"
          />
        </label>
      </div>

      {/* Filter Buttons */}
      <div className="flex items-center gap-2">
        {(['all', 'image', 'video'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold border transition-colors ${
              filter === f
                ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
            }`}
          >
            {f === 'all'
              ? lang === 'bn'
                ? 'সব ফাইল'
                : 'All'
              : f === 'image'
                ? lang === 'bn'
                  ? 'ছবি'
                  : 'Photos'
                : lang === 'bn'
                  ? 'ভিডিও'
                  : 'Videos'}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
          <div className="flex justify-center gap-3 text-slate-400">
            <ImageIcon className="w-7 h-7" />
            <Video className="w-7 h-7" />
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'এখনো কোনো ছবি বা ভিডিও রাখা হয়নি। উপরের বাটনে ট্যাপ করে ফাইল রাখুন।'
              : 'No photos or videos stored yet. Tap Upload File above.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col"
            >
              <div className="aspect-video bg-slate-100 dark:bg-slate-950 flex items-center justify-center overflow-hidden">
                {item.kind === 'image' ? (
                  <img
                    src={item.objectUrl}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                ) : item.kind === 'video' ? (
                  <video
                    src={item.objectUrl}
                    controls
                    className="w-full h-full object-contain bg-black"
                  />
                ) : (
                  <FileIcon className="w-12 h-12 text-slate-400" />
                )}
              </div>

              <div className="p-3.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {item.name}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {(item.size / 1024 / 1024).toFixed(2)} MB
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <a
                    href={item.objectUrl}
                    download={item.name}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#0F4C5C] dark:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
