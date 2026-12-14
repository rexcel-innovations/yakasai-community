-- AlterTable
ALTER TABLE "GalleryPhoto" ADD COLUMN     "unlisted" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Institution" ADD COLUMN     "photoId" UUID;

-- AlterTable
ALTER TABLE "LeadershipRole" ADD COLUMN     "photoId" UUID;

-- AlterTable
ALTER TABLE "Page" ADD COLUMN     "photoId" UUID;

-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "photoId" UUID;

-- AlterTable
ALTER TABLE "Profile" ADD COLUMN     "photoId" UUID;

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "photoId" UUID;

-- AddForeignKey
ALTER TABLE "Page" ADD CONSTRAINT "Page_photoId_fkey" FOREIGN KEY ("photoId") REFERENCES "GalleryPhoto"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Institution" ADD CONSTRAINT "Institution_photoId_fkey" FOREIGN KEY ("photoId") REFERENCES "GalleryPhoto"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Profile" ADD CONSTRAINT "Profile_photoId_fkey" FOREIGN KEY ("photoId") REFERENCES "GalleryPhoto"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadershipRole" ADD CONSTRAINT "LeadershipRole_photoId_fkey" FOREIGN KEY ("photoId") REFERENCES "GalleryPhoto"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_photoId_fkey" FOREIGN KEY ("photoId") REFERENCES "GalleryPhoto"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Post" ADD CONSTRAINT "Post_photoId_fkey" FOREIGN KEY ("photoId") REFERENCES "GalleryPhoto"("id") ON DELETE SET NULL ON UPDATE CASCADE;
