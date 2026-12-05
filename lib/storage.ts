import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Deliverable file storage (US-12, FR-DEL-01, D-06, NFR-SEC-04).
 *
 * Safe to import from both server and client components: nothing here
 * holds a secret. The limits must match supabase/migrations/008_storage.sql.
 */

export const DELIVERABLES_BUCKET = 'deliverables'

/** D-06: 25 MB per file, 100 MB per version. */
export const MAX_FILE_BYTES = 25 * 1024 * 1024
export const MAX_VERSION_BYTES = 100 * 1024 * 1024

/** NFR-SEC-04: a download link stops working after 15 minutes. */
export const SIGNED_URL_SECONDS = 15 * 60

export const ALLOWED_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  'application/pdf',
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'application/zip',
  'application/x-zip-compressed',
  'image/vnd.adobe.photoshop',
  'application/postscript',
]

/** What the file picker offers. */
export const ACCEPT_ATTRIBUTE =
  '.png,.jpg,.jpeg,.webp,.gif,.svg,.pdf,.mp4,.mov,.webm,.zip,.psd,.ai,.eps'

const TYPE_BY_EXTENSION: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  pdf: 'application/pdf',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  zip: 'application/zip',
  psd: 'image/vnd.adobe.photoshop',
  ai: 'application/postscript',
  eps: 'application/postscript',
}

/**
 * A file's type. Browsers often report Photoshop and Illustrator files
 * with no type at all, so fall back to the extension.
 */
export function fileType(file: { name: string; type: string }): string {
  if (file.type && file.type !== 'application/octet-stream') return file.type
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  return TYPE_BY_EXTENSION[ext] ?? file.type
}

/** Keeps a file name safe to use in a storage path. */
export function safeFileName(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/-+/g, '-')
  return cleaned.replace(/^-|-$/g, '').slice(-120) || 'file'
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/**
 * Short-lived download links for a set of stored files. Uses the caller's
 * own Supabase client, so storage access rules apply: a user only gets
 * links for files they're allowed to see. Returns path → link.
 */
export async function signedUrls(
  supabase: SupabaseClient,
  paths: string[]
): Promise<Map<string, string>> {
  const links = new Map<string, string>()
  if (paths.length === 0) return links

  const { data } = await supabase.storage
    .from(DELIVERABLES_BUCKET)
    .createSignedUrls(paths, SIGNED_URL_SECONDS)

  for (const item of data ?? []) {
    if (item.path && item.signedUrl) links.set(item.path, item.signedUrl)
  }
  return links
}
