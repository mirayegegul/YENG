import Fastify, { FastifyRequest, FastifyReply } from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import websocket from '@fastify/websocket';
import { PrismaClient } from '@prisma/client';
import Redis from 'ioredis';
import bcrypt from 'bcryptjs';
import { calculateDots } from './utils/dots';

const prisma = new PrismaClient();
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

const fastify = Fastify({
  logger: true,
});

// Middleware & Eklentiler
fastify.register(cors, {
  origin: true,
});

fastify.register(jwt, {
  secret: process.env.JWT_SECRET || 'gym-pr-clash-super-secret-key-2026',
});

fastify.register(websocket);

// JWT Doğrulama Dekoratörü
fastify.decorate('authenticate', async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    await request.jwtVerify();
  } catch (err) {
    reply.status(401).send({ error: 'Yetkisiz erişim. Lütfen giriş yapın.' });
  }
});

// ------------------- AUTH ROTALARI -------------------

// Kayıt Ol (Register)
fastify.post('/auth/register', async (request, reply) => {
  const { username, email, password, weight, gender } = request.body as {
    username: string;
    email: string;
    password: string;
    weight?: number;
    gender?: string;
  };

  if (!username || !email || !password) {
    return reply.status(400).send({ error: 'Kullanıcı adı, e-posta ve şifre zorunludur.' });
  }

  // Instagram tarzı kullanıcı adı format doğrulaması
  const usernameRegex = /^[a-z0-9._]{3,30}$/;
  if (!usernameRegex.test(username)) {
    return reply.status(400).send({
      error: 'Kullanıcı adı 3-30 karakter olmalı, sadece küçük harf, rakam, nokta ve alt çizgi içermelidir.',
    });
  }

  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [{ email }, { username }],
    },
  });

  if (existingUser) {
    return reply.status(400).send({ error: 'Bu kullanıcı adı veya e-posta adresi zaten kullanımda.' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const newUser = (await prisma.user.create({
    data: {
      username,
      email,
      password: hashedPassword,
      weight: weight ? parseFloat(weight.toString()) : 75.0,
      gender: gender === 'female' ? 'female' : 'male',
    } as any,
  })) as { id: string; username: string; email: string; weight?: number | null; gender?: string | null };

  const token = fastify.jwt.sign({
    id: newUser.id,
    username: newUser.username,
    email: newUser.email,
  });

  return reply.send({
    token,
    user: {
      id: newUser.id,
      username: newUser.username,
      email: newUser.email,
      weight: newUser.weight,
      gender: newUser.gender || 'male',
    },
  });
});

// Giriş Yap (Login - Email veya Username ile)
fastify.post('/auth/login', async (request, reply) => {
  const { email, password } = request.body as { email: string; password: string };

  if (!email || !password) {
    return reply.status(400).send({ error: 'E-posta/Kullanıcı adı ve şifre zorunludur.' });
  }

  const identifier = email.toLowerCase().trim();

  const user = (await prisma.user.findFirst({
    where: {
      OR: [{ email: identifier }, { username: identifier }],
    },
  })) as {
    id: string;
    username: string;
    email: string;
    password?: string;
    weight?: number | null;
    gender?: string | null;
  } | null;

  if (!user || !user.password) {
    return reply.status(400).send({ error: 'Geçersiz kullanıcı adı/e-posta veya şifre.' });
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    return reply.status(400).send({ error: 'Geçersiz kullanıcı adı/e-posta veya şifre.' });
  }

  const token = fastify.jwt.sign({
    id: user.id,
    username: user.username,
    email: user.email,
  });

  return reply.send({
    token,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      weight: user.weight,
      gender: user.gender || 'male',
    },
  });
});

// ------------------- EGZERSİZ & PR ROTALARI -------------------

// Egzersizleri Getir
fastify.get('/exercises', async (_request, reply) => {
  const exercises = await prisma.exercise.findMany();
  return reply.send({ exercises });
});

