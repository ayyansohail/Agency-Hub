'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import {
  ACCEPT_ATTRIBUTE,
  ALLOWED_TYPES,
  DELIVERABLES_BUCKET,
  MAX_FILE_BYTES,
  MAX_VERSION_BYTES,
  fileType,
  formatBytes,
  safeFileName,
} from '@/lib/storage'
import { finalizeVersion, type UploadedFile } from '@/app/(agency)/deliverables/[id]/upload/actions'

import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

/**
 * Upload a new version (US-12, wireframe page 22).
 *
 * A client component because the files go straight from the browser to
 * Supabase Storage. Storage access rules allow it only for staff of the
 * agency named in the path. The server action then records the version.
 */
export function UploadForm({
  deliverableId,
  orgId,
  nextVersion,
}: {
  deliverableId: string
  orgId: string
  nextVersion: number
}) {
  const [files, setFiles] = useState<File[]>([])
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState<null | 'draft' | 'submit'>(null)
  const [error, setError] = useState<string | null>(null)

  const total = files.reduce((sum, f) => sum + f.size, 0)

  function check(): string | null {
    if (files.length === 0) return 'Add at least one file'
    for (const f of files) {
      if (f.size > MAX_FILE_BYTES) return `${f.name} is over 25 MB`
      if (!ALLOWED_TYPES.includes(fileType(f))) return `${f.name} isn’t an allowed file type`
    }
    if (total > MAX_VERSION_BYTES) return 'A version can be at most 100 MB in total'
    return null
  }

  async function upload(intent: 'draft' | 'submit') {
    const problem = check()
    if (problem) {
      setError(problem)
      return
    }

    setBusy(intent)
    setError(null)

    const supabase = createClient()
    const uploadId = crypto.randomUUID()
    const uploaded: UploadedFile[] = []

    for (const file of files) {
      const path = `${orgId}/${deliverableId}/${uploadId}/${safeFileName(file.name)}`
      const { error: uploadError } = await supabase.storage
        .from(DELIVERABLES_BUCKET)
        .upload(path, file, { contentType: fileType(file), upsert: false })

      if (uploadError) {
        setError(`Could not upload ${file.name}: ${uploadError.message}`)
        setBusy(null)
        return
      }
      uploaded.push({ path, name: file.name, type: fileType(file), size: file.size })
    }

    // On success this redirects; it only returns when something went wrong.
    const result = await finalizeVersion({
      deliverableId,
      note,
      files: uploaded,
      submit: intent === 'submit',
    })

    if (result?.error) {
      setError(result.error)
      setBusy(null)
    }
  }

  return (
    <div className="max-w-xl space-y-6">
      {error && (
        <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="space-y-2">
        <Label htmlFor="files">Files for v{nextVersion}</Label>
        <label
          htmlFor="files"
          className="flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-dashed border-border p-8 text-center hover:bg-muted/50"
        >
          <span className="text-sm font-medium">Choose files</span>
          <span className="text-xs text-muted-foreground">
            Images, PDF, video, ZIP, PSD or AI · up to 25 MB each, 100 MB per version
          </span>
        </label>
        <input
          id="files"
          type="file"
          multiple
          accept={ACCEPT_ATTRIBUTE}
          className="sr-only"
          disabled={busy !== null}
          onChange={(e) => {
            setFiles(Array.from(e.target.files ?? []))
            setError(null)
          }}
        />

        {files.length > 0 && (
          <ul className="divide-y divide-border rounded-lg border border-border text-sm">
            {files.map((f) => (
              <li key={f.name + f.size} className="flex justify-between gap-4 px-3 py-2">
                <span className="truncate">{f.name}</span>
                <span className="shrink-0 text-muted-foreground">{formatBytes(f.size)}</span>
              </li>
            ))}
            <li className="flex justify-between gap-4 px-3 py-2 text-muted-foreground">
              <span>Total</span>
              <span>{formatBytes(total)}</span>
            </li>
          </ul>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="note">Version note</Label>
        <Textarea
          id="note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="What changed in this version?"
          rows={3}
          disabled={busy !== null}
        />
        <p className="text-xs text-muted-foreground">
          The client sees this note next to the version.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => upload('submit')} disabled={busy !== null}>
          {busy === 'submit' ? 'Uploading…' : 'Upload and send for review'}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => upload('draft')}
          disabled={busy !== null}
        >
          {busy === 'draft' ? 'Uploading…' : 'Save as draft'}
        </Button>
      </div>
    </div>
  )
}
