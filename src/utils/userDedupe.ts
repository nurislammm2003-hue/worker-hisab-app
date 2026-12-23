import { TrackedUser, UserProfile } from '../types';

export function getUserCodeNum(code?: string): number {
  const n = parseInt((code || '').replace(/[^0-9]/g, ''), 10);
  return Number.isFinite(n) && n > 0 ? n : 999999;
}

export function extractTimestampMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object') {
    const obj = ts as { toDate?: () => Date; seconds?: number };
    if (typeof obj.toDate === 'function') {
      const t = obj.toDate().getTime();
      return Number.isNaN(t) ? 0 : t;
    }
    if (typeof obj.seconds === 'number') {
      return obj.seconds * 1000;
    }
  }
  if (typeof ts === 'string' || typeof ts === 'number') {
    const t = new Date(ts).getTime();
    return Number.isNaN(t) ? 0 : t;
  }
  return 0;
}

export function groupTrackedUsersByPerson(trackedUsers: TrackedUser[]): TrackedUser[][] {
  const active = trackedUsers
    .filter((t) => !t.mergedInto)
    .sort((a, b) => getUserCodeNum(a.userCode) - getUserCodeNum(b.userCode));

  const groups = new Map<string, TrackedUser[]>();
  const emailToGroupKey = new Map<string, string>();
  const uidToGroupKey = new Map<string, string>();

  for (const tu of active) {
    const uid = (tu.uid || '').trim();
    const emailLower = (tu.email || '').trim().toLowerCase();

    let key = '';
    if (uid && uidToGroupKey.has(uid)) {
      key = uidToGroupKey.get(uid)!;
    } else if (emailLower && emailToGroupKey.has(emailLower)) {
      key = emailToGroupKey.get(emailLower)!;
    } else if (uid) {
      key = `uid:${uid}`;
    } else if (emailLower) {
      key = `email:${emailLower}`;
    } else {
      const normName = (tu.profileName || 'গার্মেন্টস কর্মী').trim().toLowerCase();
      const normDev = (tu.deviceName || 'Web Device').trim().toLowerCase();
      const isUnnamed = normName === 'গার্মেন্টস কর্মী' || normName === 'অতিথি ব্যবহারকারী';
      key =
        isUnnamed && normDev !== 'linux pc'
          ? `guest:${normName}::${normDev}::${tu.joinedDateIso || 'na'}`
          : `guest:${normName}::${normDev}`;
    }

    if (uid) uidToGroupKey.set(uid, key);
    if (emailLower) emailToGroupKey.set(emailLower, key);

    const list = groups.get(key) || [];
    list.push(tu);
    groups.set(key, list);
  }

  return Array.from(groups.values());
}

export interface UnifiedAdminUser {
  key: string;
  deviceId: string;
  userCode: string;
  profileName: string;
  deviceName: string;
  email: string;
  uid: string;
  supportTargetId: string;
  isBlocked: boolean;
  joinedDateIso: string;
  joinedAt?: unknown;
  lastSeenAt?: unknown;
  linkedAccount?: UserProfile;
}