// PR Kaydet
fastify.post('/records', { onRequest: [(fastify as any).authenticate] }, async (request, reply) => {
  const { exerciseId, weight, reps } = request.body as {
    exerciseId: string;
    weight: number;
    reps: number;
  };
  const userPayload = request.user as { id: string; username: string };

  if (!exerciseId || !weight || !reps) {
    return reply.status(400).send({ error: 'Egzersiz, kilo ve tekrar zorunludur.' });
  }

  // Epley Formülü: 1RM = Weight * (1 + Reps / 30)
  const oneRepMax = Math.round(weight * (1 + reps / 30) * 10) / 10;

  // Kullanıcının vücut ağırlığını ve cinsiyetini dinamik olarak al
  const user = (await prisma.user.findUnique({
    where: { id: userPayload.id },
  })) as { weight?: number | null; gender?: string | null } | null;

  const bodyWeight = user?.weight || 75;
  const userGender = (user?.gender === 'female' ? 'female' : 'male') as 'male' | 'female';
  const dotsScore = calculateDots(bodyWeight, oneRepMax, userGender);

  const record = await prisma.pRRecord.create({
    data: {
      userId: userPayload.id,
      exerciseId,
      weight,
      reps,
      oneRepMax,
    },
    include: { exercise: true },
  });

  // Redis Liderlik Tablosunu Güncelle (1RM Skoru)
  await redis.zadd(`leaderboard:${exerciseId}`, oneRepMax, userPayload.username);

  // WebSocket Canlı Akışa Bildir
  if (fastify.websocketServer) {
    fastify.websocketServer.clients.forEach((client: any) => {
      if (client.readyState === 1) {
        client.send(
          JSON.stringify({
            type: 'NEW_PR',
            username: userPayload.username,
            exercise: record.exercise.name,
            weight,
            reps,
            oneRepMax,
            dotsScore,
          })
        );
      }
    });
  }

  return reply.send({ success: true, record, dotsScore });
});

// PR Sil (Kayıt silinince Redis liderlik tablosunu kullanıcının en iyi kalan skoruna göre güncelle)
fastify.delete('/records/:id', { onRequest: [(fastify as any).authenticate] }, async (request, reply) => {
  const { id } = request.params as { id: string };
  const userPayload = request.user as { id: string; username: string };

  const record = await prisma.pRRecord.findUnique({
    where: { id },
  });

  if (!record) {
    return reply.status(404).send({ error: 'PR kaydı bulunamadı.' });
  }

  if (record.userId !== userPayload.id) {
    return reply.status(403).send({ error: 'Bu kaydı silme yetkiniz yok.' });
  }

  // Kaydı veritabanından sil
  await prisma.pRRecord.delete({ where: { id } });

  // Kullanıcının bu egzersizdeki kalan en yüksek 1RM kaydını bul
  const bestRemainingRecord = await prisma.pRRecord.findFirst({
    where: {
      userId: userPayload.id,
      exerciseId: record.exerciseId,
    },
    orderBy: {
      oneRepMax: 'desc',
    },
  });

  if (bestRemainingRecord) {
    // Kalan en iyi skoru Redis'e yaz
    await redis.zadd(`leaderboard:${record.exerciseId}`, bestRemainingRecord.oneRepMax, userPayload.username);
  } else {
    // Başka PR kalmadıysa kullanıcıyı liderlik tablosundan çıkar
    await redis.zrem(`leaderboard:${record.exerciseId}`, userPayload.username);
  }

  return reply.send({ success: true, message: 'PR kaydı başarıyla silindi ve sıralama güncellendi.' });
});

