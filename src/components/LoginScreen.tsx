import { useState } from 'react';
import { AuthSession, login, register } from '../game/auth';
import { Loader2, LogIn, ShieldCheck, UserPlus, X } from 'lucide-react';

interface LoginScreenProps {
  onAuthenticated: (session: AuthSession) => void;
  onClose: () => void;
  initialMode?: 'login' | 'register';
  initialName?: string;
}

export function LoginScreen({
  onAuthenticated,
  onClose,
  initialMode = 'login',
  initialName,
}: LoginScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState(initialName || '');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      const session =
        mode === 'login'
          ? await login(email.trim(), password)
          : await register(email.trim(), password, displayName.trim() || 'Operador');
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión');
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full px-3 py-2 text-sm bg-black/40 border border-white/15 rounded-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/70';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#04070c]/92 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm bg-[#0b111a] border border-white/12 rounded-md shadow-2xl overflow-hidden">
        <header className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-amber-300" />
            <h2 className="font-display text-sm font-bold text-white">
              {mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-sm cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="flex border-b border-white/10">
          {(['login', 'register'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMode(m);
                setError(null);
              }}
              className={`flex-1 py-2 text-[11px] font-bold transition-colors cursor-pointer ${
                mode === m
                  ? 'text-white bg-white/[0.06] border-b-2 border-amber-400'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {m === 'login' ? 'Entrar' : 'Registrarme'}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="p-4 space-y-3">
          {mode === 'register' && (
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Nombre de operador
              </label>
              <input
                className={inputClass}
                value={displayName}
                maxLength={20}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Operador"
                autoComplete="nickname"
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">Email</label>
            <input
              className={inputClass}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@email.com"
              autoComplete="email"
              required
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">Contraseña</label>
            <input
              className={inputClass}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 8 caracteres"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              minLength={8}
              required
            />
          </div>

          {error && (
            <div className="px-3 py-2 text-xs text-rose-200 bg-rose-500/15 border border-rose-400/45 rounded-sm">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 rounded-sm transition-colors cursor-pointer"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : mode === 'login' ? (
              <LogIn className="w-4 h-4" />
            ) : (
              <UserPlus className="w-4 h-4" />
            )}
            {loading ? 'Conectando…' : mode === 'login' ? 'Entrar' : 'Crear cuenta'}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full text-[11px] text-slate-400 hover:text-white underline underline-offset-2 cursor-pointer"
          >
            Jugar sin cuenta (skin no se guarda)
          </button>
        </form>
      </div>
    </div>
  );
}
