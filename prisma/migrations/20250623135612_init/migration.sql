/*
  Warnings:

  - Added the required column `notes` to the `Ohio` table without a default value. This is not possible if the table is not empty.
  - Added the required column `state` to the `Ohio` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Ohio" ADD COLUMN     "notes" TEXT NOT NULL,
ADD COLUMN     "state" TEXT NOT NULL;
