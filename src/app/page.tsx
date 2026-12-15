'use client'

import { useEffect, useMemo, useState, Suspense, useCallback } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { SectionRow } from '@/components/SectionRow'
import { ArtistRow } from '@/components/ArtistRow'
import { AlbumRow } from '@/components/AlbumRow'
import { TrackCardSkeleton, HomeSkeleton, SectionSkeleton, TrackListSkeleton } from '@/components/Skeleton'
import { Carousel, CarouselItem } from '@/components/Carousel'
import { EmptyState } from '@/components/ui/states'
import { CoverImage } from '@/components/ui/CoverImage'
import { Lottie } from '@/components/ui/LottieLazy'
import { useInfiniteScroll } from '@/lib/use-infinite-scroll'
import { useUser } from '@/hooks/use-user'
import { useArtistsStore } from '@/lib/artists-store'
import { getPlaybackHistory } from '@/lib/playback-history'
import { usePlayerStore } from '@/lib/store'
import {
  rankArtistsFromHistory,
  tracksFromHistory,
  albumsFromHistory,
  applyFollowedArtistImages,
  interleave,
  dedupe,
} from '@/lib/personalized-rows'
import type { Track, Album, Artist, Genre } from '@/types/music'
import { GenreArt } from '@/components/explore/GenreArt'
import { SectionKawarp } from '@/components/ui/SectionKawarp'
import { Icon } from '@/components/ui/Icon'
import { extractDominantColor } from '@/lib/color/extractDominantColor'

const GENRE_NAMES = ['pop', 'rock', 'electronic', 'jazz', 'hip hop', 'classical', 'reggae', 'blues', 'metal', 'folk', 'country', 'soul', 'punk', 'alternative', 'indie', 'r&b', 'latin', 'dance', 'ambient', 'funk']

function HomePageInner() {
  const searchParams = useSearchParams()
  const query = searchParams.get('q')

  if (query) {
    return <SearchResults query={query} />
  }

  return <HomeContent />
}

