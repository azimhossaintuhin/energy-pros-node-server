/*
  Warnings:

  - You are about to drop the column `annualVolumeKWh` on the `Ohio` table. All the data in the column will be lost.
  - You are about to drop the column `billCopyDescription` on the `Ohio` table. All the data in the column will be lost.
  - You are about to drop the column `createdAt` on the `Ohio` table. All the data in the column will be lost.
  - Added the required column `annualVolume` to the `Ohio` table without a default value. This is not possible if the table is not empty.
  - Added the required column `billCopy` to the `Ohio` table without a default value. This is not possible if the table is not empty.
  - Added the required column `price` to the `Ohio` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Ohio" DROP COLUMN "annualVolumeKWh",
DROP COLUMN "billCopyDescription",
DROP COLUMN "createdAt",
ADD COLUMN     "annualVolume" TEXT NOT NULL,
ADD COLUMN     "billCopy" TEXT NOT NULL,
ADD COLUMN     "price" DECIMAL(65,30) NOT NULL;

-- AddForeignKey
ALTER TABLE "Ohio" ADD CONSTRAINT "Ohio_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "File"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