export function buildUnifiedUsers(
  trackedUsers: TrackedUser[],
  adminUsers: UserProfile[],
  lang: 'bn' | 'en'
): UnifiedAdminUser[] {
  const adminUsersByUid = new Map<string, UserProfile>();
  const adminUsersByEmail = new Map<string, UserProfile>();
  adminUsers.forEach((u) => {
    if (u.uid) adminUsersByUid.set(u.uid, u);
    if (u.email) adminUsersByEmail.set(u.email.toLowerCase(), u);
  });

  const groups = groupTrackedUsersByPerson(trackedUsers);
  const seenUids = new Set<string>();
  const seenEmails = new Set<string>();
  const result: UnifiedAdminUser[] = [];
  let maxCodeNum = 0;

  for (const members of groups) {
    members.sort((a, b) => getUserCodeNum(a.userCode) - getUserCodeNum(b.userCode));
    const primary = members[0];

    for (const m of members) {
      const num = parseInt((m.userCode || '').replace(/[^0-9]/g, ''), 10) || 0;
      if (num > maxCodeNum) maxCodeNum = num;
    }

    const bestUid = members.map((m) => (m.uid || '').trim()).find(Boolean) || '';
    const bestEmail = members.map((m) => (m.email || '').trim()).find(Boolean) || '';
    const emailLower = bestEmail.toLowerCase();

    if (bestUid) seenUids.add(bestUid);
    if (emailLower) seenEmails.add(emailLower);

    const linkedAccount =
      (bestUid ? adminUsersByUid.get(bestUid) : undefined) ||
      (emailLower ? adminUsersByEmail.get(emailLower) : undefined);

    const effectiveUid = bestUid || linkedAccount?.uid || '';
    const effectiveEmail = bestEmail || linkedAccount?.email || '';
    if (effectiveUid) seenUids.add(effectiveUid);
    if (effectiveEmail) seenEmails.add(effectiveEmail.toLowerCase());

    const bestProfileName =
      members
        .map((m) => m.profileName)
        .find(
          (n) =>
            n &&
            n.trim() &&
            n.trim() !== 'গার্মেন্টস কর্মী' &&
            n.trim() !== 'অতিথি ব্যবহারকারী'
        ) ||
      linkedAccount?.name ||
      primary.profileName ||
      (lang === 'bn' ? 'অতিথি ব্যবহারকারী' : 'Guest User');

    const bestDeviceName =
      members
        .map((m) => m.deviceName)
        .find(
          (d) =>
            d &&
            d.trim() &&
            d !== 'Linux PC' &&
            d !== 'অ্যাকাউন্ট প্রোফাইল' &&
            d !== 'Web Device'
        ) ||
      primary.deviceName ||
      (lang === 'bn' ? 'অ্যাকাউন্ট প্রোফাইল' : 'Account Profile');

    const primaryDeviceId = primary.deviceId || primary.id;
    const isBlocked = Boolean(
      linkedAccount?.isBlocked || members.some((m) => Boolean(m.isBlocked))
    );

    const latestMember = members.reduce((latest, cur) =>
      extractTimestampMs(cur.lastSeenAt) > extractTimestampMs(latest.lastSeenAt) ? cur : latest
    );

    result.push({
      key: primary.id || primaryDeviceId,
      deviceId: primaryDeviceId,
      userCode: primary.userCode,
      profileName: bestProfileName,
      deviceName: bestDeviceName,
      email: effectiveEmail,
      uid: effectiveUid,
      supportTargetId: effectiveUid || primaryDeviceId,
      isBlocked,
      joinedDateIso: primary.joinedDateIso || '',
      joinedAt: primary.joinedAt,
      lastSeenAt: latestMember.lastSeenAt || primary.lastSeenAt,
      linkedAccount,
    });
  }

  // Include any signed-in accounts from `users` not yet synced into trackedUsers
  const remainingAdminUsers = adminUsers.filter((u) => {
    if (u.uid && seenUids.has(u.uid)) return false;
    const emailLower = (u.email || '').trim().toLowerCase();
    if (emailLower && seenEmails.has(emailLower)) return false;
    return true;
  });

  remainingAdminUsers.forEach((u) => {
    maxCodeNum += 1;
    const code = `USER-${String(maxCodeNum).padStart(3, '0')}`;
    let joinedDateIso = '';
    const created = u.createdAt as { toDate?: () => Date; seconds?: number } | string | undefined;
    if (created && typeof created === 'object' && typeof created.toDate === 'function') {
      const d = created.toDate();
      if (!Number.isNaN(d.getTime())) joinedDateIso = d.toISOString().slice(0, 10);
    } else if (created && typeof created === 'object' && typeof created.seconds === 'number') {
      const d = new Date(created.seconds * 1000);
      if (!Number.isNaN(d.getTime())) joinedDateIso = d.toISOString().slice(0, 10);
    } else if (typeof created === 'string' && created.length >= 10) {
      joinedDateIso = created.slice(0, 10);
    }

    result.push({
      key: `acc_${u.uid}`,
      deviceId: '',
      userCode: code,
      profileName: u.name || u.email?.split('@')[0] || (lang === 'bn' ? 'ব্যবহারকারী' : 'User'),
      deviceName: lang === 'bn' ? 'অ্যাকাউন্ট প্রোফাইল' : 'Account Profile',
      email: u.email || '',
      uid: u.uid,
      supportTargetId: u.uid,
      isBlocked: Boolean(u.isBlocked),
      joinedDateIso,
      joinedAt: u.createdAt,
      lastSeenAt: u.updatedAt || u.createdAt,
      linkedAccount: u,
    });
  });

  return result;
}
