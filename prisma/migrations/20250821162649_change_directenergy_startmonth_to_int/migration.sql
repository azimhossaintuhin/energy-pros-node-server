/*
  Warnings:

  - Changed the type of `startMonth` on the `DirectEnergy` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- AlterTable
ALTER TABLE "DirectEnergy" DROP COLUMN "startMonth",
ADD COLUMN     "startMonth" INTEGER NOT NULL;
