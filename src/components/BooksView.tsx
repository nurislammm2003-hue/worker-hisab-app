import { ArrowLeft, ChevronRight, Heart, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { formatDateDetails, TEXT } from '../i18n';
import { BookPost, BookRoom, BookRoomColor, Language } from '../types';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

function toBnDigits(val: number | string, lang: Language): string {
  const s = String(val);
  if (lang !== 'bn') return s;
  return s.replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function getRoomCircleClasses(colorKey: BookRoomColor): string {
  switch (colorKey) {
    case 'emerald':
      return 'bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800/60';
    case 'teal':
      return 'bg-teal-100 dark:bg-teal-950/60 border border-teal-200/80 dark:border-teal-800/60';
    case 'blue':
      return 'bg-blue-100 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/60';
    case 'pink':
      return 'bg-pink-100 dark:bg-pink-950/60 border border-pink-200/80 dark:border-pink-800/60';
    case 'purple':
      return 'bg-purple-100 dark:bg-purple-950/60 border border-purple-200/80 dark:border-purple-800/60';
    case 'amber':
      return 'bg-amber-100 dark:bg-amber-950/60 border border-amber-200/80 dark:border-amber-800/60';
    case 'rose':
      return 'bg-rose-100 dark:bg-rose-950/60 border border-rose-200/80 dark:border-rose-800/60';
    case 'indigo':
      return 'bg-indigo-100 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/60';
    default:
      return 'bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700';
  }
}

function getPostTimestampMs(post: BookPost): number {
  const ts = post.createdAt;
  if (ts && typeof ts === 'object') {
    const maybe = ts as { toMillis?: () => number; seconds?: number };
    if (typeof maybe.toMillis === 'function') return maybe.toMillis();
    if (typeof maybe.seconds === 'number') return maybe.seconds * 1000;
  }
  if (post.publishedAt) {
    const parsed = Date.parse(post.publishedAt);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return Date.now();
}

function formatRelativeTime(post: BookPost, lang: Language): string {
  const ms = getPostTimestampMs(post);
  const diffDays = Math.max(0, Math.floor((Date.now() - ms) / 86400000));

  if (diffDays === 0) return lang === 'bn' ? 'আজ' : 'Today';
  if (diffDays === 1) return lang === 'bn' ? 'গতকাল (১ দিন আগে)' : '1 day ago';
  if (diffDays < 7) {
    return lang === 'bn' ? `${toBnDigits(diffDays, lang)} দিন আগে` : `${diffDays} days ago`;
  }
  if (diffDays < 30) {
    const weeks = Math.floor(diffDays / 7);
    return lang === 'bn'
      ? `${toBnDigits(weeks, lang)} সপ্তাহ আগে`
      : `${weeks} week${weeks > 1 ? 's' : ''} ago`;
  }
  if (diffDays < 365) {
    const months = Math.floor(diffDays / 30);
    return lang === 'bn'
      ? `${toBnDigits(months, lang)} মাস আগে`
      : `${months} month${months > 1 ? 's' : ''} ago`;
  }
  const years = Math.floor(diffDays / 365);
  return lang === 'bn'
    ? `${toBnDigits(years, lang)} বছর আগে`
    : `${years} year${years > 1 ? 's' : ''} ago`;
}

export function BooksView() {
  const {
    lang,
    bookRooms,
    bookPosts,
    likedBookPostIds,
    toggleLikeBookPost,
    syncPostLikeStatus,
  } = useApp();
  const t = TEXT[lang];

  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const activeRoom: BookRoom | null = useMemo(
    () => bookRooms.find((r) => r.id === selectedRoomId) || null,
    [bookRooms, selectedRoomId]
  );

  const selectedPost: BookPost | null = useMemo(
    () => bookPosts.find((p) => p.id === selectedPostId) || null,
    [bookPosts, selectedPostId]
  );

  useEffect(() => {
    if (selectedPostId) {
      syncPostLikeStatus(selectedPostId);
    }
  }, [selectedPostId, syncPostLikeStatus]);

  const countByRoom = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of bookPosts) {
      map.set(p.roomId, (map.get(p.roomId) || 0) + 1);
    }
    return map;
  }, [bookPosts]);

  const roomPosts = useMemo(() => {
    if (!selectedRoomId) return [];
    const q = searchQuery.trim().toLowerCase();
    return bookPosts.filter(
      (p) =>
        p.roomId === selectedRoomId &&
        (!q ||
          p.title.toLowerCase().includes(q) ||
          p.authorName.toLowerCase().includes(q) ||
          p.content.toLowerCase().includes(q))
    );
  }, [bookPosts, selectedRoomId, searchQuery]);

  const globalSearchPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || selectedRoomId) return [];
    return bookPosts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q)
    );
  }, [bookPosts, searchQuery, selectedRoomId]);

  const roomLabel = (r: BookRoom) => (lang === 'en' && r.nameEn ? r.nameEn : r.name);

  // 3. Full Article Reader View
  if (selectedPost) {
    const postRoom = bookRooms.find((r) => r.id === selectedPost.roomId);
    const isLiked = likedBookPostIds.includes(selectedPost.id);
    const dateDetails = formatDateDetails(selectedPost.publishedAt, lang);
    const likesDisplay = Number(selectedPost.likesCount) || 0;

    return (
      <div className="space-y-5 pb-10 max-w-3xl mx-auto">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedPostId(null)}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3.5 text-sm font-bold text-slate-800 dark:text-slate-100"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{lang === 'bn' ? 'তালিকায় ফিরুন' : 'Back to List'}</span>
          </button>

          {postRoom && (
            <div className="inline-flex items-center gap-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
              <span aria-hidden="true">{postRoom.emoji}</span>
              <span>{roomLabel(postRoom)}</span>
            </div>
          )}
        </div>

        <article className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-7 space-y-5">
          <div className="space-y-2 border-b border-slate-100 dark:border-slate-800 pb-4">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white leading-snug">
              {selectedPost.title}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-[#006A4E] dark:text-emerald-400">
                {lang === 'bn' ? 'লেখক:' : 'Author:'} {selectedPost.authorName}
              </span>
              <span>·</span>
              <span>{formatRelativeTime(selectedPost, lang)}</span>
              {dateDetails.dayNum && (
                <>
                  <span>·</span>
                  <span>
                    {toBnDigits(dateDetails.dayNum, lang)} {dateDetails.monthName}{' '}
                    {toBnDigits(dateDetails.year, lang)}
                  </span>
                </>
              )}
            </div>
          </div>

          {selectedPost.imageDataUrl && (
            <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
              <img
                src={selectedPost.imageDataUrl}
                alt={selectedPost.title}
                className="w-full max-h-[420px] object-cover"
              />
            </div>
          )}

          <div className="text-[15px] sm:text-base leading-8 text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
            {selectedPost.content}
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'লেখাটি ভালো লাগলে পছন্দ করুন' : 'Tap like if you enjoyed this piece'}
            </span>
            <button
              type="button"
              onClick={() => toggleLikeBookPost(selectedPost.id)}
              className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl px-5 py-2 text-sm font-bold border transition-colors ${
                isLiked
                  ? 'bg-rose-50 dark:bg-rose-950/50 border-[#F42A41] text-[#F42A41] dark:text-rose-300'
                  : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Heart className={`w-4 h-4 ${isLiked ? 'fill-[#F42A41] text-[#F42A41]' : ''}`} />
              <span>
                {isLiked
                  ? lang === 'bn'
                    ? 'পছন্দ হয়েছে'
                    : 'Liked'
                  : lang === 'bn'
                    ? 'পছন্দ করুন'
                    : 'Like'}
              </span>
              <span className="tabular-nums font-mono text-xs px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/10">
                {toBnDigits(likesDisplay, lang)}
              </span>
            </button>
          </div>
        </article>
      </div>
    );
  }

  // 2. Inside a Room View (List of Writings in the Room)
  if (activeRoom) {
    return (
      <div className="space-y-5 pb-10">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedRoomId(null);
              setSearchQuery('');
            }}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div
            aria-hidden="true"
            className={`w-11 h-11 rounded-full flex items-center justify-center text-2xl shrink-0 ${getRoomCircleClasses(
              activeRoom.colorKey
            )}`}
          >
            {activeRoom.emoji}
          </div>
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white truncate">
              {roomLabel(activeRoom)}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? `মোট ${toBnDigits(roomPosts.length, lang)}টি লেখা`
                : `${roomPosts.length} writing${roomPosts.length === 1 ? '' : 's'}`}
            </p>
          </div>
        </div>

        {/* Search inside room */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={lang === 'bn' ? 'শিরোনাম বা লেখকের নাম খুঁজুন...' : 'Search title or author...'}
            className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-10 pr-4 text-sm text-slate-900 dark:text-white"
          />
        </div>

        {roomPosts.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
            <div className="text-3xl">{activeRoom.emoji}</div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              {lang === 'bn' ? 'এই ঘরে এখনো কোনো লেখা নেই' : 'No writings in this room yet'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'নতুন লেখা প্রকাশ হলেই এখানে দেখতে পাবেন।'
                : 'New writings will appear here automatically.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {roomPosts.map((post) => {
              const isLiked = likedBookPostIds.includes(post.id);
              const likesCount = Number(post.likesCount) || 0;
              return (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => setSelectedPostId(post.id)}
                  className="w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between gap-3.5 text-left hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {post.imageDataUrl ? (
                      <img
                        src={post.imageDataUrl}
                        alt={post.title}
                        className="w-14 h-14 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    ) : (
                      <div
                        aria-hidden="true"
                        className={`w-12 h-12 rounded-full flex items-center justify-center text-2xl shrink-0 ${getRoomCircleClasses(
                          activeRoom.colorKey
                        )}`}
                      >
                        {activeRoom.emoji}
                      </div>
                    )}

                    <div className="min-w-0 space-y-1">
                      <h3 className="text-[15px] font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                        {post.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {post.authorName}
                        </span>
                        <span>·</span>
                        <span>{formatRelativeTime(post, lang)}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Heart
                            className={`w-3.5 h-3.5 ${
                              isLiked ? 'fill-[#F42A41] text-[#F42A41]' : 'text-slate-400'
                            }`}
                          />
                          {toBnDigits(likesCount, lang)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // 1. Main Books Home — Room Cards Grid
  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800/60 flex items-center justify-center text-2xl shrink-0"
          >
            📚
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t.books}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'গল্প, ইসলামিক কাহিনী, গজল, গান, কবিতা ও ধাঁধা পড়ুন'
                : 'Read Islamic stories, tales, gojol, songs, poems & puzzles'}
            </p>
          </div>
        </div>
      </div>

      {/* Global Search inside Books */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={
            lang === 'bn'
              ? 'যেকোনো গল্প, কবিতা, গজল বা লেখকের নাম খুঁজুন...'
              : 'Search any story, poem, song, or author...'
          }
          className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-10 pr-4 text-sm text-slate-900 dark:text-white"
        />
      </div>

      {/* Search Results (when user types a query) */}
      {searchQuery.trim() ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2 px-1">
            <span className="w-1.5 h-4 rounded-full bg-[#006A4E] shrink-0" />
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              {lang === 'bn'
                ? `খুঁজে পাওয়া লেখা (${toBnDigits(globalSearchPosts.length, lang)})`
                : `Search Results (${globalSearchPosts.length})`}
            </h3>
          </div>
          {globalSearchPosts.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-500">
              {lang === 'bn' ? 'কোনো মিল পাওয়া যায়নি' : 'No matching writings found'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {globalSearchPosts.map((post) => {
                const rm = bookRooms.find((r) => r.id === post.roomId);
                return (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => {
                      setSelectedRoomId(post.roomId);
                      setSelectedPostId(post.id);
                    }}
                    className="w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between gap-3 text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        aria-hidden="true"
                        className={`w-11 h-11 rounded-full flex items-center justify-center text-xl shrink-0 ${getRoomCircleClasses(
                          rm?.colorKey || 'emerald'
                        )}`}
                      >
                        {rm?.emoji || '📖'}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[15px] font-bold text-slate-900 dark:text-white truncate">
                          {post.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {rm ? roomLabel(rm) : ''} · {post.authorName} ·{' '}
                          {formatRelativeTime(post, lang)}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Separate Room Cards */
        <div className="space-y-3">
          <div className="flex items-center gap-2 px-1">
            <span className="w-1.5 h-4 rounded-full bg-[#006A4E] shrink-0" />
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              {lang === 'bn' ? 'পড়ার ঘর / বিভাগ সমূহ' : 'Reading Rooms'}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {bookRooms.map((room) => {
              const count = countByRoom.get(room.id) || 0;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => setSelectedRoomId(room.id)}
                  className="w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-4 flex items-center justify-between gap-3.5 text-left hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      aria-hidden="true"
                      className={`w-12 h-12 rounded-full flex items-center justify-center text-2xl leading-none shrink-0 ${getRoomCircleClasses(
                        room.colorKey
                      )}`}
                    >
                      {room.emoji}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[15px] font-bold text-slate-900 dark:text-white truncate">
                        {roomLabel(room)}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {count > 0
                          ? lang === 'bn'
                            ? `${toBnDigits(count, lang)}টি লেখা আছে`
                            : `${count} writing${count === 1 ? '' : 's'}`
                          : lang === 'bn'
                            ? 'এখনো কোনো লেখা নেই'
                            : 'No writings yet'}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
