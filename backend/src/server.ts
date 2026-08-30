import Fastify from 'fastify';
import cors from '@fastify/cors';
import websocket from '@fastify/websocket';
import { PrismaClient } from '@prisma/client';
import Redis from 'ioredis';
import { z } from 'zod';

const fastify = Fastify({ logger: true });
const prisma = new PrismaClient();
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

fastify.register(cors, { origin: true });
fastify.register(websocket);

// Aktif WebSocket bağlantılarını tutan küme
const connectedClients = new Set<any>();

// WebSocket Uç Noktası: Canlı PR Akışı
fastify.register(async function (fastifyInstance) {
  fastifyInstance.get('/ws/feed', { websocket: true }, (socket, req) => {
    connectedClients.add(socket);
    fastify.log.info('Yeni bir istemci WebSocket akışına bağlandı.');

    socket.on('close', () => {
      connectedClients.delete(socket);
      fastify.log.info('İstemci bağlantısı kapandı.');
    });
  });
});

// Tüm bağlı kullanıcılara anlık mesaj fırlatan yardımcı fonksiyon
function broadcastPR(eventData: object) {
  const payload = JSON.stringify(eventData);
  for (const client of connectedClients) {
    if (client.readyState === 1) { // 1 = OPEN
      client.send(payload);
    }
  }
}

// Sağlık Kontrolü
fastify.get('/health', async () => {
  return { status: 'ok', timestamp: new Date() };
});

// Kullanıcı Oluşturma
const createUserSchema = z.object({
  username: z.string().min(3),
  email: z.string().email(),
  weight: z.number().optional()
});

fastify.post('/users', async (request, reply) => {
  const parseResult = createUserSchema.safeParse(request.body);
  if (!parseResult.success) {
    return reply.status(400).send(parseResult.error);
  }

  const user = await prisma.user.create({
    data: parseResult.data
  });

  return reply.status(201).send(user);
});

// Egzersiz Ekleme
const createExerciseSchema = z.object({
  name: z.string(),
  category: z.string()
});

fastify.post('/exercises', async (request, reply) => {
  const parseResult = createExerciseSchema.safeParse(request.body);
  if (!parseResult.success) {
    return reply.status(400).send(parseResult.error);
  }

  const exercise = await prisma.exercise.create({
    data: parseResult.data
  });

  return reply.status(201).send(exercise);
});

// PR Kaydetme + 1RM Hesaplama + Redis + WebSocket Canlı Yayını
const recordSchema = z.object({
  userId: z.string().uuid(),
  exerciseId: z.string().uuid(),
  weight: z.number().positive(),
  reps: z.number().int().positive()
});

fastify.post('/records', async (request, reply) => {
  const parseResult = recordSchema.safeParse(request.body);
  if (!parseResult.success) {
    return reply.status(400).send(parseResult.error);
  }

  const { userId, exerciseId, weight, reps } = parseResult.data;

  // Brzycki 1RM Formülü: weight * (36 / (37 - reps))
  const calculated1RM = reps === 1 ? weight : weight * (36 / (37 - reps));
  const oneRepMax = parseFloat(calculated1RM.toFixed(2));

  const record = await prisma.pRRecord.create({
    data: {
      userId,
      exerciseId,
      weight,
      reps,
      oneRepMax
    },
    include: {
      user: true,
      exercise: true
    }
  });

  const leaderboardKey = `leaderboard:${exerciseId}`;
  await redis.zadd(leaderboardKey, oneRepMax, userId);

  // Canlı yayına bildirimi fırlat
  // 125-132. satırlar arası:
  broadcastPR({
    type: 'NEW_PR',
    username: record.user.username,
    exercise: record.exercise.name,
    weight,
    reps,
    oneRepMax,
    createdAt: record.date
  });
  return reply.status(201).send({ record, oneRepMax });
});

// Liderlik Tablosunu Getirme (Top 10)
fastify.get('/leaderboard/:exerciseId', async (request, reply) => {
  const { exerciseId } = request.params as { exerciseId: string };
  const leaderboardKey = `leaderboard:${exerciseId}`;

  const topUsers = await redis.zrevrange(leaderboardKey, 0, 9, 'WITHSCORES');

  const results = [];
  for (let i = 0; i < topUsers.length; i += 2) {
    const userId = topUsers[i];
    const score = parseFloat(topUsers[i + 1]);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (user) {
      results.push({
        rank: i / 2 + 1,
        username: user.username,
        score
      });
    }
  }

  return { exerciseId, leaderboard: results };
});

const start = async () => {
  try {
    const port = Number(process.env.PORT) || 3000;
    await fastify.listen({ port, host: '0.0.0.0' });
    console.log(`🚀 Server is running on http://localhost:${port}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();