import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { BOOTSTRAP_ADMIN_EMAIL, DEFAULT_PLATFORM_SETTINGS } from './constants/themes';
import { SEED_THESES } from './data/seedTheses';
import {
  AdminInvite,
  AdminRole,
  AdminRoleLabel,
  Bookmark,
  PaymentRecord,
  PlatformSettings,
  Thesis,
  UserProfile,
} from './types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup connection test per error-handling-and-sdk.md
export async function testFirestoreConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await firebaseSignOut(auth);
}

export function checkIsSuperAdminUser(user: User | null): boolean {
  if (!user || !user.emailVerified || !user.email) return false;
  return user.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
}

export async function checkIsAdminUser(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (checkIsSuperAdminUser(user)) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function fetchAdminRoleRecord(uid: string): Promise<AdminRole | null> {
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists() ? (snap.data() as AdminRole) : null;
  } catch {
    return null;
  }
}

export function sanitizeCategoriesList(categories: string[] | undefined): string[] {
  const cleaned = Array.from(
    new Set(
      (categories || [])
        .map((c) => c.trim().slice(0, 80))
        .filter((c) => c.length >= 2)
    )
  ).slice(0, 30);
  return cleaned.length > 0 ? cleaned : [...DEFAULT_PLATFORM_SETTINGS.categories];
}

export function subscribePlatformSettings(
  onData: (settings: PlatformSettings) => void
): () => void {
  const ref = doc(db, 'settings', 'platform');
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const raw = snap.data() as Partial<PlatformSettings>;
        const cleanEntries = Object.entries(raw).filter(([, v]) => v !== undefined && v !== null);
        const sanitizedRaw = Object.fromEntries(cleanEntries) as Partial<PlatformSettings>;
        onData({
          ...DEFAULT_PLATFORM_SETTINGS,
          ...sanitizedRaw,
          categories: sanitizeCategoriesList(raw.categories),
        });
      } else {
        onData(DEFAULT_PLATFORM_SETTINGS);
      }
    },
    (error) => {
      console.warn('Settings listener fallback to defaults:', error);
      onData(DEFAULT_PLATFORM_SETTINGS);
    }
  );
}

