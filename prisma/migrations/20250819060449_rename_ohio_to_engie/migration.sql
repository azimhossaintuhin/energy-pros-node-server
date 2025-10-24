/*
  Warnings:

  - You are about to drop the `Ohio` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "Ohio" DROP CONSTRAINT "Ohio_fileId_fkey";

-- DropTable
DROP TABLE "Ohio";

-- CreateTable
CREATE TABLE "Engie" (
    "id" SERIAL NOT NULL,
    "fileId" INTEGER NOT NULL,
    "state" TEXT NOT NULL,
    "utility" TEXT NOT NULL,
    "startMonth" TEXT NOT NULL,
    "billCopy" TEXT NOT NULL,
    "notes" TEXT NOT NULL,
    "term" INTEGER NOT NULL,
    "price" DECIMAL(65,5) NOT NULL,
    "annualVolume" TEXT NOT NULL,
    "annualVolume_low" INTEGER NOT NULL,
    "annualVolume_high" INTEGER NOT NULL,

    CONSTRAINT "Engie_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "Engie" ADD CONSTRAINT "Engie_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "File"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
