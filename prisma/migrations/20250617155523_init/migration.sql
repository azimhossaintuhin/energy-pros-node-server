-- CreateTable
CREATE TABLE "OhioPricing" (
    "id" SERIAL NOT NULL,
    "matrixDate" TIMESTAMP(3) NOT NULL,
    "utility" TEXT NOT NULL,
    "startMonth" TIMESTAMP(3) NOT NULL,
    "contractStartMonth" TIMESTAMP(3) NOT NULL,
    "term" INTEGER NOT NULL,
    "priceWithoutAgentAdder" DOUBLE PRECISION NOT NULL,
    "rate" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "OhioPricing_pkey" PRIMARY KEY ("id")
);
