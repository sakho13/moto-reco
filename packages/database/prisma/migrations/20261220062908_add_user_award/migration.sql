-- CreateEnum
CREATE TYPE "AwardCategory" AS ENUM ('FUEL_COUNT', 'TOURING_COUNT', 'TOURING_DISTANCE', 'BIKE_ODOMETER');

-- CreateEnum
CREATE TYPE "AwardScope" AS ENUM ('USER', 'MY_BIKE');

-- AlterTable
ALTER TABLE "MUser" ADD COLUMN     "awards_initialized_at" TIMESTAMPTZ;

-- CreateTable
CREATE TABLE "TUserAward" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "category" "AwardCategory" NOT NULL,
    "tier" INTEGER NOT NULL,
    "scope" "AwardScope" NOT NULL,
    "scope_key" TEXT NOT NULL,
    "my_bike_id" TEXT,
    "bike_name_snapshot" TEXT,
    "achieved_at" TIMESTAMPTZ NOT NULL,
    "seen_at" TIMESTAMPTZ,
    "is_retroactive" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TUserAward_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TUserAward_user_id_seen_at_idx" ON "TUserAward"("user_id", "seen_at");

-- CreateIndex
CREATE INDEX "TUserAward_my_bike_id_idx" ON "TUserAward"("my_bike_id");

-- CreateIndex
CREATE UNIQUE INDEX "TUserAward_user_id_category_tier_scope_key_key" ON "TUserAward"("user_id", "category", "tier", "scope_key");

-- AddForeignKey
ALTER TABLE "TUserAward" ADD CONSTRAINT "TUserAward_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "MUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TUserAward" ADD CONSTRAINT "TUserAward_my_bike_id_fkey" FOREIGN KEY ("my_bike_id") REFERENCES "TUserMyBike"("id") ON DELETE SET NULL ON UPDATE CASCADE;
