/*
  Warnings:

  - You are about to drop the column `billCopy` on the `DirectEnergy` table. All the data in the column will be lost.
  - You are about to drop the column `zone` on the `DirectEnergy` table. All the data in the column will be lost.
  - Added the required column `billingMethod` to the `DirectEnergy` table without a default value. This is not possible if the table is not empty.
  - Added the required column `whichZone` to the `DirectEnergy` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "DirectEnergy" DROP COLUMN "billCopy",
DROP COLUMN "zone",
ADD COLUMN     "billingMethod" TEXT NOT NULL,
ADD COLUMN     "whichZone" TEXT NOT NULL;
