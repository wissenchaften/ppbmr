import { supabase } from "@/integrations/supabase/client";
import {
  ALLOWED_IMAGE_EXTENSIONS,
  ALLOWED_IMAGE_MIME_TYPES,
  DeleteArticleCoverUrlSchema,
} from "@/lib/schemas/admin";
import { UuidSchema } from "@/lib/schemas/common";
import { compressImage } from "./imageCompression";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_LOGO_FILE_SIZE = 2 * 1024 * 1024; // 2 MB

export interface UploadResult {
  url?: string;
  error?: string;
  originalSize?: number;
  compressedSize?: number;
}

function validateImageUpload({
  file,
  ownerId,
  emptyOwnerMsg,
  invalidOwnerMsg,
  invalidMimeMsg,
  maxBytes,
  oversizeMsg,
}: {
  file: File;
  ownerId: string;
  emptyOwnerMsg: string;
  invalidOwnerMsg: string;
  invalidMimeMsg: string;
  maxBytes: number;
  oversizeMsg: string;
}): { ok: true; ownerUuid: string; ext: string } | { ok: false; error: string } {
  if (!ownerId.trim()) return { ok: false, error: emptyOwnerMsg };
  if (!file) return { ok: false, error: "File tidak ditemukan." };

  if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(file.type)) {
    return { ok: false, error: invalidMimeMsg };
  }

  if (file.size > maxBytes) {
    return { ok: false, error: oversizeMsg };
  }

  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!(ALLOWED_IMAGE_EXTENSIONS as readonly string[]).includes(ext)) {
    return {
      ok: false,
      error: "Ekstensi file tidak didukung. Gunakan .jpg, .jpeg, .png, atau .webp.",
    };
  }

  const parsedUuid = UuidSchema.safeParse(ownerId);
  if (!parsedUuid.success) {
    return { ok: false, error: invalidOwnerMsg };
  }

  return { ok: true, ownerUuid: parsedUuid.data, ext };
}

/**
 * Validates and uploads an article cover image to Supabase Storage.
 *
 * @param file - The File object to upload
 * @param userId - ID of the uploading user for namespace partitioning
 * @returns UploadResult containing either the public URL or an error message
 */
export async function uploadArticleCover(file: File, userId: string): Promise<UploadResult> {
  const checked = validateImageUpload({
    file,
    ownerId: userId,
    emptyOwnerMsg: "ID pengguna tidak ditemukan.",
    invalidOwnerMsg: "ID pengguna tidak valid.",
    invalidMimeMsg: "Format file tidak didukung. Harap unggah gambar JPG, PNG, atau WebP.",
    maxBytes: MAX_FILE_SIZE,
    oversizeMsg: "Ukuran gambar terlalu besar. Maksimal ukuran file adalah 5MB.",
  });
  if (!checked.ok) {
    return { error: checked.error };
  }

  const uniqueId =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : Math.random().toString(36).substring(2, 15);
  const filePath = `${checked.ownerUuid}/${Date.now()}-${uniqueId}.${checked.ext}`;

  try {
    const { error: uploadError } = await supabase.storage
      .from("article-covers")
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) {
      return { error: uploadError.message };
    }

    const { data } = supabase.storage.from("article-covers").getPublicUrl(filePath);

    return { url: data.publicUrl };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Gagal mengunggah gambar.";
    return { error: message };
  }
}

/**
 * Removes an article cover image from Supabase Storage using its public URL.
 *
 * @param coverUrl - Public URL of the cover image
 * @returns boolean indicating success
 */
export async function deleteArticleCover(coverUrl: string): Promise<boolean> {
  const parsedPath = DeleteArticleCoverUrlSchema.safeParse(coverUrl);
  if (!parsedPath.success) return false;
  try {
    const { error } = await supabase.storage.from("article-covers").remove([parsedPath.data]);
    return !error;
  } catch {
    return false;
  }
}

/**
 * Validates, compresses, and uploads a workshop logo to Supabase Storage ('workshop-logos' bucket).
 * Client-side compression converts images to optimized WebP (max 512x512) preserving transparency.
 *
 * @param file - The raw File object from user input
 * @param workshopId - ID of the workshop for namespace folder structure
 * @param userId - ID of the authenticated user
 * @returns UploadResult with the public URL, error, and compression statistics
 */
export async function uploadWorkshopLogo(
  file: File,
  workshopId: string,
  _userId?: string,
): Promise<UploadResult> {
  if (!file) {
    return { error: "File logo tidak ditemukan." };
  }
  const checked = validateImageUpload({
    file,
    ownerId: workshopId,
    emptyOwnerMsg: "ID bengkel tidak ditemukan.",
    invalidOwnerMsg: "ID bengkel tidak valid.",
    invalidMimeMsg: "Format file tidak didukung. Harap unggah logo bertipe JPG, PNG, atau WebP.",
    maxBytes: MAX_LOGO_FILE_SIZE,
    oversizeMsg: "Ukuran file logo terlalu besar. Maksimal ukuran file adalah 2MB.",
  });
  if (!checked.ok) {
    return { error: checked.error };
  }

  try {
    // Client-side compression and conversion to 512x512 WebP
    const compression = await compressImage(file, {
      maxWidth: 512,
      maxHeight: 512,
      quality: 0.85,
      mimeType: "image/webp",
    });

    const fileToUpload = compression.file;
    const uniqueId =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : Math.random().toString(36).substring(2, 15);
    const filePath = `${checked.ownerUuid}/${Date.now()}-${uniqueId}.webp`;

    const { error: uploadError } = await supabase.storage
      .from("workshop-logos")
      .upload(filePath, fileToUpload, {
        cacheControl: "3600",
        upsert: false,
        contentType: "image/webp",
      });

    if (uploadError) {
      return { error: uploadError.message };
    }

    const { data } = supabase.storage.from("workshop-logos").getPublicUrl(filePath);

    return {
      url: data.publicUrl,
      originalSize: compression.originalSize,
      compressedSize: compression.compressedSize,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Gagal mengunggah logo bengkel.";
    return { error: message };
  }
}
