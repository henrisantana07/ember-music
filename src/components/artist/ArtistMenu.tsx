'use client'

import { Share2 } from 'lucide-react'
import { useMenu, MenuPanel, MenuPresence } from '@/components/ui/Menu'
import { Icon } from '@/components/ui/Icon'

interface ArtistMenuProps {
  artistName: string
  artistUrl?: string
}

export function ArtistMenu({ artistName, artistUrl }: ArtistMenuProps) {
  const menu = useMenu()

  function handleShare() {
    if (navigator.share) {
      navigator.share({ title: artistName, url: window.location.href })
    } else {
      navigator.clipboard.writeText(window.location.href)
    }
    menu.close()
  }

  return (
    <div className="relative">
      <button
        {...menu.triggerProps}
        className="h-12 w-12 inline-flex items-center justify-center rounded-full transition-colors hover:bg-state-pressed state-layer"
        style={{ color: 'var(--text-secondary)' }}
        aria-label="Mais ações"
      >
        <Icon name="moreVertical" size="lg" />
      </button>

      <MenuPresence open={menu.open}>
        <MenuPanel {...menu.panelProps} align="right">
          <button
            onClick={handleShare}
            className="flex items-center gap-3 w-full px-4 min-h-[48px] text-body-medium text-left transition-colors hover:bg-state-hover state-layer"
            style={{ color: 'var(--text-primary)' }}
          >
            <Share2 className="w-5 h-5 shrink-0" />
            Compartilhar
          </button>

          {artistUrl && (
            <a
              href={artistUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={menu.close}
              className="flex items-center gap-3 w-full px-4 min-h-[48px] text-body-medium text-left transition-colors hover:bg-state-hover state-layer"
              style={{ color: 'var(--text-primary)' }}
            >
              <Icon name="externalLink" size="md" />
              Abrir no YouTube
            </a>
          )}
        </MenuPanel>
      </MenuPresence>
    </div>
  )
}
