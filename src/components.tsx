import { useEffect, useRef, useState, type ReactNode } from 'react'
import { getImage } from './storage'

export function Hanger({ className = '' }: { className?: string }) {
  return <svg className={className} width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M13 10a3 3 0 1 1 4.5 2.6L16 14v3L4 24h24L16 17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
}
export function Photo({ id, blob, name, revision = 0 }: { id?: string; blob?: Blob; name: string; revision?: number }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    let active = true, objectUrl = ''
    setUrl('')
    void (async () => {
      try {
        const image = blob || (id ? await getImage(id) : undefined)
        if (active && image) { objectUrl = URL.createObjectURL(image); setUrl(objectUrl) }
      } catch { /* The placeholder remains visible when an image is unavailable. */ }
    })()
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [id, blob, revision])
  return url ? <img src={url} alt={name} loading="lazy" decoding="async" /> : <div className="photo-placeholder"><Hanger /><span>Sem fotografia</span></div>
}
export function Modal({ title, onClose, children, busy = false, className = '' }: { title: string; onClose: () => void; children: ReactNode; busy?: boolean; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  const close = useRef(onClose); close.current = onClose
  useEffect(() => {
    const dialog = ref.current!
    const previousFocus = document.activeElement as HTMLElement | null
    dialog.showModal()
    return () => { dialog.close(); previousFocus?.focus() }
  }, [])
  return <dialog ref={ref} className={`modal ${className}`} aria-label={title} onCancel={event => { event.preventDefault(); if (!busy) close.current() }}>
    <header className="modal-header"><div><p className="eyebrow">O TEU CLOSET</p><h2>{title}</h2></div><button type="button" className="icon-button" aria-label="Fechar" disabled={busy} onClick={onClose}>×</button></header>
    {children}
  </dialog>
}
export function Choices({ label, options, selected, onChange }: { label: string; options: readonly string[]; selected: string[]; onChange: (items: string[]) => void }) {
  return <fieldset className="choices"><legend>{label}</legend><div className="chip-list">{options.map(option => <label className={`choice ${selected.includes(option) ? 'selected' : ''}`} key={option}><input type="checkbox" checked={selected.includes(option)} onChange={() => onChange(selected.includes(option) ? selected.filter(item => item !== option) : [...selected, option])} /><span>{option}</span></label>)}</div></fieldset>
}
