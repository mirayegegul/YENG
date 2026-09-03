import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const exercises = [
    { name: 'Bench Press', category: 'Chest' },
    { name: 'Squat', category: 'Legs' },
    { name: 'Deadlift', category: 'Back' },
    { name: 'Overhead Press', category: 'Shoulders' },
  ];

  for (const ex of exercises) {
    const existing = await prisma.exercise.findFirst({ where: { name: ex.name } });
    if (!existing) {
      await prisma.exercise.create({ data: ex });
    }
  }

  console.log('✅ Egzersizler başarıyla eklendi!');
}

main()
  .catch((e) => console.error(e))
  .finally(async () => {
    await prisma.$disconnect();
  });