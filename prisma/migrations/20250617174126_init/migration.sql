-- CreateTable
CREATE TABLE "PricingMatrix" (
    "id" SERIAL NOT NULL,
    "matrixDate" TIMESTAMP(3) NOT NULL,
    "state" TEXT NOT NULL,
    "utility" TEXT NOT NULL,
    "startMonth" TIMESTAMP(3) NOT NULL,
    "contractStart" TIMESTAMP(3) NOT NULL,
    "term" INTEGER NOT NULL,
    "priceWithoutAdder" DOUBLE PRECISION NOT NULL,
    "rate" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PricingMatrix_pkey" PRIMARY KEY ("id")
);
