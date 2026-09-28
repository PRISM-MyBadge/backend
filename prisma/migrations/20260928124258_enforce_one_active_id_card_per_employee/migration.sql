/*
  Warnings:

  - A unique constraint covering the columns `[employeeId]` on the table `IdCard` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "IdCard_employeeId_key" ON "IdCard"("employeeId") WHERE ("status" = 'ACTIVE');
