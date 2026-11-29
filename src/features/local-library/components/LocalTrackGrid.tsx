'use client'

import { useLocalPlayer } from '@/features/local-library/hooks/use-local-player'
import { usePlayerStore } from '@/lib/store'
import type { LocalMusicFile } from '@/features/local-library/types'
import { formatDuration } from '@/lib/spotify'
import { TrackActionsMenu } from '@/features/local-library/components/TrackActionsMenu'
import { LIBRARY_GRID } from '@/components/ui/grid'
import { Icon } from '@/components/ui/Icon'

interface LocalTrackGridProps {
  tracks: LocalMusicFile[]
}

export function LocalTrackGrid({ tracks }: LocalTrackGridProps) {
  const { currentTrack, isPlaying, togglePlay } = usePlayerStore()
  const { playTrack } = useLocalPlayer()

  const handlePlay = (track: LocalMusicFile, allTracks: LocalMusicFile[]) => {
    const isActive = currentTrack?.id === track.id
    if (isActive) {
      togglePlay()
    } else {
      playTrack(track, allTracks)
    }
  }

  return (
    <div className={LIBRARY_GRID}>
      {tracks.map((track) => {
        const isActive = currentTrack?.id === track.id
        return (
          <div
            key={track.id}
            className={`card-hover group p-4 cursor-pointer flex flex-col ${track.missing ? 'opacity-50' : ''}`}
            onClick={() => handlePlay(track, tracks)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && handlePlay(track, tracks)}
          >
            <div className="relative mb-3 aspect-square">
              {track.artwork ? (
                <img
                  src={track.artwork}
                  alt={track.title}
                  className="w-full h-full rounded-md object-cover"
                  loading="lazy"
                />
              ) : (
                <div className="w-full h-full rounded-md flex items-center justify-center" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                  <Icon name="music" size="xl" strokeWidth={1.5} />
                </div>
              )}
              <div
                className="absolute inset-0 rounded-md opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                style={{ background: 'var(--accent-overlay)' }}
                aria-hidden="true"
              />
              <button
                className="absolute bottom-2 right-2 w-12 h-12 rounded-full flex items-center justify-center shadow-elevation-3 transition-transform duration-150 hover:scale-105"
                style={{
                  background: isActive ? 'linear-gradient(135deg, var(--accent-from), var(--accent-to))' : 'var(--surface-container-highest)',
                  color: isActive ? 'var(--bg-base)' : 'var(--accent-solid)',
                }}
                aria-label={isActive && isPlaying ? `Pausar ${track.title}` : `Tocar ${track.title}`}
                aria-pressed={isActive && isPlaying}
              >
                <Icon name={isActive && isPlaying ? 'pause' : 'play'} size="lg" />
              </button>
              {track.missing && (
                <div className="absolute top-2 right-2 p-1.5 rounded-full" style={{ backgroundColor: 'var(--error)' }}>
                  <span className="text-body-medium font-bold" style={{ color: 'white' }}>⚠</span>
                </div>
              )}
            </div>

            <h3 className="font-semibold text-title-medium truncate">{track.title}</h3>
            {track.inferred && (
              <span className="text-body-medium mt-1" style={{ color: 'var(--text-disabled)' }}>Inferido do nome do arquivo</span>
            )}
            <p className="text-body-medium truncate mt-1" style={{ color: 'var(--text-secondary)' }}>
              {track.artist}
            </p>
            <p className="text-body-medium truncate mt-1" style={{ color: 'var(--text-disabled)' }}>
              {track.album}
            </p>
            <div className="flex items-center justify-between mt-auto pt-2">
              <span className="text-body-medium" style={{ color: 'var(--text-disabled)' }}>
                {track.duration > 0 ? formatDuration(Math.floor(track.duration)) : '--:--'}
              </span>
              <div className="flex items-center gap-1">
                <TrackActionsMenu track={track} allTracks={tracks} />
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}