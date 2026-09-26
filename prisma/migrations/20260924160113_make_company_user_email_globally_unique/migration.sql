/*
  Warnings:

  - A unique constraint covering the columns `[email]` on the table `CompanyUser` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "CompanyUser_companyId_email_key";

-- AlterTable
ALTER TABLE "Company" ALTER COLUMN "email" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "CompanyUser_email_key" ON "CompanyUser"("email");
