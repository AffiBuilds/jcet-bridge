-- DropIndex
DROP INDEX "bookings_qrToken_idx";

-- AlterTable
ALTER TABLE "announcements" DROP COLUMN "updatedAt";

-- AlterTable
ALTER TABLE "document_chunks" ADD COLUMN     "semester" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "ia_scores" DROP COLUMN "updatedAt";

-- AlterTable
ALTER TABLE "resources" DROP COLUMN "createdAt",
DROP COLUMN "updatedAt",
ADD COLUMN     "uploadDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "internal_marks_configs" (
    "id" TEXT NOT NULL,
    "iaCount" INTEGER NOT NULL DEFAULT 2,
    "iaMaxMarks" INTEGER NOT NULL DEFAULT 25,
    "method" TEXT NOT NULL DEFAULT 'AVERAGE',
    "failAtOrBelowAverage" DOUBLE PRECISION NOT NULL DEFAULT 23,
    "appliesToLabs" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "internal_marks_configs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "admin_audit_logs_adminId_createdAt_idx" ON "admin_audit_logs"("adminId", "createdAt");

ALTER TABLE "internal_marks_configs" ENABLE ROW LEVEL SECURITY;