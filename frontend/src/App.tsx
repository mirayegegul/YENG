import { useState, useEffect, useCallback } from 'react';
import { api } from './api/client';
import type { Exercise } from './types';
import { useAuth } from './context/useAuth';
import { LiveFeed } from './components/LiveFeed';
import { Leaderboard } from './components/Leaderboard';
import { AddPRModal } from './components/AddPRModal';
import { AuthModal } from './components/AuthModal';
import { Dumbbell, Plus, LogIn, LogOut, Flame } from 'lucide-react';

export function App() {
  const { user, logout } = useAuth();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('');
  const [isPROpen, setIsPROpen] = useState<boolean>(false);
  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);
  const [totalDots, setTotalDots] = useState<number | null>(null);

  const fetchUserProfile = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.get('/users/me');
      setTotalDots(res.data.totalDots);
    } catch (err) {
      console.error('Profil çekilemedi:', err);
    }
  }, [user]);

  // Egzersiz listesini yükle
  useEffect(() => {
    let isMounted = true;

    api
      .get('/exercises')
      .then((res) => {
        if (isMounted) {
          const list: Exercise[] = res.data.exercises || [];
          setExercises(list);
          if (list.length > 0) {
            setSelectedExerciseId((current) => current || list[0].id);
          }
        }
      })
      .catch((err) => {
        console.error('Egzersizler yüklenemedi:', err);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Kullanıcı değiştiğinde veya giriş yaptığında DOTS puanını güncelle
  useEffect(() => {
    let isMounted = true;

    if (!user) {
      return;
    }

    api
      .get('/users/me')
      .then((res) => {
        if (isMounted) {
          setTotalDots(res.data.totalDots);
        }
      })
      .catch((err) => {
        console.error('Profil çekilemedi:', err);
      });

    return () => {
      isMounted = false;
    };
  }, [user]);

  return (
    <div className="min-h-screen bg-gym-bg text-gray-100 flex flex-col">
      {/* Header */}
      <header className="border-b border-gym-border bg-gym-card/50 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-gym-accent p-2 rounded-lg text-white shadow-md">
              <Dumbbell className="w-5 h-5" />
            </div>
            <span className="font-extrabold text-lg tracking-tight bg-linear-to-r from-white to-gray-400 bg-clip-text text-transparent">
              GYM PR CLASH
            </span>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <>
                <button
                  onClick={() => setIsPROpen(true)}
                  className="bg-gym-accent hover:bg-blue-600 text-white text-sm font-semibold px-3.5 py-2 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>PR Ekle</span>
                </button>
                <div className="flex items-center gap-2 bg-gym-bg border border-gym-border px-3 py-1.5 rounded-lg text-sm">
                  <span className="text-gray-300 font-medium">@{user.username}</span>
                  {totalDots !== null && (
                    <span className="bg-gym-gold/20 text-gym-gold font-bold text-xs px-2 py-0.5 rounded border border-gym-gold/30">
                      {totalDots} DOTS
                    </span>
                  )}
                </div>
                <button
                  onClick={logout}
                  className="text-gray-400 hover:text-gym-red p-2 transition-colors cursor-pointer"
                  title="Çıkış Yap"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </>
            ) : (
              <button
                onClick={() => setIsAuthOpen(true)}
                className="bg-gym-accent hover:bg-blue-600 text-white text-sm font-semibold px-4 py-2 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
              >
                <LogIn className="w-4 h-4" />
                <span>Giriş Yap / Kayıt Ol</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 py-6 w-full flex-1">
        {/* Canlı Akış (WebSocket) */}
        <LiveFeed />

        {/* Ana Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Sol Kolon: Liderlik Tablosu */}
          <div className="md:col-span-2">
            <Leaderboard
              exercises={exercises}
              selectedExerciseId={selectedExerciseId}
              onSelectExercise={setSelectedExerciseId}
            />
          </div>

          {/* Sağ Kolon: Bilgi Kartı */}
          <div className="space-y-6">
            <div className="bg-gym-card border border-gym-border rounded-xl p-5 shadow-sm">
              <div className="flex items-center gap-2 text-white font-bold mb-3">
                <Flame className="w-5 h-5 text-gym-gold" />
                <span>Nasıl Hesaplanır?</span>
              </div>
              <p className="text-gray-400 text-xs leading-relaxed mb-3">
                <strong className="text-gray-200">1RM (Epley):</strong> Girilen kilo ve tekrara göre tek seferde kaldırabileceğin tahmini maksimum güç formülüyle hesaplanır.
              </p>
              <p className="text-gray-400 text-xs leading-relaxed">
                <strong className="text-gray-200">DOTS Skoru:</strong> Vücut ağırlığın ve cinsiyetin hesaba katılarak elde edilen göreceli güç puanıdır. Farklı kilolardaki sporcuların adil kıyaslanmasını sağlar.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Modallar */}
      <AddPRModal
        isOpen={isPROpen}
        onClose={() => setIsPROpen(false)}
        exercises={exercises}
        onPRAdded={() => {
          void fetchUserProfile();
          setSelectedExerciseId((prev) => prev);
        }}
      />

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
      />
    </div>
  );
}

export default App;