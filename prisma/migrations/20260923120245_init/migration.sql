-- CreateEnum
CREATE TYPE "PlatformRole" AS ENUM ('OWNER');

-- CreateEnum
CREATE TYPE "CompanyUserRole" AS ENUM ('OWNER', 'ADMIN');

-- CreateEnum
CREATE TYPE "CompanyStatus" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ScreeningStatus" AS ENUM ('PENDING', 'CLEAR', 'FLAGGED');

-- CreateEnum
CREATE TYPE "EmployeeStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "IdCardStatus" AS ENUM ('ACTIVE', 'REVOKED');

-- CreateEnum
CREATE TYPE "VerificationResult" AS ENUM ('VERIFIED', 'EMPLOYEE_INACTIVE', 'INVALID_ID_CARD', 'INVALID_ID');

-- CreateEnum
CREATE TYPE "ReservedSlugType" AS ENUM ('PLATFORM', 'SYSTEM');

-- CreateEnum
CREATE TYPE "ProtectedTermType" AS ENUM ('TRADEMARK', 'BRAND', 'GOVERNMENT', 'PROTECTED', 'OTHER');

-- CreateEnum
CREATE TYPE "ProtectedMatchType" AS ENUM ('EXACT', 'CONTAINS', 'PREFIX', 'SUFFIX');

-- CreateEnum
CREATE TYPE "ScreeningMatchType" AS ENUM ('EXACT', 'CONTAINS', 'PREFIX', 'SUFFIX');

-- CreateEnum
CREATE TYPE "ScreeningSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateTable
CREATE TABLE "PlatformUser" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "PlatformRole" NOT NULL DEFAULT 'OWNER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformUser_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Company" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" VARCHAR(30) NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "website" TEXT,
    "logoUrl" TEXT,
    "status" "CompanyStatus" NOT NULL DEFAULT 'PENDING',
    "screeningStatus" "ScreeningStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedById" UUID,
    "reviewedAt" TIMESTAMP(3),
    "reviewNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompanyUser" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "CompanyUserRole" NOT NULL DEFAULT 'ADMIN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompanyUser_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Employee" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "employeeId" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "photoUrl" TEXT,
    "department" TEXT NOT NULL,
    "designation" TEXT NOT NULL,
    "joiningDate" TIMESTAMP(3) NOT NULL,
    "status" "EmployeeStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Employee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IdCard" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "verificationToken" VARCHAR(64) NOT NULL,
    "issueDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "IdCardStatus" NOT NULL DEFAULT 'ACTIVE',
    "revokedAt" TIMESTAMP(3),
    "revokedReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IdCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationLog" (
    "id" UUID NOT NULL,
    "companyId" UUID,
    "employeeId" UUID,
    "idCardId" UUID,
    "result" "VerificationResult" NOT NULL,
    "scannedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ipAddress" TEXT,
    "userAgent" TEXT,

    CONSTRAINT "VerificationLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReservedSlug" (
    "id" UUID NOT NULL,
    "value" VARCHAR(30) NOT NULL,
    "type" "ReservedSlugType" NOT NULL,
    "reason" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReservedSlug_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProtectedTerm" (
    "id" UUID NOT NULL,
    "term" TEXT NOT NULL,
    "type" "ProtectedTermType" NOT NULL,
    "matchType" "ProtectedMatchType" NOT NULL,
    "reason" TEXT,
    "source" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProtectedTerm_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SlugScreening" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "requestedSlug" TEXT NOT NULL,
    "matchedTermId" UUID,
    "matchedText" TEXT NOT NULL,
    "matchType" "ScreeningMatchType" NOT NULL,
    "severity" "ScreeningSeverity" NOT NULL,
    "source" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SlugScreening_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PlatformUser_email_key" ON "PlatformUser"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Company_slug_key" ON "Company"("slug");

-- CreateIndex
CREATE INDEX "Company_status_idx" ON "Company"("status");

-- CreateIndex
CREATE INDEX "Company_screeningStatus_idx" ON "Company"("screeningStatus");

-- CreateIndex
CREATE INDEX "CompanyUser_companyId_idx" ON "CompanyUser"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "CompanyUser_companyId_email_key" ON "CompanyUser"("companyId", "email");

-- CreateIndex
CREATE INDEX "Employee_companyId_idx" ON "Employee"("companyId");

-- CreateIndex
CREATE INDEX "Employee_companyId_status_idx" ON "Employee"("companyId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Employee_companyId_employeeId_key" ON "Employee"("companyId", "employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "IdCard_verificationToken_key" ON "IdCard"("verificationToken");

-- CreateIndex
CREATE INDEX "IdCard_companyId_idx" ON "IdCard"("companyId");

-- CreateIndex
CREATE INDEX "IdCard_employeeId_idx" ON "IdCard"("employeeId");

-- CreateIndex
CREATE INDEX "IdCard_employeeId_status_idx" ON "IdCard"("employeeId", "status");

-- CreateIndex
CREATE INDEX "VerificationLog_companyId_idx" ON "VerificationLog"("companyId");

-- CreateIndex
CREATE INDEX "VerificationLog_companyId_scannedAt_idx" ON "VerificationLog"("companyId", "scannedAt");

-- CreateIndex
CREATE INDEX "VerificationLog_idCardId_idx" ON "VerificationLog"("idCardId");

-- CreateIndex
CREATE INDEX "VerificationLog_employeeId_idx" ON "VerificationLog"("employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "ReservedSlug_value_key" ON "ReservedSlug"("value");

-- CreateIndex
CREATE INDEX "ReservedSlug_value_active_idx" ON "ReservedSlug"("value", "active");

-- CreateIndex
CREATE UNIQUE INDEX "ProtectedTerm_term_key" ON "ProtectedTerm"("term");

-- CreateIndex
CREATE INDEX "ProtectedTerm_term_active_idx" ON "ProtectedTerm"("term", "active");

-- CreateIndex
CREATE INDEX "SlugScreening_companyId_idx" ON "SlugScreening"("companyId");

-- CreateIndex
CREATE INDEX "SlugScreening_severity_idx" ON "SlugScreening"("severity");

-- AddForeignKey
ALTER TABLE "Company" ADD CONSTRAINT "Company_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "PlatformUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanyUser" ADD CONSTRAINT "CompanyUser_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IdCard" ADD CONSTRAINT "IdCard_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IdCard" ADD CONSTRAINT "IdCard_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationLog" ADD CONSTRAINT "VerificationLog_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationLog" ADD CONSTRAINT "VerificationLog_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationLog" ADD CONSTRAINT "VerificationLog_idCardId_fkey" FOREIGN KEY ("idCardId") REFERENCES "IdCard"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SlugScreening" ADD CONSTRAINT "SlugScreening_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SlugScreening" ADD CONSTRAINT "SlugScreening_matchedTermId_fkey" FOREIGN KEY ("matchedTermId") REFERENCES "ProtectedTerm"("id") ON DELETE SET NULL ON UPDATE CASCADE;
