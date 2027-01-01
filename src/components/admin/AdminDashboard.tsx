import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Gem,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  MessageSquare,
  MoreHorizontal,
  RefreshCw,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Users,
  X,
} from 'lucide-react';
import { auth, googleProvider } from '../../lib/firebase';
import { ADMIN_EMAIL } from '../../data/sriLanka';
import {
  CustomerFeedback,
  OrderRecord,
  PAYMENT_STATUS_LABELS,
  Product,
  Promotion,
  StoreSettings,
} from '../../types/store';
import {
  fetchAllFeedbackAdmin,
  fetchAllOrdersAdmin,
  fetchAllProductsAdmin,
  fetchAllPromotionsAdmin,
  seedInitialCatalogAdmin,
} from '../../services/storeService';
import {
  PasscodeStatus,
  fetchAdminPasscodeStatus,
  setupAdminPasscode,
  verifyAdminPasscode,
} from '../../services/passcodeService';
import { formatLkr, formatShortDate, isSafeMediaUrl } from '../../lib/format';
import { ProductsTab } from './ProductsTab';
import { OrdersTab } from './OrdersTab';
import { CustomersTab, SettingsTab } from './StoreTabs';
import { MediaAdStudioTab } from './MediaAdStudioTab';
import { FeedbackTab } from './FeedbackTab';
import { AdminAccessPasswordCard } from './AdminAccessPasswordCard';

type AdminTab =
  | 'overview'
  | 'orders'
  | 'products'
  | 'promotions'
  | 'customers'
  | 'feedback'
  | 'settings';

