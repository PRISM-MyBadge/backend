-- DropForeignKey
ALTER TABLE "IdCardHistory" DROP CONSTRAINT "IdCardHistory_companyId_id_fkey";

-- AddForeignKey
ALTER TABLE "IdCardHistory" ADD CONSTRAINT "IdCardHistory_companyId_employeeId_fkey" FOREIGN KEY ("companyId", "employeeId") REFERENCES "Employee"("companyId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
