import React, { useState } from 'react';
import axios from 'axios';
import { api } from '../api/client';
import type { Exercise } from '../types';
import { X, Plus, Dumbbell } from 'lucide-react';

interface AddPRModalProps {
  isOpen: boolean;
  onClose: () => void;
  exercises: Exercise[];
  onPRAdded: () => void;
}

export const AddPRModal: React.FC<AddPRModalProps> = ({
  isOpen,
  onClose,
  exercises,
  onPRAdded,
}) => {
  const [exerciseId, setExerciseId] = useState<string>(exercises[0]?.id || '');
  const [weight, setWeight] = useState<string>('');
  const [reps, setReps] = useState<string>('1');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  if (!isOpen) return null;

  const numericWeight = parseFloat(weight) || 0;
  const numericReps = parseInt(reps, 10) || 1;
  const estimated1RM =
    numericWeight > 0 ? Math.round(numericWeight * (1 + numericReps / 30) * 10) / 10 : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!numericWeight || numericWeight <= 0) {
      setError('Geçerli bir ağırlık girin.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await api.post('/records', {
        exerciseId: exerciseId || exercises[0]?.id,
        weight: numericWeight,
        reps: numericReps,
      });
      onPRAdded();
      onClose();
    } catch (err: unknown) {
      if (axios.isAxiosError(err) && err.response?.data?.error) {
        setError(err.response.data.error);
      } else {
        setError('PR kaydedilirken bir hata oluştu.');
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
          <Dumbbell className="w-5 h-5 text-gym-accent" />
          <span>Yeni PR Ekle</span>
        </div>

        {error && (
          <div className="bg-gym-red/10 border border-gym-red/30 text-gym-red text-sm p-3 rounded-lg mb-4">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-gray-400 text-xs font-semibold mb-1 uppercase">
              Egzersiz
            </label>
            <select
              value={exerciseId}
              onChange={(e) => setExerciseId(e.target.value)}
              className="w-full bg-gym-bg border border-gym-border text-white text-sm rounded-lg p-2.5 focus:outline-none focus:border-gym-accent"
            >
              {exercises.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-gray-400 text-xs font-semibold mb-1 uppercase">
                Ağırlık (kg)
              </label>
              <input
                type="number"
                step="0.5"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                placeholder="100"
                className="w-full bg-gym-bg border border-gym-border text-white text-sm rounded-lg p-2.5 focus:outline-none focus:border-gym-accent"
                required
              />
            </div>
            <div>
              <label className="block text-gray-400 text-xs font-semibold mb-1 uppercase">
                Tekrar
              </label>
              <input
                type="number"
                min="1"
                max="30"
                value={reps}
                onChange={(e) => setReps(e.target.value)}
                className="w-full bg-gym-bg border border-gym-border text-white text-sm rounded-lg p-2.5 focus:outline-none focus:border-gym-accent"
                required
              />
            </div>
          </div>

          {estimated1RM > 0 && (
            <div className="bg-gym-bg border border-gym-accent/30 rounded-lg p-3 text-center">
              <span className="text-gray-400 text-xs block">Tahmini 1RM (Epley)</span>
              <span className="text-gym-accent font-bold font-mono text-xl">
                {estimated1RM} kg
              </span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gym-accent hover:bg-blue-600 text-white font-semibold py-2.5 rounded-lg transition-colors flex items-center justify-center gap-2 mt-4"
          >
            <Plus className="w-4 h-4" />
            <span>{loading ? 'Kaydediliyor...' : 'PR Kaydet ve Clash Başlat'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};