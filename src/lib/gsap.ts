'use client'

import gsap from 'gsap'
import { Flip } from 'gsap/Flip'
import { useGSAP } from '@gsap/react'

/**
 * Ponto único de registro do GSAP no app.
 *
 * O projeto já usa Motion (`motion/react`) para entradas de superfície e
 * feedback de toque. O GSAP entra apenas onde o Motion não resolve bem —
 * hoje, o FLIP da biblioteca (reordenação quando sort/filtro/visualização
 * mudam). Mantemos os dois fora do mesmo elemento/propriedade: o Motion
 * controla o container e os chips; o Flip controla somente os rows com
 * `data-flip-id`.
 *
 * Registrar `useGSAP` evita divergências de versão do React
 * (https://gsap.com/resources/React/).
 */
gsap.registerPlugin(Flip, useGSAP)

/**
 * Preferência do usuário no momento da interação.
 *
 * Consulta pontual — não um `matchMedia()` persistente — porque o Flip é um
 * evento único, não uma configuração de breakpoint que precise de setup e
 * cleanup por contexto (cujo `revert()` poderia devolver os offsets do
 * "First" aos elementos).
 */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export { gsap, Flip, useGSAP }
