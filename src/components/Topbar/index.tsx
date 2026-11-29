'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { saveSearchHistory } from '@/lib/search-history'
import { SearchSuggestions } from '@/components/SearchSuggestions'
import { useUser } from '@/hooks/use-user'
import { useAvatar } from '@/hooks/use-avatar'
import { AnimatePresence, motion } from 'motion/react'
import { popoverVariants } from '@/lib/motion'
import { useSidebarStore } from '@/lib/sidebar-store'
import { useLibraryPreferences } from '@/hooks/use-library-preferences'
import { Icon } from '@/components/ui/Icon'

export function Topbar() {
  const [showDropdown, setShowDropdown] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)
  /** O scroll acontece no `.main-container`, não na janela. */
  const [scrolled, setScrolled] = useState(false)
  const mobileInputRef = useRef<HTMLInputElement>(null)
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const supabase = createClient()
  const dropdownRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const libraryMenuRef = useRef<HTMLDivElement>(null)
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const { user } = useUser()
  const avatarUrl = useAvatar(user?.id)
  const sidebarCollapsed = useSidebarStore((s) => s.collapsed)
  const toggleSidebar = useSidebarStore((s) => s.toggle)
  const { prefs: topLibPrefs, update: updateTopLib } = useLibraryPreferences()

  useEffect(() => {
    const q = searchParams.get('q')
    if (q) {
// eslint-disable-next-line react-hooks/set-state-in-effect
      setSearchQuery(q)
    }
  }, [searchParams])

  useEffect(() => {
    const scroller = document.querySelector<HTMLElement>('.main-container')
    if (!scroller) return
    const update = () => setScrolled(scroller.scrollTop > 8)
    scroller.addEventListener('scroll', update, { passive: true })
    update()
    return () => scroller.removeEventListener('scroll', update)
  }, [pathname])

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      const isCtrl = e.ctrlKey || e.metaKey
      if (isCtrl && e.shiftKey && (e.key === 'l' || e.key === 'L')) {
        e.preventDefault()
        inputRef.current?.focus()
      }
      if (isCtrl && (e.key === 's' || e.key === 'S')) {
        e.preventDefault()
        handleClear()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [])

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  useEffect(() => () => {
    if (blurTimerRef.current) clearTimeout(blurTimerRef.current)
  }, [])

  useEffect(() => {
    if (mobileSearchOpen) mobileInputRef.current?.focus()
  }, [mobileSearchOpen])

  async function handleLogout() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  function handleClear() {
    setSearchQuery('')
    inputRef.current?.focus()
    if (pathname === '/buscar') {
      router.push('/buscar')
    }
  }

  async function submitSearch(query = searchQuery) {
    const sanitized = query.trim().replace(/\s+/g, ' ')
    if (sanitized) {
      await saveSearchHistory(user, sanitized)
      setSearchFocused(false)
      inputRef.current?.blur()
      router.push(`/buscar?q=${encodeURIComponent(sanitized)}`)
    }
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    void submitSearch()
  }

  return (
    /* 30 fica acima do conteúdo (10–20) e abaixo de nav (50), hero (60),
       player (70) e dos overlays (80+). Antes era 100 e cobria os modais. */
    <header
      className="absolute top-0 left-0 right-0 z-30 flex items-center justify-center border-b border-outline-variant px-4 md:px-6"
      style={{
        /* Glass leve só depois que o conteúdo começa a rolar: no topo o
           header continua sólido e não disputa com a hero/Kawarp. */
        backgroundColor: scrolled
          ? 'color-mix(in srgb, var(--bg-base) 64%, transparent)'
          : 'var(--bg-base)',
        /* O topbar não sobrepõe o scroll, então o blur sozinho quase não se
           via. O brilho superior + borda fina dão a leitura de vidro. */
        backgroundImage: scrolled
          ? 'linear-gradient(180deg, rgba(255, 255, 255, 0.055), transparent)'
          : 'none',
        backdropFilter: scrolled ? 'blur(20px) saturate(1.4)' : 'none',
        borderBottomColor: scrolled
          ? 'color-mix(in srgb, var(--outline-variant) 60%, transparent)'
          : 'var(--outline-variant)',
        boxShadow: scrolled
          ? 'inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 8px 24px rgba(0, 0, 0, 0.22)'
          : 'none',
        transition: 'background-color 240ms ease, background-image 240ms ease, backdrop-filter 240ms ease, border-color 240ms ease, box-shadow 240ms ease',
        /* A hero em tela cheia cobre o Topbar por z-index (30 < 60), sem
           `display:none`: removê-lo do fluxo empurrava o conteúdo da página. */
        height: 'calc(var(--topbar-h) + var(--safe-top))',
        paddingTop: 'var(--safe-top)',
      }}
    >
      {/* Mobile: marca compacta. A lupa abre um campo real de busca na própria
          Topbar — antes ela só navegava para /buscar, onde não havia input. */}
      {!mobileSearchOpen ? (
        <Link
          href="/"
          aria-label="Ember Music — Início"
          className="absolute left-4 top-1/2 flex min-w-0 -translate-y-1/2 items-center gap-2 md:hidden"
        >
          <img src="/branding/icon.svg" alt="" className="h-8 w-8 flex-shrink-0 object-cover pointer-events-none" />
          <span className="truncate text-base font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            <span className="gradient-accent-text">Ember</span> Music
          </span>
        </Link>
      ) : (
        <div className="flex w-full min-w-0 items-center gap-2 md:hidden">
          <button
            onClick={() => { setMobileSearchOpen(false); setSearchFocused(false) }}
            className="inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full state-layer"
            style={{ color: 'var(--text-secondary)' }}
            aria-label="Fechar busca"
            title="Fechar busca"
          >
            <Icon name="close" size="md" />
          </button>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (searchQuery.trim()) void submitSearch()
              else void router.push('/buscar')
              setMobileSearchOpen(false)
            }}
            className="min-w-0 flex-1"
          >
            <input
              ref={mobileInputRef}
              type="text"
              inputMode="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="O que você quer ouvir?"
              aria-label="Buscar músicas, álbuns ou artistas"
              className="block h-10 w-full rounded-full bg-surface-container-highest px-4 text-sm appearance-none outline-none focus:ring-2"
              style={{ color: 'var(--text-primary)', '--tw-ring-color': 'var(--accent-solid)' } as React.CSSProperties}
            />
          </form>
          <button
            onClick={() => {
              if (searchQuery.trim()) void submitSearch()
              else void router.push('/buscar')
              setMobileSearchOpen(false)
            }}
            className="inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full state-layer"
            style={{ color: 'var(--text-primary)' }}
            aria-label="Buscar"
            title="Buscar"
          >
            <Icon name="search" size="md" />
          </button>
        </div>
      )}

      {/* Left cluster: sidebar toggle + branding. */}
      <div
        className={`absolute top-1/2 -translate-y-1/2 hidden md:flex items-center gap-1 transition-[left] duration-[var(--motion-duration-standard)] ease-[var(--motion-easing-standard)] ${sidebarCollapsed ? 'left-[14px]' : 'left-2'}`}
      >
        <button
          onClick={toggleSidebar}
          className="h-11 w-11 inline-flex items-center justify-center rounded-full transition-colors hover:bg-state-hover state-layer"
          style={{ color: 'var(--text-secondary)' }}
          aria-label={sidebarCollapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'}
          aria-expanded={!sidebarCollapsed}
          title={sidebarCollapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'}
        >
          <Icon name="menu" size="md" />
        </button>
        <img src="/branding/icon.svg" alt="" className="w-24 h-20 object-cover pointer-events-none" style={{ filter: 'drop-shadow(0 0 8px rgba(255,106,0,0.4))' }} />
        <Link href="/" className="whitespace-nowrap text-lg font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
          <span className="gradient-accent-text">Ember</span>
          <span> Music</span>
        </Link>
      </div>

      {/* Spotify-style search cluster with Home pill + Search box + Sort/View menu. */}
      <div className="hidden md:flex items-center gap-2 flex-1 max-w-2xl min-w-0 z-10">
        <Link
          href="/"
          aria-label="Início"
          title="Início"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors state-layer text-[var(--text-primary)] hover:bg-state-hover hover:text-[var(--text-secondary)]"
        >
          <Icon name="home" size="md" strokeWidth={pathname === '/' ? 2.5 : 2} />
        </Link>
        <form onSubmit={handleSearch} className="relative min-w-0 flex-1">
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--text-disabled)' }}>
              <Icon name="search" size="sm" />
            </span>
            <input
              ref={inputRef}
              type="text"
              inputMode="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => {
                /* Refocar em menos de 200ms (clicar numa sugestão) não deve
                   ser fechado pelo timer do blur anterior. */
                if (blurTimerRef.current) clearTimeout(blurTimerRef.current)
                setSearchFocused(true)
              }}
              onBlur={() => {
                blurTimerRef.current = setTimeout(() => setSearchFocused(false), 200)
              }}
              placeholder="O que você quer ouvir?"
              aria-label="Buscar músicas, álbuns ou artistas"
              className="block w-full h-10 pl-10 py-0 leading-none bg-surface-container-highest border-none rounded-full text-sm appearance-none focus:outline-none focus:ring-2 transition-all [&::-webkit-search-cancel-button]:hidden"
              style={{
                paddingRight: searchQuery ? '4.5rem' : '2.75rem',
                color: 'var(--text-primary)',
                '--tw-ring-color': 'var(--accent-solid)',
              } as React.CSSProperties}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Limpar busca"
                className="absolute right-[2rem] top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center transition-colors hover:bg-white/10"
                style={{ color: 'var(--text-secondary)' }}
              >
                <Icon name="close" size="sm" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const sanitized = searchQuery.trim()
                if (sanitized) {
                  void submitSearch()
                } else {
                  inputRef.current?.blur()
                  void router.push('/buscar')
                }
              }}
              aria-label="Explorar"
              title="Explorar"
              className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full inline-flex items-center justify-center transition-colors hover:bg-white/10"
              style={{ color: pathname === '/buscar' ? 'var(--text-primary)' : 'var(--text-secondary)' }}
            >
              <Icon name="compass" size="sm" strokeWidth={pathname === '/buscar' ? 2.5 : 2} />
            </button>
          </div>
          <SearchSuggestions
            query={searchQuery}
            visible={searchFocused}
            user={user}
            onSearch={(query) => void submitSearch(query)}
            onSelect={() => {
              setSearchQuery('')
              setSearchFocused(false)
              inputRef.current?.blur()
            }}
            onClose={() => setSearchFocused(false)}
            inputRef={inputRef}
          />
        </form>
      </div>

      <div className={`absolute right-4 top-1/2 flex -translate-y-1/2 items-center gap-1 md:right-6 ${mobileSearchOpen ? 'hidden md:flex' : ''}`}>
        <button
          onClick={() => setMobileSearchOpen(true)}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors hover:bg-state-hover state-layer md:hidden"
          style={{ color: 'var(--text-secondary)' }}
          aria-label="Buscar"
          title="Buscar"
        >
          <Icon name="search" size="md" />
        </button>
        <button
          onClick={() => router.back()}
          className="hidden md:inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors hover:bg-state-hover state-layer"
          style={{ color: 'var(--text-secondary)' }}
          title="Voltar"
          aria-label="Voltar"
        >
          <Icon name="chevronLeft" size="md" />
        </button>
        <button
          onClick={() => window.history.forward()}
          className="hidden md:inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors hover:bg-state-hover state-layer"
          style={{ color: 'var(--text-secondary)' }}
          title="Avançar"
          aria-label="Avançar"
        >
          <Icon name="chevronRight" size="md" />
        </button>
        <div className="relative" ref={dropdownRef}>
          {user ? (
            <button
              onClick={() => setShowDropdown(!showDropdown)}
              className="flex items-center gap-2 focus-ring rounded-full"
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt="" className="h-11 w-11 rounded-full object-cover" />
              ) : (
                <div
                  className="h-11 w-11 rounded-full flex items-center justify-center text-sm font-bold"
                  style={{ background: 'linear-gradient(135deg, var(--accent-from), var(--accent-to))', color: 'var(--bg-base)' }}
                >
                  {user.email?.[0].toUpperCase()}
                </div>
              )}
            </button>
          ) : (
            <button
              onClick={() => router.push('/login')}
              className="btn-primary text-label-large min-h-[48px] py-2 px-5"
            >
              Entrar
            </button>
          )}

          <AnimatePresence>
            {showDropdown && user && (
              <motion.div
                key="user-menu"
                className="absolute right-0 top-full z-50 mt-2 w-56 rounded-xl border border-outline-variant py-1 shadow-elevation-2"
                style={{ backgroundColor: 'var(--bg-elevated)', transformOrigin: 'top right' }}
                variants={popoverVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
              >
                <div className="px-4 py-3 border-b border-outline-variant">
                  <p className="text-body-medium font-medium truncate">{user.email}</p>
                </div>
                <button
                  onClick={() => { router.push('/configuracoes'); setShowDropdown(false) }}
                  className="w-full text-left px-4 min-h-[48px] text-body-medium hover:bg-state-hover transition-colors state-layer"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Configurações
                </button>
                <button
                  onClick={handleLogout}
                  className="w-full text-left px-4 min-h-[48px] text-body-medium hover:bg-state-hover transition-colors state-layer"
                  style={{ color: 'var(--error)' }}
                >
                  Sair
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  )
}

