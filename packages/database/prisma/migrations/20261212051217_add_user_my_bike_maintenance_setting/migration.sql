-- CreateTable
CREATE TABLE "TUserMyBikeMaintenanceSetting" (
    "id" TEXT NOT NULL,
    "my_bike_id" TEXT NOT NULL,
    "maintenance_type" "MaintenanceType" NOT NULL,
    "recommended_mileage_interval" INTEGER,
    "recommended_period_months" INTEGER,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "TUserMyBikeMaintenanceSetting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TUserMyBikeMaintenanceSetting_my_bike_id_maintenance_type_key" ON "TUserMyBikeMaintenanceSetting"("my_bike_id", "maintenance_type");

-- AddForeignKey
ALTER TABLE "TUserMyBikeMaintenanceSetting" ADD CONSTRAINT "TUserMyBikeMaintenanceSetting_my_bike_id_fkey" FOREIGN KEY ("my_bike_id") REFERENCES "TUserMyBike"("id") ON DELETE CASCADE ON UPDATE CASCADE;
