import { useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router'

export function Brand() {
  return <Link className="brand" to="/" aria-label="Datawizard home"><span className="brand-mark" aria-hidden="true"><i /><i /><i /><i /></span> Datawizard</Link>
}

export function Notice({ children }: { children: ReactNode }) {
  return <p className="notice" role="alert">{children}</p>
}

export function Modal({ title, children, onClose, busy = false }: { title: string; children: ReactNode; onClose: () => void; busy?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  return (
    <dialog ref={dialog} className="modal" aria-label={title} onCancel={(event) => {
      event.preventDefault()
      if (!busy) onClose()
    }}>
      <div className="flex items-center justify-between gap-4 mb-5">
        <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
        <button className="icon-button" type="button" aria-label="Close" disabled={busy} onClick={onClose}>×</button>
      </div>
      {children}
    </dialog>
  )
}