function SearchResults({ query }: { query: string }) {
  const [tracks, setTracks] = useState<Track[]>([])
  const [albums, setAlbums] = useState<Album[]>([])
  const [artists, setArtists] = useState<Artist[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchResults() {
      if (!query.trim()) return
      setLoading(true)
      try {
        const [trackRes, albumRes, artistRes] = await Promise.all([
          fetch(`/api/youtube?endpoint=search&q=${encodeURIComponent(query)}&type=track&limit=20`),
          fetch(`/api/youtube?endpoint=search&q=${encodeURIComponent(query)}&type=album&limit=8`),
          fetch(`/api/youtube?endpoint=search&q=${encodeURIComponent(query)}&type=artist&limit=8`),
        ])
        if (trackRes.ok) {
          const data = await trackRes.json()
          setTracks(data.tracks ?? [])
        }
        if (albumRes.ok) {
          const data = await albumRes.json()
          setAlbums(data.albums ?? [])
        }
        if (artistRes.ok) {
          const data = await artistRes.json()
          setArtists(data.artists ?? [])
        }
      } catch (e) {
        console.error('Erro ao buscar resultados:', e)
      } finally {
        setLoading(false)
      }
    }
    fetchResults()
  }, [query])

  if (!loading && tracks.length === 0 && albums.length === 0 && artists.length === 0) {
    return (
      <EmptyState
        icon={<Lottie name="record" loop className="h-full w-full" />}
        title={`Nenhum resultado encontrado para \u201C${query}\u201D`}
        description="Confira a grafia ou tente outro termo."
      />
    )
  }

  return (
    <>
      <p className="text-sm mb-6" style={{ color: 'var(--text-disabled)' }}>
        Resultados para &ldquo;{query}&rdquo;
      </p>

      {loading ? (
        <SectionSkeleton cards={4} />
      ) : (
        <>
          {tracks.length > 0 && <SectionRow title="Músicas" tracks={tracks} />}

          {artists.length > 0 && (
            <section className="mb-12">
              <h2 className="text-xl font-bold mb-4">Artistas</h2>
              <div className="flex gap-4 overflow-x-auto hide-scrollbar">
                {artists.map((artist) => (
                  <Link
                    key={artist.id}
                    href={`/artists/${artist.id}`}
                    className="flex flex-col items-center gap-2 w-32 flex-shrink-0 group"
                  >
                    <div className="w-[120px] h-[120px] rounded-full overflow-hidden border-2 transition-colors duration-200 group-hover:border-transparent"
                      style={{ borderColor: 'var(--bg-elevated)' }}>
                      <img
                        src={artist.image || '/placeholder.svg'}
                        alt={artist.name}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    </div>
                    <p className="text-body-large font-semibold text-center truncate w-full">{artist.name}</p>
                    {artist.followers > 0 && (
                      <p className="text-body-medium text-center" style={{ color: 'var(--text-secondary)' }}>
                        {(artist.followers / 1000).toFixed(0)}K fãs
                      </p>
                    )}
                  </Link>
                ))}
              </div>
            </section>
          )}

          {albums.length > 0 && (
            <section className="mb-12">
              <h2 className="text-xl font-bold mb-4">Álbuns</h2>
              <div className="flex gap-4 overflow-x-auto hide-scrollbar">
                {albums.map((album) => (
                  <Link
                    key={album.id}
                    href={`/albums/${album.id}`}
                    className="flex-shrink-0 w-44 p-4 rounded-xl transition-colors hover:bg-state-hover group relative"
                  >
                    <div className="relative mb-3">
                      <img
                        src={album.image || '/placeholder.svg'}
                        alt={album.name}
                        className="w-full aspect-square rounded-lg object-cover shadow-md"
                        loading="lazy"
                      />
                    </div>
                    <p className="text-body-large font-medium truncate">{album.name}</p>
                    <p className="text-body-medium truncate" style={{ color: 'var(--text-secondary)' }}>{album.artist_name}</p>
                    {album.release_date && (
                      <p className="text-body-medium" style={{ color: 'var(--text-disabled)' }}>{album.release_date.slice(0, 4)}</p>
                    )}
                  </Link>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </>
  )
}

function HomeContent() {
  const [trending, setTrending] = useState<Track[]>([])
  const [genres, setGenres] = useState<Genre[]>([])
  const [moreTracks, setMoreTracks] = useState<Track[]>([])
  const [moreLoading, setMoreLoading] = useState(false)
  const [loadedGenres, setLoadedGenres] = useState<Set<number>>(new Set())
  const [initialLoading, setInitialLoading] = useState(true)
  const play = usePlayerStore((s) => s.play)

  // Fileiras personalizadas. O histórico responde rápido e pinta na hora;
  // o detalhamento dos5 canais custa uma chamada por artista e chega depois,
  // agrupado num único estado para não empurrar o conteúdo embaixo repetido.
  const { user } = useUser()
  const [topArtists, setTopArtists] = useState<Artist[]>([])
  const [topTracks, setTopTracks] = useState<Track[]>([])
  const [heardAlbums, setHeardAlbums] = useState<Album[]>([])
  const [picks, setPicks] = useState<{ tracks: Track[]; albums: Album[]; artists: Artist[] } | null>(null)
  // Fileiras da API: o fetch roda só num clique explícito — cada artista custa
  // ~300 unidades de cota do YouTube (3 buscas de 100).
  const [topChannels, setTopChannels] = useState<Artist[]>([])
  const [picksLoading, setPicksLoading] = useState(false)

  // O Sidebar (presente no layout) já popula o store de artistas seguidos.
  // Assinamos aqui em vez de consultar de novo: a foto de perfil prevalece
  // sobre a capa do álbum e se atualiza na hora se você seguir alguém.
  const followedArtists = useArtistsStore((s) => s.artists)
  const followedImages = useMemo(
    () => new Map(followedArtists.map((a) => [a.artist_id, a.artist_data?.image ?? ''])),
    [followedArtists],
  )
  const displayTopArtists = useMemo(
    () => applyFollowedArtistImages(topArtists, followedImages),
    [topArtists, followedImages],
  )

  /* "Artistas do momento" vem das próprias faixas em alta: a busca de canais
     do YouTube devolve canais comuns (títulos de música, "Popular Music"), não
     artistas. Reaproveita o fetch de "Em alta" — zero cota extra. */
  const artists = useMemo(() => {
    const seen = new Set<string>()
    return trending
      .filter((track) => {
        // O mesmo artista chega com ids distintos e caixa diferente nas faixas
        // em alta; sem isso a fileira repete "FUERZA REGIDA" / "Fuerza Regida".
        const key = track.artist_name.trim().toLowerCase()
        if (!track.artist_id || !key || seen.has(key)) return false
        seen.add(key)
        return true
      })
      .map((track) => ({
        id: track.artist_id,
        name: track.artist_name,
        image: track.image,
        image_xl: track.image,
        followers: 0,
        genres: [],
        url: '',
        website: '',
      }))
  }, [trending])

  useEffect(() => {
    async function fetchHome() {
      try {
        const [trendingRes, genresRes] = await Promise.all([
          fetch('/api/youtube?endpoint=featured&limit=12'),
          fetch('/api/youtube?endpoint=genres'),
        ])
        if (trendingRes.ok) {
          const data = await trendingRes.json()
          setTrending(data.results ?? [])
        }
        if (genresRes.ok) {
          const data = await genresRes.json()
          const all = data.results ?? []
          setGenres(all.filter((g: Genre) => g.name && !g.name.includes('undefined')).slice(0, 20))
        }
      } catch (e) {
        console.error('Erro ao carregar página inicial:', e)
      } finally {
        setInitialLoading(false)
      }
    }
    fetchHome()
  }, [])

  // 1) Histórico — barato (uma consulta ao Supabase) e pinta na hora.
  useEffect(() => {
    const currentUser = user
    if (!currentUser) return
    let cancelled = false

    async function loadHistory() {
      const history = await getPlaybackHistory(currentUser, 300)
      if (cancelled) return

      const artists = rankArtistsFromHistory(history)
      setTopArtists(artists)
      setTopTracks(tracksFromHistory(history))
      setHeardAlbums(albumsFromHistory(history))
      setTopChannels(artists.slice(0, 3))
    }

    loadHistory()
    return () => {
      cancelled = true
    }
  }, [user])

  // 2) Fileiras da API — nada roda em segundo plano: o fetch só acontece quando
  //    o usuário pedir. Se falhar, `picks` continua nulo e o botão reaparece,
  //    permitindo tentar de novo.
  async function loadPicks() {
    if (picksLoading || topChannels.length === 0) return
    setPicksLoading(true)
    try {
      const responses = await Promise.all(
        topChannels.map((artist) =>
          fetch(`/api/youtube?endpoint=artists&id=${encodeURIComponent(artist.id)}&limit=50`),
        ),
      )
      const payloads = await Promise.all(responses.map((res) => (res.ok ? res.json() : null)))

      // Um único setState: as três fileiras aparecem juntas e o conteúdo
      // editorial embaixo desloca só uma vez.
      setPicks({
        tracks: dedupe(interleave(payloads.map((p) => (p?.top_tracks ?? []) as Track[]))),
        albums: dedupe(interleave(payloads.map((p) => (p?.albums ?? []) as Album[]))),
        artists: dedupe(interleave(payloads.map((p) => (p?.related ?? []) as Artist[]))),
      })
    } catch (e) {
      console.error('Erro ao montar fileiras personalizadas:', e)
    } finally {
      setPicksLoading(false)
    }
  }

  const hasMore = loadedGenres.size < GENRE_NAMES.length

  const loadMore = useCallback(async () => {
    if (moreLoading || !hasMore) return
    setMoreLoading(true)
    const available = GENRE_NAMES.map((_, i) => i).filter((i) => !loadedGenres.has(i))
    if (available.length === 0) { setMoreLoading(false); return }
    const idx = available[Math.floor(Math.random() * available.length)]
    const genre = GENRE_NAMES[idx]
    try {
      const res = await fetch(`/api/youtube?endpoint=search&q=${encodeURIComponent(genre)}&type=track&limit=12`)
      if (res.ok) {
        const data = await res.json()
        const tracks = data.tracks ?? []
        setMoreTracks((prev) => [...prev, ...tracks])
        setLoadedGenres((prev) => new Set(prev).add(idx))
      }
    } catch (e) {
      console.error('Erro ao carregar mais faixas:', e)
    } finally {
      setMoreLoading(false)
    }
  }, [moreLoading, hasMore, loadedGenres])

  const { sentinelRef } = useInfiniteScroll({ onLoadMore: loadMore, hasMore, loading: moreLoading })

  /* A abertura da home é a música em si: a faixa que você mais ouviu, ou a
     primeira em alta quando ainda não há histórico. Saudação genérica saiu. */
  const heroTrack = topTracks[0] ?? trending[0]
  const heroQueue = topTracks.length > 0 ? topTracks : trending

  /* Capas escuras quase não tingem o warp sozinhas: a cor dominante entra
     como tint explícito para o "Toque agora" ficar preenchido pela faixa. */
  const [heroColor, setHeroColor] = useState<string | null>(null)
  useEffect(() => {
    if (!heroTrack?.image) return
    let cancelled = false
    extractDominantColor(heroTrack.image).then((color) => {
      if (!cancelled) setHeroColor(color)
    })
    return () => { cancelled = true }
  }, [heroTrack?.image])

  if (initialLoading) {
    return <HomeSkeleton />
  }

  return (
    <>
      {heroTrack && (
        <section className="home-hero over-kawarp-contrast relative isolate mb-10 rounded-[var(--shape-extra-large)]">
          {/* A hero é o único lugar onde gastamos o movimento/cor com mais
              presença: o Kawarp recebe a capa em escala maior e o scrim só
              fecha no rodapé, para o texto continuar legível. */}
          <SectionKawarp
            key={heroTrack.id}
            coverUrl={heroTrack.image}
            className="-top-6 -left-4 -right-4 md:-left-6 md:-right-6 h-[560px] hero-kawarp-settle"
            dimLevel={0.1}
            saturation={1.25}
            tintIntensity={0.25}
            scale={1.12}
            dimClassName="hero-kawarp-dim"
            blurGradient
            scrim="linear-gradient(to bottom, transparent 28%, color-mix(in srgb, var(--bg-base) 55%, transparent) 62%, var(--bg-base) 100%)"
            palette={heroColor ? { primary: heroColor, secondary: heroColor, tertiary: heroColor } : null}
          />
          <div className="relative z-10 flex flex-col items-start gap-6 p-6 md:flex-row md:items-center md:p-10">
            <CoverImage
              src={heroTrack.image}
              videoId={heroTrack.youtubeVideoId}
              alt=""
              className="h-32 w-32 flex-shrink-0 rounded-[var(--shape-large)] object-cover shadow-elevation-3 md:h-44 md:w-44"
            />
            <div className="min-w-0">
              <p className="text-label-large mb-2" style={{ color: 'var(--text-accent)' }}>Toque agora</p>
              <h1 className="text-display-small mb-1 leading-tight md:text-display-medium" title={heroTrack.name} style={{ textShadow: '0 2px 18px rgba(0, 0, 0, 0.55)' }}>
                {heroTrack.name}
              </h1>
              <p className="text-body-large truncate" style={{ color: 'var(--text-secondary)' }}>
                {heroTrack.artist_name}
              </p>
              <button
                type="button"
                onClick={() => play(heroTrack, heroQueue)}
                className="mt-5 inline-flex min-h-[48px] items-center gap-2 rounded-full px-5 text-label-large font-semibold state-layer"
                style={{ backgroundColor: 'var(--accent-solid)', color: 'var(--text-on-accent)' }}
              >
                <Icon name="play" size="sm" />
                Reproduzir
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Personalizadas do histórico — chegam junto com o primeiro paint */}
      {displayTopArtists.length > 0 && <ArtistRow title="Artistas mais ouvidos" artists={displayTopArtists} />}
      {topTracks.length > 0 && <SectionRow title="Faixas mais tocadas" tracks={topTracks} />}
      {heardAlbums.length > 0 && <AlbumRow title="Álbuns que você ouviu" albums={heardAlbums} />}

      {/* Recomendações da API: nada roda em segundo plano. O bloco some quando
          não há histórico — mesma regra das outras fileiras personalizadas. */}
      {topChannels.length > 0 && !picks && !picksLoading && (
        <EmptyState
          title="Recomendações para você"
          description={`Baseadas nos ${topChannels.length} artistas que você mais ouviu.`}
          action={{ label: 'Carregar recomendações', onClick: loadPicks }}
        />
      )}
      {picksLoading && <SectionSkeleton cards={4} />}

      {/* Personalizadas dos seus mais ouvidos — chegam juntas num lote só.
          Só a escolha do artista vem do histórico: o conteúdo é o que o canal
          entrega (search.list sem `order` = relevância/recentidade), não as
          faixas que você tocou — por isso "de quem você ouve" e não
          "seus mais tocados". */}
      {picks && picks.tracks.length > 0 && <SectionRow title="Faixas de quem você ouve" tracks={picks.tracks} />}
      {picks && picks.albums.length > 0 && <AlbumRow title="Álbuns de quem você ouve" albums={picks.albums} />}
      {picks && picks.artists.length > 0 && <ArtistRow title="Artistas parecidos com seus mais ouvidos" artists={picks.artists} />}

      {trending.length > 0 && (
        <SectionRow title="Em alta" tracks={trending} />
      )}

      {genres.length > 0 && (
        <section className="mb-12">
          <h2 className="text-xl font-bold mb-4">Gêneros musicais</h2>
          <Carousel>
            {genres.map((genre, index) => (
                <CarouselItem key={genre.id} index={index} className="w-52 flex-shrink-0">
                  <Link
                    href={`/buscar?q=${encodeURIComponent(genre.name)}`}
                    className="relative block p-3 rounded-xl text-center transition-transform hover:scale-105 overflow-hidden"
                    style={{ backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <GenreArt name={genre.name} image={genre.image} className="relative w-full aspect-square rounded-lg mb-2" />
                    <p className="text-body-medium font-semibold truncate">{genre.name}</p>
                  </Link>
                </CarouselItem>
            ))}
          </Carousel>
        </section>
      )}

      {artists.length > 0 && <ArtistRow title="Artistas do momento" artists={artists} />}

      {moreTracks.length > 0 && (
        <SectionRow title="Descubra mais" tracks={moreTracks} />
      )}

      {moreLoading && <TrackListSkeleton rows={3} />}

      <div ref={sentinelRef} className="h-4" />
    </>
  )
}

export default function HomePage() {
  return (
    <Suspense fallback={
      <div className="space-y-6">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i}>
            <div className="w-48 h-5 rounded mb-3" style={{ background: 'var(--bg-elevated)', animation: 'shimmer 1.5s infinite' }} />
            <div className="flex gap-3 overflow-hidden">
              {Array.from({ length: 6 }).map((_, j) => <TrackCardSkeleton key={j} />)}
            </div>
          </div>
        ))}
      </div>
    }>
      <HomePageInner />
    </Suspense>
  )
}
