export type Language = 'bn' | 'en';
export type ThemeMode = 'light' | 'dark';

export type TabId = 'home' | 'hisab' | 'expenses' | 'books' | 'ai_chat' | 'more';

export type SubPageId =
  | null
  | 'salary_settings'
  | 'pdf_ledger'
  | 'notebook'
  | 'files'
  | 'profile'
  | 'labor_law'
  | 'notices'
  | 'support'
  | 'creator'
  | 'settings'
  | 'admin'
  | 'admin_login';

export type BookRoomColor =
  | 'emerald'
  | 'teal'
  | 'blue'
  | 'pink'
  | 'purple'
  | 'amber'
  | 'rose'
  | 'indigo';

export interface BookRoom {
  id: string;
  name: string;
  nameEn?: string;
  emoji: string;
  colorKey: BookRoomColor;
  order: number;
  isActive: boolean;
  isDefault?: boolean;
  authorId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BookPost {
  id: string;
  roomId: string;
  title: string;
  content: string;
  authorName: string;
  authorId: string;
  imageDataUrl?: string;
  likesCount: number;
  isPublished: boolean;
  publishedAt: string; // YYYY-MM-DD
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  bio: string;
  phone: string;
  companyName: string;
  designation: string;
  grade: string;
  workerId: string;
  joiningDate: string;
  photoDataUrl: string;
  role: 'user' | 'admin';
  isBlocked: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OtherBonus {
  id: string;
  name: string;
  amount: number;
}

export interface SalaryConfig {
  ownerId: string;
  basicSalary: number;
  otRatePerHour: number;
  nightBillAmount: number;
  tiffinBillAmount: number;
  attendanceBonus: number;
  productionBonus: number;
  otherBonuses: OtherBonus[];
  incomeTarget: number;
  expenseTarget: number;
  updatedAt?: unknown;
}

export type WorkStatus = 'present' | 'leave' | 'absent' | 'holiday';

export interface WorkLog {
  id: string;
  ownerId: string;
  date: string; // YYYY-MM-DD
  status: WorkStatus;
  otHours: number;
  nightBill: boolean;
  tiffinBill: boolean;
  extraIncome: number;
  note: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExpenseEntry {
  id: string;
  ownerId: string;
  date: string; // YYYY-MM-DD
  category: string;
  whereSpent?: string;
  description: string;
  amount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ShopDueEntry {
  id: string;
  ownerId: string;
  shopName: string;
  shopPhone: string;
  items: string;
  amount: number;
  paidAmount: number;
  date: string;
  isSettled: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type LoanType = 'given' | 'taken';

export interface LoanEntry {
  id: string;
  ownerId: string;
  type: LoanType;
  personName: string;
  personPhone: string;
  amount: number;
  date: string;
  note: string;
  isSettled: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NoteEntry {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  isPinned: boolean;
  date: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MediaFileItem {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'video' | 'file';
  createdAt: string;
  blob: Blob;
}

export interface NoticeItem {
  id: string;
  title: string;
  body: string;
  category: 'notice' | 'update' | 'urgent';
  versionTag: string;
  authorId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppConfig {
  version: string;
  updateTitle: string;
  updateNotes: string;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface SupportThread {
  id: string;
  userId: string;
  userName: string;
  userPhone: string;
  lastMessage: string;
  unreadByAdmin: boolean;
  unreadByUser: boolean;
  updatedAt?: unknown;
}

export interface SupportMessage {
  id: string;
  senderId: string;
  senderRole: 'user' | 'admin';
  text: string;
  createdAt?: unknown;
}

export type CustomFeaturePlacement = 'home' | 'bottom_nav' | 'more';
export type CustomFeatureToolMode = 'info' | 'calculator' | 'prayer_times' | 'ot_quick';

export interface CustomFeature {
  id: string;
  name: string;
  emoji: string;
  description: string;
  content?: string;
  placement: CustomFeaturePlacement;
  toolMode?: CustomFeatureToolMode;
  isActive: boolean;
  order: number;
  authorId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AiChatMessage {
  id: string;
  ownerId?: string;
  role: 'user' | 'model';
  text: string;
  attachmentName?: string;
  attachmentKind?: 'image' | 'pdf' | 'file';
  attachmentPreview?: string;
  generatedImageUrl?: string;
  imagePrompt?: string;
  createdAt?: unknown;
}

export interface TrackedUser {
  id: string;
  deviceId: string;
  userCode: string; // e.g., USER-001
  profileName: string;
  deviceName: string;
  email: string;
  uid: string;
  isBlocked?: boolean;
  mergedInto?: string;
  joinedDateIso: string; // YYYY-MM-DD
  joinedAt?: unknown;
  lastSeenAt?: unknown;
}

export interface AdminNotification {
  id: string;
  type: 'new_user';
  title: string;
  message: string;
  userCode: string;
  profileName: string;
  deviceId: string;
  isRead: boolean;
  createdAt?: unknown;
}

export interface LocalUserBundle {
  profile: UserProfile;
  config: SalaryConfig;
  workLogs: WorkLog[];
  expenses: ExpenseEntry[];
  shopDues: ShopDueEntry[];
  loans: LoanEntry[];
  notes: NoteEntry[];
}
