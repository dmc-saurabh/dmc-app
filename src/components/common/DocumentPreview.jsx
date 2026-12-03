import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ExternalLink, FileText, Image as ImageIcon, X } from 'lucide-react'
import { authenticatedFetch } from '../../config/authenticatedFetch'

const isLocalUrl = (url) => url.startsWith('blob:') || url.startsWith('data:')

export default function DocumentPreview({ document: fileDocument, accessToken, onClose }) {
  const url = typeof fileDocument?.url === 'string' ? fileDocument.url : ''
  const contentType = typeof fileDocument?.contentType === 'string'
    ? fileDocument.contentType
    : typeof fileDocument?.mimeType === 'string'
      ? fileDocument.mimeType
      : ''
  const name = [
    fileDocument?.name,
    fileDocument?.label,
    fileDocument?.fileName,
  ].find((value) => typeof value === 'string' && value.trim()) || 'Document'
  const fileName = [
    fileDocument?.fileName,
    fileDocument?.originalName,
  ].find((value) => typeof value === 'string' && value.trim()) || name
  const isImage =
    contentType.startsWith('image/') ||
    /\.(jpe?g|png|gif|webp)(?:$|[?#])/i.test(`${url} ${name} ${fileName}`)
  const isPdf =
    contentType === 'application/pdf' ||
    /\.pdf(?:$|[?#])/i.test(`${url} ${name} ${fileName}`)
  const localUrl = Boolean(url && isLocalUrl(url))
  const [loadedPreview, setLoadedPreview] = useState({ source: '', url: '' })
  const [failedPreview, setFailedPreview] = useState({ source: '', message: '' })
  const previewUrl = localUrl
    ? url
    : loadedPreview.source === url
      ? loadedPreview.url
      : ''
  const previewError = failedPreview.source === url
    ? failedPreview.message
    : ''

  useEffect(() => {
    if (!url || isLocalUrl(url)) return undefined

    const controller = new AbortController()
    let objectUrl = ''

    authenticatedFetch(url, {
      headers: accessToken
        ? { Authorization: `Bearer ${accessToken}` }
        : {},
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          const result = await response.json().catch(() => ({}))
          throw new Error(result.message || 'Unable to load this document.')
        }

        return response.blob()
      })
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob)
        setLoadedPreview({ source: url, url: objectUrl })
      })
      .catch((error) => {
        if (error?.name !== 'AbortError') {
          console.error('Document preview error:', error)
          setFailedPreview({
            source: url,
            message: error?.message || 'Unable to load this document.',
          })
        }
      })

    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [accessToken, url])

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] grid place-items-center bg-slate-950/70 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-card shadow-xl"
        role="dialog"
        aria-modal="true"
        aria-label={`Preview ${name}`}
      >
        <header className="flex items-center gap-3 border-b border-border p-4">
          <div
            className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-secondary-foreground"
            aria-hidden="true"
          >
            {isImage ? <ImageIcon size={20} /> : <FileText size={20} />}
          </div>
          <div className="min-w-0 flex-1">
            <span className="block text-[10px] font-semibold tracking-widest text-muted-foreground">
              DOCUMENT PREVIEW
            </span>
            <strong>{name}</strong>
            {fileName !== name && (
              <span className="block truncate text-xs text-muted-foreground">
                {fileName}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {previewUrl && (
              <a
                className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted"
                href={previewUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink size={15} aria-hidden="true" />
                Open original
              </a>
            )}
            <button
              type="button"
              className="rounded-lg px-3 py-2 hover:bg-muted"
              onClick={onClose}
              aria-label="Close preview"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        <div className="grid min-h-0 flex-1 place-items-center overflow-auto bg-slate-100 p-4">
          {!url ? (
            <p className="text-sm text-destructive" role="alert">
              Document URL is unavailable.
            </p>
          ) : previewError ? (
            <p className="text-sm text-destructive" role="alert">{previewError}</p>
          ) : !previewUrl ? (
            <p className="text-sm text-muted-foreground" role="status">
              Loading document…
            </p>
          ) : isImage ? (
            <img
              src={previewUrl}
              alt={name}
              className="max-h-[70vh] max-w-full object-contain"
            />
          ) : isPdf ? (
            <iframe
              src={previewUrl}
              title={`Preview of ${name}`}
              className="h-[70vh] w-full"
            />
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-lg bg-card p-6 text-center text-sm text-muted-foreground">
              <FileText size={38} aria-hidden="true" />
              <strong>Preview not available</strong>
              <span>Open the original file to view this format.</span>
            </div>
          )}
        </div>

        <footer className="flex justify-between border-t border-border p-3 text-xs text-muted-foreground">
          {isPdf ? 'PDF document' : isImage ? 'Image document' : 'Document'}
          <span>View-only preview</span>
        </footer>
      </section>
    </div>,
    window.document.body
  )
}
