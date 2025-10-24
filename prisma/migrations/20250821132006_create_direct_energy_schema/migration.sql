/*
  Warnings:

  - You are about to drop the `direct_energy` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "direct_energy" DROP CONSTRAINT "direct_energy_fileId_fkey";

-- DropTable
DROP TABLE "direct_energy";

-- CreateTable
CREATE TABLE "DirectEnergy" (
    "id" SERIAL NOT NULL,
    "fileId" INTEGER NOT NULL,
    "state" TEXT NOT NULL,
    "utility" TEXT NOT NULL,
    "utilityCode" TEXT NOT NULL,
    "rateClass" TEXT NOT NULL,
    "startMonth" TEXT NOT NULL,
    "term" INTEGER NOT NULL,
    "price" DECIMAL(65,5) NOT NULL,
    "priceUnit" TEXT NOT NULL DEFAULT 'kWh',
    "annualVolume" TEXT NOT NULL,
    "annualVolume_low" INTEGER NOT NULL,
    "annualVolume_high" INTEGER NOT NULL,
    "supplier_name" TEXT NOT NULL DEFAULT 'Direct Energy',
    "productType" TEXT,
    "billCopy" TEXT NOT NULL,
    "notes" TEXT,
    "priceDate" TIMESTAMP(3),

    CONSTRAINT "DirectEnergy_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "DirectEnergy" ADD CONSTRAINT "DirectEnergy_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "File"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
