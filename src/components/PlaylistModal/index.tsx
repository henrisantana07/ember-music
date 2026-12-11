'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { usePlaylistsStore } from '@/lib/playlists-store'
import { CreatePlaylistModal } from '@/components/CreatePlaylistModal'
import { Modal } from '@/components/ui/Modal'
import { Icon } from '@/components/ui/Icon'
import { CoverImage } from '@/components/ui/CoverImage'
import { updateTrackCoverIfNeeded } from '@/lib/playlist/updateTrackCover'
import type { Track } from '@/types/music'
import type { Json } from '@/types/database'

interface PlaylistModalProps {
  open: boolean
  onClose: () => void
  track: Track
}

export function PlaylistModal({ open, onClose, track }: PlaylistModalProps) {
  const { playlists, fetchPlaylists, updatePlaylist, updatePlaylistCover, loading } = usePlaylistsStore()
  const [containingIds, setContainingIds] = useState<Set<string>>(new Set())
  const [showCreate, setShowCreate] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const supabase = createClient()

  useEffect(() => {
    if (!open) return
    /* Ao adicionar uma faixa, a lista de playlists pode ter mudado fora da
       store — aqui sim queremos refrescar mesmo com dados já carregados. */
    fetchPlaylists(true)
  }, [open])

  useEffect(() => {
    if (playlists.length === 0) {
      setContainingIds(new Set())
      return
    }
    supabase
      .from('playlist_tracks')
      .select('playlist_id')
      .in('playlist_id', playlists.map((p) => p.id))
      .eq('track_id', track.id)
      .then(({ data }) => {
        const ids = new Set((data ?? []).map((r) => r.playlist_id))
        setContainingIds(ids)
      })
  }, [playlists, track.id])

  /* Mesma regra da busca da biblioteca: caixa e acentos normalizados, para
     "sao" encontrar "São" e o termo digitado não depender de acentuação. */
  const filteredPlaylists = useMemo(() => {
    const normalize = (value: string) =>
      value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase()
    const term = normalize(query.trim())
    if (!term) return playlists
    return playlists.filter((pl) => normalize(pl.name).includes(term))
  }, [playlists, query])

  async function handleToggle(playlistId: string, isIn: boolean) {
    if (togglingId) return
    setActionError(null)
    setTogglingId(playlistId)
    try {
    if (isIn) {
      const { error: deleteError } = await supabase
        .from('playlist_tracks')
        .delete()
        .eq('playlist_id', playlistId)
        .eq('track_id', track.id)

      if (deleteError) {
        setActionError('Não foi possível remover a faixa da playlist. Tente de novo.')
        return
      }

      setContainingIds((prev) => {
        const next = new Set(prev)
        next.delete(playlistId)
        return next
      })

      const pl = playlists.find((p) => p.id === playlistId)
      updatePlaylist(playlistId, { track_count: Math.max(0, (pl?.track_count ?? 1) - 1) })

      try {
        const { count } = await supabase
          .from('playlist_tracks')
          .select('id', { count: 'exact', head: true })
          .eq('playlist_id', playlistId)

        const isCustom = pl?.cover_source === 'custom'

        if (!isCustom) {
          if (count && count > 0) {
            const { data: lastTrack } = await supabase
              .from('playlist_tracks')
              .select('track_data')
              .eq('playlist_id', playlistId)
              .order('added_at', { ascending: false })
              .limit(1)
              .single()

            const lastCover = lastTrack?.track_data
              ? (lastTrack.track_data as { image?: string })?.image ?? null
              : null

            await supabase
              .from('playlists')
              .update({
                cover_source: 'track',
                last_track_cover_url: lastCover,
              })
              .eq('id', playlistId)

            updatePlaylistCover(playlistId, {
              cover_source: 'track',
              last_track_cover_url: lastCover,
            })
          } else {
            await supabase
              .from('playlists')
              .update({
                cover_source: 'branded',
                last_track_cover_url: null,
              })
              .eq('id', playlistId)

            updatePlaylistCover(playlistId, {
              cover_source: 'branded',
              last_track_cover_url: null,
            })
          }
        }
      } catch {
        // Cover update falhou — faixa já foi removida da playlist, UI já consistente
      }
    } else {
      const { data: maxPos } = await supabase
        .from('playlist_tracks')
        .select('position')
        .eq('playlist_id', playlistId)
        .order('position', { ascending: false })
        .limit(1)

      const nextPosition = (maxPos?.[0]?.position ?? -1) + 1

      const now = new Date().toISOString()
      const { error: insertError } = await supabase
        .from('playlist_tracks')
        .insert({
          playlist_id: playlistId,
          track_id: track.id,
          track_data: track as unknown as Json,
          position: nextPosition,
          added_at: now,
        })

      if (insertError) {
        setActionError('Não foi possível adicionar a faixa à playlist. Tente de novo.')
        return
      }

      setContainingIds((prev) => {
        const next = new Set(prev)
        next.add(playlistId)
        return next
      })

      const pl = playlists.find((p) => p.id === playlistId)
      updatePlaylist(playlistId, { track_count: (pl?.track_count ?? 0) + 1 })

      await updateTrackCoverIfNeeded(supabase as any, playlistId, track.image)
      updatePlaylistCover(playlistId, {
        cover_source: 'track',
        last_track_cover_url: track.image,
      })
    }
    } finally {
      setTogglingId(null)
    }
  }

  if (!open) return null

  return (
    <>
      <Modal
        open={open}
        onClose={() => { setQuery(''); setActionError(null); onClose() }}
        title="Adicionar à playlist"
        maxWidth="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="min-h-[44px] rounded-lg px-4 text-body-medium font-medium transition-colors hover:bg-state-hover state-layer"
              style={{ color: 'var(--text-secondary)' }}
            >
              Criar playlist
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-lg px-5 text-body-medium font-bold state-layer-on-accent"
              style={{ background: 'linear-gradient(135deg, var(--accent-from), var(--accent-to))', color: 'var(--bg-base)' }}
            >
              Concluído
            </button>
          </>
        }
      >
          <div className="flex min-w-0 items-center gap-3 mb-4">
            <CoverImage src={track.image} alt="" className="h-11 w-11 flex-shrink-0 rounded-md object-cover" />
            <div className="min-w-0">
              <p className="text-body-medium font-semibold truncate">{track.name}</p>
              <p className="text-label-small truncate" style={{ color: 'var(--text-secondary)' }}>
                {track.artist_name}
              </p>
            </div>
          </div>

          <div className="mb-3">
            <label htmlFor="add-playlist-search" className="mb-1 block text-label-medium" style={{ color: 'var(--text-secondary)' }}>
              Buscar playlist
            </label>
            <div
              className="flex h-10 items-center gap-2 rounded-lg border px-3 transition-colors focus-within:border-[var(--accent-from)]"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--outline-variant)' }}
            >
              <Icon name="search" size="sm" />
              <input
                id="add-playlist-search"
                type="text"
                inputMode="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  /* Escape limpa a busca antes de fechar o modal. */
                  if (e.key === 'Escape' && query) {
                    e.stopPropagation()
                    setQuery('')
                  }
                }}
                placeholder="Nome da playlist"
                className="min-w-0 flex-1 bg-transparent text-body-medium outline-none"
                style={{ color: 'var(--text-primary)', outline: 'none' }}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Limpar busca"
                  className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md transition-colors hover:bg-state-hover state-layer"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <Icon name="close" size="sm" />
                </button>
              )}
            </div>
          </div>

          {actionError && (
            <p
              role="alert"
              className="mb-3 flex items-center gap-2 rounded-lg px-3 py-2 text-label-medium"
              style={{
                color: 'var(--error)',
                backgroundColor: 'color-mix(in srgb, var(--error) 12%, transparent)',
              }}
            >
              <Icon name="error" size="sm" />
              {actionError}
            </p>
          )}

          <div className="space-y-1 max-h-60 overflow-y-auto">
            {loading && playlists.length === 0 && (
              <div className="flex items-center justify-center gap-2 py-4" role="status">
                <span
                  className="w-4 h-4 rounded-full border-2 animate-spin"
                  style={{ borderColor: 'var(--accent-from)', borderTopColor: 'transparent' }}
                  aria-hidden="true"
                />
                <p className="text-label-medium" style={{ color: 'var(--text-disabled)' }}>
                  Carregando playlists…
                </p>
              </div>
            )}

            {!loading && playlists.length === 0 && (
              <div className="py-6 text-center">
                <p className="text-body-medium" style={{ color: 'var(--text-primary)' }}>
                  Nenhuma playlist ainda
                </p>
                <p className="mt-1 text-label-small" style={{ color: 'var(--text-disabled)' }}>
                  Crie a primeira para adicionar esta faixa.
                </p>
              </div>
            )}

            {!loading && playlists.length > 0 && filteredPlaylists.length === 0 && (
              <div className="py-6 text-center">
                <p className="text-body-medium" style={{ color: 'var(--text-primary)' }}>
                  Nenhuma playlist encontrada
                </p>
                <p className="mt-1 text-label-small" style={{ color: 'var(--text-disabled)' }}>
                  Tente outro nome ou limpe a busca.
                </p>
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="mt-3 min-h-[44px] rounded-lg px-4 text-body-medium font-medium transition-colors hover:bg-state-hover state-layer"
                  style={{ color: 'var(--accent-from)' }}
                >
                  Limpar busca
                </button>
              </div>
            )}

            {filteredPlaylists.map((pl) => {
              const isIn = containingIds.has(pl.id)
              const isToggling = togglingId === pl.id
              return (
                <button
                  key={pl.id}
                  onClick={() => handleToggle(pl.id, isIn)}
                  disabled={isToggling}
                  aria-pressed={isIn}
                  aria-busy={isToggling}
                  className="flex min-h-[48px] w-full items-center gap-3 rounded-lg px-3 text-body-medium transition-colors hover:bg-state-hover text-left state-layer disabled:opacity-60"
                >
                  <div
                    className="w-5 h-5 rounded flex items-center justify-center flex-shrink-0 border transition-colors"
                    style={{
                      borderColor: isToggling ? 'var(--accent-from)' : isIn ? 'var(--accent-from)' : 'var(--outline)',
                      backgroundColor: isIn && !isToggling ? 'var(--accent-from)' : 'transparent',
                    }}
                    aria-hidden="true"
                  >
                    {isToggling ? (
                      <span
                        className="w-3 h-3 rounded-full border-2 animate-spin"
                        style={{ borderColor: 'var(--accent-from)', borderTopColor: 'transparent' }}
                      />
                    ) : isIn && (
                      <Icon name="check" size="sm" className="h-3 w-3 text-[var(--bg-base)]" />
                    )}
                  </div>
                  <span className="flex-1 truncate">{pl.name}</span>
                  {pl.collaborative && (
                    <span className="text-[10px] mr-1 px-1.5 py-0.5 rounded" style={{ color: 'var(--accent-from)', backgroundColor: 'var(--accent-muted)' }}>
                      Colab
                    </span>
                  )}
                  <span className="text-label-small" style={{ color: 'var(--text-disabled)' }}>
                    {pl.track_count}
                  </span>
                </button>
              )
            })}
          </div>
      </Modal>

      <CreatePlaylistModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        /* Cria e já adiciona a faixa: o usuário não é jogado para outra rota
           no meio da tarefa de adicionar. */
        onCreated={(created) => { setQuery(''); void handleToggle(created.id, false) }}
      />
    </>
  )
}