interface AdminDashboardProps {
  settings: StoreSettings;
  onRefreshStorefront: () => Promise<void>;
  onExitToStore: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function AdminDashboard({
  settings,
  onRefreshStorefront,
  onExitToStore,
  onNotify,
}: AdminDashboardProps) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authMode, setAuthMode] = useState<'google' | 'email' | 'password'>('google');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  // Server-verified Admin Access Password session (kept strictly in React memory)
  const [passcodeToken, setPasscodeToken] = useState<string | null>(null);
  const [passcodeStatus, setPasscodeStatus] = useState<PasscodeStatus | null>(null);
  const [passcodeReady, setPasscodeReady] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeConfirm, setPasscodeConfirm] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [passcodeError, setPasscodeError] = useState('');
  const [passcodeBusy, setPasscodeBusy] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [moreOpen, setMoreOpen] = useState(false);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [feedbackList, setFeedbackList] = useState<CustomerFeedback[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [focusOrderId, setFocusOrderId] = useState<string | null>(null);
  const [showInactivityWarning, setShowInactivityWarning] = useState(false);

  const inactivityTimerRef = useRef<number | null>(null);
  const warningTimerRef = useRef<number | null>(null);

  const isAuthorized = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );

  const refreshPasscodeStatus = useCallback(async (tokenOverride?: string | null) => {
    try {
      const status = await fetchAdminPasscodeStatus(
        tokenOverride !== undefined ? tokenOverride : passcodeToken
      );
      setPasscodeStatus(status);
      if (tokenOverride !== undefined && !status.unlocked && tokenOverride) {
        setPasscodeToken(null);
      }
    } catch {
      setPasscodeStatus({ configured: false, source: 'none', unlocked: false });
    } finally {
      setPasscodeReady(true);
    }
  }, [passcodeToken]);

  useEffect(() => {
    refreshPasscodeStatus();
  }, [refreshPasscodeStatus]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadAdminData = useCallback(async () => {
    if (!isAuthorized) return;
    setLoadingData(true);
    try {
      const [ordList, prodList, promoList, fbList] = await Promise.all([
        fetchAllOrdersAdmin(),
        fetchAllProductsAdmin(),
        fetchAllPromotionsAdmin(),
        fetchAllFeedbackAdmin(),
      ]);
      setOrders(ordList);
      setProducts(prodList);
      setPromotions(promoList);
      setFeedbackList(fbList);
    } catch (err) {
      console.error('Admin data load failed:', err);
      onNotify('Could not load dashboard data. Verify admin permissions.', 'error');
    } finally {
      setLoadingData(false);
    }
  }, [isAuthorized, onNotify]);

  useEffect(() => {
    if (isAuthorized) {
      loadAdminData();
    }
  }, [isAuthorized, loadAdminData]);

  useEffect(() => {
    if (!isAuthorized) return;
    const timeoutMs = Math.max(1, settings.inactivityMinutes || 15) * 60_000;
    const warningMs = Math.max(10_000, timeoutMs - 60_000);

    const resetTimers = () => {
      setShowInactivityWarning(false);
      if (inactivityTimerRef.current) window.clearTimeout(inactivityTimerRef.current);
      if (warningTimerRef.current) window.clearTimeout(warningTimerRef.current);

      warningTimerRef.current = window.setTimeout(() => {
        setShowInactivityWarning(true);
      }, warningMs);

      inactivityTimerRef.current = window.setTimeout(async () => {
        setPasscodeToken(null);
        await signOut(auth);
        onNotify('Signed out automatically after inactivity.');
      }, timeoutMs);
    };

    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, resetTimers, { passive: true }));
    resetTimers();

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, resetTimers));
      if (inactivityTimerRef.current) window.clearTimeout(inactivityTimerRef.current);
      if (warningTimerRef.current) window.clearTimeout(warningTimerRef.current);
    };
  }, [isAuthorized, settings.inactivityMinutes, onNotify]);

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error(err);
      setAuthError('Google sign-in was cancelled or blocked. Please try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEmailSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch {
      setAuthError(
        'Email/password login failed. Ensure your account exists and Email/Password is enabled in Firebase Console, or use Google Sign-In.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    setAuthError('');
    setResetSent(false);
    if (!email.trim()) {
      setAuthError('Enter your admin email address first.');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setResetSent(true);
    } catch {
      setAuthError('Could not send reset email. Confirm Email/Password auth is enabled in Firebase Console.');
    }
  };

  const handleSignOut = async () => {
    setMoreOpen(false);
    setPasscodeToken(null);
    setPasscodeInput('');
    await signOut(auth);
    onNotify('Signed out of Admin Panel.');
  };

  const handlePasscodeUnlock = async (e: FormEvent) => {
    e.preventDefault();
    setPasscodeError('');
    setPasscodeBusy(true);
    try {
      const res = await verifyAdminPasscode(passcodeInput);
      setPasscodeToken(res.token);
      setPasscodeStatus({ configured: true, source: res.source, unlocked: true });
      setPasscodeInput('');
      setAuthMode('google');
      onNotify('Admin access password verified.');
    } catch (err) {
      setPasscodeError(err instanceof Error ? err.message : 'Incorrect admin access password.');
    } finally {
      setPasscodeBusy(false);
    }
  };

  const handlePasscodeSetup = async (e: FormEvent) => {
    e.preventDefault();
    setPasscodeError('');
    if (passcodeInput.length < 8) {
      setPasscodeError('Choose a password with at least 8 characters.');
      return;
    }
    if (passcodeInput !== passcodeConfirm) {
      setPasscodeError('Passwords do not match.');
      return;
    }
    setPasscodeBusy(true);
    try {
      const res = await setupAdminPasscode(passcodeInput);
      setPasscodeToken(res.token);
      setPasscodeStatus({ configured: true, source: res.source, unlocked: true });
      setPasscodeInput('');
      setPasscodeConfirm('');
      onNotify('Admin access password saved and unlocked.');
    } catch (err) {
      setPasscodeError(err instanceof Error ? err.message : 'Could not save admin access password.');
    } finally {
      setPasscodeBusy(false);
    }
  };

  const handleSeedCatalog = async () => {
    setSeeding(true);
    try {
      const res = await seedInitialCatalogAdmin();
      await Promise.all([loadAdminData(), onRefreshStorefront()]);
      onNotify(
        `Loaded ${res.seededProducts} Ceylon gem & jewelry pieces, ${res.seededPromos} campaigns, and store settings.`
      );
    } catch (err) {
      console.error(err);
      onNotify('Failed to load starter vault.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleFullRefresh = async () => {
    await Promise.all([loadAdminData(), onRefreshStorefront()]);
  };

  const stats = useMemo(() => {
    const approvedOrders = orders.filter((o) => o.paymentStatus === 'payment_approved');
    const totalRevenue = approvedOrders.reduce((s, o) => s + o.totalLkr, 0);
    const awaitingVerification = orders.filter(
      (o) =>
        o.paymentStatus === 'verification_pending' || o.paymentStatus === 'receipt_uploaded'
    );
    const pendingOrders = orders.filter(
      (o) => o.orderStatus !== 'delivered' && o.orderStatus !== 'cancelled'
    );

    const dayBuckets = new Map<string, number>();
    for (const o of orders) {
      const dLabel = formatShortDate(o.createdAt);
      if (dLabel === '—') continue;
      dayBuckets.set(dLabel, (dayBuckets.get(dLabel) || 0) + o.totalLkr);
    }
    const chartData = Array.from(dayBuckets.entries())
      .map(([date, revenue]) => ({ date, revenue }))
      .slice(0, 7)
      .reverse();

    return {
      totalRevenue,
      totalOrders: orders.length,
      pendingOrders: pendingOrders.length,
      awaitingVerificationCount: awaitingVerification.length,
      awaitingVerificationList: awaitingVerification.slice(0, 5),
      chartData,
    };
  }, [orders]);

  const switchTab = (next: AdminTab) => {
    setFocusOrderId(null);
    setTab(next);
    setMoreOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!authReady || !passcodeReady) {
    return (
      <div className="min-h-screen bg-[#F6F6F5] flex items-center justify-center text-sm text-[#555963]">
        Checking admin session…
      </div>
    );
  }

  // If an Admin Access Password is configured, require unlocking it first on this device/session
  if (passcodeStatus?.configured && !passcodeStatus.unlocked) {
    return (
      <div className="min-h-screen bg-[#F6F6F5] flex flex-col items-center justify-center px-4 py-10">
        <div className="w-full max-w-md bg-white border border-[#E4E1DA] p-6 sm:p-8 space-y-6">
          <div>
            {settings.logoUrl && isSafeMediaUrl(settings.logoUrl) && (
              <img
                src={settings.logoUrl}
                alt={`${settings.storeName} logo`}
                className="h-10 w-auto max-w-[160px] object-contain mb-3"
              />
            )}
            <p className="text-xs text-[#555963] mb-1 inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-sapphire" />
              Admin Password Required
            </p>
            <h1 className="font-display text-3xl text-[#14181F]">{settings.storeName}</h1>
            <p className="text-xs text-[#555963] mt-2 leading-relaxed">
              Enter your admin access password to unlock the management portal.
            </p>
          </div>

          <form onSubmit={handlePasscodeUnlock} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#14181F] mb-1">
                Admin Access Password
              </label>
              <div className="relative">
                <input
                  required
                  autoFocus
                  type={showPasscode ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full min-h-[46px] pl-3 pr-11 text-sm bg-canvas border border-[#E4E1DA]"
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode((v) => !v)}
                  aria-label={showPasscode ? 'Hide password' : 'Show password'}
                  className="absolute right-0 top-0 bottom-0 w-11 flex items-center justify-center text-[#555963] hover:text-[#14181F] cursor-pointer"
                >
                  {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {passcodeError && <p className="text-xs text-[#991B1B]">{passcodeError}</p>}

            <button
              type="submit"
              disabled={passcodeBusy}
              className="w-full min-h-[48px] text-sm font-semibold bg-sapphire text-white hover:bg-sapphire-hover disabled:opacity-50 cursor-pointer"
            >
              {passcodeBusy ? 'Verifying…' : 'Unlock Admin Panel'}
            </button>
          </form>

          <div className="pt-4 border-t border-[#E4E1DA] flex items-center justify-between text-xs text-[#555963]">
            <button
              type="button"
              onClick={onExitToStore}
              className="inline-flex items-center gap-1 min-h-[40px] hover:text-[#14181F] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Storefront
            </button>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-sapphire" />
              Server-verified
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F6F6F5] flex flex-col items-center justify-center px-4 py-10">
        <div className="w-full max-w-md bg-white border border-[#E4E1DA] p-6 sm:p-8 space-y-6">
          <div>
            {settings.logoUrl && isSafeMediaUrl(settings.logoUrl) && (
              <img
                src={settings.logoUrl}
                alt={`${settings.storeName} logo`}
                className="h-10 w-auto max-w-[160px] object-contain mb-3"
              />
            )}
            <p className="text-xs text-[#555963] mb-1">Mobile &amp; Desktop Admin Portal</p>
            <h1 className="font-display text-3xl text-[#14181F]">{settings.storeName}</h1>
            <p className="text-xs text-[#555963] mt-2 leading-relaxed">
              Manage your Ceylon gems &amp; jewelry vault, verify bank transfer slips, and handle insured dispatches from your phone or computer.
            </p>
          </div>

          {passcodeStatus?.unlocked && (
            <div className="flex items-center gap-2 text-xs text-[#14532D] bg-[#F2F6F3] border border-[#14532D]/20 px-3 py-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Access password verified. Complete sign-in below to open your dashboard.</span>
            </div>
          )}

          <div className="grid grid-cols-3 border border-[#E4E1DA] p-1 bg-canvas text-[11px] font-medium">
            <button
              type="button"
              onClick={() => {
                setAuthMode('google');
                setAuthError('');
                setPasscodeError('');
              }}
              className={`min-h-[40px] cursor-pointer transition-colors ${
                authMode === 'google' ? 'bg-white text-[#14181F] shadow-sm' : 'text-[#555963]'
              }`}
            >
              Google
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('email');
                setAuthError('');
                setPasscodeError('');
              }}
              className={`min-h-[40px] cursor-pointer transition-colors ${
                authMode === 'email' ? 'bg-white text-[#14181F] shadow-sm' : 'text-[#555963]'
              }`}
            >
              Email &amp; Pass
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('password');
                setAuthError('');
                setPasscodeError('');
              }}
              className={`min-h-[40px] cursor-pointer transition-colors ${
                authMode === 'password' ? 'bg-white text-[#14181F] shadow-sm' : 'text-[#555963]'
              }`}
            >
              Password
            </button>
          </div>

          {authMode === 'google' ? (
            <div className="space-y-4">
              <button
                type="button"
                disabled={authLoading}
                onClick={handleGoogleSignIn}
                className="w-full min-h-[48px] px-4 text-sm font-semibold bg-sapphire text-white hover:bg-sapphire-hover disabled:opacity-50 transition-colors cursor-pointer"
              >
                {authLoading ? 'Signing in…' : 'Continue with Google'}
              </button>
              <p className="text-[11px] text-[#555963] text-center break-all">
                Authorized owner: <span className="font-mono">{ADMIN_EMAIL}</span>
              </p>
            </div>
          ) : authMode === 'email' ? (
            <form onSubmit={handleEmailSignIn} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#14181F] mb-1">Admin Email</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#14181F] mb-1">Password</label>
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
                />
              </div>
              <button
                type="submit"
                disabled={authLoading}
                className="w-full min-h-[48px] text-sm font-semibold bg-sapphire text-white hover:bg-sapphire-hover disabled:opacity-50 cursor-pointer"
              >
                {authLoading ? 'Signing in…' : 'Sign In'}
              </button>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={handlePasswordReset}
                  className="text-sapphire hover:underline min-h-[40px] cursor-pointer"
                >
                  Reset password
                </button>
                <span className="text-[11px] text-[#555963]">Requires Email/Password enabled</span>
              </div>
              {resetSent && (
                <p className="text-xs text-[#14532D]">Password reset link sent to your email.</p>
              )}
            </form>
          ) : passcodeStatus?.unlocked ? (
            <div className="space-y-4 text-center py-2">
              <div className="inline-flex items-center justify-center w-10 h-10 bg-[#F2F6F3] text-[#14532D] border border-[#14532D]/20 mx-auto">
                <KeyRound className="w-5 h-5" />
              </div>
              <p className="text-xs text-[#555963] leading-relaxed">
                Admin access password is active and verified for this session. Use Google or Email &amp; Pass to sign in to your store database.
              </p>
              <button
                type="button"
                onClick={() => setAuthMode('google')}
                className="w-full min-h-[44px] text-xs font-semibold bg-sapphire text-white hover:bg-sapphire-hover cursor-pointer"
              >
                Continue to Google Sign-In
              </button>
            </div>
          ) : (
            <form onSubmit={handlePasscodeSetup} className="space-y-4">
              <p className="text-xs text-[#555963] leading-relaxed">
                First-time setup: choose an Admin Access Password (at least 8 characters) to lock this portal. It will be hashed and verified on the server.
              </p>
              <div>
                <label className="block text-xs font-medium text-[#14181F] mb-1">
                  New Admin Password
                </label>
                <div className="relative">
                  <input
                    required
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    type={showPasscode ? 'text' : 'password'}
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    placeholder="Enter your chosen password"
                    className="w-full min-h-[44px] pl-3 pr-10 text-sm bg-canvas border border-[#E4E1DA]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((v) => !v)}
                    aria-label={showPasscode ? 'Hide password' : 'Show password'}
                    className="absolute right-0 top-0 bottom-0 w-10 flex items-center justify-center text-[#555963] hover:text-[#14181F] cursor-pointer"
                  >
                    {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#14181F] mb-1">
                  Confirm Password
                </label>
                <input
                  required
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  type={showPasscode ? 'text' : 'password'}
                  value={passcodeConfirm}
                  onChange={(e) => setPasscodeConfirm(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
                />
              </div>
              {passcodeError && <p className="text-xs text-[#991B1B]">{passcodeError}</p>}
              <button
                type="submit"
                disabled={passcodeBusy}
                className="w-full min-h-[48px] text-sm font-semibold bg-sapphire text-white hover:bg-sapphire-hover disabled:opacity-50 cursor-pointer"
              >
                {passcodeBusy ? 'Saving…' : 'Save & Unlock Admin Password'}
              </button>
            </form>
          )}

          {authError && <p className="text-xs text-[#991B1B]">{authError}</p>}

          <div className="pt-4 border-t border-[#E4E1DA] flex items-center justify-between text-xs text-[#555963]">
            <button
              type="button"
              onClick={onExitToStore}
              className="inline-flex items-center gap-1 min-h-[40px] hover:text-[#14181F] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Storefront
            </button>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-sapphire" />
              Auto-logout {settings.inactivityMinutes}m
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-[#F6F6F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E4E1DA] p-8 text-center space-y-5">
          <h1 className="font-display text-2xl text-[#14181F]">Access Restricted</h1>
          <p className="text-sm text-[#555963]">
            Signed in as <span className="font-mono text-[#14181F] break-all">{user.email}</span>, which is not authorized for administration.
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleSignOut}
              className="min-h-[44px] px-5 text-xs font-semibold bg-[#14181F] text-white cursor-pointer"
            >
              Sign Out
            </button>
            <button
              type="button"
              onClick={onExitToStore}
              className="min-h-[44px] px-5 text-xs font-medium border border-[#E4E1DA] text-[#14181F] cursor-pointer"
            >
              Go to Store
            </button>
          </div>
        </div>
      </div>
    );
  }

  const pendingFeedbackCount = feedbackList.filter((f) => f.status === 'pending').length;

  const desktopNav: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'orders', label: `Orders (${orders.length})`, icon: ShoppingCart },
    { id: 'products', label: `Pieces (${products.length})`, icon: Gem },
    { id: 'promotions', label: 'Media & Ads', icon: Megaphone },
    { id: 'customers', label: 'Buyers', icon: Users },
    {
      id: 'feedback',
      label: pendingFeedbackCount > 0 ? `Reviews (${pendingFeedbackCount})` : 'Reviews',
      icon: MessageSquare,
    },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#F6F6F5] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 bg-white border-r border-[#E4E1DA] flex-col shrink-0">
        <div className="px-6 h-16 border-b border-[#E4E1DA] flex items-center gap-2.5 min-w-0">
          {settings.logoUrl && isSafeMediaUrl(settings.logoUrl) && (
            <img
              src={settings.logoUrl}
              alt={`${settings.storeName} logo`}
              className="h-7 w-auto max-w-[80px] object-contain shrink-0"
            />
          )}
          <span className="font-display text-lg text-[#14181F] truncate">{settings.storeName}</span>
        </div>

        <nav className="p-4 flex flex-col gap-1">
          {desktopNav.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-sapphire text-white font-semibold'
                    : 'text-[#555963] hover:bg-canvas hover:text-[#14181F]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto p-4 border-t border-[#E4E1DA] space-y-3 text-xs">
          <div className="truncate text-[#555963] font-mono">{user.email}</div>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onExitToStore}
              className="text-[#555963] hover:text-[#14181F] cursor-pointer"
            >
              View Store
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1 text-[#991B1B] hover:underline cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 pb-20 lg:pb-8">
        {showInactivityWarning && (
          <div className="bg-gold-accent text-white text-xs px-4 py-2 text-center">
            Auto-logout in 60 seconds due to inactivity. Tap anywhere to stay signed in.
          </div>
        )}

        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E4E1DA] px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="text-sm text-[#555963] truncate">
            Admin <span aria-hidden="true">/</span>{' '}
            <span className="font-semibold text-[#14181F] capitalize">{tab}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleFullRefresh}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 text-xs font-medium border border-[#E4E1DA] bg-white hover:border-[#14181F] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={onExitToStore}
              className="hidden sm:inline-flex items-center min-h-[40px] px-3 text-xs font-semibold text-sapphire hover:underline cursor-pointer"
            >
              Live Store
            </button>
          </div>
        </header>

        <div className="p-4 sm:p-6 max-w-7xl mx-auto">
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#E4E1DA] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl text-[#14181F]">
                    {products.length === 0 ? 'Load Gems & Jewelry Vault' : 'Refresh Starter Vault'}
                  </h2>
                  <p className="text-xs text-[#555963] mt-1">
                    Populates the 5 certified Ceylon sapphires, rubies, gold earrings, 2 campaigns, and insured district delivery fees.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={seeding}
                  onClick={handleSeedCatalog}
                  className="min-h-[44px] px-5 text-xs font-semibold bg-sapphire text-white hover:bg-sapphire-hover disabled:opacity-50 whitespace-nowrap cursor-pointer"
                >
                  {seeding ? 'Loading Vault…' : 'Sync Starter Vault'}
                </button>
              </div>

              {pendingFeedbackCount > 0 && (
                <button
                  type="button"
                  onClick={() => switchTab('feedback')}
                  className="w-full text-left bg-[#FBF6EB] border border-gold-accent/30 px-4 py-3.5 flex items-center justify-between gap-3 hover:border-gold-accent cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 text-xs text-[#14181F]">
                    <MessageSquare className="w-4 h-4 text-gold-accent shrink-0" />
                    <span>
                      <strong className="font-semibold">
                        {pendingFeedbackCount} customer review{pendingFeedbackCount === 1 ? '' : 's'}
                      </strong>{' '}
                      awaiting your approval before going live.
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-sapphire whitespace-nowrap shrink-0">
                    Review now
                  </span>
                </button>
              )}

              {/* KPI Grid (2x2 on mobile, 4-col on desktop) */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-white border border-[#E4E1DA] p-4 sm:p-5">
                  <p className="text-[11px] sm:text-xs text-[#555963]">Verified Revenue</p>
                  <p className="font-mono text-lg sm:text-2xl font-medium text-[#14181F] tabular-nums mt-1.5 break-words">
                    {formatLkr(stats.totalRevenue)}
                  </p>
                </div>
                <div className="bg-white border border-[#E4E1DA] p-4 sm:p-5">
                  <p className="text-[11px] sm:text-xs text-[#555963]">Total Orders</p>
                  <p className="font-mono text-lg sm:text-2xl font-medium text-[#14181F] tabular-nums mt-1.5">
                    {stats.totalOrders}
                  </p>
                </div>
                <div className="bg-white border border-[#E4E1DA] p-4 sm:p-5">
                  <p className="text-[11px] sm:text-xs text-[#555963]">Active Orders</p>
                  <p className="font-mono text-lg sm:text-2xl font-medium text-[#14181F] tabular-nums mt-1.5">
                    {stats.pendingOrders}
                  </p>
                </div>
                <div className="bg-white border border-[#E4E1DA] p-4 sm:p-5">
                  <p className="text-[11px] sm:text-xs text-[#555963]">Slips to Verify</p>
                  <p className="font-mono text-lg sm:text-2xl font-medium text-gold-accent tabular-nums mt-1.5">
                    {stats.awaitingVerificationCount}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 bg-white border border-[#E4E1DA] p-5 sm:p-6">
                  <h2 className="font-display text-lg text-[#14181F] mb-4">Order Volume (LKR)</h2>
                  {stats.chartData.length === 0 ? (
                    <div className="h-52 flex items-center justify-center text-xs text-[#555963]">
                      Daily order volume chart populates automatically as orders arrive.
                    </div>
                  ) : (
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={stats.chartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#EFECE6" />
                          <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#555963' }} />
                          <YAxis tick={{ fontSize: 11, fill: '#555963' }} />
                          <Tooltip
                            formatter={(val) => formatLkr(Number(val ?? 0))}
                            contentStyle={{ fontSize: '12px', borderColor: '#E4E1DA' }}
                          />
                          <Bar
                            dataKey="revenue"
                            fill={settings.themePrimaryColor || '#1E3A5F'}
                            radius={[2, 2, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 bg-white border border-[#E4E1DA] p-5 sm:p-6">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="font-display text-lg text-[#14181F]">Receipts to Verify</h2>
                    <button
                      type="button"
                      onClick={() => switchTab('orders')}
                      className="text-xs font-semibold text-sapphire hover:underline cursor-pointer"
                    >
                      View all
                    </button>
                  </div>

                  {stats.awaitingVerificationList.length === 0 ? (
                    <p className="text-xs text-[#555963] py-8 text-center">
                      No pending bank transfer receipts to review right now.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#EFECE6]">
                      {stats.awaitingVerificationList.map((ord) => (
                        <button
                          key={ord.id}
                          type="button"
                          onClick={() => {
                            setFocusOrderId(ord.id);
                            setTab('orders');
                          }}
                          className="w-full text-left py-3 min-h-[56px] hover:bg-canvas flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-mono font-medium text-[#14181F]">
                              {ord.orderNumber}
                            </p>
                            <p className="text-xs text-[#555963] truncate">
                              {ord.customerName} · {PAYMENT_STATUS_LABELS[ord.paymentStatus]}
                            </p>
                          </div>
                          <span className="text-xs font-mono tabular-nums font-medium text-[#14181F] shrink-0">
                            {formatLkr(ord.totalLkr)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <OrdersTab
              orders={orders}
              settings={settings}
              onRefresh={handleFullRefresh}
              onNotify={onNotify}
              initialOrderId={focusOrderId}
            />
          )}

          {tab === 'products' && (
            <ProductsTab products={products} onRefresh={handleFullRefresh} onNotify={onNotify} />
          )}

          {tab === 'promotions' && (
            <MediaAdStudioTab
              settings={settings}
              products={products}
              promotions={promotions}
              onRefresh={handleFullRefresh}
              onNotify={onNotify}
              onGoSettings={() => setTab('settings')}
            />
          )}

          {tab === 'customers' && <CustomersTab orders={orders} />}

          {tab === 'feedback' && (
            <FeedbackTab
              feedback={feedbackList}
              onRefresh={handleFullRefresh}
              onNotify={onNotify}
            />
          )}

          {tab === 'settings' && (
            <div className="space-y-6">
              <AdminAccessPasswordCard
                status={passcodeStatus}
                onUpdated={async (newToken) => {
                  setPasscodeToken(newToken);
                  await refreshPasscodeStatus(newToken);
                }}
                onNotify={onNotify}
              />
              <SettingsTab settings={settings} onRefresh={handleFullRefresh} onNotify={onNotify} />
            </div>
          )}
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation Bar for Admins (< lg) */}
      <nav
        aria-label="Admin mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E4E1DA] pb-safe"
      >
        <div className="grid grid-cols-5 h-15">
          <button
            type="button"
            onClick={() => switchTab('overview')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] cursor-pointer ${
              tab === 'overview' ? 'text-sapphire font-semibold' : 'text-[#555963]'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span className="text-[10px]">Home</span>
          </button>
          <button
            type="button"
            onClick={() => switchTab('orders')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] cursor-pointer ${
              tab === 'orders' ? 'text-sapphire font-semibold' : 'text-[#555963]'
            }`}
          >
            <ShoppingCart className="w-4 h-4" />
            <span className="text-[10px]">
              {stats.awaitingVerificationCount > 0 ? `Orders (${stats.awaitingVerificationCount})` : 'Orders'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => switchTab('products')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] cursor-pointer ${
              tab === 'products' ? 'text-sapphire font-semibold' : 'text-[#555963]'
            }`}
          >
            <Gem className="w-4 h-4" />
            <span className="text-[10px]">Pieces</span>
          </button>
          <button
            type="button"
            onClick={() => switchTab('promotions')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] cursor-pointer ${
              tab === 'promotions' ? 'text-sapphire font-semibold' : 'text-[#555963]'
            }`}
          >
            <Megaphone className="w-4 h-4" />
            <span className="text-[10px]">Ads</span>
          </button>
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] cursor-pointer ${
              tab === 'customers' || tab === 'feedback' || tab === 'settings'
                ? 'text-sapphire font-semibold'
                : 'text-[#555963]'
            }`}
          >
            <MoreHorizontal className="w-4 h-4" />
            <span className="text-[10px]">More</span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Action Sheet */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/50 flex items-end"
          onClick={() => setMoreOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full bg-white rounded-t-2xl p-5 pb-safe space-y-1 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E1DA]">
              <p className="text-sm font-semibold text-[#14181F]">More Options</p>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => switchTab('customers')}
              className="w-full text-left flex items-center gap-3 min-h-[48px] px-2 text-sm text-[#14181F] border-b border-[#EFECE6] cursor-pointer"
            >
              <Users className="w-4 h-4 text-sapphire" />
              Buyers Directory
            </button>
            <button
              type="button"
              onClick={() => switchTab('feedback')}
              className="w-full text-left flex items-center justify-between gap-3 min-h-[48px] px-2 text-sm text-[#14181F] border-b border-[#EFECE6] cursor-pointer"
            >
              <span className="inline-flex items-center gap-3">
                <MessageSquare className="w-4 h-4 text-sapphire" />
                Customer Reviews
              </span>
              {pendingFeedbackCount > 0 && (
                <span className="text-xs font-semibold text-gold-accent tabular-nums">
                  {pendingFeedbackCount} pending
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => switchTab('settings')}
              className="w-full text-left flex items-center gap-3 min-h-[48px] px-2 text-sm text-[#14181F] border-b border-[#EFECE6] cursor-pointer"
            >
              <Settings className="w-4 h-4 text-sapphire" />
              Bank &amp; Delivery Settings
            </button>
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                onExitToStore();
              }}
              className="w-full text-left flex items-center gap-3 min-h-[48px] px-2 text-sm text-[#14181F] border-b border-[#EFECE6] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-sapphire" />
              Open Customer Storefront
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full text-left flex items-center gap-3 min-h-[48px] px-2 text-sm font-semibold text-[#991B1B] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out ({user.email})
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
