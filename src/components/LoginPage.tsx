import React, { FormEvent, useEffect, useState } from 'react';
import { ArrowLeft, Cloud, KeyRound, LoaderCircle, ShieldCheck } from 'lucide-react';
import { authenticateCloudUser, checkBackendHealth, clearCloudAuth, getCloudAuthUser } from '../engine/cloudApi';

interface LoginPageProps {
  onNavigate: (targetPath: string, replace?: boolean) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onNavigate }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [online, setOnline] = useState<boolean | null>(null);
  const [user, setUser] = useState(getCloudAuthUser());
  const returnTo = (() => {
    const requested = new URLSearchParams(window.location.search).get('next') || '/';
    if (!requested.startsWith('/') || requested.startsWith('//')) return '/';
    return requested;
  })();

  useEffect(() => {
    let active = true;
    void checkBackendHealth().then(status => {
      if (active) setOnline(status.online);
    });
    return () => { active = false; };
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage('');
    const result = await authenticateCloudUser(email, password, mode);
    if (result.user) {
      setUser(result.user);
      setPassword('');
      setMessage('Berhasil masuk. Sesi cloud Anda siap digunakan.');
      onNavigate(returnTo, true);
    } else {
      setMessage(result.error);
    }
    setBusy(false);
  };

  const signOut = () => {
    clearCloudAuth();
    setUser(null);
    setMessage('Anda sudah keluar dari akun cloud.');
  };

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_top,_rgba(245,158,11,0.14),_transparent_48%),radial-gradient(ellipse_at_bottom_right,_rgba(14,165,233,0.10),_transparent_45%)]" />
      <section className="relative w-full max-w-5xl min-h-[580px] grid md:grid-cols-[1fr_0.9fr] overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/90 shadow-2xl shadow-black/40">
        <aside className="hidden md:flex flex-col justify-between p-10 bg-gradient-to-br from-amber-950/70 via-slate-900 to-sky-950/50 border-r border-slate-800">
          <div>
            <div className="w-12 h-12 rounded-2xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
              <Cloud className="w-6 h-6" />
            </div>
            <p className="mt-8 text-xs font-black tracking-[0.24em] uppercase text-amber-300">Monopoli WNI Simulator</p>
            <h1 className="mt-3 text-4xl font-black leading-tight text-white">Aset aman.<br />Drama tetap jalan.</h1>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-300">
              Masuk untuk menyimpan sesi permainan ke cloud dan melanjutkannya dari akun yang sama.
            </p>
          </div>
          <div className="space-y-3 text-xs text-slate-400">
            <p className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-emerald-400" /> Simpanan hanya dapat diakses pemilik akun.</p>
            <p className="flex items-center gap-2"><KeyRound className="w-4 h-4 text-sky-400" /> Kata sandi diproses dan disimpan oleh server.</p>
          </div>
        </aside>

        <div className="flex flex-col justify-center p-6 sm:p-10">
          <button type="button" onClick={() => onNavigate(returnTo)} className="self-start mb-8 inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white cursor-pointer">
            <ArrowLeft className="w-4 h-4" /> Kembali ke permainan
          </button>

          {user ? (
            <div className="space-y-5">
              <div className="w-12 h-12 rounded-2xl bg-emerald-400/10 border border-emerald-400/30 flex items-center justify-center text-emerald-300"><ShieldCheck className="w-6 h-6" /></div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-emerald-300">Akun aktif</p>
                <h2 className="mt-2 text-2xl font-black text-white">Anda sudah masuk</h2>
                <p className="mt-2 text-sm text-slate-300">{user.email}</p>
              </div>
              {message && <p role="status" className="text-xs text-slate-300">{message}</p>}
              <div className="flex flex-col gap-2">
                <button type="button" onClick={() => onNavigate(returnTo)} className="min-h-11 rounded-xl bg-amber-400 px-4 text-sm font-black text-slate-950 hover:bg-amber-300 cursor-pointer">Lanjutkan</button>
                <button type="button" onClick={signOut} className="min-h-11 rounded-xl border border-slate-700 px-4 text-sm font-bold text-slate-300 hover:bg-slate-800 cursor-pointer">Keluar dari akun</button>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-6">
                <p className="text-xs font-bold uppercase tracking-widest text-amber-300">Simpanan Cloud</p>
                <h2 className="mt-2 text-3xl font-black text-white">{mode === 'login' ? 'Masuk akun' : 'Buat akun'}</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  {mode === 'login' ? 'Lanjutkan sesi dan akses simpanan permainan Anda.' : 'Daftarkan email untuk menyimpan permainan secara pribadi.'}
                </p>
              </div>

              {online === false && (
                <div role="status" className="mb-4 rounded-xl border border-rose-800/60 bg-rose-950/30 px-3 py-2.5 text-xs text-rose-200">
                  Backend akun belum tersambung. Jalankan server API dan pastikan `AUTH_TOKEN_SECRET` sudah dikonfigurasi.
                </div>
              )}

              <form onSubmit={event => void submit(event)} className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="mb-1.5 block text-xs font-bold text-slate-300">Email</label>
                  <input id="login-email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="nama@email.com" className="min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 text-sm text-white outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20" />
                </div>
                <div>
                  <label htmlFor="login-password" className="mb-1.5 block text-xs font-bold text-slate-300">Kata sandi</label>
                  <input id="login-password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 12 : undefined} maxLength={128} value={password} onChange={event => setPassword(event.target.value)} placeholder={mode === 'register' ? 'Minimal 12 karakter' : 'Masukkan kata sandi'} className="min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 text-sm text-white outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20" />
                </div>
                {message && <p role="status" className="text-xs text-rose-300">{message}</p>}
                <button type="submit" disabled={busy || online === false} className="min-h-12 w-full rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-4 text-sm font-black text-slate-950 shadow-lg shadow-amber-950/30 hover:from-amber-300 hover:to-amber-400 disabled:cursor-not-allowed disabled:opacity-50">
                  {busy ? <span className="inline-flex items-center gap-2"><LoaderCircle className="w-4 h-4 animate-spin" /> Memproses…</span> : mode === 'login' ? 'Masuk' : 'Daftar akun'}
                </button>
              </form>

              <p className="mt-5 text-center text-xs text-slate-400">
                {mode === 'login' ? 'Belum punya akun?' : 'Sudah punya akun?'}{' '}
                <button type="button" onClick={() => { setMode(current => current === 'login' ? 'register' : 'login'); setMessage(''); }} className="font-bold text-sky-300 hover:text-sky-200 cursor-pointer">
                  {mode === 'login' ? 'Daftar sekarang' : 'Masuk'}
                </button>
              </p>
            </>
          )}
        </div>
      </section>
    </main>
  );
};
