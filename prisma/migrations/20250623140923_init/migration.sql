/*
  Warnings:

  - You are about to alter the column `price` on the `Ohio` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(65,4)`.

*/
-- AlterTable
ALTER TABLE "Ohio" ALTER COLUMN "price" SET DATA TYPE DECIMAL(65,4);
