-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'HR_MANAGER', 'STAFF');

-- CreateEnum
CREATE TYPE "StaffCategory" AS ENUM ('TEACHING_REGULAR', 'TEACHING_TRAINEE', 'TEACHING_PART_TIME', 'NON_TEACHING_REGULAR', 'NON_TEACHING_TRAINEE', 'NON_TEACHING_SECURITY', 'NON_TEACHING_SPORTS', 'NON_TEACHING_ACTING_DRIVER', 'PRODUCTION_OPERATOR', 'PRODUCTION_SUPERVISOR', 'MAINTENANCE_STAFF', 'OFFICE_STAFF');

-- CreateEnum
CREATE TYPE "AttendanceStatus" AS ENUM ('PRESENT', 'ABSENT', 'HALF_DAY', 'LATE', 'ON_LEAVE', 'HOLIDAY', 'WEEKLY_OFF');

-- CreateEnum
CREATE TYPE "PunchMethod" AS ENUM ('MANUAL', 'BIOMETRIC', 'WEB', 'MOBILE');

-- CreateEnum
CREATE TYPE "LeaveStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ComponentType" AS ENUM ('EARNING', 'DEDUCTION');

-- CreateEnum
CREATE TYPE "CalculationType" AS ENUM ('FIXED', 'PERCENTAGE_OF_BASIC', 'PERCENTAGE_OF_GROSS', 'PER_DAY', 'PER_HOUR');

-- CreateEnum
CREATE TYPE "ComponentFrequency" AS ENUM ('MONTHLY', 'DAILY', 'ATTENDANCE_BASED');

-- CreateEnum
CREATE TYPE "BonusType" AS ENUM ('ATTENDANCE_BONUS', 'PERFORMANCE_BONUS', 'FESTIVAL_BONUS', 'PRODUCTION_BONUS', 'SPECIAL_BONUS', 'OTHER_BONUS');

-- CreateEnum
CREATE TYPE "BonusApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PAID', 'CANCELLED');

-- CreateEnum
CREATE TYPE "HolidayType" AS ENUM ('NATIONAL', 'FESTIVAL', 'COMPANY', 'WEEKLY', 'OPTIONAL');

-- CreateEnum
CREATE TYPE "OvertimeType" AS ENUM ('REGULAR', 'SUNDAY', 'HOLIDAY');

-- CreateEnum
CREATE TYPE "OvertimeStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'PAID');

-- CreateEnum
CREATE TYPE "SalaryPolicyType" AS ENUM ('STANDARD', 'SPECIAL_8H_CAP');

-- CreateEnum
CREATE TYPE "SalaryCalcStatus" AS ENUM ('PENDING', 'CALCULATED', 'APPROVED', 'PAID');

