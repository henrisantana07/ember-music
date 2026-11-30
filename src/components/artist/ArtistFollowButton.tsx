'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useArtistsStore } from '@/lib/artists-store'
import type { Json } from '@/types/database'
import { Icon } from '@/components/ui/Icon'

interface ArtistFollowButtonProps {
  artistId: string
  artistData?: Json
}

export function ArtistFollowButton({ artistId, artistData }: ArtistFollowButtonProps) {
  const [following, setFollowing] = useState(false)
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const supabase = createClient()
  const { addArtist, removeArtist } = useArtistsStore()

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) return
      supabase
        .from('followed_artists')
        .select('id')
        .eq('user_id', data.user.id)
        .eq('artist_id', artistId)
        .maybeSingle()
        .then(({ data: d }) => setFollowing(!!d))
    })
  }, [artistId])

  async function handleClick(e: React.MouseEvent) {
    e.stopPropagation()
    const { data: { user } } = await supabase.auth.getUser()
    /* Sem sessão o clique precisa responder: levar ao login é melhor que
       silenciosamente não fazer nada. */
    if (!user) { router.push('/login'); return }

    setLoading(true)
    if (following) {
      await supabase.from('followed_artists').delete().eq('user_id', user.id).eq('artist_id', artistId)
      setFollowing(false)
      removeArtist(artistId)
    } else {
      await supabase.from('followed_artists').insert({
        user_id: user.id,
        artist_id: artistId,
        artist_data: artistData ?? null,
      })
      setFollowing(true)
      const parsed = artistData as { id: string; name: string; image: string } | null
      addArtist({
        artist_id: artistId,
        artist_data: parsed,
        followed_at: new Date().toISOString(),
      })
    }
    setLoading(false)
  }

  return (
    <button
      onClick={handleClick}
      disabled={loading}
      className="flex items-center gap-2 min-h-[48px] px-6 rounded-full text-label-large font-bold transition-all duration-200 disabled:opacity-50 state-layer"
      style={{
        background: following
          ? 'linear-gradient(135deg, var(--accent-from), var(--accent-to))'
          : 'transparent',
        color: following ? 'var(--bg-base)' : 'var(--text-primary)',
        border: following ? 'none' : '1px solid var(--text-disabled)',
      }}
    >
      <Icon name="heart" size="md" className={following ? 'fill-current' : ''} />
      {following ? 'Seguindo' : 'Seguir'}
    </button>
  )
}
