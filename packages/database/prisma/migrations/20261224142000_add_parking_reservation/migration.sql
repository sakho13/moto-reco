-- CreateEnum
CREATE TYPE "ParkingReservation" AS ENUM ('NOT_REQUIRED', 'PARTIAL', 'REQUIRED');

-- AlterEnum
ALTER TYPE "ParkingFailReason" ADD VALUE 'RESERVATION_REQUIRED';

-- AlterTable
ALTER TABLE "TParkingPlaceReport" ADD COLUMN     "reservation" "ParkingReservation";

-- AlterTable: 登録済みの「必要 / 不要」を引き継いで、列を置き換える
ALTER TABLE "MParkingPlace" ADD COLUMN     "reservation" "ParkingReservation";

UPDATE "MParkingPlace"
SET "reservation" = CASE WHEN "is_reservation_required" THEN 'REQUIRED' ELSE 'NOT_REQUIRED' END::"ParkingReservation"
WHERE "is_reservation_required" IS NOT NULL;

ALTER TABLE "MParkingPlace" DROP COLUMN "is_reservation_required";
