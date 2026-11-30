'use client'

import { useEffect, useState, Suspense, useRef, useCallback } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { usePlayerStore } from '@/lib/store'
import { usePlaylistsStore } from '@/lib/playlists-store'
import { Camera } from 'lucide-react'
import { PlaylistCover } from '@/components/playlist/PlaylistCover'
import { PlaylistCoverModal } from '@/components/playlist/PlaylistCoverModal'
import { EditPlaylistModal } from '@/components/EditPlaylistModal'
import { DeletePlaylistModal } from '@/components/DeletePlaylistModal'
import { CreatePlaylistModal } from '@/components/CreatePlaylistModal'
import { formatDuration } from '@/lib/spotify'
import { resolveCover, type CoverSource } from '@/lib/playlist/resolveCover'
import { extractDominantColor } from '@/lib/color/extractDominantColor'
import { DetailHeaderSkeleton, TrackListSkeleton } from '@/components/Skeleton'
import { SectionKawarp } from '@/components/ui/SectionKawarp'
import { Icon } from '@/components/ui/Icon'
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext, sortableKeyboardCoordinates, useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { Track } from '@/types/music'
import type { Database } from '@/types/database'
import { ErrorState } from '@/components/ui/states'
import { useMenu, MenuPanel, MenuPresence } from '@/components/ui/Menu'
import { usePinnedPlaylists } from '@/hooks/use-pinned-playlists'

type PlaylistTrack = Database['public']['Tables']['playlist_tracks']['Row']

