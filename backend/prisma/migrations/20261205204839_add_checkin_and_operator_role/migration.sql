-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'CHECKIN_AGENT';

-- AlterTable
ALTER TABLE "Ticket" ADD COLUMN     "checkedInAt" TIMESTAMP(3);
