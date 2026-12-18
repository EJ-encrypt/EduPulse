import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const existingSchool = await prisma.school.findFirst({
    where: {
      name: 'EduPulse Demo School',
    },
  });

  if (existingSchool) {
    console.log('School already exists:', existingSchool);
    return;
  }

  const school = await prisma.school.create({
    data: {
      name: 'EduPulse Demo School',
    },
  });

  console.log('School created:', school);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
