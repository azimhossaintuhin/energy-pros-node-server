-- CreateTable
CREATE TABLE "direct_energy" (
    "id" SERIAL NOT NULL,
    "fileId" INTEGER NOT NULL,
    "state" TEXT NOT NULL,
    "utility" TEXT NOT NULL,
    "utilityCode" TEXT NOT NULL,
    "rateClass" TEXT NOT NULL,
    "startMonth" TEXT NOT NULL,
    "term" INTEGER NOT NULL,
    "price" DECIMAL(65,5) NOT NULL,
    "priceUnit" TEXT NOT NULL DEFAULT 'kWh',
    "annualVolume" TEXT NOT NULL,
    "annualVolume_low" INTEGER NOT NULL,
    "annualVolume_high" INTEGER NOT NULL,
    "supplier_name" TEXT NOT NULL DEFAULT 'Direct Energy',
    "productType" TEXT,
    "billCopy" TEXT NOT NULL,
    "notes" TEXT,
    "priceDate" TIMESTAMP(3),

    CONSTRAINT "direct_energy_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "direct_energy" ADD CONSTRAINT "direct_energy_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "File"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
