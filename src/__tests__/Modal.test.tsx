import { describe, it, expect } from 'vitest'
import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Modal } from '@/components/ui/Modal'

function SearchHarness() {
  const [value, setValue] = useState('')
  return (
    <Modal open onClose={() => {}} title="Adicionar à playlist">
      <input
        aria-label="Buscar playlist"
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
    </Modal>
  )
}

describe('Modal', () => {
  it('mantém o foco no campo enquanto o usuário digita', async () => {
    const user = userEvent.setup()
    render(<SearchHarness />)
    const input = screen.getByLabelText('Buscar playlist')

    await user.click(input)
    await user.type(input, 'abc')

    expect(input).toHaveValue('abc')
    expect(document.activeElement).toBe(input)
  })
})
