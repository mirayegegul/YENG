import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { Exercise, LeaderboardEntry } from '../types';
import { Trophy, Medal } from 'lucide-react';

interface LeaderboardProps {
  exercises: Exercise[];
  selectedExerciseId: string;
  onSelectExercise: (id: string) => void;
}

export const Leaderboard: React.FC<LeaderboardProps> = ({
  exercises,
  selectedExerciseId,
  onSelectExercise,
}) => {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    if (!selectedExerciseId) return;

    const fetchLeaderboard = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/leaderboard/${selectedExerciseId}`);
        setLeaderboard(res.data.leaderboard);
      } catch (err) {
        console.error('Liderlik tablosu alınamadı:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchLeaderboard();
  }, [selectedExerciseId]);

  const getRankBadge = (rank: number) => {
    switch (rank) {
      case 1:
        return <Medal className="w-5 h-5 text-yellow-400" />;
      case 2:
        return <Medal className="w-5 h-5 text-gray-300" />;
      case 3:
        return <Medal className="w-5 h-5 text-amber-600" />;
      default:
        return <span className="font-mono text-gray-400 font-bold text-sm w-5 text-center">{rank}</span>;
    }
  };

  return (
    <div className="bg-gym-card border border-gym-border rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 text-white font-bold text-lg">
          <Trophy className="w-5 h-5 text-gym-gold" />
          <span>Liderlik Tablosu</span>
        </div>
        <select
          value={selectedExerciseId}
          onChange={(e) => onSelectExercise(e.target.value)}
          className="bg-gym-bg border border-gym-border text-white text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:border-gym-accent"
        >
          {exercises.map((ex) => (
            <option key={ex.id} value={ex.id}>
              {ex.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="text-center py-8 text-gray-500 text-sm">Sıralama yükleniyor...</div>
      ) : leaderboard.length === 0 ? (
        <div className="text-center py-8 text-gray-500 text-sm">Henüz bu egzersizde PR girilmemiş.</div>
      ) : (
        <div className="divide-y divide-gym-border/50">
          {leaderboard.map((item) => (
            <div
              key={item.rank}
              className="flex items-center justify-between py-3 px-2 hover:bg-gym-bg/40 rounded-lg transition-colors"
            >
              <div className="flex items-center gap-3">
                {getRankBadge(item.rank)}
                <span className="text-white font-semibold text-sm">@{item.username}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-gym-accent font-bold font-mono text-base">{item.score}</span>
                <span className="text-gray-400 text-xs">kg (1RM)</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};