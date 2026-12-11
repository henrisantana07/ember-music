'use client'

import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { panelVariants, scrimVariants } from '@/lib/motion'
import { Icon } from './Icon'

interface AlertDialogProps {
  open: boolean
  onClose: () => void
  title: string
  /** Consequência da ação — obrigatória no padrão WAI-ARIA de alert dialog. */
  description: string
  actionLabel: string
  onAction: () => void
  cancelLabel?: string
  isActionDisabled?: boolean
  isLoading?: boolean
  /** Ex.: campo de confirmação por nome. */
  children?: ReactNode
}

/**
 * Confirmação destrutiva alinhada ao padrão documentado do Astryx AlertDialog:
 * role="alertdialog", título + descrição ligados por aria, foco para dentro e
 * de volta ao gatilho, Escape cancela, clique fora NÃO cancela. No mobile a
 * ação destrutiva vem acima de Cancelar e ambos ocupam a largura toda.
 */
export function AlertDialog({
  open,
  onClose,
  title,
  description,
  actionLabel,
  onAction,
  cancelLabel = 'Cancelar',
  isActionDisabled = false,
  isLoading = false,
  children,
}: AlertDialogProps) {
  const titleId = useId()
  const descId = useId()
  const panelRef = useRef<HTMLDivElement>(null)

  /* Escape pode se re-inscrever à vontade: só troca a referência do handler. */
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  /* Foco só na transição open/close — `onClose` muda de identidade a cada
     render nos chamadores e não deve re-rodar o foco do campo. */
  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const firstField = panelRef.current?.querySelector<HTMLElement>('input, textarea, select')
    ;(firstField ?? panelRef.current)?.focus()
    return () => {
      previous?.focus?.()
    }
  }, [open])

  if (typeof document === 'undefined') return null

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="alert-scrim"
          className="fixed inset-0 z-[80] flex items-center justify-center p-4"
          style={{ backgroundColor: 'var(--scrim)' }}
          variants={scrimVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
        >
          <motion.div
            ref={panelRef}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={descId}
            tabIndex={-1}
            className="w-full max-w-sm rounded-xl p-6 shadow-elevation-3 outline-none"
            style={{ backgroundColor: 'var(--bg-elevated)' }}
            variants={panelVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            <div className="flex items-center gap-3 mb-4">
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
                style={{ backgroundColor: 'rgba(229,72,77,0.15)', color: 'var(--error)' }}
              >
                <Icon name="warning" size="md" />
              </div>
              <h2 id={titleId} className="text-title-medium font-bold">{title}</h2>
            </div>

            <p id={descId} className="text-body-medium mb-4" style={{ color: 'var(--text-secondary)' }}>
              {description}
            </p>

            {children}

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[48px] rounded-lg px-5 text-label-large sm:w-auto"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                onClick={onAction}
                disabled={isActionDisabled || isLoading}
                className="w-full min-h-[48px] rounded-lg px-5 text-label-large font-bold disabled:opacity-50 sm:w-auto"
                style={{ backgroundColor: 'var(--error)', color: '#fff' }}
              >
                {isLoading ? 'Removendo…' : actionLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}
