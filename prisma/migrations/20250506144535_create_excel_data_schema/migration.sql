-- CreateTable
CREATE TABLE "ExcelData" (
    "id" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "utility" TEXT,
    "zone" TEXT,
    "matrixDate" TIMESTAMP(3),
    "annualUsage" DOUBLE PRECISION,
    "terms" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExcelData_pkey" PRIMARY KEY ("id")
);
