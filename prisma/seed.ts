import { PrismaClient } from '@prisma/client'
import { defaultPersonas } from '../src/lib/default-personas'

const prisma = new PrismaClient()

async function main() {
  console.log('开始初始化默认AI人设...')

  for (const persona of defaultPersonas) {
    await prisma.aIPersona.upsert({
      where: { id: `default-${persona.name}` },
      update: persona,
      create: {
        ...persona,
      },
    })
    console.log(`✓ 已创建人设: ${persona.name}`)
  }

  console.log('初始化完成!')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
