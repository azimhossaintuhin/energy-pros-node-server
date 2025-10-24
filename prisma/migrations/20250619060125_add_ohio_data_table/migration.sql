-- CreateTable
CREATE TABLE "OhioData" (
    "id" SERIAL NOT NULL,
    "startMonth" TEXT NOT NULL,
    "term" INTEGER NOT NULL,
    "utility" TEXT NOT NULL,
    "rate" DOUBLE PRECISION NOT NULL,
    "priceWithoutAgentAdder" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OhioData_pkey" PRIMARY KEY ("id")
);
