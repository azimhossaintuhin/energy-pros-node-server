/*
  Warnings:

  - Added the required column `annualVolume_high` to the `Ohio` table without a default value. This is not possible if the table is not empty.
  - Added the required column `annualVolume_low` to the `Ohio` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Ohio" ADD COLUMN     "annualVolume_high" INTEGER NOT NULL,
ADD COLUMN     "annualVolume_low" INTEGER NOT NULL;
