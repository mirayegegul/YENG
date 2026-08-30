import { useState, useEffect, useCallback } from 'react';
import { Trophy, Flame, PlusCircle, Activity } from 'lucide-react';

interface LeaderboardEntry {
  rank: number;
  username: string;
  score: number;
}

interface Notification {
  username: string;
  exercise: string;
  weight: number;
  reps: number;
  oneRepMax: number;
}

const USER_ID = '8fccd001-f0de-4c37-8bd5-9f3385dec959';
const EXERCISE_ID = 'e4f458f6-d726-4461-b380-b0d1069179bf';

export default function App() {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const fetchLeaderboard = useCallback(async () => {
    try {
      const res = await fetch(`http://localhost:3000/leaderboard/${EXERCISE_ID}`);
      const data = await res.json();
      if (data.leaderboard) {
        setLeaderboard(data.leaderboard);
      }
    } catch (err) {
      console.error('Liderlik tablosu çekilemedi:', err);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadInitialData = async () => {
      try {
        const res = await fetch(`http://localhost:3000/leaderboard/${EXERCISE_ID}`);
        const data = await res.json();
        if (isMounted && data.leaderboard) {
          setLeaderboard(data.leaderboard);
        }
      } catch (err) {
        console.error('Veri çekilemedi:', err);
      }
    };

    loadInitialData();

    const ws = new WebSocket('ws://localhost:3000/ws/feed');

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'NEW_PR') {
        setNotifications((prev) => [data, ...prev.slice(0, 4)]);
        fetchLeaderboard();
      }
    };

    return () => {
      isMounted = false;
      ws.close();
    };
  }, [fetchLeaderboard]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!weight || !reps) return;

    try {
      const res = await fetch('http://localhost:3000/records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: USER_ID,
          exerciseId: EXERCISE_ID,
          weight: parseFloat(weight),
          reps: parseInt(reps, 10),
        }),
      });

      if (res.ok) {
        setStatusMsg('PR Başarıyla Gönderildi! 🔥');
        setWeight('');
        setReps('');
        setTimeout(() => setStatusMsg(''), 3000);
      }
    } catch (err) {
      console.error('PR kaydedilemedi:', err);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-12 font-sans">
      <div className="max-w-4xl mx-auto space-y-8">
        
        {/* Başlık */}
        <header className="flex items-center justify-between border-b border-slate-800 pb-6">
          <div className="flex items-center gap-3">
            <Flame className="w-8 h-8 text-orange-500 animate-pulse" />
            <h1 className="text-3xl font-black tracking-tight">GYM PR CLASH</h1>
          </div>
          <div className="flex items-center gap-2 text-xs bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-full text-emerald-400">
            <Activity className="w-4 h-4" />
            <span>Canlı WebSocket Bağlı</span>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          
          {/* PR Giriş Formu */}
          <section className="bg-slate-900/60 border border-slate-800 p-6 rounded-2xl">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              <PlusCircle className="w-5 h-5 text-indigo-400" />
              Yeni PR Gir (Bench Press)
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  Ağırlık (kg)
                </label>
                <input
                  type="number"
                  step="0.5"
                  required
                  placeholder="Örn: 100"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500 transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  Tekrar Sayısı
                </label>
                <input
                  type="number"
                  required
                  placeholder="Örn: 5"
                  value={reps}
                  onChange={(e) => setReps(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500 transition"
                />
              </div>

              <button
                type="submit"
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded-xl transition cursor-pointer"
              >
                PR Kaydet ve Yayınla
              </button>

              {statusMsg && (
                <p className="text-center text-sm font-semibold text-emerald-400 animate-bounce mt-2">
                  {statusMsg}
                </p>
              )}
            </form>
          </section>

          {/* Liderlik Tablosu */}
          <section className="bg-slate-900/60 border border-slate-800 p-6 rounded-2xl">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" />
              Bench Press Liderlik Tablosu
            </h2>

            <div className="space-y-3">
              {leaderboard.length === 0 ? (
                <p className="text-slate-500 text-sm">Henüz kayıt bulunmuyor.</p>
              ) : (
                leaderboard.map((item) => (
                  <div
                    key={item.rank}
                    className="flex items-center justify-between p-3.5 bg-slate-950/80 border border-slate-800/80 rounded-xl"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-slate-800 text-xs font-bold text-slate-300">
                        #{item.rank}
                      </span>
                      <span className="font-semibold text-slate-200">{item.username}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-lg font-black text-amber-400">{item.score}</span>
                      <span className="text-xs text-slate-500 ml-1">kg 1RM</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

        </div>

        {/* Canlı Akış Bildirimleri */}
        {notifications.length > 0 && (
          <section className="bg-slate-900/40 border border-slate-800/60 p-6 rounded-2xl">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-2">
              <Activity className="w-4 h-4 text-orange-400" />
              Canlı Aktivite Akışı
            </h3>
            <div className="space-y-2">
              {notifications.map((notif, index) => (
                <div
                  key={index}
                  className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-sm flex items-center justify-between"
                >
                  <div>
                    <span className="font-bold text-indigo-400">{notif.username}</span>,{' '}
                    <span className="text-slate-300">{notif.exercise}</span> egzersizinde{' '}
                    <span className="text-white font-semibold">{notif.weight}kg x {notif.reps}</span> yaptı!
                  </div>
                  <div className="text-xs font-bold text-emerald-400">
                    1RM: {notif.oneRepMax} kg
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

      </div>
    </div>
  );
}