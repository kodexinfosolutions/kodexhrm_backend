-- AlterTable
ALTER TABLE "StaffDocument" ADD COLUMN IF NOT EXISTS "googleDriveFileId" TEXT,
ADD COLUMN IF NOT EXISTS "googleDriveFolderId" TEXT,
ADD COLUMN IF NOT EXISTS "googleDriveSyncStatus" TEXT DEFAULT 'LOCAL',
ADD COLUMN IF NOT EXISTS "googleDriveSyncedAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "googleDriveError" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "StaffDocument_googleDriveSyncStatus_idx" ON "StaffDocument"("googleDriveSyncStatus");
