-- CreateEnum
CREATE TYPE "MaintenanceReminderStage" AS ENUM ('UPCOMING', 'OVERDUE');

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'BIKE_MAINTENANCE_REMINDER';

-- CreateTable
CREATE TABLE "TUserMyBikeMaintenanceReminder" (
    "id" TEXT NOT NULL,
    "my_bike_id" TEXT NOT NULL,
    "maintenance_type" "MaintenanceType" NOT NULL,
    "maintenance_id" TEXT NOT NULL,
    "stage" "MaintenanceReminderStage" NOT NULL,
    "notification_id" TEXT,
    "email_sent_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TUserMyBikeMaintenanceReminder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TUserNotificationSetting" (
    "user_id" TEXT NOT NULL,
    "maintenance_reminder_in_app" BOOLEAN NOT NULL,
    "maintenance_reminder_email" BOOLEAN NOT NULL,
    "maintenance_reminder_mileage_before" INTEGER NOT NULL,
    "maintenance_reminder_days_before" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "TUserNotificationSetting_pkey" PRIMARY KEY ("user_id")
);

-- CreateIndex
CREATE INDEX "TUserMyBikeMaintenanceReminder_maintenance_id_idx" ON "TUserMyBikeMaintenanceReminder"("maintenance_id");

-- CreateIndex
CREATE UNIQUE INDEX "TUserMyBikeMaintenanceReminder_my_bike_id_maintenance_type__key" ON "TUserMyBikeMaintenanceReminder"("my_bike_id", "maintenance_type", "maintenance_id", "stage");

-- AddForeignKey
ALTER TABLE "TUserMyBikeMaintenanceReminder" ADD CONSTRAINT "TUserMyBikeMaintenanceReminder_my_bike_id_fkey" FOREIGN KEY ("my_bike_id") REFERENCES "TUserMyBike"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TUserMyBikeMaintenanceReminder" ADD CONSTRAINT "TUserMyBikeMaintenanceReminder_maintenance_id_fkey" FOREIGN KEY ("maintenance_id") REFERENCES "TUserMyBikeMaintenance"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TUserNotificationSetting" ADD CONSTRAINT "TUserNotificationSetting_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "MUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;
