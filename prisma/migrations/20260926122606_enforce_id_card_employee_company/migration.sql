/*
  Warnings:

  - A unique constraint covering the columns `[companyId,id]` on the table `Employee` will be added. If there are existing duplicate values, this will fail.

*/
-- DropForeignKey
ALTER TABLE "IdCard" DROP CONSTRAINT "IdCard_employeeId_fkey";

-- CreateIndex
CREATE UNIQUE INDEX "Employee_companyId_id_key" ON "Employee"("companyId", "id");

-- AddForeignKey
ALTER TABLE "IdCard" ADD CONSTRAINT "IdCard_companyId_employeeId_fkey" FOREIGN KEY ("companyId", "employeeId") REFERENCES "Employee"("companyId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
