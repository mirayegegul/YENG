import React, { useEffect, useState } from 'react';
import { WS_URL } from '../api/client';
import { Flame, Trophy } from 'lucide-react';

interface FeedItem {
  username: string;
  exercise: string;
  weight: number;
  reps: number;
  oneRepMax: number;
  dotsScore: number;
}

export const LiveFeed: React.FC = () => {
  const [feed, setFeed] = useState<FeedItem[]>([]);

  useEffect(() => {
    const ws = new WebSocket(WS_URL);

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'NEW_PR') {
          setFeed((prev) => [data, ...prev.slice(0, 4)]);
        }
      } catch (err) {
        console.error('WS mesaj hatası:', err);
      }
    };

    return () => ws.close();
  }, []);

  if (feed.length === 0) return null;

  return (
    <div className="bg-gym-card border border-gym-border rounded-xl p-4 mb-6">
      <div className="flex items-center gap-2 mb-3 text-gym-gold font-bold text-sm tracking-wide uppercase">
        <Flame className="w-4 h-4" />
        <span>Canlı PR Akışı</span>
      </div>
      <div className="flex flex-col gap-2">
        {feed.map((item, index) => (
          <div
            key={index}
            className="flex items-center justify-between bg-gym-bg/80 border border-gym-border/50 rounded-lg p-3 text-sm animate-fade-in"
          >
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-gym-accent" />
              <span className="font-semibold text-white">@{item.username}</span>
              <span className="text-gray-400">{item.exercise} rekoru kırdı!</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-gray-300 font-mono">
                {item.weight}kg × {item.reps}
              </span>
              <span className="bg-gym-accent/20 text-gym-accent px-2 py-0.5 rounded font-bold text-xs">
                1RM: {item.oneRepMax}kg
              </span>
              <span className="bg-gym-gold/20 text-gym-gold px-2 py-0.5 rounded font-bold text-xs">
                {item.dotsScore} DOTS
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};