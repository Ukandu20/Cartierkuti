import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Provider } from '@/components/Theme/provider'
import ProjectImage from './ProjectImage'

describe('project image fallback', () => {
  it('replaces an unavailable responsive image and recovers when the URL changes', () => {
    const { rerender } = render(<Provider><ProjectImage imageUrl="https://res.cloudinary.com/demo/image/upload/v1/a.png" alt="Example preview" /></Provider>)
    const image = screen.getByAltText('Example preview')
    expect(image).toHaveAttribute('srcset')
    fireEvent.error(image)
    expect(screen.getByAltText('Example preview (image unavailable)')).toHaveAttribute('src', '/placeholder.svg')
    expect(image).not.toHaveAttribute('srcset')
    rerender(<Provider><ProjectImage imageUrl="/new-image.png" alt="Example preview" /></Provider>)
    expect(screen.getByAltText('Example preview')).toHaveAttribute('src', '/new-image.png')
  })
})
