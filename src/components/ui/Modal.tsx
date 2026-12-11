'use client'

import type { ReactNode, RefObject } from 'react'
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { panelVariants, scrimVariants } from '@/lib/motion'
import { IconButton } from './IconButton'
import { Icon } from './Icon'

interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  maxWidth?: string
  labelledById?: string
  /** Texto de apoio abaixo do título, ligado por `aria-describedby`. */
  description?: string
  /** Rodapé de ações — o mesmo padrão visual em todos os diálogos. */
  footer?: ReactNode
  /** Formulários sujos não são descartados por clique no fundo (Astryx `purpose="form"`). */
  dismissOnBackdrop?: boolean
  /** Use `false` quando uma camada acima (ex.: crop) owns o Escape. */
  dismissOnEscape?: boolean
  /** Campo a receber o foco na abertura; sem ele, o foco vai para o painel. */
  initialFocusRef?: RefObject<HTMLElement | null>
}

/** M3 dialog: scrim + focus trap-lite (Escape closes, focus moves in, aria-modal). */
export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = 'max-w-sm',
  labelledById,
  description,
  footer,
  dismissOnBackdrop = true,
  dismissOnEscape = true,
  initialFocusRef,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = labelledById ?? `modal-title-${title.replace(/\s+/g, '-').toLowerCase()}`
  const descriptionId = `${titleId}-description`

  /* Escape pode se re-inscrever à vontade: só troca a referência do handler. */
  useEffect(() => {
    if (!open || !dismissOnEscape) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose, dismissOnEscape])

  /* Foco só na transição open/close. `onClose` NÃO entra aqui: chamadores
     passam arrow inline, e uma nova identidade a cada tecla re-rodaria o
     efeito, devolvendo o foco ao painel e travando a digitação em campos. */
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    ;(initialFocusRef?.current ?? panelRef.current)?.focus()
    return () => {
      prev?.focus?.()
    }
  }, [open, initialFocusRef])

  /* Portal: um ancestral com `transform` ativo (card-hover no hover, por
     exemplo) vira containing block de `position: fixed` e prenderia o diálogo
     dentro do card — aparecer como retângulo vertical espremido e oscilar
     quando o hover entra e sai. No body o fixed é viewport de verdade. O
     guard permite SSR (nada renderiza com open=false de todo modo). */
  if (typeof document === 'undefined') return null

  return createPortal(
    // AnimatePresence owns the exit: it keeps the scrim (and the panel, whose
    // own `exit` it waits for) mounted until the animation lands, so the
    // dialog never disappears in a single frame.
    <AnimatePresence>
      {open && (
        <motion.div
          key="scrim"
          className="fixed inset-0 z-[80] flex items-center justify-center p-4"
          style={{ backgroundColor: 'var(--scrim)' }}
          variants={scrimVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={(e) => {
            e.stopPropagation()
            if (e.target === e.currentTarget && dismissOnBackdrop) onClose()
          }}
        >
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={description ? descriptionId : undefined}
            tabIndex={-1}
            className={`w-full ${maxWidth} max-h-[85dvh] overflow-y-auto rounded-xl p-6 shadow-elevation-3 outline-none`}
            style={{ backgroundColor: 'var(--bg-elevated)' }}
            variants={panelVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 id={titleId} className="text-title-medium font-bold">{title}</h2>
                {description && (
                  <p id={descriptionId} className="mt-1 text-label-small" style={{ color: 'var(--text-secondary)' }}>
                    {description}
                  </p>
                )}
              </div>
              <IconButton
                size="lg"
                label="Fechar"
                onClick={onClose}
              >
                <Icon name="close" size="md" />
              </IconButton>
            </div>
            {children}
            {footer && (
              <div className="mt-5 flex justify-end gap-3 border-t border-outline-variant pt-4">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}
