-- CreateTable
CREATE TABLE "ExcelFile" (
    "id" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),

    CONSTRAINT "ExcelFile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExcelFileData" (
    "id" TEXT NOT NULL,
    "excelFileId" TEXT NOT NULL,
    "matrixDate" TIMESTAMP(3),
    "utility" TEXT,
    "contractStartOptions" JSONB,
    "pricingData" JSONB,
    "hasMultipleZones" BOOLEAN NOT NULL DEFAULT false,
    "zones" JSONB,
    "annualUsage" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExcelFileData_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ExcelFileData_excelFileId_key" ON "ExcelFileData"("excelFileId");

-- AddForeignKey
ALTER TABLE "ExcelFileData" ADD CONSTRAINT "ExcelFileData_excelFileId_fkey" FOREIGN KEY ("excelFileId") REFERENCES "ExcelFile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
