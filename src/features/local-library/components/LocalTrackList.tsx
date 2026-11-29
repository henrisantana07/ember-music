'use client'

import { usePlayerStore } from '@/lib/store'
import { useLocalPlayer } from '@/features/local-library/hooks/use-local-player'
import { Icon } from '@/components/ui/Icon'
import type { LocalMusicFile } from '@/features/local-library/types'
import { formatDuration } from '@/lib/spotify'
import { TrackActionsMenu } from '@/features/local-library/components/TrackActionsMenu'

interface LocalTrackListProps {
  tracks: LocalMusicFile[]
}

export function LocalTrackList({ tracks }: LocalTrackListProps) {
  const { currentTrack, togglePlay } = usePlayerStore()
  const { playTrack } = useLocalPlayer()

  const handlePlay = (track: LocalMusicFile, allTracks: LocalMusicFile[]) => {
    const existingPlayerTrack = currentTrack?.id === track.id
    if (existingPlayerTrack) {
      togglePlay()
    } else {
      playTrack(track, allTracks)
    }
  }

  return (
    <>
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full text-body-medium table-fixed">
        <thead>
          <tr className="text-label-large font-semibold " style={{ color: 'var(--text-disabled)' }}>
            <th className="text-right pr-3 py-3 w-14">Nº</th>
            <th className="pr-3 py-3 w-16" />
            <th className="text-left py-3">Título</th>
            <th className="text-left py-3 hidden sm:table-cell">Artista</th>
            <th className="text-left py-3 hidden md:table-cell">Álbum</th>
            <th className="text-right py-3 w-20">Duração</th>
            <th className="py-3 w-14" />
          </tr>
        </thead>
        <tbody>
          {tracks.map((track, index) => {
            return (
              <tr
                key={track.id}
                className={`group cursor-pointer transition-colors hover:bg-state-hover ${track.missing ? 'opacity-50' : ''}`}
                onClick={() => handlePlay(track, tracks)}
              >
                <td className="text-right pr-3 py-3 text-body-medium" style={{ color: track.missing ? 'var(--error)' : 'var(--text-disabled)' }}>
                  <span className="group-hover:hidden">{track.missing ? '⚠' : index + 1}</span>
                  <span className="hidden group-hover:inline-flex h-12 w-12 items-center justify-center" style={{ color: 'var(--accent-solid)' }}>
                    <Icon name="play" size="lg" />
                  </span>
                </td>
                <td className="pr-3 py-3">
                  {track.artwork ? (
                    <img src={track.artwork} alt="" className="w-14 h-14 rounded-md object-cover" loading="lazy" />
                  ) : (
                    <div className="w-14 h-14 rounded-md flex items-center justify-center" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                      <Icon name="music" size="lg" strokeWidth={1.5} />
                    </div>
                  )}
                </td>
                <td className="py-3 font-semibold text-body-large truncate max-w-[220px]">
                  {track.title}
                  {track.inferred && (
                    <span className="ml-2 text-body-medium" style={{ color: 'var(--text-disabled)' }} title="Metadado inferido do nome do arquivo">~</span>
                  )}
                </td>
                <td className="py-3 truncate max-w-[170px] hidden sm:table-cell text-body-medium" style={{ color: 'var(--text-secondary)' }}>{track.artist}</td>
                <td className="py-3 truncate max-w-[170px] hidden md:table-cell text-body-medium" style={{ color: 'var(--text-secondary)' }}>{track.album}</td>
                <td className="text-right py-3 text-body-medium" style={{ color: 'var(--text-disabled)' }}>
                  {track.duration > 0 ? formatDuration(Math.floor(track.duration)) : '--:--'}
                </td>
                <td className="py-3 text-center">
                  <TrackActionsMenu track={track} allTracks={tracks} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>

    {/* Mobile: a tabela comprimiria o título; cada arquivo vira uma linha com
        capa, título em duas linhas, artista/duração e ações à direita. */}
    <div className="md:hidden" role="list" aria-label="Músicas locais">
      {tracks.map((track, index) => (
        <div
          key={track.id}
          role="listitem"
          onClick={() => handlePlay(track, tracks)}
          className={`flex items-center gap-3 border-b border-outline-variant/40 px-4 py-3 ${track.missing ? 'opacity-50' : ''}`}
        >
          <div className="relative h-14 w-14 flex-shrink-0 overflow-hidden rounded-[var(--shape-small)]">
            {track.artwork ? (
              <img src={track.artwork} alt="" className="h-full w-full object-cover" loading="lazy" />
            ) : (
              <div className="h-full w-full flex items-center justify-center" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                <Icon name="music" size="lg" />
              </div>
            )}
            <span className="absolute inset-0 flex items-center justify-center bg-black/35">
              <Icon name="play" size="md" className="text-[var(--text-on-accent)]" />
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 font-semibold text-body-large leading-snug">
              {track.missing && <span className="mr-1" style={{ color: 'var(--error)' }}>⚠</span>}
              {track.title}
            </p>
            <p className="mt-0.5 truncate text-body-medium" style={{ color: 'var(--text-secondary)' }}>{track.artist || 'Artista desconhecido'}</p>
            <p className="mt-0.5 text-body-small" style={{ color: 'var(--text-disabled)' }}>
              {index + 1} · {track.duration > 0 ? formatDuration(Math.floor(track.duration)) : '--:--'}
            </p>
          </div>
          <div onClick={(e) => e.stopPropagation()} className="flex-shrink-0">
            <TrackActionsMenu track={track} allTracks={tracks} />
          </div>
        </div>
      ))}
    </div>
    </>
  )
}