import React, { useEffect, useState } from 'react';
import { useAppContext } from '../../store';
import { Package, Lock, User, UserPlus, AlertCircle } from 'lucide-react';
import { apiAuthSetupStatus, apiRegisterSuperadmin } from '../../api/client';

export const LoginView: React.FC = () => {
  const { login } = useAppContext();
  const [setupRequired, setSetupRequired] = useState<boolean | null>(null);
  const [setupError, setSetupError] = useState('');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const checkSetupStatus = async () => {
    setSetupError('');
    try {
      const status = await apiAuthSetupStatus();
      setSetupRequired(status.setupRequired);
    } catch (err) {
      setSetupError(err instanceof Error ? err.message : 'Gagal memeriksa status setup');
    }
  };

  useEffect(() => {
    void checkSetupStatus();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const success = await login(username, password);
    if (!success) {
      setError('Username atau password salah');
    }
    setSubmitting(false);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (password.length < 8) {
      setError('Password harus minimal 8 karakter');
      return;
    }
    if (password !== confirmPassword) {
      setError('Konfirmasi password tidak cocok');
      return;
    }

    setSubmitting(true);
    try {
      await apiRegisterSuperadmin(name, username, password);
      setSetupRequired(false);
      setPassword('');
      setConfirmPassword('');
      setSuccess('Administrator berhasil didaftarkan. Silakan login dengan akun Anda.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mendaftarkan administrator');
    } finally {
      setSubmitting(false);
    }
  };

  if (setupRequired === null) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-6">
        <Package size={32} className="text-blue-600" />
        {setupError ? (
          <div className="mt-4 text-center">
            <p className="text-sm text-red-700">{setupError}</p>
            <button type="button" onClick={() => void checkSetupStatus()} className="mt-3 text-sm font-medium text-blue-600 hover:text-blue-700">
              Coba lagi
            </button>
          </div>
        ) : (
          <p className="mt-4 text-sm text-slate-600">Memeriksa status aplikasi...</p>
        )}
      </div>
    );
  }

  const handleSubmit = setupRequired ? handleRegister : handleLogin;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg">
            <Package size={32} className="text-white" />
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-slate-900">
          Stock GudangKu
        </h2>
        <p className="mt-2 text-center text-sm text-slate-600">
          {setupRequired ? 'Buat akun administrator utama untuk memulai' : 'Sistem Manajemen Logistik dan Inventaris'}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow sm:rounded-xl sm:px-10 border border-slate-200">
          <form className="space-y-6" onSubmit={handleSubmit}>
            {success && (
              <div className="bg-green-50 border-l-4 border-green-500 p-4 rounded-md">
                <p className="text-sm text-green-700 font-medium">{success}</p>
              </div>
            )}
            {error && (
              <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-md flex items-start">
                <AlertCircle className="text-red-500 mr-3" size={20} />
                <p className="text-sm text-red-700 font-medium">{error}</p>
              </div>
            )}

            {setupRequired && (
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Nama administrator
                </label>
                <div className="mt-1 relative rounded-md shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <UserPlus className="h-5 w-5 text-slate-400" />
                  </div>
                  <input
                    type="text"
                    required
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="block w-full pl-10 pr-3 py-2 border border-slate-300 rounded-md leading-5 bg-white placeholder-slate-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    placeholder="Masukkan nama lengkap"
                  />
                </div>
              </div>
            )}
            
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Username
              </label>
              <div className="mt-1 relative rounded-md shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <User className="h-5 w-5 text-slate-400" />
                </div>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2 border border-slate-300 rounded-md leading-5 bg-white placeholder-slate-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  placeholder="Masukkan username"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Password
              </label>
              <div className="mt-1 relative rounded-md shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-slate-400" />
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={setupRequired ? 'new-password' : 'current-password'}
                  minLength={setupRequired ? 8 : undefined}
                  className="block w-full pl-10 pr-3 py-2 border border-slate-300 rounded-md leading-5 bg-white placeholder-slate-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  placeholder={setupRequired ? 'Minimal 8 karakter' : 'Masukkan password'}
                />
              </div>
            </div>

            {setupRequired && (
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Konfirmasi password
                </label>
                <div className="mt-1 relative rounded-md shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-slate-400" />
                  </div>
                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="block w-full pl-10 pr-3 py-2 border border-slate-300 rounded-md leading-5 bg-white placeholder-slate-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    placeholder="Ulangi password"
                  />
                </div>
              </div>
            )}

            <div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full flex justify-center py-2.5 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
              >
                {submitting ? 'Memproses...' : setupRequired ? 'Daftarkan Administrator' : 'Masuk'}
              </button>
            </div>
          </form>
        </div>
      </div>
      <div className="mt-8 text-center text-sm text-slate-500">
        &copy; {new Date().getFullYear()} Azis
      </div>
    </div>
  );
};
