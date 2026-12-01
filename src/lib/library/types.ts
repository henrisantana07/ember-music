import type { PlaylistItem } from '@/lib/playlists-store'
import type { FollowedArtist } from '@/lib/artists-store'
import type { Album, Track } from '@/types/music'
import { resolveCover } from '@/lib/playlist/resolveCover'

/**
 * Tipos reais da biblioteca do Ember Music.
 *
 * `podcast` do guia de origem fica de fora: o projeto não oferece esse tipo
 * de conteúdo. Fontes reais confirmadas:
 * - `playlist`: tabela `playlists` (store do Supabase).
 * - `artist`: tabela `followed_artists` (store do Supabase).
 * - `album`: resultado de `/api/youtube?endpoint=albums` (searchYouTubePlaylists,
 *   API do YouTube com cache no servidor) — aberto em /albums/[id].
 * - `liked`: atalho fixo "Músicas curtidas" na aba `favoritos` de /biblioteca.
 * - `favorite`: faixas reais da tabela `favorites`, exibidas pelo filtro
 *   "Favoritos" da sidebar.
 */
export type LibraryItemType = 'playlist' | 'artist' | 'album' | 'liked' | 'favorite'

/** `grid` = 3 colunas (compacta); `gridStandard` = 2 colunas (padrão). */
export type LibraryView = 'compact' | 'list' | 'grid' | 'gridStandard'

/**
 * Ordenações suportadas pelos campos realmente existentes:
 * - `recent`: `created_at` (playlists) / `followed_at` (artistas) /
 *   `release_date` (álbuns) / `created_at` (curtidas)
 * - `alphabetical`: título normalizado
 * `custom` só entra quando a reordenação manual estiver implementada e persistida.
 */
export type LibrarySort = 'recent' | 'added' | 'alphabetical' | 'creator'

/** Modelo de apresentação da biblioteca, normalizado a partir das fontes reais. */
export interface LibraryItem {
  id: string
  type: LibraryItemType
  title: string
  subtitle?: string
  imageUrl?: string | null
  /** Campo de data real da fonte; null quando a fonte não tem data. */
  createdAt?: string | null
  creator?: string | null
  href: string
  /** Faixa real por trás de um favorito — permite tocar pela capa sem navegar. */
  track?: Track
}

/** A coleção de curtidas é um atalho fixo (como a "Músicas curtidas" do guia
 *  de origem): entra sempre no topo, fora dos filtros de tipo. */
export const LIKED_ITEM_ID = 'liked'

export function isLikedItem(item: LibraryItem): boolean {
  return item.type === 'liked'
}

/**
 * Mantém a coleção de curtidas fixada na primeira posição, independentemente
 * da ordenação escolhida (Recentes, Alfabética, Criador…). Sem isto o
 * `sortLibraryItems` poderia empurrar "Músicas curtidas" para o meio da lista,
 * já que ela não tem `createdAt`.
 *
 * Pura e estável: não muta o array recebido e não duplica o item fixado.
 */
export function pinLikedFirst<T extends LibraryItem>(items: T[]): T[] {
  const pinned = items.filter(isLikedItem)
  if (pinned.length === 0) return [...items]
  return [...pinned, ...items.filter((item) => !isLikedItem(item))]
}

function playlistToLibraryItem(playlist: PlaylistItem, creatorDisplayName: string): LibraryItem {
  return {
    id: playlist.id,
    type: 'playlist',
    title: playlist.name,
    subtitle: `${playlist.track_count} ${playlist.track_count === 1 ? 'faixa' : 'faixas'}`,
    imageUrl: resolveCover(playlist).url,
    createdAt: playlist.created_at,
    creator: creatorDisplayName || playlist.user_id,
    href: `/playlists/${playlist.id}`,
  }
}

function artistToLibraryItem(artist: FollowedArtist): LibraryItem {
  return {
    id: artist.artist_id,
    type: 'artist',
    title: artist.artist_data?.name ?? 'Artista',
    imageUrl: artist.artist_data?.image ?? null,
    createdAt: artist.followed_at,
    creator: artist.artist_data?.name ?? 'Artista',
    href: `/artists/${artist.artist_id}`,
  }
}

function albumToLibraryItem(album: Album): LibraryItem {
  return {
    id: album.id,
    type: 'album',
    title: album.name,
    subtitle: album.artist_name,
    imageUrl: album.image,
    createdAt: album.release_date ?? null,
    creator: album.artist_name,
    href: `/albums/${album.id}`,
  }
}

function likedToLibraryItem(likedCount: number): LibraryItem {
  return {
    id: LIKED_ITEM_ID,
    type: 'liked',
    title: 'Músicas curtidas',
    subtitle: `${likedCount} ${likedCount === 1 ? 'faixa' : 'faixas'}`,
    imageUrl: null,
    createdAt: null,
    creator: null,
    href: '/biblioteca?tab=favoritos',
  }
}

export interface FavoriteLibraryItem {
  track: Track
  createdAt?: string | null
}

function favoriteToLibraryItem({ track, createdAt }: FavoriteLibraryItem): LibraryItem {
  return {
    id: `favorite:${track.id}`,
    type: 'favorite',
    title: track.name,
    subtitle: track.artist_name || undefined,
    imageUrl: track.image || null,
    createdAt: createdAt ?? null,
    creator: track.artist_name || null,
    href: '/biblioteca?tab=favoritos',
    track,
  }
}

/**
 * Normaliza as fontes reais em um único modelo de UI.
 *
 * O `creatorDisplayName` (nome/email do usuário) torna a ordenação por criador
 * honesta para as playlists, mesmo que elas pertençam ao próprio usuário.
 */
export function buildLibraryItems(
  playlists: PlaylistItem[],
  artists: FollowedArtist[],
  albums: Album[] = [],
  likedCount: number = 0,
  creatorDisplayName: string = '',
  favorites: FavoriteLibraryItem[] = [],
): LibraryItem[] {
  const items: LibraryItem[] = []

  if (likedCount > 0) {
    items.push(likedToLibraryItem(likedCount))
  }

  items.push(
    ...playlists.map((playlist) => playlistToLibraryItem(playlist, creatorDisplayName)),
    ...albums.map(albumToLibraryItem),
    ...artists.map(artistToLibraryItem),
    ...favorites.map(favoriteToLibraryItem),
  )
  return items
}
