/*
  Warnings:

  - You are about to drop the `OhioData` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropTable
DROP TABLE "OhioData";

-- CreateTable
CREATE TABLE "Ohio" (
    "id" SERIAL NOT NULL,
    "fileId" INTEGER NOT NULL,
    "utility" TEXT NOT NULL,
    "startMonth" TEXT NOT NULL,
    "billCopyDescription" TEXT NOT NULL,
    "term" INTEGER NOT NULL,
    "annualVolumeKWh" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Ohio_pkey" PRIMARY KEY ("id")
);
