'use client'

import type { ReactNode } from 'react'
import { Icon } from './Icon'

/** M3 search bar: leading icon, filled container, optional trailing actions. */
export function SearchBar({
  value,
  onChange,
  placeholder = 'Buscar',
  leadingIcon,
  trailing,
  className = '',
  inputRef,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  leadingIcon?: ReactNode
  trailing?: ReactNode
  className?: string
  inputRef?: React.RefObject<HTMLInputElement | null>
}) {
  return (
    <div
      className={`flex items-center gap-2 h-12 px-4 rounded-full bg-surface-container-highest ${className}`}
      role="search"
    >
      <span className="text-[var(--text-secondary)] flex-shrink-0" aria-hidden="true">
        {leadingIcon ?? (
          <Icon name="search" size="md" />
        )}
      </span>
      <input
        ref={inputRef}
        type="text"
        inputMode="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="flex-1 min-w-0 bg-transparent outline-none text-body-large leading-none py-0 appearance-none placeholder:text-[var(--text-disabled)]"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Limpar busca"
          className="p-1 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] state-layer"
        >
          <Icon name="close" size="sm" />
        </button>
      )}
      {trailing}
    </div>
  )
}

/** M3 list control toolbar: optional search + right-aligned controls (sort, view, actions). */
export function ControlToolbar({
  search,
  sort,
  view,
  actions,
  className = '',
}: {
  search?: ReactNode
  sort?: ReactNode
  view?: ReactNode
  actions?: ReactNode
  className?: string
}) {
  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`} role="toolbar" aria-label="Controles da lista">
      {search && <div className="flex-1 min-w-[220px]">{search}</div>}
      <div className="flex items-center gap-2 ml-auto">
        {sort}
        {view}
        {actions}
      </div>
    </div>
  )
}
