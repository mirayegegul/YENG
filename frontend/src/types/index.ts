export interface User {
  id: string;
  username: string;
  email: string;
  weight?: number;
  gender?: 'male' | 'female';
}

export interface Exercise {
  id: string;
  name: string;
  category: string;
}

export interface PRRecord {
  id: string;
  userId: string;
  exerciseId: string;
  weight: number;
  reps: number;
  oneRepMax: number;
  exercise?: Exercise;
}

export interface LeaderboardEntry {
  rank: number;
  username: string;
  score: number;
}