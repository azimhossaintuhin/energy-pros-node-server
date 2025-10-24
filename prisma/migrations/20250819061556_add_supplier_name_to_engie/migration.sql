/*
  Warnings:

  - Added the required column `supplier_name` to the `Engie` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Engie" ADD COLUMN     "supplier_name" TEXT NOT NULL;