// PR Güncelle (Ağırlık veya tekrar düzeltme)
fastify.patch('/records/:id', { onRequest: [(fastify as any).authenticate] }, async (request, reply) => {
  const { id } = request.params as { id: string };
  const { weight, reps } = request.body as { weight?: number; reps?: number };
  const userPayload = request.user as { id: string; username: string };

  const existingRecord = await prisma.pRRecord.findUnique({
    where: { id },
  });

  if (!existingRecord) {
    return reply.status(404).send({ error: 'PR kaydı bulunamadı.' });
  }

  if (existingRecord.userId !== userPayload.id) {
    return reply.status(403).send({ error: 'Bu kaydı güncelleme yetkiniz yok.' });
  }

  const newWeight = weight ?? existingRecord.weight;
  const newReps = reps ?? existingRecord.reps;
  const newOneRepMax = Math.round(newWeight * (1 + newReps / 30) * 10) / 10;

  const updatedRecord = await prisma.pRRecord.update({
    where: { id },
    data: {
      weight: newWeight,
      reps: newReps,
      oneRepMax: newOneRepMax,
    },
    include: { exercise: true },
  });

  // Kullanıcının bu egzersizdeki en yüksek rekorunu kontrol et ve Redis'i güncelle
  const bestRecord = await prisma.pRRecord.findFirst({
    where: {
      userId: userPayload.id,
      exerciseId: existingRecord.exerciseId,
    },
    orderBy: {
      oneRepMax: 'desc',
    },
  });

  if (bestRecord) {
    await redis.zadd(`leaderboard:${existingRecord.exerciseId}`, bestRecord.oneRepMax, userPayload.username);
  }

  return reply.send({ success: true, record: updatedRecord });
});

// Liderlik Tablosunu Getir
fastify.get('/leaderboard/:exerciseId', async (request, reply) => {
  const { exerciseId } = request.params as { exerciseId: string };

  const topScores = await redis.zrevrange(`leaderboard:${exerciseId}`, 0, 9, 'WITHSCORES');

  const leaderboard = [];
  for (let i = 0; i < topScores.length; i += 2) {
    leaderboard.push({
      rank: Math.floor(i / 2) + 1,
      username: topScores[i],
      score: parseFloat(topScores[i + 1]),
    });
  }

  return reply.send({ leaderboard });
});

// Kullanıcının Egzersiz PR Geçmişini Getir
fastify.get('/users/:userId/exercises/:exerciseId/history', async (request, reply) => {
  const { userId, exerciseId } = request.params as { userId: string; exerciseId: string };

  const history = await prisma.pRRecord.findMany({
    where: {
      userId,
      exerciseId,
    },
    orderBy: {
      id: 'asc',
    },
  });

  return reply.send({ history });
});

// Giriş Yapan Kullanıcının Profilini ve Total DOTS Skorunu Getir
fastify.get('/users/me', { onRequest: [(fastify as any).authenticate] }, async (request, reply) => {
  const userPayload = request.user as { id: string; username: string };

  const user = (await prisma.user.findUnique({
    where: { id: userPayload.id },
    include: {
      records: {
        include: { exercise: true },
        orderBy: { oneRepMax: 'desc' },
      },
    },
  })) as any;

  if (!user) {
    return reply.status(404).send({ error: 'Kullanıcı bulunamadı.' });
  }

  // Her egzersiz için sadece en yüksek 1RM kaydını al
  const bestRecordsMap = new Map<string, any>();
  for (const record of user.records) {
    if (!bestRecordsMap.has(record.exerciseId)) {
      bestRecordsMap.set(record.exerciseId, record);
    }
  }

  const bestRecords = Array.from(bestRecordsMap.values());

  // Kullanıcının tüm en iyi kaldırışlarının toplamı
  const totalLiftedWeight = bestRecords.reduce((sum, r) => sum + r.oneRepMax, 0);

  const bodyWeight = user.weight || 75;
  const userGender = user.gender === 'female' ? 'female' : 'male';
  const totalDots = calculateDots(bodyWeight, totalLiftedWeight, userGender);

  return reply.send({
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      weight: user.weight,
      gender: user.gender || 'male',
    },
    totalDots,
    bestRecords,
  });
});

// ------------------- WEBSOCKET CANLI AKIŞ -------------------

fastify.register(async function (fastifyInstance) {
  fastifyInstance.get('/ws/feed', { websocket: true }, (socket: any) => {
    socket.send(
      JSON.stringify({
        type: 'CONNECTED',
        message: 'Canlı PR akışına başarıyla bağlanıldı.',
      })
    );
  });
});

// ------------------- SUNUCUYU BAŞLAT -------------------

const start = async () => {
  try {
    const port = Number(process.env.PORT) || 3000;
    await fastify.listen({ port, host: '0.0.0.0' });
    console.log(`🚀 Gym PR Clash Backend çalışıyor: http://localhost:${port}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();