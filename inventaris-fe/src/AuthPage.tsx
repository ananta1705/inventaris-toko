import { useState } from 'react';
import type { FormEvent } from 'react';
import { api } from './api';
import { saveSession } from './auth';
import {
  AlertCircleIcon,
  EyeIcon,
  EyeOffIcon,
  LogoIcon,
  MoonIcon,
  SunIcon,
} from './icons';

interface Props {
  notice?: string;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  onAuthenticated: (token: string, email: string) => void;
}

type Mode = 'login' | 'register';

function AuthPage({
  notice,
  theme = 'light',
  onToggleTheme,
  onAuthenticated,
}: Props) {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const isRegister = mode === 'register';
  const shownMessage = error || notice;

  function switchMode() {
    setMode(isRegister ? 'login' : 'register');
    setError('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (isRegister && password !== confirmPassword) {
      setError('Konfirmasi password tidak cocok');
      return;
    }

    setLoading(true);
    try {
      const res = isRegister
        ? await api.register(email.trim(), password)
        : await api.login(email.trim(), password);
      saveSession(res.accessToken, res.user.email);
      onAuthenticated(res.accessToken, res.user.email);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      {onToggleTheme && (
        <button
          type="button"
          className="auth-theme-toggle"
          onClick={onToggleTheme}
          aria-label={
            theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'
          }
        >
          {theme === 'dark' ? <SunIcon size={16} /> : <MoonIcon size={16} />}
          <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
        </button>
      )}

      <div className="auth-wrap">
        <div className="auth-brand">
          <div className="auth-brand-icon">
            <LogoIcon size={22} />
          </div>
          <div>
            <h1>Inventaris Toko</h1>
            <p className="muted">Manajemen katalog aman dengan JWT</p>
          </div>
        </div>

        {shownMessage && (
          <div className="alert-banner alert-error" role="alert">
            <AlertCircleIcon size={18} />
            <span>{shownMessage}</span>
          </div>
        )}

        <section className="auth-card">
          <div>
            <h2>{isRegister ? 'Daftar Akun' : 'Masuk'}</h2>
            <p className="auth-subtitle">
              {isRegister
                ? 'Buat akun baru untuk mengelola katalog dan stok toko.'
                : 'Masuk menggunakan email dan password Anda.'}
            </p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            <label htmlFor="auth-email">
              Email
              <input
                id="auth-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="nama@toko.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>

            <label htmlFor="auth-password">
              Password
              <div className="password-field">
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  placeholder="Masukkan password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? 'Sembunyikan password' : 'Tampilkan password'
                  }
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <EyeOffIcon size={18} />
                  ) : (
                    <EyeIcon size={18} />
                  )}
                </button>
              </div>
              {isRegister && (
                <span className="field-hint">
                  Gunakan 8–72 karakter (disimpan aman dengan hash bcrypt).
                </span>
              )}
            </label>

            {isRegister && (
              <label htmlFor="auth-confirm-password">
                Konfirmasi Password
                <div className="password-field">
                  <input
                    id="auth-confirm-password"
                    name="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    placeholder="Ulangi password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword
                        ? 'Sembunyikan konfirmasi password'
                        : 'Tampilkan konfirmasi password'
                    }
                    aria-pressed={showConfirmPassword}
                  >
                    {showConfirmPassword ? (
                      <EyeOffIcon size={18} />
                    ) : (
                      <EyeIcon size={18} />
                    )}
                  </button>
                </div>
              </label>
            )}

            <button type="submit" className="auth-submit" disabled={loading}>
              {loading ? 'Memproses...' : isRegister ? 'Daftar' : 'Masuk'}
            </button>
          </form>

          <p className="auth-switch">
            {isRegister ? 'Sudah punya akun? ' : 'Belum punya akun? '}
            <button type="button" className="link-button" onClick={switchMode}>
              {isRegister ? 'Masuk' : 'Daftar'}
            </button>
          </p>
        </section>
      </div>
    </div>
  );
}

export default AuthPage;
