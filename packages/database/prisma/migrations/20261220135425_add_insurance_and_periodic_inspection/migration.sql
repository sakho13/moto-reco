-- CreateEnum
CREATE TYPE "InsuranceType" AS ENUM ('COMPULSORY', 'VOLUNTARY');

-- CreateEnum
CREATE TYPE "InsuranceReminderStage" AS ENUM ('UPCOMING', 'EXPIRED');

-- AlterEnum
ALTER TYPE "MaintenanceType" ADD VALUE 'PERIODIC_INSPECTION';

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'BIKE_INSURANCE_REMINDER';

-- AlterTable
-- 既に設定を保存したユーザーの行には既定値（DEFAULT_NOTIFICATION_SETTING と同じ値）を入れ、
-- 列の DEFAULT は外す（既定値は DB ではなくアプリの定数で持つ）
ALTER TABLE "TUserNotificationSetting" ADD COLUMN     "insurance_reminder_days_before" INTEGER NOT NULL DEFAULT 30,
ADD COLUMN     "insurance_reminder_email" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "insurance_reminder_in_app" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "TUserNotificationSetting" ALTER COLUMN "insurance_reminder_days_before" DROP DEFAULT,
ALTER COLUMN "insurance_reminder_email" DROP DEFAULT,
ALTER COLUMN "insurance_reminder_in_app" DROP DEFAULT;

-- CreateTable
CREATE TABLE "TUserMyBikeInsurance" (
    "id" TEXT NOT NULL,
    "my_bike_id" TEXT NOT NULL,
    "insurance_type" "InsuranceType" NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "insurer_name" TEXT,
    "policy_number" TEXT,
    "premium" INTEGER,
    "coverage_note" TEXT,
    "memo" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "TUserMyBikeInsurance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TUserMyBikeInsuranceReminder" (
    "id" TEXT NOT NULL,
    "my_bike_id" TEXT NOT NULL,
    "insurance_id" TEXT NOT NULL,
    "stage" "InsuranceReminderStage" NOT NULL,
    "notification_id" TEXT,
    "email_sent_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TUserMyBikeInsuranceReminder_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TUserMyBikeInsurance_my_bike_id_insurance_type_end_date_idx" ON "TUserMyBikeInsurance"("my_bike_id", "insurance_type", "end_date");

-- CreateIndex
CREATE INDEX "TUserMyBikeInsuranceReminder_my_bike_id_idx" ON "TUserMyBikeInsuranceReminder"("my_bike_id");

-- CreateIndex
CREATE UNIQUE INDEX "TUserMyBikeInsuranceReminder_insurance_id_stage_key" ON "TUserMyBikeInsuranceReminder"("insurance_id", "stage");

-- AddForeignKey
ALTER TABLE "TUserMyBikeInsurance" ADD CONSTRAINT "TUserMyBikeInsurance_my_bike_id_fkey" FOREIGN KEY ("my_bike_id") REFERENCES "TUserMyBike"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TUserMyBikeInsuranceReminder" ADD CONSTRAINT "TUserMyBikeInsuranceReminder_my_bike_id_fkey" FOREIGN KEY ("my_bike_id") REFERENCES "TUserMyBike"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TUserMyBikeInsuranceReminder" ADD CONSTRAINT "TUserMyBikeInsuranceReminder_insurance_id_fkey" FOREIGN KEY ("insurance_id") REFERENCES "TUserMyBikeInsurance"("id") ON DELETE CASCADE ON UPDATE CASCADE;
