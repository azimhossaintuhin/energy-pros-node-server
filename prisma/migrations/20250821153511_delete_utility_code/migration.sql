/*
  Warnings:

  - You are about to drop the column `priceDate` on the `DirectEnergy` table. All the data in the column will be lost.
  - You are about to drop the column `utilityCode` on the `DirectEnergy` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "DirectEnergy" DROP COLUMN "priceDate",
DROP COLUMN "utilityCode";
