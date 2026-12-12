-- CreateTable
CREATE TABLE "TUserGuideTourDismissal" (
    "user_id" TEXT NOT NULL,
    "dismissed_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "TUserGuideTourDismissal_pkey" PRIMARY KEY ("user_id")
);

-- AddForeignKey
ALTER TABLE "TUserGuideTourDismissal" ADD CONSTRAINT "TUserGuideTourDismissal_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "MUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;
