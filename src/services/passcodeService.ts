export type PasscodeSource = 'env' | 'claimed' | 'none';

export interface PasscodeStatus {
  configured: boolean;
  source: PasscodeSource;
  unlocked: boolean;
}

export interface PasscodeAuthResult {
  token: string;
  expiresInMs: number;
  source: 'env' | 'claimed';
}

export async function fetchAdminPasscodeStatus(token?: string | null): Promise<PasscodeStatus> {
  const res = await fetch('/api/admin-passcode/status', {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!res.ok) {
    throw new Error('Could not check admin password status.');
  }
  return (await res.json()) as PasscodeStatus;
}

export async function setupAdminPasscode(password: string): Promise<PasscodeAuthResult> {
  const res = await fetch('/api/admin-passcode/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<PasscodeAuthResult> & {
    error?: string;
  };
  if (!res.ok || !data.token) {
    throw new Error(data.error || 'Could not save admin access password.');
  }
  return data as PasscodeAuthResult;
}

export async function verifyAdminPasscode(password: string): Promise<PasscodeAuthResult> {
  const res = await fetch('/api/admin-passcode/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<PasscodeAuthResult> & {
    error?: string;
  };
  if (!res.ok || !data.token) {
    throw new Error(data.error || 'Incorrect admin access password.');
  }
  return data as PasscodeAuthResult;
}

export async function changeAdminPasscode(params: {
  bearerToken: string;
  currentPassword?: string;
  newPassword: string;
}): Promise<PasscodeAuthResult> {
  const res = await fetch('/api/admin-passcode/change', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.bearerToken}`,
    },
    body: JSON.stringify({
      currentPassword: params.currentPassword,
      newPassword: params.newPassword,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<PasscodeAuthResult> & {
    error?: string;
  };
  if (!res.ok || !data.token) {
    throw new Error(data.error || 'Could not update admin access password.');
  }
  return data as PasscodeAuthResult;
}
