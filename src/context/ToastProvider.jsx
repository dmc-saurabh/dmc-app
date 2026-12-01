import { useCallback, useState } from 'react'
import { CheckCircle2, CircleAlert, Info, X } from 'lucide-react'
import ToastContext from './toastContext'

const toastStyles = {
  success: {
    icon: CheckCircle2,
    className: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  },
  error: {
    icon: CircleAlert,
    className: 'border-red-200 bg-red-50 text-red-900',
  },
  info: {
    icon: Info,
    className: 'border-border bg-card text-foreground',
  },
}

function ToastItem({ toast, onDismiss }) {
  const { icon: Icon, className } = toastStyles[toast.type]

  return (
    <div
      className={`flex items-start gap-3 rounded-xl border p-4 shadow-lg ${className}`}
      role={toast.type === 'error' ? 'alert' : 'status'}
    >
      <Icon className="mt-0.5 shrink-0" size={19} aria-hidden="true" />
      <p className="min-w-0 flex-1 text-sm font-medium">{toast.message}</p>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        className="shrink-0 rounded-md p-1 opacity-70 transition hover:bg-black/5 hover:opacity-100"
        aria-label="Dismiss notification"
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  )
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const toast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random()}`
    setToasts((current) => [...current, { id, message, type }])
    window.setTimeout(() => dismiss(id), 5000)
  }, [dismiss])

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-3"
        aria-live="polite"
      >
        {toasts.map((item) => (
          <div className="pointer-events-auto" key={item.id}>
            <ToastItem toast={item} onDismiss={dismiss} />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
