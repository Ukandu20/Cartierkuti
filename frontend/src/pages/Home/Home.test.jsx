import React from 'react'
import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Home from './Home'
import { renderWithProviders } from '../../test-utils'
import { invalidateResumeCache } from '@/services/resumeService'

const apiGet = vi.fn()
const apiPatch = vi.fn()

vi.mock('@/utils/axiosConfig', () => ({
  default: {
    get: (...args) => apiGet(...args),
    patch: (...args) => apiPatch(...args),
  },
}))

describe('Home', () => {
  beforeEach(() => {
    invalidateResumeCache()
    apiGet.mockReset()
    apiGet.mockImplementation((url) => {
      if (url.startsWith('/api/projects/selected')) {
        return Promise.resolve({
          data: [
            {
              id: 'sports-model',
              title: 'Match Performance Model',
              description: 'A model for understanding team and player performance signals.',
              category: 'Sports Analytics',
              tags: ['Python', 'Modeling'],
              imageUrl: '/placeholder.svg',
              externalLink: 'https://example.com/model',
              githubLink: 'https://github.com/example/model',
              featured: true,
              views: 25,
            },
            {
              id: 'decision-dashboard',
              title: 'Decision Intelligence Dashboard',
              description: 'A dashboard that turns operational signals into decision-ready evidence.',
              category: 'Data Analysis',
              languages: ['SQL', 'Power BI'],
              imageUrl: '/placeholder.svg',
              externalLink: 'https://example.com/dashboard',
              githubLink: 'https://github.com/example/dashboard',
              featured: false,
              views: 18,
            },
          ],
        })
      }
      return Promise.resolve({ data: {} })
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('offers retry when selected work fails to load instead of claiming there are no projects', async () => {
    let failed = false
    apiGet.mockImplementation(url => {
      if (!url.includes('/selected')) return Promise.resolve({ data: {} })
      if (!failed) { failed = true; return Promise.reject(new Error('Offline')) }
      return Promise.resolve({ data: [{ _id: 'retry', title: 'Recovered project' }] })
    })
    renderWithProviders(<Home />)
    await screen.findByText('Selected projects could not be loaded.')
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Recovered project' })).toBeInTheDocument()
  })

  it('presents the data science and sports analytics role with clear actions', async () => {
    renderWithProviders(<Home />)

    expect(screen.getByText(/data science & sports analytics/i)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: /data science for clearer business and sports decisions/i })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /view selected work/i })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /let's collaborate/i })).toHaveAttribute('href', '/contact')
    expect(screen.getByRole('heading', { name: /sports analytics/i })).toBeInTheDocument()
  })

  it('shows saved Home text returned with the public profile', async () => {
    apiGet.mockImplementation(url => url === '/api/resume'
      ? Promise.resolve({ data: { homeContent: { heroLead: 'Custom analytics', heroAccent: 'for better decisions.' } } })
      : Promise.resolve({ data: [] }))
    renderWithProviders(<Home />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Custom analytics for better decisions.' })).toBeInTheDocument()
  })

  it('renders selected work with the featured case-study card treatment', async () => {
    renderWithProviders(<Home />)

    expect(await screen.findByRole('heading', { name: 'Match Performance Model' })).toBeInTheDocument()
    const carousel = screen.getByRole('region', { name: 'Selected projects' })
    expect(within(carousel).getByRole('article')).toBeInTheDocument()
    expect(within(carousel).getByRole('button', { name: /view project/i })).toBeInTheDocument()
    expect(within(carousel).queryByRole('button', { name: /live project/i })).not.toBeInTheDocument()
    expect(within(carousel).queryByRole('button', { name: /source/i })).not.toBeInTheDocument()
  })

  it('links capabilities to filtered project categories', () => {
    renderWithProviders(<Home />)
    expect(screen.getByRole('link', { name: /explore analytics and bi projects/i })).toHaveAttribute('href', '/portfolio?category=data-analytics-bi')
    expect(screen.getByRole('link', { name: /explore sports analytics projects/i })).toHaveAttribute('href', '/portfolio?category=sports-analytics')
  })

  it('allows horizontal swipes while ignoring vertical gestures', async () => {
    renderWithProviders(<Home />)
    const carousel = await screen.findByRole('region', { name: 'Selected projects' })
    await within(carousel).findByRole('button', { name: 'Next selected project' })
    const viewport = carousel.querySelector('[data-carousel-viewport]')
    fireEvent.touchStart(viewport, { touches: [{ clientX: 220, clientY: 100 }] })
    fireEvent.touchEnd(viewport, { changedTouches: [{ clientX: 100, clientY: 105 }] })
    expect(within(carousel).getByText('Project 2 of 2')).toBeInTheDocument()
    fireEvent.touchStart(viewport, { touches: [{ clientX: 100, clientY: 100 }] })
    fireEvent.touchEnd(viewport, { changedTouches: [{ clientX: 160, clientY: 220 }] })
    expect(within(carousel).getByText('Project 2 of 2')).toBeInTheDocument()
  })

  it('lets visitors choose projects', async () => {
    renderWithProviders(<Home />)

    const carousel = await screen.findByRole('region', { name: 'Selected projects' })
    const slides = carousel.querySelectorAll('[aria-roledescription="slide"]')
    expect(slides).toHaveLength(2)
    expect(slides[0]).toHaveAttribute('aria-hidden', 'false')
    expect(slides[1]).toHaveAttribute('aria-hidden', 'true')

    fireEvent.click(within(carousel).getByRole('button', { name: 'Next selected project' }))
    expect(slides[0]).toHaveAttribute('aria-hidden', 'true')
    expect(slides[1]).toHaveAttribute('aria-hidden', 'false')
    fireEvent.click(within(carousel).getByRole('button', { name: 'Previous selected project' }))
    expect(slides[0]).toHaveAttribute('aria-hidden', 'false')
  })
})
