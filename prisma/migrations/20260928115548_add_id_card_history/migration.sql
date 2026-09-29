-- CreateEnum
CREATE TYPE "IdCardHistoryAction" AS ENUM ('ISSUED', 'REVOKED', 'REACTIVATED');

-- CreateTable
CREATE TABLE "IdCardHistory" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "idCardId" UUID NOT NULL,
    "action" "IdCardHistoryAction" NOT NULL,
    "reason" TEXT,
    "performedBy" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IdCardHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "IdCardHistory_companyId_idx" ON "IdCardHistory"("companyId");

-- CreateIndex
CREATE INDEX "IdCardHistory_employeeId_idx" ON "IdCardHistory"("employeeId");

-- CreateIndex
CREATE INDEX "IdCardHistory_idCardId_idx" ON "IdCardHistory"("idCardId");

-- CreateIndex
CREATE INDEX "IdCardHistory_idCardId_createdAt_idx" ON "IdCardHistory"("idCardId", "createdAt");

-- AddForeignKey
ALTER TABLE "IdCardHistory" ADD CONSTRAINT "IdCardHistory_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IdCardHistory" ADD CONSTRAINT "IdCardHistory_companyId_id_fkey" FOREIGN KEY ("companyId", "id") REFERENCES "Employee"("companyId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IdCardHistory" ADD CONSTRAINT "IdCardHistory_idCardId_fkey" FOREIGN KEY ("idCardId") REFERENCES "IdCard"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