export async function savePlatformSettings(
  settings: PlatformSettings,
  updatedByEmail: string
): Promise<void> {
  const path = 'settings/platform';
  try {
    const payload = {
      siteName: settings.siteName.trim().slice(0, 100),
      tagline: settings.tagline.trim().slice(0, 220),
      contactEmail: settings.contactEmail.trim().slice(0, 180),
      defaultCountry: settings.defaultCountry.trim().slice(0, 100),
      defaultCurrency: settings.defaultCurrency,
      activeThemeId: settings.activeThemeId.slice(0, 40),
      customPrimaryHex: settings.customPrimaryHex,
      customAccentHex: settings.customAccentHex,
      radiusMode: settings.radiusMode,
      densityMode: settings.densityMode,
      requirePaymentForFullText: Boolean(settings.requirePaymentForFullText),
      autoApproveDeposits: Boolean(settings.autoApproveDeposits),
      maintenanceMode: Boolean(settings.maintenanceMode),
      studentMonthlyPriceXof: Math.max(0, Math.round(Number(settings.studentMonthlyPriceXof) || 0)),
      researcherAnnualPriceXof: Math.max(0, Math.round(Number(settings.researcherAnnualPriceXof) || 0)),
      institutionAnnualPriceXof: Math.max(0, Math.round(Number(settings.institutionAnnualPriceXof) || 0)),
      enableOrangeMoney: Boolean(settings.enableOrangeMoney),
      enableMtnMomo: Boolean(settings.enableMtnMomo),
      enableMoovMoney: Boolean(settings.enableMoovMoney),
      enableWave: Boolean(settings.enableWave),
      enableBankTransfer: Boolean(settings.enableBankTransfer),
      enableBankCard: Boolean(settings.enableBankCard),
      orangeMerchantNumber: settings.orangeMerchantNumber.trim().slice(0, 60),
      mtnMerchantNumber: settings.mtnMerchantNumber.trim().slice(0, 60),
      moovMerchantNumber: settings.moovMerchantNumber.trim().slice(0, 60),
      waveMerchantNumber: settings.waveMerchantNumber.trim().slice(0, 60),
      bankName: settings.bankName.trim().slice(0, 120),
      bankIban: settings.bankIban.trim().slice(0, 100),
      announcementBanner: settings.announcementBanner.trim().slice(0, 240),
      categories: sanitizeCategoriesList(settings.categories),
      updatedBy: updatedByEmail.slice(0, 180),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'settings', 'platform'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const rawName = (user.displayName || user.email?.split('@')[0] || 'Chercheur').trim();
    const safeName = rawName.length >= 2 ? rawName.slice(0, 140) : 'Chercheur';
    const newProfile: UserProfile = {
      uid: user.uid,
      email: (user.email || '').slice(0, 180),
      displayName: safeName,
      phone: '',
      country: "Côte d'Ivoire",
      university: '',
      academicLevel: 'Master',
      discipline: '',
      subscriptionStatus: 'free',
      subscriptionPlan: 'none',
      subscriptionExpiresAt: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, newProfile);
    const created = await getDoc(ref);
    return created.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfileFields(
  uid: string,
  fields: Pick<
    UserProfile,
    'displayName' | 'phone' | 'country' | 'university' | 'academicLevel' | 'discipline'
  >
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: fields.displayName.trim().slice(0, 140) || 'Chercheur',
      phone: fields.phone.trim().slice(0, 40),
      country: fields.country.trim().slice(0, 100),
      university: fields.university.trim().slice(0, 180),
      academicLevel: fields.academicLevel,
      discipline: fields.discipline.trim().slice(0, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeApprovedTheses(onData: (theses: Thesis[]) => void): () => void {
  const path = 'theses';
  const q = query(collection(db, path), where('status', '==', 'approved'));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const data = d.data() as Partial<Thesis>;
          return {
            ...data,
            id: data.id || d.id,
            title: data.title || '',
            authorName: data.authorName || '',
            supervisor: data.supervisor || '',
            university: data.university || '',
            country: data.country || "Côte d'Ivoire",
            discipline: data.discipline || 'Patrimoine',
            theme: data.theme || '',
            promotion: data.promotion || '',
            abstract: data.abstract || '',
            problemStatement: data.problemStatement || '',
            methodology: data.methodology || '',
            fullContentPreview: data.fullContentPreview || '',
            documentUrl: data.documentUrl || '',
            keywords: Array.isArray(data.keywords) ? data.keywords : [],
            pagesCount: Number(data.pagesCount) || 0,
            defenseYear: Number(data.defenseYear) || 2025,
            language: data.language || 'Français',
            viewsCount: Number(data.viewsCount) || 0,
          } as Thesis;
        })
        .sort((a, b) => (b.defenseYear || 0) - (a.defenseYear || 0));
      onData(list);
    },
    (error) => {
      console.warn('Approved theses listener warning:', error);
      onData([]);
    }
  );
}

export function subscribeUserTheses(uid: string, onData: (theses: Thesis[]) => void): () => void {
  const path = 'theses';
  const q = query(collection(db, path), where('authorId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as Thesis);
      onData(list);
    },
    (error) => {
      console.warn('User theses listener warning:', error);
      onData([]);
    }
  );
}

export function subscribeAllThesesAdmin(onData: (theses: Thesis[]) => void): () => void {
  const path = 'theses';
  const q = query(collection(db, path));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const data = d.data() as Partial<Thesis>;
          return {
            ...data,
            id: data.id || d.id,
            title: data.title || '',
            authorName: data.authorName || '',
            supervisor: data.supervisor || '',
            university: data.university || '',
            country: data.country || "Côte d'Ivoire",
            discipline: data.discipline || 'Patrimoine',
            theme: data.theme || '',
            promotion: data.promotion || '',
            abstract: data.abstract || '',
            problemStatement: data.problemStatement || '',
            methodology: data.methodology || '',
            fullContentPreview: data.fullContentPreview || '',
            documentUrl: data.documentUrl || '',
            keywords: Array.isArray(data.keywords) ? data.keywords : [],
            pagesCount: Number(data.pagesCount) || 0,
            defenseYear: Number(data.defenseYear) || 2025,
            language: data.language || 'Français',
            viewsCount: Number(data.viewsCount) || 0,
          } as Thesis;
        })
        .sort((a, b) => (b.defenseYear || 0) - (a.defenseYear || 0));
      onData(list);
    },
    (error) => {
      console.warn('Admin theses listener warning:', error);
      onData([]);
    }
  );
}

