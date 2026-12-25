-- CreateEnum
CREATE TYPE "ParkingPlaceKind" AS ENUM ('PARKING', 'LODGING');

-- CreateEnum
CREATE TYPE "LodgingParkingLocation" AS ENUM ('ON_SITE', 'PARTNER', 'NEARBY_GUIDE');

-- CreateEnum
CREATE TYPE "ParkingFailReason" AS ENUM ('MOPED_ONLY', 'SIZE_LIMIT', 'TOO_NARROW', 'FULL', 'GATE_NOT_DETECTED', 'CLOSED', 'NOT_ALLOWED', 'OTHER');

-- CreateEnum
CREATE TYPE "ParkingDisplacementLimit" AS ENUM ('MOPED_ONLY', 'UP_TO_125', 'UP_TO_250', 'NO_LIMIT');

-- CreateEnum
CREATE TYPE "ParkingRoominess" AS ENUM ('ROOMY', 'TIGHT', 'PUSH_ONLY');

-- CreateEnum
CREATE TYPE "ParkingSurface" AS ENUM ('PAVED', 'GRAVEL', 'DIRT');

-- CreateEnum
CREATE TYPE "ParkingPaymentType" AS ENUM ('FREE', 'GATE', 'LOCK_PLATE', 'PAY_BOX', 'ATTENDANT', 'OTHER');

-- CreateEnum
CREATE TYPE "ParkingPlaceFlagReason" AS ENUM ('NOT_EXIST', 'PRIVATE_LAND', 'DUPLICATE', 'WRONG_LOCATION', 'SPAM', 'OTHER');

-- CreateTable
CREATE TABLE "MParkingPlace" (
    "id" TEXT NOT NULL,
    "kind" "ParkingPlaceKind" NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "address" VARCHAR(200),
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "created_by_user_id" TEXT,
    "is_all_day" BOOLEAN,
    "fee_note" VARCHAR(100),
    "capacity" INTEGER,
    "lodging_parking_location" "LodgingParkingLocation",
    "is_reservation_required" BOOLEAN,
    "is_hidden" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "MParkingPlace_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TParkingPlaceReport" (
    "id" TEXT NOT NULL,
    "place_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "my_bike_id" TEXT,
    "displacement" DOUBLE PRECISION,
    "could_park" BOOLEAN NOT NULL,
    "fail_reasons" "ParkingFailReason"[],
    "displacement_limit" "ParkingDisplacementLimit",
    "roominess" "ParkingRoominess",
    "is_covered" BOOLEAN,
    "surface" "ParkingSurface",
    "has_entrance_step" BOOLEAN,
    "payment_type" "ParkingPaymentType",
    "can_ground_lock" BOOLEAN,
    "has_camera" BOOLEAN,
    "comment" VARCHAR(200),
    "visited_at" DATE NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TParkingPlaceReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TParkingPlaceFlag" (
    "id" TEXT NOT NULL,
    "place_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "reason" "ParkingPlaceFlagReason" NOT NULL,
    "note" VARCHAR(200),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TParkingPlaceFlag_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MParkingPlace_latitude_longitude_idx" ON "MParkingPlace"("latitude", "longitude");

-- CreateIndex
CREATE INDEX "MParkingPlace_created_by_user_id_created_at_idx" ON "MParkingPlace"("created_by_user_id", "created_at");

-- CreateIndex
CREATE INDEX "TParkingPlaceReport_place_id_visited_at_idx" ON "TParkingPlaceReport"("place_id", "visited_at" DESC);

-- CreateIndex
CREATE INDEX "TParkingPlaceReport_user_id_created_at_idx" ON "TParkingPlaceReport"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "TParkingPlaceReport_my_bike_id_idx" ON "TParkingPlaceReport"("my_bike_id");

-- CreateIndex
CREATE INDEX "TParkingPlaceFlag_user_id_idx" ON "TParkingPlaceFlag"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "TParkingPlaceFlag_place_id_user_id_key" ON "TParkingPlaceFlag"("place_id", "user_id");

-- AddForeignKey
ALTER TABLE "MParkingPlace" ADD CONSTRAINT "MParkingPlace_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "MUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TParkingPlaceReport" ADD CONSTRAINT "TParkingPlaceReport_place_id_fkey" FOREIGN KEY ("place_id") REFERENCES "MParkingPlace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TParkingPlaceReport" ADD CONSTRAINT "TParkingPlaceReport_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "MUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TParkingPlaceReport" ADD CONSTRAINT "TParkingPlaceReport_my_bike_id_fkey" FOREIGN KEY ("my_bike_id") REFERENCES "TUserMyBike"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TParkingPlaceFlag" ADD CONSTRAINT "TParkingPlaceFlag_place_id_fkey" FOREIGN KEY ("place_id") REFERENCES "MParkingPlace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TParkingPlaceFlag" ADD CONSTRAINT "TParkingPlaceFlag_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "MUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;
