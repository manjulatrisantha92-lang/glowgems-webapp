import { FormEvent, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, Lock } from 'lucide-react';
import { auth } from '../../lib/firebase';
import {
  PasscodeStatus,
  changeAdminPasscode,
  setupAdminPasscode,
} from '../../services/passcodeService';

interface AdminAccessPasswordCardProps {
  status: PasscodeStatus | null;
  onUpdated: (newToken: string) => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function AdminAccessPasswordCard({
  status,
  onUpdated,
  onNotify,
}: AdminAccessPasswordCardProps) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const isEnvManaged = status?.source === 'env';
  const isClaimed = status?.source === 'claimed';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSaving(true);
    try {
      if (!isClaimed) {
        const res = await setupAdminPasscode(newPassword);
        await onUpdated(res.token);
        onNotify('Admin access password set and active.');
      } else {
        const idToken = await auth.currentUser?.getIdToken();
        if (!idToken) {
          throw new Error('Please sign in again to change the admin password.');
        }
        const res = await changeAdminPasscode({
          bearerToken: idToken,
          newPassword,
        });
        await onUpdated(res.token);
        onNotify('Admin access password updated. Active sessions were refreshed.');
      }
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save admin access password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl bg-white border border-[#E4E1DA] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-lg text-[#14181F] inline-flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-sapphire" />
            Admin Access Password
          </h3>
          <p className="text-xs text-[#555963] mt-0.5">
            Requires an extra server-verified password before anyone can access the Admin Panel, in addition to your verified administrator sign-in.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 border ${
            status?.configured
              ? 'border-[#14532D]/30 bg-[#F2F6F3] text-[#14532D]'
              : 'border-[#E4E1DA] bg-canvas text-[#555963]'
          }`}
        >
          {status?.configured ? (
            <>
              <CheckCircle2 className="w-3 h-3" />
              {isEnvManaged ? 'Managed by Secret' : 'Active'}
            </>
          ) : (
            <>
              <Lock className="w-3 h-3" />
              Not set yet
            </>
          )}
        </span>
      </div>

      {isEnvManaged ? (
        <p className="text-xs text-[#555963] bg-canvas border border-[#E4E1DA] p-3 leading-relaxed">
          Your admin access password is currently controlled by the server{' '}
          <span className="font-mono text-[#14181F]">ADMIN_ACCESS_PASSWORD</span> secret. To change it, update that secret in Settings &rarr; Secrets.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#14181F] mb-1">
                {isClaimed ? 'New Admin Password' : 'Set Admin Password'}
              </label>
              <div className="relative">
                <input
                  required
                  type={showPasswords ? 'text' : 'password'}
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full min-h-[44px] pl-3 pr-10 text-sm bg-canvas border border-[#E4E1DA]"
                />
                <button
                  type="button"
                  onClick={() => setShowPasswords((v) => !v)}
                  aria-label={showPasswords ? 'Hide password' : 'Show password'}
                  className="absolute right-0 top-0 bottom-0 w-10 flex items-center justify-center text-[#555963] hover:text-[#14181F] cursor-pointer"
                >
                  {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#14181F] mb-1">
                Confirm Password
              </label>
              <input
                required
                type={showPasswords ? 'text' : 'password'}
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
              />
            </div>
          </div>

          {error && <p className="text-xs text-[#991B1B]">{error}</p>}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 text-xs font-semibold bg-[#14181F] text-white hover:bg-sapphire disabled:opacity-50 cursor-pointer"
            >
              {saving
                ? 'Saving…'
                : isClaimed
                ? 'Update Access Password'
                : 'Enable Access Password'}
            </button>
            <span className="text-[11px] text-[#555963]">
              Stored hashed on the server — never exposed to browsers.
            </span>
          </div>
        </form>
      )}
    </div>
  );
}
