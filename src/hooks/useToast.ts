import { useCallback, useEffect, useRef, useState } from 'react'

export interface ToastMessage {
  id: number
  text: string
  tone?: 'default' | 'success' | 'warning'
}

export function useToast() {
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const timerRef = useRef<number | null>(null)

  const showToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'default') => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current)
      }
      setToast({ id: Date.now(), text, tone })
      timerRef.current = window.setTimeout(() => {
        setToast(null)
        timerRef.current = null
      }, 2200)
    },
    [],
  )

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current)
      }
    }
  }, [])

  return { toast, showToast }
}
