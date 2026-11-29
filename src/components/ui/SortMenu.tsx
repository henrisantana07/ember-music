'use client'

import { Button } from './Button'
import { MenuPanel, MenuItem, MenuPresence, useMenu } from './Menu'
import { Icon } from './Icon'

export interface SortOption<T extends string> {
  value: T
  label: string
}

interface SortMenuProps<T extends string> {
  options: SortOption<T>[]
  value: T
  onChange: (value: T) => void
  /** Prefix shown on the trigger, e.g. "Ordenar". */
  label?: string
  className?: string
}

/** M3 outlined button + menu with the active sort spelled out ("Ordenar: A-Z"). */
export function SortMenu<T extends string>({ options, value, onChange, label = 'Ordenar', className = '' }: SortMenuProps<T>) {
  const menu = useMenu()
  const current = options.find((o) => o.value === value)

  return (
    <div className={`relative inline-block ${className}`}>
      <Button
        variant="outlined"
        size="lg"
        aria-label={`${label}: ${current?.label ?? ''}. Alterar ordenação`}
        {...menu.triggerProps}
      >
        <Icon name="sort" size="md" />
        {label}: {current?.label ?? '—'}
        <Icon name="chevronDown" size="sm" />
      </Button>

      <MenuPresence open={menu.open}>
        <MenuPanel {...menu.panelProps} align="right">
          {options.map((option) => (
            <MenuItem
              key={option.value}
              selected={option.value === value}
              onClick={() => {
                onChange(option.value)
                menu.close()
              }}
            >
              {option.label}
            </MenuItem>
          ))}
        </MenuPanel>
      </MenuPresence>
    </div>
  )
}
