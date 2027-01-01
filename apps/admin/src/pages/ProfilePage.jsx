import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  User, Mail, Lock, Shield, CheckCircle2, AlertCircle,
  Eye, EyeOff, Save, KeyRound, CalendarDays, Crown,
  Smartphone, Laptop, Tablet, LogOut, Clock, Wifi, ShieldCheck,
  Trash2, Copy, Check, AlertTriangle, X
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

/* ─── Tiny helpers ──────────────────────────────────────────── */
function Alert({ type, message }) {
  if (!message) return null;
  const isError = type === 'error';
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${
        isError
          ? 'border-theme-danger-border bg-theme-danger-bg text-theme-danger-text'
          : 'border-theme-success-border bg-theme-success-bg text-theme-success-text'
      }`}
    >
      {isError ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
      {message}
    </motion.div>
  );
}

function PasswordInput({ id, label, value, onChange, placeholder }) {
  const [show, setShow] = useState(false);
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-semibold text-theme-text-secondary uppercase tracking-wider">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-4 py-2.5 pr-11 text-sm text-theme-text-primary outline-none ring-theme-primary/30 transition placeholder:text-theme-text-muted focus:border-theme-primary focus:ring-2"
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-theme-text-muted transition hover:text-theme-text-secondary"
          aria-label={show ? 'Hide password' : 'Show password'}
        >
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
    </div>
  );
}

/* ─── Main component ─────────────────────────────────────────── */
export default function ProfilePage() {
  const { user, updateUser } = useAuth();

  /* profile form */
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState(null);

  /* password form */
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState(null);

  /* 2FA State */
  const [twoFactorStatus, setTwoFactorStatus] = useState(
    user?.twoFactorEnabled ? 'enabled' : (user?.twoFactorStatus || 'not_configured')
  );
  const [twoFactorLoading, setTwoFactorLoading] = useState(true);
  const [twoFactorBusy, setTwoFactorBusy] = useState(false);
  const [twoFactorSetup, setTwoFactorSetup] = useState(null);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [twoFactorMsg, setTwoFactorMsg] = useState(null);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState(null);
  const [copiedRecovery, setCopiedRecovery] = useState(false);

  /* Modal state */
  const [modalType, setModalType] = useState(null); // 'disable' | 'remove' | 'enable' | null
  const [modalPassword, setModalPassword] = useState('');
  const [modalCode, setModalCode] = useState('');
  const [modalBusy, setModalBusy] = useState(false);
  const [modalError, setModalError] = useState('');

  /* Current browser session metadata (no backend multi-session list endpoint) */
  const [revokingSessions, setRevokingSessions] = useState(false);
  const [sessions] = useState([
    {
      id: 'sess-curr',
      device: typeof navigator !== 'undefined' && /mobile/i.test(navigator.userAgent) ? 'Current Mobile Browser' : 'Current Desktop Browser',
      location: 'Signed in on this device',
      ip: 'Managed via token',
      lastActive: 'Active now',
      isCurrent: true,
      icon: Laptop,
    },
  ]);

  /* derived */
  const initials = (user?.name || 'Admin')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

  const memberSince = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-IN', { year: 'numeric', month: 'long' })
    : '—';

  /* save profile */
  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileMsg(null);
    if (!name.trim() || !email.trim()) {
      return setProfileMsg({ type: 'error', text: 'Name and email cannot be empty.' });
    }
    try {
      setProfileSaving(true);
      const { data } = await api.put('/auth/profile', { name: name.trim(), email: email.trim() });
      updateUser(data.user);
      setProfileMsg({ type: 'success', text: 'Profile updated successfully!' });
      toast.success('Profile details saved');
    } catch (err) {
      setProfileMsg({ type: 'error', text: err.message });
      toast.error(err.message || 'Failed to update profile');
    } finally {
      setProfileSaving(false);
    }
  };

  /* change password */
  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwMsg(null);
    if (!currentPw || !newPw || !confirmPw) {
      return setPwMsg({ type: 'error', text: 'All password fields are required.' });
    }
    if (newPw !== confirmPw) {
      return setPwMsg({ type: 'error', text: 'New passwords do not match.' });
    }
    if (newPw.length < 8) {
      return setPwMsg({ type: 'error', text: 'New password must be at least 8 characters.' });
    }
    try {
      setPwSaving(true);
      await api.put('/auth/password', { currentPassword: currentPw, newPassword: newPw });
      setPwMsg({ type: 'success', text: 'Password changed successfully!' });
      toast.success('Password changed successfully');
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
    } catch (err) {
      setPwMsg({ type: 'error', text: err.message });
      toast.error(err.message || 'Failed to change password');
    } finally {
      setPwSaving(false);
    }
  };

  const fetch2FaStatus = async () => {
    try {
      setTwoFactorLoading(true);
      const { data } = await api.get('/auth/2fa/status');
      if (data && data.status) {
        setTwoFactorStatus(data.status);
        updateUser({
          ...user,
          twoFactorEnabled: data.enabled,
          twoFactorStatus: data.status,
        });
      }
    } catch (err) {
      console.error('[ProfilePage] Failed to fetch 2FA status:', err);
    } finally {
      setTwoFactorLoading(false);
    }
  };

  useEffect(() => {
    fetch2FaStatus();
  }, []);

  const startTwoFactorSetup = async () => {
    setTwoFactorBusy(true);
    setTwoFactorMsg(null);
    try {
      const { data } = await api.post('/auth/2fa/setup');
      setTwoFactorSetup(data);
    } catch (error) {
      const msg = error.response?.data?.error || error.message || 'Failed to start authenticator setup.';
      setTwoFactorMsg({ type: 'error', text: msg });
      toast.error(msg);
      fetch2FaStatus();
    } finally {
      setTwoFactorBusy(false);
    }
  };

  const verifyAndActivate2FA = async () => {
    if (twoFactorCode.length !== 6) return;
    setTwoFactorBusy(true);
    setTwoFactorMsg(null);
    try {
      const { data } = await api.post('/auth/2fa/verify-setup', { code: twoFactorCode });
      setTwoFactorSetup(null);
      setTwoFactorCode('');
      setTwoFactorStatus('enabled');
      updateUser({ ...user, twoFactorEnabled: true, twoFactorStatus: 'enabled' });
      if (data.recoveryCodes && data.recoveryCodes.length > 0) {
        setRecoveryCodes(data.recoveryCodes);
      }
      setTwoFactorMsg({
        type: 'success',
        text: 'Two-factor authentication is now active on your account.',
      });
      toast.success('Two-factor authentication enabled!');
    } catch (error) {
      const msg = error.response?.data?.error || error.message || 'Verification failed.';
      setTwoFactorMsg({ type: 'error', text: msg });
      toast.error(msg);
    } finally {
      setTwoFactorBusy(false);
    }
  };

  const copySecretToClipboard = (text) => {
    navigator.clipboard?.writeText(text);
    setCopiedSecret(true);
    setTimeout(() => setCopiedSecret(false), 2000);
    toast.success('Secret key copied to clipboard');
  };

  const copyRecoveryCodes = (codes) => {
    navigator.clipboard?.writeText(codes.join('\n'));
    setCopiedRecovery(true);
    setTimeout(() => setCopiedRecovery(false), 2000);
    toast.success('Recovery codes copied to clipboard');
  };

  const openActionModal = (type) => {
    setModalType(type);
    setModalPassword('');
    setModalCode('');
    setModalError('');
    setTwoFactorMsg(null);
  };

  const closeActionModal = () => {
    setModalType(null);
    setModalPassword('');
    setModalCode('');
    setModalError('');
    setModalBusy(false);
  };

  const handleModalSubmit = async (e) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    if (modalBusy) return;

    if (!modalPassword) {
      setModalError('Account password is required.');
      return;
    }

    if (modalType === 'disable' || modalType === 'enable' || modalType === 'remove') {
      if (!modalCode || modalCode.length !== 6) {
        setModalError('Please enter the 6-digit authenticator code.');
        return;
      }
    }

    setModalBusy(true);
    setModalError('');

    try {
      if (modalType === 'disable') {
        const { data } = await api.post('/auth/2fa/disable', {
          password: modalPassword,
          code: modalCode,
        });
        setTwoFactorStatus('disabled');
        updateUser({ ...user, twoFactorEnabled: false, twoFactorStatus: 'disabled' });
        toast.success(data.message || 'Two-factor authentication disabled.');
        closeActionModal();
      } else if (modalType === 'enable') {
        const { data } = await api.post('/auth/2fa/enable', {
          password: modalPassword,
          code: modalCode,
        });
        setTwoFactorStatus('enabled');
        updateUser({ ...user, twoFactorEnabled: true, twoFactorStatus: 'enabled' });
        toast.success(data.message || 'Two-factor authentication enabled.');
        closeActionModal();
      } else if (modalType === 'remove') {
        const { data } = await api.delete('/auth/2fa/authenticator', {
          data: {
            password: modalPassword,
            code: modalCode,
          },
        });
        setTwoFactorStatus('not_configured');
        updateUser({ ...user, twoFactorEnabled: false, twoFactorStatus: 'not_configured' });
        toast.success(data.message || 'Authenticator removed successfully.');
        closeActionModal();
      }
    } catch (error) {
      const msg = error.response?.data?.error || error.message || 'Operation failed. Please check your credentials.';
      setModalError(msg);
      toast.error(msg);
    } finally {
      setModalBusy(false);
    }
  };

  const handleRevokeOtherSessions = () => {
    setRevokingSessions(false);
    toast('Remote session revocation requires signing out and changing your password.');
  };

  /* password strength */
  const pwStrength = (() => {
    if (!newPw) return null;
    if (newPw.length < 6) return { label: 'Weak', color: 'bg-[var(--theme-danger)]', pct: '25%' };
    if (newPw.length < 10) return { label: 'Fair', color: 'bg-[var(--theme-warning)]', pct: '50%' };
    if (newPw.length < 14) return { label: 'Good', color: 'bg-theme-primary/70', pct: '75%' };
    return { label: 'Strong', color: 'bg-[var(--theme-success)]', pct: '100%' };
  })();

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 pb-12 sm:space-y-6 sm:pb-16">
      {/* ── Hero card ──────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-2xl border border-theme-border bg-theme-surface p-4 text-theme-text-primary shadow-soft sm:rounded-3xl sm:p-7"
      >
        {/* decorative background glow */}
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-theme-primary/15 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 -right-4 h-64 w-64 rounded-full bg-theme-secondary/10 blur-xl" />

        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
          {/* avatar */}
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-theme-primary font-display text-3xl font-bold text-theme-primary-foreground shadow-md ring-4 ring-theme-primary/20">
            {initials}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-theme-text-primary">{user?.name || 'Admin'}</h2>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-theme-primary-subtle px-3 py-1 text-xs font-semibold uppercase tracking-wider text-theme-primary-text border border-theme-primary-border">
                <Crown size={12} />
                {user?.role || 'owner'}
              </span>
            </div>
            <div className="mt-1 break-all text-sm text-theme-text-secondary">{user?.email}</div>
          </div>
        </div>

        {/* stat row */}
        <div className="relative mt-5 grid grid-cols-1 gap-2.5 sm:mt-6 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
          <div className="rounded-2xl bg-theme-surface-elevated px-4 py-3 border border-theme-border">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-theme-text-muted">
              <Shield size={11} /> Access Role
            </div>
            <div className="mt-1 text-sm font-semibold text-theme-text-primary capitalize">{user?.role || 'Owner'}</div>
          </div>
          <div className="rounded-2xl bg-theme-surface-elevated px-4 py-3 border border-theme-border">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-theme-text-muted">
              <CalendarDays size={11} /> Member Since
            </div>
            <div className="mt-1 text-sm font-semibold text-theme-text-primary">{memberSince}</div>
          </div>
          <div className="rounded-2xl bg-theme-surface-elevated px-4 py-3 border border-theme-border sm:col-span-2 lg:col-span-1">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-theme-text-muted">
              <CheckCircle2 size={11} /> Account Status
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-theme-success-text">
              <span className="h-2 w-2 rounded-full bg-[var(--theme-success)] animate-pulse" />
              Active & Verified
            </div>
          </div>
        </div>
      </motion.div>

      {/* ── Edit profile ─────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="rounded-2xl border border-theme-border bg-theme-surface p-4 shadow-soft sm:rounded-3xl sm:p-6 lg:p-7"
      >
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-theme-primary-subtle text-theme-primary-text">
            <User size={20} />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-theme-text-primary">Personal Information</h3>
            <p className="text-xs text-theme-text-secondary">Update your account name and contact email address</p>
          </div>
        </div>

        <form onSubmit={handleProfileSave} className="space-y-4">
          {profileMsg && <Alert type={profileMsg.type} message={profileMsg.text} />}

          <div className="grid gap-4 sm:grid-cols-2">
            {/* Name */}
            <div className="space-y-1.5">
              <label htmlFor="profile-name" className="block text-xs font-semibold text-theme-text-secondary uppercase tracking-wider">
                Full Name
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-theme-text-muted">
                  <User size={15} />
                </span>
                <input
                  id="profile-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg py-2.5 pl-9 pr-4 text-sm text-theme-text-primary outline-none ring-theme-primary/30 transition placeholder:text-theme-text-muted focus:border-theme-primary focus:ring-2"
                />
              </div>
            </div>

            {/* Email */}
            <div className="space-y-1.5">
              <label htmlFor="profile-email" className="block text-xs font-semibold text-theme-text-secondary uppercase tracking-wider">
                Email Address
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-theme-text-muted">
                  <Mail size={15} />
                </span>
                <input
                  id="profile-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg py-2.5 pl-9 pr-4 text-sm text-theme-text-primary outline-none ring-theme-primary/30 transition placeholder:text-theme-text-muted focus:border-theme-primary focus:ring-2"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={profileSaving}
              className="btn-primary rounded-xl gap-2 px-5 py-2.5 text-xs font-semibold shadow-sm disabled:cursor-wait"
            >
              <Save size={14} />
              {profileSaving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </motion.div>

      {/* ── Change password ──────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="rounded-2xl border border-theme-border bg-theme-surface p-4 shadow-soft sm:rounded-3xl sm:p-6 lg:p-7"
      >
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-theme-warning-bg text-theme-warning-text">
            <KeyRound size={20} />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-theme-text-primary">Change Security Password</h3>
            <p className="text-xs text-theme-text-secondary">Ensure your administrative console is safeguarded with a strong password</p>
          </div>
        </div>

        <form onSubmit={handlePasswordChange} className="space-y-4">
          {pwMsg && <Alert type={pwMsg.type} message={pwMsg.text} />}

          <PasswordInput
            id="current-pw"
            label="Current Password"
            value={currentPw}
            onChange={(e) => setCurrentPw(e.target.value)}
            placeholder="Enter current password"
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <PasswordInput
                id="new-pw"
                label="New Password"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                placeholder="Min. 8 characters"
              />
              {/* strength bar */}
              {pwStrength && (
                <div>
                  <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-theme-text-secondary">
                    <span>Password Strength</span>
                    <span className="font-semibold text-theme-text-primary">{pwStrength.label}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-theme-surface-muted">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${pwStrength.color}`}
                      style={{ width: pwStrength.pct }}
                    />
                  </div>
                </div>
              )}
            </div>

            <PasswordInput
              id="confirm-pw"
              label="Confirm New Password"
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              placeholder="Repeat new password"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={pwSaving}
              className="btn-primary rounded-xl px-5 py-2.5 text-xs font-semibold shadow-sm flex items-center gap-2 disabled:cursor-wait disabled:opacity-60"
            >
              <Lock size={14} />
              {pwSaving ? 'Changing…' : 'Update Password'}
            </button>
          </div>
        </form>
      </motion.div>

      {/* ── Two-Factor Authentication (2FA) ──────────── */}
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="rounded-2xl border border-theme-border bg-theme-surface p-4 shadow-soft sm:rounded-3xl sm:p-6 lg:p-7"
      >
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-theme-success-bg text-theme-success-text">
              <ShieldCheck size={20} />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-theme-text-primary">Two-Factor Authentication (2FA)</h3>
              <p className="text-xs text-theme-text-secondary">Protect your café revenue and staff data with Google Authenticator or Authy</p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border ${
              twoFactorStatus === 'enabled'
                ? 'bg-theme-success-bg text-theme-success-text border-theme-success-border'
                : twoFactorStatus === 'disabled'
                ? 'bg-theme-warning-bg text-theme-warning-text border-theme-warning-border'
                : 'bg-theme-surface-muted text-theme-text-secondary border-theme-border'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                twoFactorStatus === 'enabled'
                  ? 'bg-[var(--theme-success)]'
                  : twoFactorStatus === 'disabled'
                  ? 'bg-[var(--theme-warning)]'
                  : 'bg-theme-text-muted'
              }`}
            />
            {twoFactorStatus === 'enabled' ? 'Configured' : twoFactorStatus === 'disabled' ? 'Disabled' : 'Not Configured'}
          </span>
        </div>

        {twoFactorMsg && <div className="mb-4"><Alert type={twoFactorMsg.type} message={twoFactorMsg.text} /></div>}

        {/* State A: Not Configured */}
        {twoFactorStatus === 'not_configured' && !twoFactorSetup && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-theme-surface-elevated border border-theme-border">
            <p className="text-xs text-theme-text-secondary max-w-lg">
              Add a second verification code during login. Recommended for Owner and Manager accounts to prevent unauthorized access to payouts and billing.
            </p>
            <button
              type="button"
              onClick={startTwoFactorSetup}
              disabled={twoFactorBusy || twoFactorLoading}
              className="btn-primary rounded-xl px-4 py-2.5 text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-50"
            >
              {twoFactorBusy ? 'Generating Keys…' : 'Set Up Authenticator'}
            </button>
          </div>
        )}

        {/* Setup flow in progress */}
        {twoFactorSetup && twoFactorStatus === 'not_configured' && (
          <div className="space-y-4 rounded-2xl bg-theme-surface-elevated border border-theme-border p-5 animate-in fade-in duration-200">
            <p className="text-xs text-theme-text-secondary font-medium">
              1. Scan this QR code in Google Authenticator or Authy, then enter the generated 6-digit verification code below:
            </p>
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <img
                src={twoFactorSetup.qrCode}
                alt="Authenticator QR code"
                className="h-44 w-44 rounded-2xl border border-theme-border bg-white p-2 shadow-xs"
              />
              <div className="space-y-3 flex-1 w-full">
                <div>
                  <span className="text-[11px] font-semibold text-theme-text-secondary uppercase tracking-wider">Manual Secret Key:</span>
                  <div className="mt-1 flex items-center justify-between gap-2 rounded-xl bg-theme-surface p-2.5 font-mono text-xs text-theme-text-primary border border-theme-border">
                    <span className="break-all">{twoFactorSetup.secret}</span>
                    <button
                      type="button"
                      onClick={() => copySecretToClipboard(twoFactorSetup.secret)}
                      className="shrink-0 p-1 rounded-md text-theme-text-muted hover:text-theme-text-primary hover:bg-theme-surface-muted transition"
                      title="Copy Secret"
                    >
                      {copiedSecret ? <Check size={14} className="text-theme-success-text" /> : <Copy size={14} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-theme-text-secondary mb-1">
                    Enter 6-digit Code:
                  </label>
                  <input
                    aria-label="Authenticator code"
                    inputMode="numeric"
                    value={twoFactorCode}
                    onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full max-w-xs rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3 py-2 text-sm font-mono tracking-widest focus:outline-none focus:border-theme-primary"
                    maxLength={6}
                  />
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={verifyAndActivate2FA}
                    disabled={twoFactorBusy || twoFactorCode.length !== 6}
                    className="btn-primary rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {twoFactorBusy ? 'Verifying…' : 'Verify & Activate 2FA'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTwoFactorSetup(null);
                      setTwoFactorCode('');
                      setTwoFactorMsg(null);
                    }}
                    className="btn-secondary rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* State B: Configured / Enabled */}
        {twoFactorStatus === 'enabled' && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-theme-success-bg border border-theme-success-border">
            <div className="flex items-center gap-3">
              <CheckCircle2 size={18} className="text-theme-success-text shrink-0" />
              <div>
                <p className="text-xs text-theme-success-text font-bold">
                  Authenticator configured successfully.
                </p>
                <p className="text-xs text-theme-success-text opacity-90">
                  Your account is protected with TOTP Two-Factor Authentication. A code is required on every login.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
              <button
                type="button"
                onClick={() => openActionModal('disable')}
                className="rounded-xl border border-theme-warning-border bg-theme-surface px-3.5 py-2 text-xs font-semibold text-theme-warning-text hover:bg-theme-warning-bg transition cursor-pointer shadow-2xs"
              >
                Disable 2FA
              </button>
              <button
                type="button"
                onClick={() => openActionModal('remove')}
                className="rounded-xl border border-theme-danger-border bg-theme-surface px-3.5 py-2 text-xs font-semibold text-theme-danger-text hover:bg-theme-danger-bg transition cursor-pointer shadow-2xs"
              >
                Remove Authenticator
              </button>
            </div>
          </div>
        )}

        {/* State C: Disabled */}
        {twoFactorStatus === 'disabled' && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-theme-warning-bg border border-theme-warning-border">
            <div className="flex items-center gap-3">
              <AlertTriangle size={18} className="text-theme-warning-text shrink-0" />
              <div>
                <p className="text-xs text-theme-warning-text font-bold">
                  Two-factor authentication is currently disabled.
                </p>
                <p className="text-xs text-theme-warning-text opacity-90">
                  You can re-enable 2FA using your existing authenticator app or remove it to configure a new one.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
              <button
                type="button"
                onClick={() => openActionModal('enable')}
                className="btn-primary rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer shadow-2xs"
              >
                Enable 2FA
              </button>
              <button
                type="button"
                onClick={() => openActionModal('remove')}
                className="rounded-xl border border-theme-border bg-theme-surface px-3.5 py-2 text-xs font-semibold text-theme-text-secondary hover:bg-theme-surface-elevated transition cursor-pointer shadow-2xs"
              >
                Remove Authenticator
              </button>
            </div>
          </div>
        )}
      </motion.section>

      {/* ── 2FA Action Confirmation Modal (Disable / Remove / Enable) ──────── */}
      {modalType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-2xl border border-theme-border bg-theme-surface p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    modalType === 'remove'
                      ? 'bg-theme-danger-bg text-theme-danger-text'
                      : modalType === 'disable'
                      ? 'bg-theme-warning-bg text-theme-warning-text'
                      : 'bg-theme-success-bg text-theme-success-text'
                  }`}
                >
                  {modalType === 'remove' ? <Trash2 size={20} /> : modalType === 'disable' ? <AlertTriangle size={20} /> : <ShieldCheck size={20} />}
                </div>
                <div>
                  <h3 className="font-display text-base sm:text-lg font-bold text-theme-text-primary">
                    {modalType === 'disable' && 'Disable Two-Factor Authentication'}
                    {modalType === 'remove' && 'Remove Authenticator'}
                    {modalType === 'enable' && 'Enable Two-Factor Authentication'}
                  </h3>
                  <p className="text-xs text-theme-text-secondary mt-0.5">
                    {modalType === 'disable' && 'Enter your password and current 6-digit code to turn off 2FA.'}
                    {modalType === 'remove' && 'Detaches authenticator, wipes stored secret, and invalidates recovery codes.'}
                    {modalType === 'enable' && 'Enter your password and current 6-digit code to reactivate 2FA.'}
                  </p>
                </div>
              </div>
              <button
                onClick={closeActionModal}
                className="p-1 rounded-md text-theme-text-muted hover:bg-theme-surface-muted hover:text-theme-text-primary transition"
              >
                <X size={18} />
              </button>
            </div>

            {modalError && (
              <div className="p-3 rounded-xl border border-theme-danger-border bg-theme-danger-bg text-theme-danger-text text-xs font-medium">
                {modalError}
              </div>
            )}

            <form onSubmit={handleModalSubmit} className="space-y-3.5 pt-1">
              <div>
                <label className="block text-xs font-semibold text-theme-text-secondary mb-1">
                  Account Password:
                </label>
                <input
                  type="password"
                  value={modalPassword}
                  onChange={(e) => setModalPassword(e.target.value)}
                  placeholder="Enter your current password"
                  className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3.5 py-2 text-sm text-theme-text-primary outline-none focus:border-theme-primary"
                  autoFocus
                />
              </div>

              {(modalType === 'disable' || modalType === 'enable' || modalType === 'remove') && (
                <div>
                  <label className="block text-xs font-semibold text-theme-text-secondary mb-1">
                    6-digit Authenticator Code:
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={modalCode}
                    onChange={(e) => setModalCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3.5 py-2 text-sm font-mono tracking-widest text-center text-theme-text-primary outline-none focus:border-theme-primary"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-theme-divider">
                <button
                  type="button"
                  onClick={closeActionModal}
                  disabled={modalBusy}
                  className="rounded-xl border border-theme-border px-4 py-2 text-xs font-semibold text-theme-text-secondary hover:bg-theme-surface-elevated transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalBusy}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold shadow-2xs transition disabled:opacity-50 cursor-pointer ${
                    modalType === 'remove'
                      ? 'bg-[var(--theme-danger)] text-white hover:opacity-90'
                      : modalType === 'disable'
                      ? 'bg-theme-warning-bg text-theme-warning-text border border-theme-warning-border hover:opacity-90'
                      : 'bg-theme-primary text-theme-primary-foreground hover:bg-theme-primary-hover'
                  }`}
                >
                  {modalBusy
                    ? 'Processing…'
                    : modalType === 'disable'
                    ? 'Confirm & Disable 2FA'
                    : modalType === 'remove'
                    ? 'Confirm & Remove'
                    : 'Confirm & Enable 2FA'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Recovery Codes Modal (After Initial Setup) ─────────────── */}
      {recoveryCodes && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-2xl border border-theme-border bg-theme-surface p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-theme-success-bg text-theme-success-text">
                  <KeyRound size={20} />
                </div>
                <div>
                  <h3 className="font-display text-base sm:text-lg font-bold text-theme-text-primary">
                    Save Your Recovery Codes
                  </h3>
                  <p className="text-xs text-theme-text-secondary mt-0.5">
                    Store these emergency backup codes in a safe place. Each code can be used once if you lose access to your authenticator app.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setRecoveryCodes(null)}
                className="p-1 rounded-md text-theme-text-muted hover:bg-theme-surface-muted hover:text-theme-text-primary transition"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-theme-surface-elevated border border-theme-border">
              {recoveryCodes.map((c, i) => (
                <div key={i} className="font-mono text-xs font-bold text-theme-text-primary bg-theme-surface p-2 rounded-lg border border-theme-border text-center select-all">
                  {c}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => copyRecoveryCodes(recoveryCodes)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-theme-border px-3.5 py-2 text-xs font-semibold text-theme-text-secondary hover:bg-theme-surface-elevated transition cursor-pointer"
              >
                {copiedRecovery ? <Check size={14} className="text-theme-success-text" /> : <Copy size={14} />}
                <span>{copiedRecovery ? 'Copied!' : 'Copy Codes'}</span>
              </button>
              <button
                type="button"
                onClick={() => setRecoveryCodes(null)}
                className="btn-primary rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                I have saved my codes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Active Sessions & Registered Devices ─────── */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="rounded-2xl border border-theme-border bg-theme-surface p-4 shadow-soft sm:rounded-3xl sm:p-6 lg:p-7"
      >
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-theme-info-bg text-theme-info-text">
              <Laptop size={20} />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-theme-text-primary">Active Sessions & Devices</h3>
              <p className="text-xs text-theme-text-secondary">Currently authenticated terminals, cashier tablets, and web sessions</p>
            </div>
          </div>

          {sessions.length > 1 && (
            <button
              onClick={handleRevokeOtherSessions}
              disabled={revokingSessions}
              className="inline-flex items-center gap-1.5 rounded-xl border border-theme-danger-border bg-theme-danger-bg px-3.5 py-1.5 text-xs font-semibold text-theme-danger-text hover:opacity-90 transition shadow-2xs"
            >
              <LogOut size={13} />
              <span>{revokingSessions ? 'Revoking…' : 'Sign Out Other Devices'}</span>
            </button>
          )}
        </div>

        <div className="divide-y divide-theme-divider border border-theme-border rounded-2xl overflow-hidden bg-theme-surface">
          {sessions.map((sess) => {
            const IconComponent = sess.icon;
            return (
              <div key={sess.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 hover:bg-theme-surface-elevated transition">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-theme-surface-muted text-theme-text-secondary">
                    <IconComponent size={18} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-theme-text-primary">{sess.device}</span>
                      {sess.isCurrent && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-theme-success-bg px-2 py-0.5 text-[10px] font-semibold text-theme-success-text border border-theme-success-border">
                          <span className="h-1.5 w-1.5 rounded-full bg-[var(--theme-success)] animate-pulse" />
                          This Device
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-theme-text-secondary mt-0.5">
                      <span>{sess.location}</span>
                      <span>•</span>
                      <span className="font-mono text-theme-text-muted">IP: {sess.ip}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-theme-text-secondary">
                    <Clock size={12} className="text-theme-text-muted" />
                    {sess.lastActive}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </motion.div>

      {/* ── Account details (read-only) ──────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25 }}
        className="rounded-2xl border border-theme-border bg-theme-surface p-4 shadow-soft sm:rounded-3xl sm:p-6 lg:p-7"
      >
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-theme-primary-subtle text-theme-primary-text">
            <Shield size={20} />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-theme-text-primary">Tenant Metadata</h3>
            <p className="text-xs text-theme-text-secondary">Read-only account and subscription identifier references</p>
          </div>
        </div>

        <dl className="grid gap-3 sm:grid-cols-2">
          {[
            { label: 'Admin User ID', value: user?._id || user?.id || '—' },
            { label: 'Permission Tier', value: <span className="capitalize font-semibold">{user?.role || '—'}</span> },
            { label: 'Primary Contact Email', value: user?.email || '—' },
            { label: 'Platform Registration Date', value: memberSince },
          ].map(({ label, value }) => (
            <div key={label} className="rounded-2xl bg-theme-surface-elevated p-4 border border-theme-border">
              <dt className="text-[10px] font-bold uppercase tracking-wider text-theme-text-muted">{label}</dt>
              <dd className="mt-1 break-all text-xs font-semibold text-theme-text-primary font-mono">{value}</dd>
            </div>
          ))}
        </dl>
      </motion.div>
    </div>
  );
}
