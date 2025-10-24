/*
  Warnings:

  - Added the required column `zone` to the `DirectEnergy` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "DirectEnergy" ADD COLUMN     "zone" TEXT NOT NULL;