function PlaylistContent() {
  const { id } = useParams<{ id: string }>()
  const searchParams = useSearchParams()
  const token = searchParams.get('token')
  const router = useRouter()
  const supabase = createClient()
  const { play } = usePlayerStore()
  const { updatePlaylist, removePlaylist, addPlaylist, playlists } = usePlaylistsStore()
  const { isPinned, toggle: togglePin } = usePinnedPlaylists()

  const [playlist, setPlaylist] = useState<Database['public']['Tables']['playlists']['Row'] | null>(null)
  const [tracks, setTracks] = useState<PlaylistTrack[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [userId, setUserId] = useState<string | null>(null)
  const [isOwner, setIsOwner] = useState(false)
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [coverModalOpen, setCoverModalOpen] = useState(false)
  const menu = useMenu()
  const [deleting, setDeleting] = useState(false)
  const [duplicating, setDuplicating] = useState(false)
  const [toast, setToast] = useState<{ message: string; action?: { label: string; onClick: () => void } } | null>(null)
  const [coverColorEntry, setCoverColorEntry] = useState<{ src: string; color: string | null } | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(null)
  const pendingRemove = useRef<{ trackId: string; trackRow: PlaylistTrack; timeout: ReturnType<typeof setTimeout> } | null>(null)

  const showToast = useCallback((message: string, action?: { label: string; onClick: () => void }) => {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToast({ message, action })
    toastTimer.current = setTimeout(() => setToast(null), 5000)
  }, [])

  async function load() {
    setLoading(true)
    setLoadError(false)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      setUserId(user?.id ?? null)

      let { data: pl, error } = await supabase
        .from('playlists')
        .select('*')
        .eq('id', id)
        .single()

      if (error || !pl) {
        if (!token) { router.push('/'); return }
        const { data: plByToken } = await supabase
          .from('playlists')
          .select('*')
          .eq('share_token', token)
          .single()
        if (!plByToken) { router.push('/'); return }
        pl = plByToken
      }

      setIsOwner(user?.id === pl.user_id)
      setPlaylist(pl)

      const { data: pts } = await supabase
        .from('playlist_tracks')
        .select('*')
        .eq('playlist_id', id)
        .order('position', { ascending: true })

      setTracks(pts ?? [])
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [id, loadAttempt])

  async function handleDeleteConfirm() {
    setDeleting(true)
    await supabase.from('playlist_tracks').delete().eq('playlist_id', id)
    if (playlist?.custom_cover_url) {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        await supabase.storage.from('playlist-covers').remove([`${user.id}/${id}/cover.png`])
      }
    }
    await supabase.from('playlists').delete().eq('id', id)
    removePlaylist(id)
    setDeleteModalOpen(false)
    router.push('/biblioteca?tab=playlists')
  }

  async function handleDuplicate() {
    if (!playlist) return
    setDuplicating(true)

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setDuplicating(false); return }

    const { data: newPlaylist, error } = await supabase
      .from('playlists')
      .insert({
        name: `${playlist.name} (cópia)`,
        description: playlist.description,
        is_public: false,
        user_id: user.id,
      })
      .select()
      .single()

    if (!error && newPlaylist && tracks.length > 0) {
      const newTracks = tracks.map((t, i) => ({
        playlist_id: newPlaylist.id,
        track_id: t.track_id,
        track_data: t.track_data,
        position: i,
        added_at: new Date().toISOString(),
      }))
      await supabase.from('playlist_tracks').insert(newTracks)
    }

    if (newPlaylist) {
      addPlaylist({ ...newPlaylist, track_count: tracks.length, cover_source: (newPlaylist.cover_source ?? 'branded') as any, updated_at: null })
      showToast('Playlist duplicada', {
        label: 'Ver cópia',
        onClick: () => router.push(`/playlists/${newPlaylist.id}`),
      })
    }

    setDuplicating(false)
  }

  async function handleRemoveTrack(trackId: string) {
    const trackRow = tracks.find((t) => t.track_id === trackId)
    if (!trackRow) return

    setTracks((prev) => prev.filter((t) => t.track_id !== trackId))

    const { error: deleteError } = await supabase
      .from('playlist_tracks')
      .delete()
      .eq('playlist_id', id)
      .eq('track_id', trackId)

    if (deleteError) {
      setTracks((prev) => {
        const exists = prev.find((t) => t.track_id === trackId)
        if (exists) return prev
        return [...prev, trackRow].sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      })
      showToast('Erro ao remover faixa')
      return
    }

    const { count } = await supabase
      .from('playlist_tracks')
      .select('id', { count: 'exact', head: true })
      .eq('playlist_id', id)

    if (playlist?.cover_source !== 'custom') {
      if (count && count > 0) {
        const { data: lastTrack } = await supabase
          .from('playlist_tracks')
          .select('track_data')
          .eq('playlist_id', id)
          .order('added_at', { ascending: false })
          .limit(1)
          .single()

        const lastCover = lastTrack?.track_data
          ? (lastTrack.track_data as { image?: string })?.image ?? null
          : null

        await supabase
          .from('playlists')
          .update({ cover_source: 'track', last_track_cover_url: lastCover })
          .eq('id', id)
      } else {
        await supabase
          .from('playlists')
          .update({ cover_source: 'branded', last_track_cover_url: null })
          .eq('id', id)
      }
    }

    updatePlaylist(id, { track_count: tracks.length - 1 })

    const timeout = setTimeout(() => {
      pendingRemove.current = null
    }, 5000)

    pendingRemove.current = { trackId, trackRow, timeout }

    showToast('Removida', {
      label: 'Desfazer',
      onClick: async () => {
        if (!pendingRemove.current || pendingRemove.current.trackId !== trackId) return
        clearTimeout(pendingRemove.current.timeout)

        const now = new Date().toISOString()
        const { error: insertError } = await supabase
          .from('playlist_tracks')
          .insert({
            playlist_id: id,
            track_id: trackRow.track_id,
            track_data: trackRow.track_data,
            position: trackRow.position,
            added_at: trackRow.added_at ?? now,
          })

        if (!insertError) {
          setTracks((prev) => {
            const exists = prev.find((t) => t.track_id === trackId)
            if (exists) return prev
            return [...prev, trackRow].sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
          })
          updatePlaylist(id, { track_count: tracks.length })
        }

        pendingRemove.current = null
        setToast(null)
        if (toastTimer.current) clearTimeout(toastTimer.current)
      },
    })
  }

  async function handleShare() {
    if (!playlist) return
    if (!playlist.is_public) {
      showToast('Compartilhe apenas playlists públicas')
      return
    }
    if (playlist.share_token) {
      const url = `${window.location.origin}/playlists/${id}?token=${playlist.share_token}`
      await navigator.clipboard.writeText(url)
      showToast('Link copiado!')
      return
    }
    const res = await fetch(`/api/playlists/${id}/share`, { method: 'POST' })
    const data = await res.json()
    if (data.share_token) {
      setPlaylist((prev) => prev ? { ...prev, share_token: data.share_token } : prev)
      updatePlaylist(id, { share_token: data.share_token } as any)
      const url = `${window.location.origin}/playlists/${id}?token=${data.share_token}`
      await navigator.clipboard.writeText(url)
      showToast('Link copiado!')
    }
  }

  async function handleRevokeShare() {
    await fetch(`/api/playlists/${id}/share`, { method: 'DELETE' })
    setPlaylist((prev) => prev ? { ...prev, share_token: null } : prev)
    updatePlaylist(id, { share_token: null } as any)
    showToast('Compartilhamento removido')
  }

  function handlePlayAll() {
    const tracksToPlay: Track[] = tracks
      .map((pt) => pt.track_data as unknown as Track)
      .filter(Boolean)
    if (tracksToPlay.length > 0) {
      play(tracksToPlay[0], tracksToPlay, id, playlist?.name)
    }
  }

  function handlePlayShuffled() {
    const tracksToPlay: Track[] = tracks
      .map((pt) => pt.track_data as unknown as Track)
      .filter(Boolean)
    if (tracksToPlay.length > 0) {
      const store = usePlayerStore.getState()
      if (!store.shuffle) store.toggleShuffle()
      play(tracksToPlay[0], tracksToPlay, id, playlist?.name)
    }
  }

  function handlePlayTrack(trackData: Track, allTracks: Track[]) {
    play(trackData, allTracks, id, playlist?.name)
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const handleDragEnd = useCallback(async (event: DragEndEvent) => {
    if (!isOwner) return
    const { active, over } = event
    if (!over || active.id === over.id) return

    const oldIndex = tracks.findIndex((t) => t.id === active.id)
    const newIndex = tracks.findIndex((t) => t.id === over.id)
    if (oldIndex === -1 || newIndex === -1) return

    const previous = [...tracks]
    const reordered = [...tracks]
    const [moved] = reordered.splice(oldIndex, 1)
    reordered.splice(newIndex, 0, moved)

    setTracks(reordered.map((t, i) => ({ ...t, position: i })))

    const updates = reordered.map((t, i) => ({
      id: t.id,
      playlist_id: id,
      track_id: t.track_id,
      track_data: t.track_data,
      position: i,
    }))

    const { error } = await supabase
      .from('playlist_tracks')
      .upsert(updates, { onConflict: 'id' })

    if (error) {
      setTracks(previous)
      showToast('Erro ao reordenar')
    }
  }, [tracks, id, isOwner, showToast])

  const coverColorSource = playlist
    ? resolveCover({
        cover_source: playlist.cover_source as CoverSource,
        custom_cover_url: playlist.custom_cover_url,
        last_track_cover_url: playlist.last_track_cover_url,
      }).url ??
      ((tracks[0]?.track_data as unknown as Track | null)?.image ?? null)
    : null

  useEffect(() => {
    if (!coverColorSource) return
    let cancelled = false
    extractDominantColor(coverColorSource).then((color) => {
      if (!cancelled) setCoverColorEntry({ src: coverColorSource, color })
    })
    return () => {
      cancelled = true
    }
  }, [coverColorSource])

  const coverColor =
    coverColorSource && coverColorEntry?.src === coverColorSource ? coverColorEntry.color : null

  if (loading) {
    return (
      <div className="py-6">
        <DetailHeaderSkeleton />
        <div className="mt-8"><TrackListSkeleton rows={5} /></div>
      </div>
    )
  }

  if (loadError || !playlist) {
    return (
      <ErrorState
        title="Não foi possível carregar a playlist"
        description="Verifique sua conexão e tente novamente."
        action={{ label: 'Tentar novamente', onClick: () => setLoadAttempt((a) => a + 1) }}
      />
    )
  }

  const parsedTracks: (Track | null)[] = tracks.map((pt) => pt.track_data as unknown as Track | null)
  const totalDuration = parsedTracks.reduce((acc, t) => acc + (t?.duration ?? 0), 0)

  return (
    <div className="over-kawarp-contrast w-full relative">
      {/* Mesmo bleed da biblioteca: banda full-bleed até a linha da coluna
          de navegação, offsets espelhando os `px-4 md:px-6` do MainContainer. */}
      <SectionKawarp coverUrl={coverColorSource} className="-top-6 -left-4 -right-4 md:-left-6 md:-right-6 h-[400px]" />
      <div className="relative z-10 flex flex-col md:flex-row gap-6 mb-6">
        <div
          className="rounded-lg flex-shrink-0"
          style={{ boxShadow: coverColor ? `0 24px 64px ${coverColor}59` : undefined }}
        >
          <PlaylistCover
            playlist={playlist as any}
            size={240}
            onClick={isOwner ? () => setCoverModalOpen(true) : undefined}
          />
        </div>

        <div className="flex flex-col justify-end flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <p className="text-label-medium font-medium " style={{ color: 'var(--text-secondary)' }}>
              Playlist
            </p>
            <span
              className="inline-flex items-center gap-1 text-label-medium px-2.5 py-1 rounded-full"
              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
            >
              <Icon name={playlist.is_public ? 'earth' : 'lock'} size="sm" />
              {playlist.is_public ? 'Pública' : 'Privada'}
            </span>
          </div>
          <h1 className="text-3xl xl:text-5xl font-bold truncate">{playlist.name}</h1>
          {playlist.description && (
            <p className="text-body-medium mt-1" style={{ color: 'var(--text-secondary)' }}>
              {playlist.description}
            </p>
          )}
          <p className="text-body-medium mt-1" style={{ color: 'var(--text-disabled)' }}>
            Criada por {isOwner ? 'você' : 'outro usuário'} · {tracks.length} {tracks.length === 1 ? 'faixa' : 'faixas'}
            {totalDuration > 0 && ` — ${formatDuration(Math.floor(totalDuration))}`}
          </p>

          {!isOwner && !playlist.is_public && (
            <div className="mt-4 p-4 rounded-lg text-body-medium" style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}>
              Faça login para salvar esta playlist
            </div>
          )}

          <div className="flex items-center gap-3 mt-4 flex-wrap">
            {tracks.length > 0 && (
              <button
                onClick={handlePlayAll}
                className="flex items-center gap-2 min-h-[48px] px-6 rounded-full text-label-large font-bold transition-transform hover:scale-105 state-layer"
                style={{ background: 'linear-gradient(135deg, var(--accent-from), var(--accent-to))', color: 'var(--bg-base)' }}
              >
                <Icon name="play" size="md" />
                Tocar
              </button>
            )}

            {tracks.length > 0 && (
              <button
                onClick={handlePlayShuffled}
                className="flex items-center gap-2 min-h-[48px] px-5 rounded-full text-label-large font-medium transition-colors state-layer"
                style={{ color: 'var(--text-secondary)' }}
              >
                ⇄ Aleatório
              </button>
            )}

            {isOwner && (
              <div className="relative">
                <button
                  {...menu.triggerProps}
                  className="h-12 w-12 inline-flex items-center justify-center rounded-full transition-colors hover:bg-state-hover state-layer"
                  style={{ color: 'var(--text-secondary)' }}
                  title="Editar"
                  aria-label="Editar playlist"
                >
                  <Icon name="edit" size="md" />
                </button>
                <MenuPresence open={menu.open}>
                  <MenuPanel {...menu.panelProps} align="right">
                    <button
                      onClick={() => { setCoverModalOpen(true); menu.close() }}
                      className="w-full flex items-center gap-3 px-4 min-h-[48px] text-body-medium transition-colors hover:bg-state-hover text-left state-layer"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      <Camera size={20} />
                      Trocar capa
                    </button>
                    <div style={{ height: 1, backgroundColor: 'var(--outline-variant)' }} />
                    <button
                      onClick={() => { setEditModalOpen(true); menu.close() }}
                      className="w-full flex items-center gap-3 px-4 min-h-[48px] text-body-medium transition-colors hover:bg-state-hover text-left state-layer"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      <Icon name="edit" size="md" />
                      Editar informações
                    </button>
                  </MenuPanel>
                </MenuPresence>
              </div>
            )}

            {isOwner && (
              <button
                onClick={handleDuplicate}
                disabled={duplicating}
                className="h-12 w-12 inline-flex items-center justify-center rounded-full transition-colors hover:bg-state-hover disabled:opacity-50 state-layer"
                style={{ color: 'var(--text-secondary)' }}
                title="Duplicar"
                aria-label="Duplicar playlist"
              >
                <Icon name="copy" size="md" />
              </button>
            )}

            {isOwner && (
              <button
                onClick={() => setDeleteModalOpen(true)}
                className="h-12 w-12 inline-flex items-center justify-center rounded-full transition-colors hover:bg-state-hover state-layer"
                style={{ color: 'var(--text-secondary)' }}
                title="Excluir"
                aria-label="Excluir playlist"
              >
                <Icon name="trash" size="md" />
              </button>
            )}

            <button
              onClick={handleShare}
              className="h-12 w-12 inline-flex items-center justify-center rounded-full transition-colors hover:bg-state-hover state-layer"
              style={{ color: playlist.is_public ? 'var(--text-secondary)' : 'var(--text-disabled)' }}
              title={playlist.is_public ? 'Compartilhar' : 'Torne pública para compartilhar'}
              aria-label="Compartilhar playlist"
            >
              <Icon name="share" size="md" />
            </button>
            <button
              onClick={() => togglePin(id)}
              className="h-12 w-12 inline-flex items-center justify-center rounded-full transition-colors hover:bg-state-hover state-layer"
              style={{ color: isPinned(id) ? 'var(--accent-from)' : 'var(--text-disabled)' }}
              title={isPinned(id) ? 'Desafixar da biblioteca' : 'Fixar na biblioteca'}
              aria-label="Fixar na biblioteca"
            >
              <Icon name="pin" size="md" strokeWidth={isPinned(id) ? 2.5 : 1.5} />
            </button>
          </div>
        </div>
      </div>

      <div className="relative z-10 space-y-1">
        {tracks.length === 0 && (
          <div className="text-center py-12">
            <Icon name="music" size="display" strokeWidth={1} className="mx-auto mb-4" />
            <p className="text-lg font-medium" style={{ color: 'var(--text-secondary)' }}>
              Esta playlist ainda não tem músicas
            </p>
            <p className="text-body-medium mt-1 mb-6" style={{ color: 'var(--text-disabled)' }}>
              Adicione faixas usando o menu em cada música
            </p>
          </div>
        )}

        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={tracks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
            {tracks.map((pt, index) => {
              const track = pt.track_data as unknown as Track | null
              if (!track) return null
              const state = usePlayerStore.getState()
              const isActive = state.currentTrack?.id === track.id

              return (
                <SortableTrackRow
                  key={pt.id}
                  id={pt.id}
                  track={track}
                  index={index}
                  isActive={isActive}
                  isPlaying={state.isPlaying}
                  isOwner={isOwner}
                  onClick={() => handlePlayTrack(track, tracks.map((t) => t.track_data as unknown as Track).filter(Boolean))}
                  onRemove={() => handleRemoveTrack(pt.track_id)}
                />
              )
            })}
          </SortableContext>
        </DndContext>
      </div>

      <EditPlaylistModal
        open={editModalOpen}
        playlist={playlist}
        onClose={() => setEditModalOpen(false)}
      />
      <PlaylistCoverModal
        open={coverModalOpen}
        onClose={() => setCoverModalOpen(false)}
        playlistId={id}
        currentCoverSource={playlist.cover_source as any}
        currentCoverUrl={playlist.custom_cover_url}
      />
      <DeletePlaylistModal
        open={deleteModalOpen}
        playlistName={playlist?.name ?? ''}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteConfirm}
        deleting={deleting}
      />

      {toast && (
        <div
          className="fixed left-1/2 z-[80] flex -translate-x-1/2 items-center gap-4 rounded-xl px-5 py-3 text-body-medium shadow-elevation-3"
          style={{ bottom: 'var(--toast-bottom)', backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
        >
          <span>{toast.message}</span>
          {toast.action && (
            <button
              onClick={toast.action.onClick}
              className="font-bold whitespace-nowrap"
              style={{ color: 'var(--accent-from)' }}
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function SortableTrackRow({
  id, track, index, isActive, isPlaying, isOwner, onClick, onRemove,
}: {
  id: string
  track: Track
  index: number
  isActive: boolean
  isPlaying: boolean
  isOwner: boolean
  onClick: () => void
  onRemove: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled: !isOwner })

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 50 : 'auto' as unknown as number,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-4 px-3 min-h-[64px] rounded-lg group transition-colors cursor-pointer hover:bg-state-hover"
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onClick()}
    >
      {/* Sem sessão de dono o dnd está desabilitado: mostrar a alça e ainda
          interceptar o clique impedia de tocar a faixa. */}
      {isOwner && (
        <button
          {...attributes}
          {...listeners}
          className="h-11 w-11 -ml-1 inline-flex items-center justify-center rounded-full cursor-grab active:cursor-grabbing touch-none state-layer"
          style={{ color: 'var(--text-disabled)' }}
          onClick={(e) => e.stopPropagation()}
          title="Arrastar"
          aria-label={`Reordenar ${track.name}`}
        >
          <Icon name="menu" size="md" />
        </button>
      )}

      <span className="w-7 text-center text-body-medium" style={{ color: 'var(--text-disabled)' }}>
        {isActive ? (
          <span style={{ color: 'var(--accent-from)' }}>
            {isPlaying ? '♫' : '◼'}
          </span>
        ) : (
          index + 1
        )}
      </span>

      <img src={track.image} alt="" className="w-12 h-12 rounded object-cover flex-shrink-0" />

      <div className="min-w-0" style={{ flex: '3 1 200px' }}>
        <p className="text-body-large font-medium truncate" style={{ color: isActive ? 'var(--accent-from)' : 'var(--text-primary)' }}>
          {track.name}
        </p>
        <p className="text-body-medium truncate" style={{ color: 'var(--text-secondary)' }}>
          {track.artist_name}
        </p>
      </div>

      <div className="hidden lg:block min-w-0 flex-[2_1_160px] truncate text-body-medium" style={{ color: 'var(--text-secondary)' }}>
        {track.album_name}
      </div>

      <span className="w-20 text-right text-body-medium" style={{ color: 'var(--text-disabled)' }}>
        {formatDuration(track.duration)}
      </span>

      {isOwner && (
        <button
          onClick={(e) => { e.stopPropagation(); onRemove() }}
          className="h-11 w-11 inline-flex items-center justify-center rounded-full transition-colors state-layer text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          title="Remover"
          aria-label={`Remover ${track.name} da playlist`}
        >
          <Icon name="close" size="md" />
        </button>
      )}
    </div>
  )
}

export default function PlaylistPage() {
  return (
    <Suspense fallback={
      <div className="py-6">
        <DetailHeaderSkeleton />
        <div className="mt-8"><TrackListSkeleton rows={5} /></div>
      </div>
    }>
      <PlaylistContent />
    </Suspense>
  )
}
