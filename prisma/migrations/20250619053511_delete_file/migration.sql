/*
  Warnings:

  - The primary key for the `File` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `companyId` on the `File` table. All the data in the column will be lost.
  - You are about to drop the column `fileName` on the `File` table. All the data in the column will be lost.
  - You are about to drop the column `fileType` on the `File` table. All the data in the column will be lost.
  - You are about to drop the column `originalName` on the `File` table. All the data in the column will be lost.
  - You are about to drop the column `uploadDate` on the `File` table. All the data in the column will be lost.
  - The `id` column on the `File` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - You are about to drop the `Company` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `PricingData` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `PricingMatrix` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `file_name` to the `File` table without a default value. This is not possible if the table is not empty.
  - Added the required column `mime_type` to the `File` table without a default value. This is not possible if the table is not empty.
  - Added the required column `original_name` to the `File` table without a default value. This is not possible if the table is not empty.
  - Added the required column `size` to the `File` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "File" DROP CONSTRAINT "File_companyId_fkey";

-- DropForeignKey
ALTER TABLE "PricingData" DROP CONSTRAINT "PricingData_companyId_fkey";

-- AlterTable
ALTER TABLE "File" DROP CONSTRAINT "File_pkey",
DROP COLUMN "companyId",
DROP COLUMN "fileName",
DROP COLUMN "fileType",
DROP COLUMN "originalName",
DROP COLUMN "uploadDate",
ADD COLUMN     "file_name" TEXT NOT NULL,
ADD COLUMN     "mime_type" TEXT NOT NULL,
ADD COLUMN     "original_name" TEXT NOT NULL,
ADD COLUMN     "size" INTEGER NOT NULL,
ADD COLUMN     "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
ADD CONSTRAINT "File_pkey" PRIMARY KEY ("id");

-- DropTable
DROP TABLE "Company";

-- DropTable
DROP TABLE "PricingData";

-- DropTable
DROP TABLE "PricingMatrix";
