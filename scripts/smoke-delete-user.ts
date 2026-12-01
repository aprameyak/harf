import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const id = process.argv[2];

async function main() {
    if (!id)
        throw new Error("user id required");
    await prisma.user.delete({ where: { id } });
}

main()
    .catch((error) => {
        console.error(error);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
