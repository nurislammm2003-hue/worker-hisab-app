// অ্যাপের ডাউনলোড লিংক পরে এখানে বসান (যেমন: 'https://example.com/app')
export const APP_SHARE_LINK = '';

export function buildAppShareText(link: string = APP_SHARE_LINK): string {
  const cleanLink = link.trim();
  return cleanLink
    ? `শ্রমিকদের হিসাবের অ্যাপ - ১০০% ফ্রি। ডাউনলোড করো: ${cleanLink}`
    : 'শ্রমিকদের হিসাবের অ্যাপ - ১০০% ফ্রি। ডাউনলোড করো: ';
}

export function buildShareIntentUrls(shareText: string) {
  const encoded = encodeURIComponent(shareText);
  const encodedUrl = APP_SHARE_LINK.trim() ? encodeURIComponent(APP_SHARE_LINK.trim()) : '';
  return {
    whatsapp: `https://wa.me/?text=${encoded}`,
    telegram: encodedUrl
      ? `https://t.me/share/url?url=${encodedUrl}&text=${encoded}`
      : `https://t.me/share/url?url=${encodeURIComponent(' ')}&text=${encoded}`,
    facebook: encodedUrl
      ? `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encoded}`
      : `https://www.facebook.com/sharer/sharer.php?quote=${encoded}`,
  };
}
