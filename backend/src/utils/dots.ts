export function calculateDots(bodyWeightKg: number, totalLiftedKg: number, gender: 'male' | 'female' = 'male'): number {
  if (bodyWeightKg <= 0 || totalLiftedKg <= 0) return 0;

  // DOTS Katsayıları
  const maleCoeffs = {
    a: -307.27206,
    b: 24.3724,
    c: -0.19708,
    d: 0.0007323,
    e: -0.0000010186,
  };

  const femaleCoeffs = {
    a: -57.96288,
    b: 13.6175,
    c: -0.11266,
    d: 0.000515856,
    e: -0.0000010706,
  };

  const c = gender === 'female' ? femaleCoeffs : maleCoeffs;
  const bw = bodyWeightKg;

  const denominator =
    c.a +
    c.b * bw +
    c.c * Math.pow(bw, 2) +
    c.d * Math.pow(bw, 3) +
    c.e * Math.pow(bw, 4);

  const dotsScore = (500 / denominator) * totalLiftedKg;
  return Math.round(dotsScore * 100) / 100;
}