export async function createThesisRecord(
  thesis: Omit<Thesis, 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `theses/${thesis.id}`;
  try {
    await setDoc(doc(db, 'theses', thesis.id), {
      ...thesis,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateThesisAdmin(
  thesisId: string,
  updates: Partial<Thesis>
): Promise<void> {
  const path = `theses/${thesisId}`;
  try {
    await updateDoc(doc(db, 'theses', thesisId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export type ThesisAuthorEditableFields = Pick<
  Thesis,
  | 'title'
  | 'type'
  | 'authorName'
  | 'supervisor'
  | 'university'
  | 'country'
  | 'discipline'
  | 'theme'
  | 'generation'
  | 'promotion'
  | 'defenseYear'
  | 'abstract'
  | 'problemStatement'
  | 'methodology'
  | 'fullContentPreview'
  | 'documentUrl'
  | 'keywords'
  | 'pagesCount'
  | 'language'
>;

export async function updateThesisAuthorPending(
  thesisId: string,
  fields: ThesisAuthorEditableFields
): Promise<void> {
  const path = `theses/${thesisId}`;
  try {
    await updateDoc(doc(db, 'theses', thesisId), {
      title: fields.title,
      type: fields.type,
      authorName: fields.authorName,
      supervisor: fields.supervisor,
      university: fields.university,
      country: fields.country,
      discipline: fields.discipline,
      theme: fields.theme,
      generation: fields.generation,
      promotion: fields.promotion,
      defenseYear: fields.defenseYear,
      abstract: fields.abstract,
      problemStatement: fields.problemStatement,
      methodology: fields.methodology,
      fullContentPreview: fields.fullContentPreview,
      documentUrl: fields.documentUrl,
      keywords: fields.keywords,
      pagesCount: fields.pagesCount,
      language: fields.language,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteThesisAdmin(thesisId: string): Promise<void> {
  const path = `theses/${thesisId}`;
  try {
    await deleteDoc(doc(db, 'theses', thesisId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function renameCategoryAcrossThesesAdmin(
  oldCategory: string,
  newCategory: string,
  theses: Thesis[]
): Promise<number> {
  const path = 'theses';
  try {
    const matching = theses.filter((t) => t.discipline === oldCategory);
    if (matching.length === 0) return 0;
    const cleanNew = newCategory.trim().slice(0, 120);
    for (let i = 0; i < matching.length; i += 400) {
      const batch = writeBatch(db);
      const chunk = matching.slice(i, i + 400);
      for (const item of chunk) {
        batch.update(doc(db, 'theses', item.id), {
          discipline: cleanNew,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
    return matching.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function seedInitialThesesToFirestore(): Promise<number> {
  const path = 'theses';
  try {
    const existingSnap = await getDocs(collection(db, path));
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    const toInsert = SEED_THESES.filter((t) => !existingIds.has(t.id));
    if (toInsert.length === 0) return 0;

    const batch = writeBatch(db);
    for (const t of toInsert) {
      batch.set(doc(db, 'theses', t.id), {
        ...t,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return toInsert.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function resetThesesToSeedSuperAdmin(): Promise<number> {
  const path = 'theses';
  try {
    const existingSnap = await getDocs(collection(db, path));
    const existingDocs = existingSnap.docs;
    for (let i = 0; i < existingDocs.length; i += 400) {
      const batch = writeBatch(db);
      for (const d of existingDocs.slice(i, i + 400)) {
        batch.delete(d.ref);
      }
      await batch.commit();
    }
    for (let i = 0; i < SEED_THESES.length; i += 400) {
      const batch = writeBatch(db);
      for (const t of SEED_THESES.slice(i, i + 400)) {
        batch.set(doc(db, 'theses', t.id), {
          ...t,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
    return SEED_THESES.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserPayments(
  uid: string,
  onData: (payments: PaymentRecord[]) => void
): () => void {
  const path = 'payments';
  const q = query(collection(db, path), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as PaymentRecord));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAllPaymentsAdmin(
  onData: (payments: PaymentRecord[]) => void
): () => void {
  const path = 'payments';
  const q = query(collection(db, path));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as PaymentRecord));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAllUsersAdmin(
  onData: (users: UserProfile[]) => void
): () => void {
  const path = 'users';
  const q = query(collection(db, path));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as UserProfile));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAdminRoles(onData: (admins: AdminRole[]) => void): () => void {
  const path = 'admins';
  const q = query(collection(db, path));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as AdminRole));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function submitPaymentRecord(
  payment: Omit<PaymentRecord, 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `payments/${payment.id}`;
  try {
    await setDoc(doc(db, 'payments', payment.id), {
      ...payment,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'users', payment.userId), {
      subscriptionStatus: 'pending',
      subscriptionPlan: payment.planId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function verifyPaymentAdmin(
  payment: PaymentRecord,
  decision: 'verified' | 'rejected',
  adminNote: string
): Promise<void> {
  const path = `payments/${payment.id}`;
  try {
    await updateDoc(doc(db, 'payments', payment.id), {
      status: decision,
      adminNote: adminNote.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });

    const expires = new Date();
    if (payment.planId === 'student_monthly') {
      expires.setMonth(expires.getMonth() + 1);
    } else {
      expires.setFullYear(expires.getFullYear() + 1);
    }

    if (decision === 'verified') {
      await updateDoc(doc(db, 'users', payment.userId), {
        subscriptionStatus: 'active',
        subscriptionPlan: payment.planId,
        subscriptionExpiresAt: expires.toISOString().split('T')[0],
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', payment.userId), {
        subscriptionStatus: 'free',
        subscriptionPlan: 'none',
        subscriptionExpiresAt: '',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserSubscriptionAdmin(
  uid: string,
  status: UserProfile['subscriptionStatus'],
  plan: UserProfile['subscriptionPlan'],
  expiresAt: string
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      subscriptionStatus: status,
      subscriptionPlan: plan,
      subscriptionExpiresAt: expiresAt,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserBookmarks(
  uid: string,
  onData: (bookmarks: Bookmark[]) => void
): () => void {
  const path = 'bookmarks';
  const q = query(collection(db, path), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as Bookmark));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function toggleBookmark(
  uid: string,
  thesis: Thesis,
  alreadyBookmarked: boolean
): Promise<void> {
  const bookmarkId = `${uid}_${thesis.id}`;
  const path = `bookmarks/${bookmarkId}`;
  try {
    if (alreadyBookmarked) {
      await deleteDoc(doc(db, 'bookmarks', bookmarkId));
    } else {
      await setDoc(doc(db, 'bookmarks', bookmarkId), {
        id: bookmarkId,
        userId: uid,
        thesisId: thesis.id,
        thesisTitle: thesis.title.slice(0, 260),
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addAdminRole(
  uid: string,
  email: string,
  roleLabel: AdminRoleLabel,
  inviteId: string,
  addedByEmail: string
): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await setDoc(doc(db, 'admins', uid), {
      uid: uid.trim(),
      email: email.trim().toLowerCase().slice(0, 180),
      roleLabel,
      inviteId: inviteId.trim(),
      addedBy: addedByEmail.slice(0, 180),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAdminRole(uid: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeAdminInvitesSuperAdmin(
  onData: (invites: AdminInvite[]) => void
): () => void {
  const path = 'adminInvites';
  const q = query(collection(db, path));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as AdminInvite));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeMyPendingAdminInvites(
  email: string,
  onData: (invites: AdminInvite[]) => void
): () => void {
  const normalized = email.trim().toLowerCase();
  if (!normalized) {
    onData([]);
    return () => {};
  }
  const path = 'adminInvites';
  const q = query(collection(db, path), where('email', '==', normalized));
  return onSnapshot(
    q,
    (snap) => {
      const pending = snap.docs
        .map((d) => d.data() as AdminInvite)
        .filter((inv) => inv.status === 'pending');
      onData(pending);
    },
    (error) => {
      console.warn('Pending invites listener warning:', error);
      onData([]);
    }
  );
}

export async function createAdminInvite(params: {
  email: string;
  invitedName: string;
  roleLabel: AdminRoleLabel;
  invitedBy: string;
}): Promise<AdminInvite> {
  const inviteId = `inv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `adminInvites/${inviteId}`;
  const cleanEmail = params.email.trim().toLowerCase().slice(0, 180);
  const cleanName = params.invitedName.trim().slice(0, 140);
  try {
    const payload = {
      id: inviteId,
      email: cleanEmail,
      invitedName: cleanName,
      roleLabel: params.roleLabel,
      status: 'pending' as const,
      invitedBy: params.invitedBy.trim().slice(0, 180),
      acceptedUid: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'adminInvites', inviteId), payload);
    return {
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function revokeAdminInvite(inviteId: string): Promise<void> {
  const path = `adminInvites/${inviteId}`;
  try {
    await updateDoc(doc(db, 'adminInvites', inviteId), {
      status: 'revoked',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAdminInvite(inviteId: string): Promise<void> {
  const path = `adminInvites/${inviteId}`;
  try {
    await deleteDoc(doc(db, 'adminInvites', inviteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function acceptAdminInviteAtomic(
  invite: AdminInvite,
  user: User
): Promise<void> {
  const path = `adminInvites/${invite.id}`;
  if (!user.emailVerified || !user.email) {
    throw new Error('Votre compte Google doit disposer d’une adresse email vérifiée.');
  }
  if (user.email.toLowerCase() !== invite.email.toLowerCase()) {
    throw new Error(
      `Cette invitation est réservée à ${invite.email}. Connectez-vous avec cette adresse email.`
    );
  }
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'admins', user.uid), {
      uid: user.uid,
      email: user.email.toLowerCase().slice(0, 180),
      roleLabel: invite.roleLabel,
      inviteId: invite.id,
      addedBy: invite.invitedBy.slice(0, 180),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'adminInvites', invite.id), {
      status: 'accepted',
      acceptedUid: user.uid,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
