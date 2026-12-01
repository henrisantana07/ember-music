'use client'

import type { SVGProps } from 'react'
import {
  AlertTriangle, ArrowDown, ArrowUp, ArrowUpDown, Camera, Check, ChevronDown, ChevronLeft, ChevronRight,
  CircleAlert, Clock, Compass, Copy, Earth, ExternalLink, Folder, FolderOpen, FolderPlus, Grid2X2, Grid3x3, Heart, House, Info, Link2, List, LockKeyhole, Maximize2, Menu,
  Minimize2, MoreHorizontal, MoreVertical, Music, Pause, Pencil, Pin, Play, Plus, RefreshCw, Repeat,
  Search, Share2, Shuffle, SkipBack, SkipForward, Square, Trash2, Upload, User, Volume2, WifiOff, X,
} from 'lucide-react'

/**
 * Registro local de ícones com os mesmos nomes semânticos que o Astryx usa
 * (close, search, warning, moreHorizontal…). Nenhum SVG é repetido nos componentes:
 * tamanho, traço e cor vêm daqui, sempre com `currentColor`.
 */
const ICONS = {
  close: X,
  check: Check,
  search: Search,
  warning: AlertTriangle,
  error: CircleAlert,
  info: Info,
  moreHorizontal: MoreHorizontal,
  moreVertical: MoreVertical,
  grid: Grid2X2,
  gridCompact: Grid3x3,
  list: List,
  user: User,
  chevronDown: ChevronDown,
  chevronLeft: ChevronLeft,
  chevronRight: ChevronRight,
  arrowUp: ArrowUp,
  arrowDown: ArrowDown,
  sort: ArrowUpDown,
  clock: Clock,
  externalLink: ExternalLink,
  home: House,
  compass: Compass,
  earth: Earth,
  edit: Pencil,
  copy: Copy,
  pin: Pin,
  trash: Trash2,
  play: Play,
  pause: Pause,
  stop: Square,
  folder: Folder,
  folderOpen: FolderOpen,
  folderPlus: FolderPlus,
  plus: Plus,
  music: Music,
  upload: Upload,
  menu: Menu,
  link: Link2,
  lock: LockKeyhole,
  refresh: RefreshCw,
  camera: Camera,
  heart: Heart,
  share: Share2,
  shuffle: Shuffle,
  skipBack: SkipBack,
  skipForward: SkipForward,
  repeat: Repeat,
  volume: Volume2,
  maximize: Maximize2,
  minimize: Minimize2,
  wifiOff: WifiOff,
} as const

export type IconName = keyof typeof ICONS
export type IconSize = 'sm' | 'md' | 'lg' | 'xl' | 'display'

const SIZES: Record<IconSize, number> = {
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
  display: 64,
}

interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName
  size?: IconSize
  /** Quando ausente, o ícone é decorativo (aria-hidden). */
  label?: string
}

export function Icon({ name, size = 'md', label, className = '', strokeWidth = 2, ...props }: IconProps) {
  const Component = ICONS[name]
  const filled = name === 'play' || name === 'pause' || name === 'stop'
  return (
    <Component
      size={SIZES[size]}
      strokeWidth={filled ? 0 : strokeWidth}
      fill={filled ? 'currentColor' : 'none'}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
      className={`flex-shrink-0 ${className}`}
      {...props}
    />
  )
}