-- CreateTable
CREATE TABLE "User" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'STAFF',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "staffId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AppSetting" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AppSetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Department" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Department_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Designation" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Designation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Machinery" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Machinery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Shift" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "totalWorkingHours" DOUBLE PRECISION NOT NULL DEFAULT 8,
    "breakDuration" INTEGER NOT NULL DEFAULT 60,
    "gracePeriod" INTEGER NOT NULL DEFAULT 60,
    "overtimeEligible" BOOLEAN NOT NULL DEFAULT true,
    "overtimeHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "weeklyOff" TEXT NOT NULL DEFAULT 'SUNDAY',
    "isNightShift" BOOLEAN NOT NULL DEFAULT false,
    "departmentId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Shift_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeShiftAssignment" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "shiftId" TEXT NOT NULL,
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,
    "isCurrent" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeeShiftAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Staff" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "registrationNumber" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "alternatePhone" TEXT,
    "designation" TEXT NOT NULL,
    "department" TEXT,
    "ugDegree" TEXT,
    "pgDegree" TEXT,
    "educationalQualification" TEXT,
    "otherQualifications" TEXT,
    "bEdStatus" BOOLEAN NOT NULL DEFAULT false,
    "certificatesCollected" BOOLEAN NOT NULL DEFAULT false,
    "yearsOfExperience" INTEGER,
    "previousCompany" TEXT,
    "previousSchoolName" TEXT,
    "previousStandardsHandled" TEXT,
    "previousSubjectsHandled" TEXT,
    "dateOfBirth" TIMESTAMP(3),
    "maritalStatus" TEXT,
    "numberOfChildren" INTEGER NOT NULL DEFAULT 0,
    "joiningDate" TIMESTAMP(3),
    "relievingDate" TIMESTAMP(3),
    "salary" DOUBLE PRECISION,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "category" "StaffCategory" NOT NULL DEFAULT 'NON_TEACHING_REGULAR',
    "paymentMode" TEXT,
    "bankName" TEXT,
    "bankAccountNo" TEXT,
    "bankIfsc" TEXT,
    "bankBranch" TEXT,
    "pfJoiningDate" TIMESTAMP(3),
    "doorNo" TEXT,
    "street" TEXT,
    "area" TEXT,
    "taluk" TEXT,
    "district" TEXT,
    "state" TEXT,
    "pincode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffMachinery" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "machineryId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffMachinery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffDocument" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT,
    "url" TEXT NOT NULL,
    "fileName" TEXT,
    "fileSize" INTEGER,
    "googleDriveFileId" TEXT,
    "googleDriveFolderId" TEXT,
    "googleDriveSyncStatus" TEXT DEFAULT 'LOCAL',
    "googleDriveSyncedAt" TIMESTAMP(3),
    "googleDriveError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalaryComponent" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "type" "ComponentType" NOT NULL,
    "calculationType" "CalculationType" NOT NULL,
    "frequency" "ComponentFrequency" NOT NULL DEFAULT 'MONTHLY',
    "defaultAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "defaultPercent" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "isStatutory" BOOLEAN NOT NULL DEFAULT false,
    "isTaxable" BOOLEAN NOT NULL DEFAULT true,
    "isVariable" BOOLEAN NOT NULL DEFAULT false,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalaryComponent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeSalaryStructure" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "componentId" TEXT NOT NULL,
    "calculationType" "CalculationType" NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "percentage" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,
    "isCurrent" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeeSalaryStructure_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Attendance" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "status" "AttendanceStatus" NOT NULL DEFAULT 'PRESENT',
    "checkIn" TEXT,
    "checkOut" TEXT,
    "punchMethod" "PunchMethod",
    "workingHours" DOUBLE PRECISION,
    "requiredHours" DOUBLE PRECISION NOT NULL DEFAULT 8,
    "overtimeHours" DOUBLE PRECISION DEFAULT 0,
    "lateMinutes" INTEGER DEFAULT 0,
    "earlyMinutes" INTEGER DEFAULT 0,
    "graceUsedMinutes" INTEGER NOT NULL DEFAULT 0,
    "graceEligible" BOOLEAN NOT NULL DEFAULT true,
    "festivalAdjustmentId" TEXT,
    "isSundayWork" BOOLEAN NOT NULL DEFAULT false,
    "isHolidayWork" BOOLEAN NOT NULL DEFAULT false,
    "salaryStatus" "SalaryCalcStatus" NOT NULL DEFAULT 'PENDING',
    "correctionRequested" BOOLEAN NOT NULL DEFAULT false,
    "correctionReason" TEXT,
    "correctionApprovedBy" TEXT,
    "correctionApprovedAt" TIMESTAMP(3),
    "isLate" BOOLEAN NOT NULL DEFAULT false,
    "isEarlyOut" BOOLEAN NOT NULL DEFAULT false,
    "remarks" TEXT,
    "isESSLSync" BOOLEAN NOT NULL DEFAULT false,
    "shiftCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaveType" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "maxPerYear" INTEGER NOT NULL DEFAULT 12,
    "carryForward" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeaveType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaveBalance" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "leaveTypeId" TEXT NOT NULL,
    "year" TEXT NOT NULL,
    "total" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "used" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "remaining" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "LeaveBalance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaveApplication" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "leaveTypeId" TEXT NOT NULL,
    "fromDate" DATE NOT NULL,
    "toDate" DATE NOT NULL,
    "days" DOUBLE PRECISION NOT NULL,
    "halfDay" BOOLEAN NOT NULL DEFAULT false,
    "reason" TEXT NOT NULL,
    "status" "LeaveStatus" NOT NULL DEFAULT 'PENDING',
    "approvedBy" TEXT,
    "rejectedBy" TEXT,
    "rejectionNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeaveApplication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PermissionRequest" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "fromTime" TEXT NOT NULL,
    "toTime" TEXT NOT NULL,
    "hours" DOUBLE PRECISION NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "LeaveStatus" NOT NULL DEFAULT 'PENDING',
    "approvedBy" TEXT,
    "rejectedBy" TEXT,
    "rejectionNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PermissionRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StatutorySettings" (
    "id" TEXT NOT NULL,
    "pfEnabled" BOOLEAN NOT NULL DEFAULT true,
    "pfEmployeeRate" DOUBLE PRECISION NOT NULL DEFAULT 12,
    "pfEmployerRate" DOUBLE PRECISION NOT NULL DEFAULT 12,
    "pfWageLimit" DOUBLE PRECISION NOT NULL DEFAULT 15000,
    "pfAdminCharges" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    "pfEdliCharges" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    "esiEnabled" BOOLEAN NOT NULL DEFAULT true,
    "esiEmployeeRate" DOUBLE PRECISION NOT NULL DEFAULT 0.75,
    "esiEmployerRate" DOUBLE PRECISION NOT NULL DEFAULT 3.25,
    "esiWageLimit" DOUBLE PRECISION NOT NULL DEFAULT 21000,
    "esiDailyWageThreshold" DOUBLE PRECISION NOT NULL DEFAULT 176,
    "psfEnabled" BOOLEAN NOT NULL DEFAULT false,
    "psfEmployeeRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "psfWageLimit" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ptEnabled" BOOLEAN NOT NULL DEFAULT false,
    "ptAmount" DOUBLE PRECISION NOT NULL DEFAULT 200,
    "basicRate" DOUBLE PRECISION NOT NULL DEFAULT 50,
    "hraRate" DOUBLE PRECISION NOT NULL DEFAULT 30,
    "travelAllowanceRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "otherAllowanceRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "clLapseMonths" INTEGER NOT NULL DEFAULT 3,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StatutorySettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffStatutory" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "pfNumber" TEXT,
    "uanNumber" TEXT,
    "esiNumber" TEXT,
    "basicSalary" DOUBLE PRECISION,
    "grossSalary" DOUBLE PRECISION,
    "pfEnabled" BOOLEAN NOT NULL DEFAULT true,
    "esiEnabled" BOOLEAN NOT NULL DEFAULT true,
    "psfEnabled" BOOLEAN NOT NULL DEFAULT true,
    "isStipend" BOOLEAN NOT NULL DEFAULT false,
    "dailyRate" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StaffStatutory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BonusRecord" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "bonusType" "BonusType" NOT NULL DEFAULT 'FESTIVAL_BONUS',
    "calculationType" "CalculationType" NOT NULL DEFAULT 'FIXED',
    "amount" DOUBLE PRECISION NOT NULL,
    "percentage" DOUBLE PRECISION DEFAULT 0,
    "bonusMonth" TEXT NOT NULL,
    "paymentDate" DATE,
    "description" TEXT,
    "approvalStatus" "BonusApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "paymentMode" TEXT,
    "transactionRef" TEXT,
    "payrollId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BonusRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalaryIncrement" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "fromSalary" DOUBLE PRECISION NOT NULL,
    "toSalary" DOUBLE PRECISION NOT NULL,
    "incrementAmount" DOUBLE PRECISION NOT NULL,
    "incrementDate" TIMESTAMP(3) NOT NULL,
    "effectiveDate" TIMESTAMP(3) NOT NULL,
    "reason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "rejectedReason" TEXT,
    "rejectedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalaryIncrement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffLoan" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "loanAmount" DOUBLE PRECISION NOT NULL,
    "emiAmount" DOUBLE PRECISION NOT NULL,
    "emiFrequency" TEXT NOT NULL DEFAULT 'MONTHLY',
    "startMonth" TEXT NOT NULL,
    "endMonth" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "totalPaid" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "balanceRemaining" DOUBLE PRECISION NOT NULL,
    "preClosureDate" TIMESTAMP(3),
    "preClosureAmount" DOUBLE PRECISION,
    "preClosureReason" TEXT,
    "skipMonths" TEXT NOT NULL DEFAULT '[]',
    "reason" TEXT,
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "rejectedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StaffLoan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoanEMITransaction" (
    "id" TEXT NOT NULL,
    "loanId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "emiDue" DOUBLE PRECISION NOT NULL,
    "emiPaid" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "paidAt" TIMESTAMP(3),
    "payrollId" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LoanEMITransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffAdvance" (
    "id" TEXT NOT NULL,
    "ticketNo" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "reason" TEXT,
    "monthlyDeduction" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalRepaid" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "balanceRemaining" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedAt" TIMESTAMP(3),
    "approvedByEmail" TEXT,
    "rejectedAt" TIMESTAMP(3),
    "rejectedByEmail" TEXT,
    "rejectionReason" TEXT,
    "disbursedAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StaffAdvance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ESSLDevice" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "ipAddress" TEXT NOT NULL,
    "port" INTEGER NOT NULL DEFAULT 4370,
    "serialNumber" TEXT,
    "deviceType" TEXT NOT NULL DEFAULT 'fingerprint',
    "location" TEXT,
    "isOnline" BOOLEAN NOT NULL DEFAULT false,
    "lastSyncAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ESSLDevice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ESSLPunchLog" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "staffId" TEXT,
    "employeeId" TEXT,
    "punchTime" TIMESTAMP(3) NOT NULL,
    "punchType" TEXT,
    "punchMethod" "PunchMethod",
    "verified" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ESSLPunchLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ESSLStaffMapping" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "deviceUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ESSLStaffMapping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ESSLSyncHistory" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'success',
    "recordsCount" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ESSLSyncHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payroll" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "basicSalary" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "da" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "hra" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "conveyanceAllowance" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "medicalAllowance" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "foodAllowance" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "otherAllowances" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "attendanceBonus" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "overtimeHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "overtimeAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "busFareAllowance" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "approvedBonus" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "grossSalary" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalSalaryDays" INTEGER NOT NULL DEFAULT 30,
    "attendedDays" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "leaveWithWages" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "holidays" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "paidDays" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "lopDays" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "lopDeduction" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "lopCancelled" BOOLEAN NOT NULL DEFAULT false,
    "permissionHoursUsed" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "permissionLopDays" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "permissionLopDeduction" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "pfBase" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "esiBase" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "pfDeduction" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "esiDeduction" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "psfDeduction" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ptDeduction" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tdsDeduction" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "employerPfContribution" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "employerEsiContribution" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ctc" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "transportDeduction" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "lunchDeduction" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "loanEMIDeduction" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "advanceDeduction" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "otherDeductions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalDeductions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "netSalary" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "netPayRounded" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "bankCreditAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "paymentMode" TEXT,
    "paymentDate" DATE,
    "earningsBreakdown" JSONB,
    "deductionsBreakdown" JSONB,
    "status" TEXT NOT NULL DEFAULT 'generated',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Payroll_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payslip" (
    "id" TEXT NOT NULL,
    "payrollId" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "payslipNumber" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'FORM_25B',
    "snapshot" JSONB NOT NULL,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'GENERATED',

    CONSTRAINT "Payslip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hr_settings" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL DEFAULT 'DEFAULT',
    "gracePeriodMinutes" INTEGER NOT NULL DEFAULT 60,
    "graceBonusAmount" DOUBLE PRECISION NOT NULL DEFAULT 500,
    "regularShiftHours" DOUBLE PRECISION NOT NULL DEFAULT 8,
    "regularOvertimeEnabled" BOOLEAN NOT NULL DEFAULT true,
    "regularOvertimeRateMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "sundayOtThresholdHours" DOUBLE PRECISION NOT NULL DEFAULT 7,
    "sundayOtPayableHours" DOUBLE PRECISION NOT NULL DEFAULT 8,
    "sundayOtExtraHoursPolicy" TEXT NOT NULL DEFAULT 'ADD_EXTRA',
    "sundayOtMaxPayableHours" DOUBLE PRECISION,
    "festivalCarryForwardEnabled" BOOLEAN NOT NULL DEFAULT true,
    "holidayOtMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "paidHolidayRegularPay" BOOLEAN NOT NULL DEFAULT true,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "workingDaysPerMonth" INTEGER NOT NULL DEFAULT 26,
    "specialEmployeeIds" JSONB NOT NULL DEFAULT '[]',
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hr_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "holidays" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "type" "HolidayType" NOT NULL DEFAULT 'FESTIVAL',
    "isPaid" BOOLEAN NOT NULL DEFAULT true,
    "isOptionalWorking" BOOLEAN NOT NULL DEFAULT false,
    "allowOvertime" BOOLEAN NOT NULL DEFAULT true,
    "overtimeMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "holidays_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "festival_adjustments" (
    "id" TEXT NOT NULL,
    "festivalName" TEXT NOT NULL,
    "festivalDate" DATE NOT NULL,
    "nextWorkingDate" DATE NOT NULL,
    "normalHours" DOUBLE PRECISION NOT NULL DEFAULT 8,
    "earlyDepartureHours" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "festivalDayRequiredHours" DOUBLE PRECISION NOT NULL DEFAULT 7,
    "nextDayRequiredHours" DOUBLE PRECISION NOT NULL DEFAULT 9,
    "appliesToAll" BOOLEAN NOT NULL DEFAULT false,
    "department" TEXT,
    "isApplied" BOOLEAN NOT NULL DEFAULT false,
    "appliedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "festival_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "festival_adjustment_employees" (
    "id" TEXT NOT NULL,
    "adjustmentId" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "appliedOnFestivalDay" BOOLEAN NOT NULL DEFAULT false,
    "appliedOnNextDay" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "festival_adjustment_employees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "overtime_records" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "month" TEXT NOT NULL,
    "type" "OvertimeType" NOT NULL DEFAULT 'REGULAR',
    "actualHours" DOUBLE PRECISION NOT NULL,
    "payableHours" DOUBLE PRECISION NOT NULL,
    "hourlyRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" "OvertimeStatus" NOT NULL DEFAULT 'PENDING',
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "isPaid" BOOLEAN NOT NULL DEFAULT false,
    "payrollId" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "overtime_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "salary_policies" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "policyType" "SalaryPolicyType" NOT NULL DEFAULT 'STANDARD',
    "maxPayableHoursPerDay" DOUBLE PRECISION,
    "overtimeAllowed" BOOLEAN NOT NULL DEFAULT true,
    "sundayOtAllowed" BOOLEAN NOT NULL DEFAULT true,
    "graceBonusAllowed" BOOLEAN NOT NULL DEFAULT true,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "salary_policies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_salary_policies" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "policyId" TEXT NOT NULL,
    "sundayOtExplicitlyEnabled" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "assignedBy" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "employee_salary_policies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "salary_transactions" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "payrollId" TEXT,
    "regularHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "regularSalary" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "graceBonus" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "regularOvertimeHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "regularOvertimeAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "sundayOvertimeHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "sundayOvertimeAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "holidayOvertimeHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "holidaySalary" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "festivalAdjustmentHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "leaveDeductions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "otherDeductions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalSalary" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalDeductions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "netPayableSalary" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "policyApplied" TEXT NOT NULL DEFAULT 'STANDARD',
    "breakdown" JSONB NOT NULL,
    "status" "SalaryCalcStatus" NOT NULL DEFAULT 'CALCULATED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "salary_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "salary_calculation_logs" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "policyType" TEXT NOT NULL,
    "details" JSONB NOT NULL,
    "performedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "salary_calculation_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_staffId_key" ON "User"("staffId");

-- CreateIndex
CREATE UNIQUE INDEX "AppSetting_key_key" ON "AppSetting"("key");

-- CreateIndex
CREATE UNIQUE INDEX "Department_name_key" ON "Department"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Designation_name_key" ON "Designation"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Machinery_name_key" ON "Machinery"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Machinery_code_key" ON "Machinery"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Shift_code_key" ON "Shift"("code");

-- CreateIndex
CREATE INDEX "EmployeeShiftAssignment_staffId_isCurrent_idx" ON "EmployeeShiftAssignment"("staffId", "isCurrent");

-- CreateIndex
CREATE INDEX "EmployeeShiftAssignment_shiftId_idx" ON "EmployeeShiftAssignment"("shiftId");

-- CreateIndex
CREATE UNIQUE INDEX "Staff_employeeId_key" ON "Staff"("employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "Staff_email_key" ON "Staff"("email");

-- CreateIndex
CREATE UNIQUE INDEX "StaffMachinery_staffId_machineryId_key" ON "StaffMachinery"("staffId", "machineryId");

-- CreateIndex
CREATE INDEX "StaffDocument_staffId_idx" ON "StaffDocument"("staffId");

-- CreateIndex
CREATE INDEX "StaffDocument_googleDriveSyncStatus_idx" ON "StaffDocument"("googleDriveSyncStatus");

-- CreateIndex
CREATE UNIQUE INDEX "SalaryComponent_code_key" ON "SalaryComponent"("code");

-- CreateIndex
CREATE INDEX "EmployeeSalaryStructure_staffId_isCurrent_idx" ON "EmployeeSalaryStructure"("staffId", "isCurrent");

-- CreateIndex
CREATE UNIQUE INDEX "EmployeeSalaryStructure_staffId_componentId_effectiveFrom_key" ON "EmployeeSalaryStructure"("staffId", "componentId", "effectiveFrom");

-- CreateIndex
CREATE INDEX "Attendance_date_idx" ON "Attendance"("date");

-- CreateIndex
CREATE UNIQUE INDEX "Attendance_staffId_date_key" ON "Attendance"("staffId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "LeaveType_code_key" ON "LeaveType"("code");

-- CreateIndex
CREATE UNIQUE INDEX "LeaveBalance_staffId_leaveTypeId_year_key" ON "LeaveBalance"("staffId", "leaveTypeId", "year");

-- CreateIndex
CREATE INDEX "LeaveApplication_staffId_idx" ON "LeaveApplication"("staffId");

-- CreateIndex
CREATE INDEX "LeaveApplication_status_idx" ON "LeaveApplication"("status");

-- CreateIndex
CREATE INDEX "PermissionRequest_staffId_idx" ON "PermissionRequest"("staffId");

-- CreateIndex
CREATE INDEX "PermissionRequest_date_idx" ON "PermissionRequest"("date");

-- CreateIndex
CREATE UNIQUE INDEX "StaffStatutory_staffId_key" ON "StaffStatutory"("staffId");

-- CreateIndex
CREATE INDEX "BonusRecord_staffId_bonusMonth_idx" ON "BonusRecord"("staffId", "bonusMonth");

-- CreateIndex
CREATE INDEX "BonusRecord_approvalStatus_idx" ON "BonusRecord"("approvalStatus");

-- CreateIndex
CREATE INDEX "SalaryIncrement_staffId_status_idx" ON "SalaryIncrement"("staffId", "status");

-- CreateIndex
CREATE INDEX "SalaryIncrement_effectiveDate_idx" ON "SalaryIncrement"("effectiveDate");

-- CreateIndex
CREATE INDEX "StaffLoan_staffId_status_idx" ON "StaffLoan"("staffId", "status");

-- CreateIndex
CREATE INDEX "StaffLoan_startMonth_idx" ON "StaffLoan"("startMonth");

-- CreateIndex
CREATE INDEX "LoanEMITransaction_loanId_status_idx" ON "LoanEMITransaction"("loanId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "LoanEMITransaction_loanId_month_key" ON "LoanEMITransaction"("loanId", "month");

-- CreateIndex
CREATE UNIQUE INDEX "StaffAdvance_ticketNo_key" ON "StaffAdvance"("ticketNo");

-- CreateIndex
CREATE INDEX "StaffAdvance_staffId_idx" ON "StaffAdvance"("staffId");

-- CreateIndex
CREATE INDEX "StaffAdvance_status_idx" ON "StaffAdvance"("status");

-- CreateIndex
CREATE INDEX "ESSLPunchLog_deviceId_idx" ON "ESSLPunchLog"("deviceId");

-- CreateIndex
CREATE INDEX "ESSLPunchLog_punchTime_idx" ON "ESSLPunchLog"("punchTime");

-- CreateIndex
CREATE INDEX "ESSLPunchLog_staffId_idx" ON "ESSLPunchLog"("staffId");

-- CreateIndex
CREATE UNIQUE INDEX "ESSLStaffMapping_staffId_key" ON "ESSLStaffMapping"("staffId");

-- CreateIndex
CREATE UNIQUE INDEX "ESSLStaffMapping_deviceId_deviceUserId_key" ON "ESSLStaffMapping"("deviceId", "deviceUserId");

-- CreateIndex
CREATE INDEX "Payroll_month_idx" ON "Payroll"("month");

-- CreateIndex
CREATE UNIQUE INDEX "Payroll_staffId_month_key" ON "Payroll"("staffId", "month");

-- CreateIndex
CREATE UNIQUE INDEX "Payslip_payslipNumber_key" ON "Payslip"("payslipNumber");

-- CreateIndex
CREATE INDEX "Payslip_staffId_month_idx" ON "Payslip"("staffId", "month");

-- CreateIndex
CREATE INDEX "Payslip_type_idx" ON "Payslip"("type");

-- CreateIndex
CREATE UNIQUE INDEX "hr_settings_key_key" ON "hr_settings"("key");

-- CreateIndex
CREATE INDEX "holidays_date_idx" ON "holidays"("date");

-- CreateIndex
CREATE UNIQUE INDEX "holidays_date_name_key" ON "holidays"("date", "name");

-- CreateIndex
CREATE INDEX "festival_adjustments_festivalDate_idx" ON "festival_adjustments"("festivalDate");

-- CreateIndex
CREATE INDEX "festival_adjustments_nextWorkingDate_idx" ON "festival_adjustments"("nextWorkingDate");

-- CreateIndex
CREATE UNIQUE INDEX "festival_adjustments_festivalDate_festivalName_key" ON "festival_adjustments"("festivalDate", "festivalName");

-- CreateIndex
CREATE UNIQUE INDEX "festival_adjustment_employees_adjustmentId_staffId_key" ON "festival_adjustment_employees"("adjustmentId", "staffId");

-- CreateIndex
CREATE INDEX "overtime_records_month_status_idx" ON "overtime_records"("month", "status");

-- CreateIndex
CREATE UNIQUE INDEX "overtime_records_staffId_date_type_key" ON "overtime_records"("staffId", "date", "type");

-- CreateIndex
CREATE UNIQUE INDEX "salary_policies_name_key" ON "salary_policies"("name");

-- CreateIndex
CREATE UNIQUE INDEX "salary_policies_code_key" ON "salary_policies"("code");

-- CreateIndex
CREATE UNIQUE INDEX "employee_salary_policies_staffId_policyId_key" ON "employee_salary_policies"("staffId", "policyId");

-- CreateIndex
CREATE INDEX "salary_transactions_month_idx" ON "salary_transactions"("month");

-- CreateIndex
CREATE UNIQUE INDEX "salary_transactions_staffId_month_key" ON "salary_transactions"("staffId", "month");

-- CreateIndex
CREATE INDEX "salary_calculation_logs_staffId_month_idx" ON "salary_calculation_logs"("staffId", "month");

-- AddForeignKey
ALTER TABLE "EmployeeShiftAssignment" ADD CONSTRAINT "EmployeeShiftAssignment_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeShiftAssignment" ADD CONSTRAINT "EmployeeShiftAssignment_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "Shift"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffMachinery" ADD CONSTRAINT "StaffMachinery_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffMachinery" ADD CONSTRAINT "StaffMachinery_machineryId_fkey" FOREIGN KEY ("machineryId") REFERENCES "Machinery"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffDocument" ADD CONSTRAINT "StaffDocument_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeSalaryStructure" ADD CONSTRAINT "EmployeeSalaryStructure_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeSalaryStructure" ADD CONSTRAINT "EmployeeSalaryStructure_componentId_fkey" FOREIGN KEY ("componentId") REFERENCES "SalaryComponent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveBalance" ADD CONSTRAINT "LeaveBalance_leaveTypeId_fkey" FOREIGN KEY ("leaveTypeId") REFERENCES "LeaveType"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveApplication" ADD CONSTRAINT "LeaveApplication_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveApplication" ADD CONSTRAINT "LeaveApplication_leaveTypeId_fkey" FOREIGN KEY ("leaveTypeId") REFERENCES "LeaveType"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PermissionRequest" ADD CONSTRAINT "PermissionRequest_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffStatutory" ADD CONSTRAINT "StaffStatutory_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BonusRecord" ADD CONSTRAINT "BonusRecord_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryIncrement" ADD CONSTRAINT "SalaryIncrement_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffLoan" ADD CONSTRAINT "StaffLoan_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoanEMITransaction" ADD CONSTRAINT "LoanEMITransaction_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "StaffLoan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffAdvance" ADD CONSTRAINT "StaffAdvance_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ESSLPunchLog" ADD CONSTRAINT "ESSLPunchLog_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "ESSLDevice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ESSLStaffMapping" ADD CONSTRAINT "ESSLStaffMapping_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ESSLStaffMapping" ADD CONSTRAINT "ESSLStaffMapping_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "ESSLDevice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ESSLSyncHistory" ADD CONSTRAINT "ESSLSyncHistory_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "ESSLDevice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payroll" ADD CONSTRAINT "Payroll_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payslip" ADD CONSTRAINT "Payslip_payrollId_fkey" FOREIGN KEY ("payrollId") REFERENCES "Payroll"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payslip" ADD CONSTRAINT "Payslip_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "festival_adjustment_employees" ADD CONSTRAINT "festival_adjustment_employees_adjustmentId_fkey" FOREIGN KEY ("adjustmentId") REFERENCES "festival_adjustments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "festival_adjustment_employees" ADD CONSTRAINT "festival_adjustment_employees_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "overtime_records" ADD CONSTRAINT "overtime_records_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_salary_policies" ADD CONSTRAINT "employee_salary_policies_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_salary_policies" ADD CONSTRAINT "employee_salary_policies_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "salary_policies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "salary_transactions" ADD CONSTRAINT "salary_transactions_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "salary_calculation_logs" ADD CONSTRAINT "salary_calculation_logs_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

