import React, { useState } from 'react';
import axios from 'axios';
import { api } from '../api/client';
import { useAuth } from '../context/useAuth';
import { X, LogIn, UserPlus } from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose }) => {
  const { login } = useAuth();
  const [isLoginMode, setIsLoginMode] = useState<boolean>(true);
  const [username, setUsername] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [weight, setWeight] = useState<string>('75');
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (isLoginMode) {
        const res = await api.post('/auth/login', {
          email: email || username,
          password,
        });
        login(res.data.token, res.data.user);
      } else {
        const res = await api.post('/auth/register', {
          username,
          email,
          password,
          weight: parseFloat(weight) || 75,
          gender,
        });
        login(res.data.token, res.data.user);
      }
      onClose();
    } catch (err: unknown) {
      if (axios.isAxiosError(err) && err.response?.data?.error) {
        setError(err.response.data.error);
      } else {
        setError('İşlem sırasında bir hata oluştu.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-gym-card border border-gym-border rounded-xl w-full max-w-md p-6 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 mb-6 text-white font-bold text-lg">
          {isLoginMode ? (
            <>
              <LogIn className="w-5 h-5 text-gym-accent" />
              <span>Giriş Yap</span>
            </>
          ) : (
            <>
              <UserPlus className="w-5 h-5 text-gym-accent" />
              <span>Kayıt Ol</span>
            </>
          )}
        </div>

        {error && (
          <div className="bg-gym-red/10 border border-gym-red/30 text-gym-red text-sm p-3 rounded-lg mb-4">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isLoginMode && (
            <div>
              <label className="block text-gray-400 text-xs font-semibold mb-1 uppercase">
                Kullanıcı Adı
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().trim())}
                placeholder="miray_lift"
                className="w-full bg-gym-bg border border-gym-border text-white text-sm rounded-lg p-2.5 focus:outline-none focus:border-gym-accent"
                required
              />
            </div>
          )}

          <div>
            <label className="block text-gray-400 text-xs font-semibold mb-1 uppercase">
              {isLoginMode ? 'Kullanıcı Adı veya E-Posta' : 'E-Posta'}
            </label>
            <input
              type={isLoginMode ? 'text' : 'email'}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={isLoginMode ? 'miray / miray@example.com' : 'miray@example.com'}
              className="w-full bg-gym-bg border border-gym-border text-white text-sm rounded-lg p-2.5 focus:outline-none focus:border-gym-accent"
              required
            />
          </div>

          <div>
            <label className="block text-gray-400 text-xs font-semibold mb-1 uppercase">
              Şifre
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-gym-bg border border-gym-border text-white text-sm rounded-lg p-2.5 focus:outline-none focus:border-gym-accent"
              required
            />
          </div>

          {!isLoginMode && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-400 text-xs font-semibold mb-1 uppercase">
                  Vücut Ağırlığı (kg)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  className="w-full bg-gym-bg border border-gym-border text-white text-sm rounded-lg p-2.5 focus:outline-none focus:border-gym-accent"
                  required
                />
              </div>
              <div>
                <label className="block text-gray-400 text-xs font-semibold mb-1 uppercase">
                  Cinsiyet (DOTS için)
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as 'male' | 'female')}
                  className="w-full bg-gym-bg border border-gym-border text-white text-sm rounded-lg p-2.5 focus:outline-none focus:border-gym-accent"
                >
                  <option value="male">Erkek</option>
                  <option value="female">Kadın</option>
                </select>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gym-accent hover:bg-blue-600 text-white font-semibold py-2.5 rounded-lg transition-colors mt-4"
          >
            {loading ? 'İşleniyor...' : isLoginMode ? 'Giriş Yap' : 'Kayıt Ol'}
          </button>
        </form>

        <div className="text-center mt-4 text-sm text-gray-400">
          {isLoginMode ? 'Hesabın yok mu?' : 'Zaten hesabın var mı?'}{' '}
          <button
            onClick={() => {
              setIsLoginMode(!isLoginMode);
              setError('');
            }}
            className="text-gym-accent hover:underline font-semibold"
          >
            {isLoginMode ? 'Kayıt Ol' : 'Giriş Yap'}
          </button>
        </div>
      </div>
    </div>
  );
};