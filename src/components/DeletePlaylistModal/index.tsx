'use client'

import { useState } from 'react'
import { AlertDialog } from '@/components/ui/AlertDialog'

interface DeletePlaylistModalProps {
  open: boolean
  playlistName: string
  onClose: () => void
  onConfirm: () => void
  deleting?: boolean
}

export function DeletePlaylistModal({ open, playlistName, onClose, onConfirm, deleting }: DeletePlaylistModalProps) {
  const [typed, setTyped] = useState('')

  function handleClose() {
    setTyped('')
    onClose()
  }

  const canConfirm = typed.trim().toLowerCase() === playlistName.toLowerCase()

  return (
    <AlertDialog
      open={open}
      onClose={handleClose}
      title="Excluir playlist?"
      description={`“${playlistName}” será excluída permanentemente. Esta ação não pode ser desfeita. Digite o nome da playlist para confirmar.`}
      actionLabel="Excluir playlist"
      onAction={onConfirm}
      isActionDisabled={!canConfirm}
      isLoading={deleting}
    >
      <input
        type="text"
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        placeholder={playlistName}
        aria-label="Nome da playlist para confirmar"
        className="w-full min-h-[48px] px-4 rounded-lg border text-body-large outline-none"
        style={{
          backgroundColor: 'var(--bg-surface)',
          color: 'var(--text-primary)',
          borderColor: 'var(--outline-variant)',
        }}
      />
    </AlertDialog>
  )
}
