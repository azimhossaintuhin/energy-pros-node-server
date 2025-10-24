/*
  Warnings:

  - You are about to drop the `ExcelFile` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `ExcelFileData` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "ExcelFileData" DROP CONSTRAINT "ExcelFileData_excelFileId_fkey";

-- DropTable
DROP TABLE "ExcelFile";

-- DropTable
DROP TABLE "ExcelFileData";
