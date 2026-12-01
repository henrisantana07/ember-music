// src/components/ui/ClassificationMenu.tsx
'use client'

import { useEffect, useRef } from 'react'
import type { LibrarySort, LibraryView } from '@/lib/library/types'
import { Icon, type IconName } from './Icon'

export type SortOption = 'recent' | 'added' | 'alphabetical' | 'creator' | 'custom'
export type ViewOption = 'compact' | 'list' | 'grid' | 'gridStandard' | 'expand'

export interface ClassificationMenuProps {
  sort: LibrarySort
  view: LibraryView
  onSortChange: (sort: Exclude<SortOption, 'custom'>) => void
  onViewChange: (view: Exclude<ViewOption, 'expand'>) => void
}

const SORT_ITEMS: readonly { id: SortOption; label: string }[] = [
  { id: 'recent', label: 'Recentes' },
  { id: 'added', label: 'Adicionados recentemente' },
  { id: 'alphabetical', label: 'Ordem alfabética' },
  { id: 'creator', label: 'Criador' },
]

const VIEW_ITEMS: readonly { id: ViewOption; title: string; icon: IconName }[] = [
  { id: 'compact', title: 'Compacta', icon: 'menu' },
  { id: 'list', title: 'Lista detalhada', icon: 'list' },
  { id: 'gridStandard', title: 'Grade padrão', icon: 'grid' },
  { id: 'grid', title: 'Grade compacta', icon: 'gridCompact' },
]

export function ClassificationMenu({ sort, view, onSortChange, onViewChange }: ClassificationMenuProps) {
  const detailsRef = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    const el = detailsRef.current
    if (!el) return
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && el?.open) {
        el.removeAttribute('open')
      }
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [])

  function close() {
    detailsRef.current?.removeAttribute('open')
  }

  const summaryIcon = <Icon name={VIEW_ITEMS.find((item) => item.id === view)?.icon ?? 'menu'} size="sm" />

  return (
    <details ref={detailsRef} className="group relative" aria-label="Classificação e visualização">
      <summary
        className={
          'h-10 w-10 inline-flex items-center justify-center rounded-full cursor-pointer select-none ' +
          'list-none [&::-webkit-details-marker]:hidden ' +
          'text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors ' +
          'state-layer hover:bg-[var(--surface-container-highest)]'
        }
        title="Classificar por & Ver como"
        aria-label="Abrir classificação e visualização"
      >
        {summaryIcon}
        <Icon name="chevronDown" size="sm" className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <div
        className="absolute top-full right-0 mt-1 rounded-xl shadow-elevation-2 py-1 z-[70] border border-outline-variant overflow-hidden"
        style={{ backgroundColor: 'var(--bg-elevated)', transformOrigin: 'top right', width: '220px' }}
        role="menu"
      >
        <div className="px-3 pt-2 pb-1 text-label-small " style={{ color: 'var(--text-disabled)' }}>Classificar por</div>
        <div className="flex flex-col">
          {SORT_ITEMS.map((item) => {
            const active = item.id === sort
            return (
              <button
                type="button"
                key={item.id}
                style={active ? { color: 'var(--text-primary)' } : undefined}
                onClick={() => {
                  onSortChange(item.id as Exclude<SortOption, 'custom'>)
                  close()
                }}
                className={
                  `w-full min-h-[36px] inline-flex items-center gap-2 px-3 text-left ` +
                  `transition-colors duration-200 rounded-md ` +
                  (active
                    ? 'bg-state-hover text-[var(--text-primary)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:bg-state-hover hover:text-[var(--text-primary)]')
                }
              >
                <span className="flex-1 truncate text-label-large" style={active ? { color: 'var(--text-primary)' } : undefined}>{item.label}</span>
                {active && (
                  <Icon name="check" size="sm" className="h-3.5 w-3.5" />
                )}
              </button>
            )
          })}
        </div>
        <div className="h-px my-1 mx-2" aria-hidden="true" style={{ backgroundColor: 'var(--outline-variant)' }} />
        <div className="px-3 pt-1 pb-1 text-label-small " style={{ color: 'var(--text-disabled)' }}>Ver como</div>
        <div className="grid grid-cols-4 gap-1 px-2 pb-1">
          {VIEW_ITEMS.map((option) => {
            const active = option.id === view
            return (
              <button
                type="button"
                key={option.id}
                onClick={() => {
                  onViewChange(option.id as Exclude<ViewOption, 'expand'>)
                  close()
                }}
                className={
                  `min-h-[34px] inline-flex items-center justify-center rounded-md transition-colors duration-200 ` +
                  (active
                    ? 'bg-state-hover text-[var(--text-primary)] font-semibold'

                    : 'text-[var(--text-secondary)] hover:bg-state-hover hover:text-[var(--text-primary)]')
                }
                aria-label={option.title}
                style={active ? { color: 'var(--text-primary)' } : undefined}
              >
                <Icon name={option.icon} size="md" />
              </button>
            )
          })}
        </div>
      </div>
    </details>
  )
}