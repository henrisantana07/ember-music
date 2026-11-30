'use client'

import { useState, useEffect, useRef, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { createPortal } from 'react-dom'
import { createClient } from '@/lib/supabase/client'
import { usePlaylistsStore } from '@/lib/playlists-store'
import { AnimatePresence, motion } from 'motion/react'
import { panelVariants, scrimVariants } from '@/lib/motion'
import { Icon } from '@/components/ui/Icon'
import { IconButton } from '@/components/ui/IconButton'
import Cropper from 'cropperjs'
import 'cropperjs/dist/cropper.css'

interface CreatePlaylistModalProps {
  open: boolean
  onClose: () => void
}

export function CreatePlaylistModal({ open, onClose }: CreatePlaylistModalProps) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [isPublic, setIsPublic] = useState(false)
  const [saving, setSaving] = useState(false)
  const [cropImage, setCropImage] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [coverFile, setCoverFile] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)
  /* Form sujo: o clique no fundo não descarta depois que o usuário começou a
     preencher — convenção Astryx `Dialog purpose="form"`. Cancelar, X e Escape
     continuam funcionando. */
  const [dirty, setDirty] = useState(false)
  const { addPlaylist } = usePlaylistsStore()
  const supabase = createClient()
  const router = useRouter()
  const cropperRef = useRef<HTMLImageElement>(null)
  const cropperInstance = useRef<Cropper | null>(null)
  const cropperTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const nameInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setName('')
    setDescription('')
    setIsPublic(false)
    setError(null)
    setDirty(false)
    setCropImage(null)
    setCoverFile(null)
    cancelCrop()
  }, [open])

  /* Foco vai para o primeiro campo e volta ao gatilho ao fechar, como no
     `Modal` base — o `autoFocus` do input não restaurava o foco no fechamento. */
  useEffect(() => {
    if (!open) return
    const previousFocus = document.activeElement as HTMLElement | null
    nameInputRef.current?.focus()
    /* Escape fecha a camada de cima: durante o crop, cancela o crop — não
       derruba o modal inteiro e perde o que já foi preenchido. */
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (cropImage) cancelCrop()
      else onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      previousFocus?.focus?.()
      if (cropperTimerRef.current) clearTimeout(cropperTimerRef.current)
    }
  }, [open, onClose, cropImage])

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setDirty(true)
    if (file.size > 5 * 1024 * 1024) { setError('A imagem deve ter no máximo 5MB'); return }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setError('Formato inválido. Use JPEG, PNG ou WebP.'); return }
    setError(null)
    const reader = new FileReader()
    reader.onload = () => {
      setCropImage(reader.result as string)
      setCoverFile(null)
      if (cropperTimerRef.current) clearTimeout(cropperTimerRef.current)
      cropperTimerRef.current = setTimeout(() => {
        if (cropperRef.current) {
          if (cropperInstance.current) cropperInstance.current.destroy()
          cropperInstance.current = new Cropper(cropperRef.current, {
            aspectRatio: 1,
            viewMode: 1,
            minCropBoxWidth: 120,
            minCropBoxHeight: 120,
            cropBoxResizable: true,
            dragMode: 'move',
          })
        }
      }, 100)
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  function confirmCrop() {
    if (!cropperInstance.current) return
    const canvas = cropperInstance.current.getCroppedCanvas({ width: 512, height: 512 })
    if (!canvas) return
    canvas.toBlob((blob) => {
      if (blob) setCoverFile(blob)
      setCropImage(null)
      if (cropperInstance.current) { cropperInstance.current.destroy(); cropperInstance.current = null }
    }, 'image/png')
  }

  function cancelCrop() {
    setCropImage(null)
    if (cropperInstance.current) { cropperInstance.current.destroy(); cropperInstance.current = null }
  }

  /* Object URL é caro: recriá-lo a cada render (como acontecia com `dirty` e
     cada tecla do nome) vazava um blob por tecla. Memo + revoke no troca. */
  const coverPreview = useMemo(() => {
    if (cropImage) return cropImage
    if (coverFile) return URL.createObjectURL(coverFile)
    return null
  }, [cropImage, coverFile])

  useEffect(() => {
    return () => {
      if (coverPreview?.startsWith('blob:')) URL.revokeObjectURL(coverPreview)
    }
  }, [coverPreview])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setSaving(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setSaving(false); return }

    const coverSource = coverFile ? 'custom' : 'branded'

    const { data: newPlaylist, error } = await supabase
      .from('playlists')
      .insert({
        name: name.trim(),
        description: description.trim() || null,
        cover_source: coverSource,
        custom_cover_url: null,
        last_track_cover_url: null,
        is_public: isPublic,
        user_id: user.id,
      })
      .select()
      .single()

    if (error || !newPlaylist) { setSaving(false); return }

    if (coverFile) {
      setUploading(true)
      const filePath = `${user.id}/${newPlaylist.id}/cover.png`
      const { error: uploadError } = await supabase.storage
        .from('playlist-covers')
        .upload(filePath, coverFile, { upsert: true, contentType: 'image/png' })

      if (!uploadError) {
        const { data: urlData } = supabase.storage.from('playlist-covers').getPublicUrl(filePath)
        const publicUrl = urlData.publicUrl + '?v=' + Date.now()

        await supabase
          .from('playlists')
          .update({ cover_source: 'custom', custom_cover_url: publicUrl })
          .eq('id', newPlaylist.id)

        newPlaylist.cover_source = 'custom'
        newPlaylist.custom_cover_url = publicUrl
      }
      setUploading(false)
    }

    addPlaylist({ ...newPlaylist, track_count: 0, cover_source: newPlaylist.cover_source as any, updated_at: null })
    onClose()
    router.push(`/playlists/${newPlaylist.id}`)
    setSaving(false)
  }

  const charsLeft = 80 - name.length

  if (typeof document === 'undefined') return null

  return createPortal((
    // The crop dialog is a sibling of the scrim, not a child of the panel: a
    // panel carrying a transform is the containing block for fixed
    // descendants, which would clip the dialog to the panel instead of the
    // viewport. See the note on `panelVariants`.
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
          onClick={(e) => { if (e.target === e.currentTarget && !dirty) onClose() }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-playlist-title"
            className="w-full max-w-md rounded-xl p-6 shadow-xl overflow-y-auto max-h-[90vh]"
            style={{ backgroundColor: 'var(--bg-elevated)' }}
            variants={panelVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 id="create-playlist-title" className="text-title-medium font-bold">Nova playlist</h2>
              <IconButton size="lg" label="Fechar" onClick={onClose}>
                <Icon name="close" size="md" />
              </IconButton>
            </div>

            <div className="flex gap-4 mb-5">
              <div className="flex-shrink-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Escolher capa da playlist"
                  className="w-28 h-28 rounded-lg overflow-hidden relative group cursor-pointer"
                  style={{ background: coverPreview ? `url(${coverPreview}) center/cover` : 'linear-gradient(135deg, var(--accent-from), var(--accent-to))' }}
                >
                  {!coverPreview && (
                    <Icon name="music" size="xl" className="absolute inset-0 m-auto text-[var(--bg-base)] opacity-70" />
                  )}
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-center bg-scrim py-1 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">
                    <span className="text-label-small text-[var(--text-primary)]">Escolher capa</span>
                  </div>
                </button>
                <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleFileSelect} />
              </div>

              <div className="flex-1 min-w-0 self-center">
                <p className="text-body-medium font-semibold truncate">{name || 'Nova playlist'}</p>
                <p className="text-label-small mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  {coverFile ? 'Capa personalizada' : 'Capa padrão'}
                </p>
                {coverFile && (
                  <button
                    type="button"
                    onClick={() => { setCoverFile(null); setDirty(true) }}
                    className="mt-1 text-label-small underline"
                    style={{ color: 'var(--accent-from)' }}
                  >
                    Remover capa
                  </button>
                )}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-label-medium mb-1 flex justify-between" style={{ color: 'var(--text-secondary)' }}>
                  <span>Nome</span>
                  <span style={{ color: charsLeft < 10 ? 'var(--error)' : 'var(--text-disabled)' }}>{charsLeft}</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => { setDirty(true); setName(e.target.value.slice(0, 80)) }}
                  placeholder="Minha playlist"
                  className="w-full px-3 py-2 rounded-lg text-body-medium outline-none border transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    borderColor: name ? 'var(--accent-from)' : 'var(--outline-variant)',
                  }}
                  autoFocus
                  maxLength={80}
                />
              </div>

              <div>
                <label className="text-label-medium mb-1 block" style={{ color: 'var(--text-secondary)' }}>
                  Descrição
                </label>
                <textarea
                  value={description}
                  onChange={(e) => { setDirty(true); setDescription(e.target.value) }}
                  placeholder="Uma descrição opcional..."
                  rows={2}
                  className="w-full px-3 py-2 rounded-lg text-body-medium outline-none border resize-none"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    borderColor: 'var(--outline-variant)',
                  }}
                  maxLength={300}
                />
              </div>

              <div>
                <label className="text-label-medium mb-2 block" style={{ color: 'var(--text-secondary)' }}>
                  Visibilidade
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => { setDirty(true); setIsPublic(false) }}
                    aria-pressed={!isPublic}
                    className={`flex min-h-[104px] flex-col items-center justify-center gap-1.5 rounded-xl border-2 p-3 text-center transition-colors state-layer ${
                      !isPublic
                        ? 'border-[var(--accent-from)] text-[var(--text-primary)]'
                        : 'border-[var(--outline-variant)] text-[var(--text-secondary)] hover:bg-state-hover'
                    }`}
                    style={{ backgroundColor: !isPublic ? 'var(--accent-muted)' : 'var(--bg-surface)' }}
                  >
                    <Icon name="user" size="lg" />
                    <span className="text-body-medium font-semibold">Privada</span>
                    <span className="text-label-small" style={{ color: 'var(--text-disabled)' }}>Só você pode ver e ouvir</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setDirty(true); setIsPublic(true) }}
                    aria-pressed={isPublic}
                    className={`flex min-h-[104px] flex-col items-center justify-center gap-1.5 rounded-xl border-2 p-3 text-center transition-colors state-layer ${
                      isPublic
                        ? 'border-[var(--accent-from)] text-[var(--text-primary)]'
                        : 'border-[var(--outline-variant)] text-[var(--text-secondary)] hover:bg-state-hover'
                    }`}
                    style={{ backgroundColor: isPublic ? 'var(--accent-muted)' : 'var(--bg-surface)' }}
                  >
                    <Icon name="compass" size="lg" />
                    <span className="text-body-medium font-semibold">Pública</span>
                    <span className="text-label-small" style={{ color: 'var(--text-disabled)' }}>Qualquer pessoa pode encontrar e ouvir</span>
                  </button>
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-label-medium"
                  style={{
                    color: 'var(--error)',
                    backgroundColor: 'color-mix(in srgb, var(--error) 12%, transparent)',
                  }}
                >
                  <Icon name="error" size="sm" />
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] rounded-lg px-4 text-body-medium font-medium transition-colors hover:bg-state-hover state-layer"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!name.trim() || saving || uploading}
                  className="min-h-[44px] rounded-lg px-5 text-body-medium font-bold transition-opacity disabled:opacity-50 state-layer-on-accent"
                  style={{
                    background: 'linear-gradient(135deg, var(--accent-from), var(--accent-to))',
                    color: 'var(--bg-base)',
                  }}
                >
                  {uploading ? 'Enviando capa...' : saving ? 'Criando playlist...' : 'Criar playlist'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}

      {open && cropImage && (
        <motion.div
          key="crop-scrim"
          className="fixed inset-0 z-[90] flex items-center justify-center p-4"
          style={{ backgroundColor: 'var(--scrim)' }}
          variants={scrimVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={(e) => { if (e.target === e.currentTarget) cancelCrop() }}
        >
          <motion.div
            className="w-full max-w-sm rounded-xl p-6 shadow-xl"
            style={{ backgroundColor: 'var(--bg-elevated)' }}
            variants={panelVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            <h3 className="text-title-medium font-bold mb-4">Ajustar capa</h3>
            <div className="w-full max-h-80 flex items-center justify-center overflow-hidden rounded-lg">
              <img ref={cropperRef} src={cropImage} alt="Cortar" className="max-w-full" style={{ maxHeight: '320px' }} />
            </div>
            <div className="flex gap-2 mt-3">
              <button
                onClick={confirmCrop}
                className="min-h-[44px] flex-1 rounded-lg px-4 text-body-medium font-bold state-layer-on-accent"
                style={{ background: 'linear-gradient(135deg, var(--accent-from), var(--accent-to))', color: 'var(--bg-base)' }}
              >
                Aplicar
              </button>
              <button
                onClick={cancelCrop}
                className="min-h-[44px] rounded-lg px-4 text-body-medium hover:bg-state-hover state-layer"
                style={{ color: 'var(--text-secondary)' }}
              >
                Cancelar
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  ), document.body)
}
