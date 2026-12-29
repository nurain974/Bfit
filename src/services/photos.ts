import { supabase } from './supabase';

export interface PhotoEntry {
  id: string;
  user_id: string;
  date: string;
  storage_path: string;
  note: string;
  created_at: string;
  signedUrl?: string;
}

const BUCKET_NAME = 'progress-photos';
const MAX_DIMENSION = 1080;
const SIGNED_URL_SECONDS = 3600; // 1 hour expiry

// Compresses an uploaded photo on the client to keep private storage fast and affordable.
async function compressImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported.');
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not compress image.'))),
      'image/jpeg',
      0.8,
    );
  });
}

export async function fetchPhotosWithSignedUrls(): Promise<{
  data: PhotoEntry[];
  error: Error | null;
}> {
  if (!supabase) return { data: [], error: new Error('Supabase is not configured.') };

  const { data, error } = await supabase
    .from('photos')
    .select('*')
    .order('date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) return { data: [], error };

  const rows = (data ?? []) as PhotoEntry[];
  if (rows.length === 0) return { data: [], error: null };

  // Request private signed URLs valid for 1 hour (never public URLs!).
  const paths = rows.map((r) => r.storage_path);
  const { data: signedData } = await supabase.storage
    .from(BUCKET_NAME)
    .createSignedUrls(paths, SIGNED_URL_SECONDS);

  const urlMap = new Map<string, string>();
  for (const item of signedData ?? []) {
    if (item.path && item.signedUrl) {
      urlMap.set(item.path, item.signedUrl);
    }
  }

  return {
    data: rows.map((row) => ({ ...row, signedUrl: urlMap.get(row.storage_path) })),
    error: null,
  };
}

export async function uploadProgressPhoto(
  userId: string,
  file: File,
  date: string,
  note: string,
): Promise<{ error: Error | null }> {
  if (!supabase) return { error: new Error('Supabase is not configured.') };

  if (!file.type.startsWith('image/')) {
    return { error: new Error('Please choose an image file.') };
  }

  let compressed: Blob;
  try {
    compressed = await compressImage(file);
  } catch (err) {
    return { error: err instanceof Error ? err : new Error('Image compression failed.') };
  }

  const fileName = `${date}-${Date.now()}.jpg`;
  const storagePath = `${userId}/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from(BUCKET_NAME)
    .upload(storagePath, compressed, { contentType: 'image/jpeg', upsert: false });

  if (uploadError) return { error: uploadError };

  const { error: dbError } = await supabase.from('photos').insert({
    user_id: userId,
    date,
    storage_path: storagePath,
    note: note.trim(),
  });

  if (dbError) {
    // Clean up orphaned object if metadata insert fails.
    await supabase.storage.from(BUCKET_NAME).remove([storagePath]);
    return { error: dbError };
  }

  return { error: null };
}

export async function deleteProgressPhoto(photo: PhotoEntry): Promise<{ error: Error | null }> {
  if (!supabase) return { error: new Error('Supabase is not configured.') };

  const { error: dbError } = await supabase.from('photos').delete().eq('id', photo.id);
  if (dbError) return { error: dbError };

  await supabase.storage.from(BUCKET_NAME).remove([photo.storage_path]);
  return { error: null };
}
