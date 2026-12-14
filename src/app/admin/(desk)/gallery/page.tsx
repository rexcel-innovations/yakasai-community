import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, FileField } from "@/components/form";
import { uploadPhotos } from "@/server/actions/features";
import { requireAdmin } from "@/server/admin-auth";

export const metadata: Metadata = { title: "Upload photos" };

export default async function UploadPhotos() {
  await requireAdmin("content.edit");
  return (
    <>
      <p><Link href="/admin/content/photos">Gallery</Link></p>
      <h1>Upload photos</h1>
      <p>Photos stay private until each one has a caption and recorded consent, and is approved. Location details hidden in the files are removed. For a video, upload a cover photo, then add its YouTube address.</p>
      <ActionForm action={uploadPhotos} submit="Upload">
        <FileField name="files" label="Photos" hint="JPG, PNG or WebP. Up to 12 at a time, 20 MB in total." accept="image/jpeg,image/png,image/webp" maxMb={20} multiple required />
      </ActionForm>
    </>
  );
}
