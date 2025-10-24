/*
  Warnings:

  - Added the required column `supplier_name` to the `File` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "File" ADD COLUMN     "supplier_name" TEXT NOT NULL;
