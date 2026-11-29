import React from 'react'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../test-utils'
import ProjectDetails from './ProjectDetails'

const apiGet = vi.fn()
const apiPost = vi.fn()

vi.mock('@/utils/axiosConfig', () => ({
  default: {
    get: (...args) => apiGet(...args),
    post: (...args) => apiPost(...args),
  },
}))

describe('ProjectDetails reviews', () => {
  beforeEach(() => {
    apiGet.mockReset()
    apiPost.mockReset()
    apiGet.mockResolvedValue({ data: { reviews: [], total: 0, page: 1, limit: 3 } })
    apiPost.mockResolvedValue({
      data: {
        avgStars: 5, total: 1,
        review: {
          _id: 'review-1',
          stars: 5,
          comment: 'Excellent project',
          date: '2026-07-16T12:00:00.000Z',
        },
      },
    })
  })

  it('submits the strict API contract and renders only the persisted review', async () => {
    const saved = vi.fn()
    renderWithProviders(
      <ProjectDetails
        project={{ _id: '507f1f77bcf86cd799439011', title: 'Project', tags: [] }}
        openLink={vi.fn()}
        onReviewSaved={saved}
      />,
    )

    await screen.findByText(/No reviews yet/)
    fireEvent.click(screen.getByRole('radio', { name: /5 star/i }))
    await waitFor(() => expect(screen.getByRole('radio', { name: /5 star/i })).toHaveAttribute('aria-checked', 'true'))
    fireEvent.change(screen.getByPlaceholderText(/what did you think/i), {
      target: { value: '  Excellent project  ' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Submit review' }))

    await waitFor(() => {
      expect(apiPost).toHaveBeenCalledWith(
        '/api/projects/507f1f77bcf86cd799439011/reviews',
        { stars: 5, comment: 'Excellent project' },
      )
    })
    expect(await screen.findByText('Excellent project')).toBeInTheDocument()
    expect(saved).toHaveBeenCalledWith({ avgStars: 5, reviewCount: 1 })
    expect(screen.getByText('Showing 1 of 1 reviews')).toBeInTheDocument()
  })

  const details = (id = 'project-1') => <ProjectDetails project={{ _id: id, title: 'Project', tags: [] }} openLink={vi.fn()} />
  const review = id => ({ _id: String(id), stars: 4, comment: `Feedback ${id}` })

  it('shows at most three reviews and navigates between pages', async () => {
    apiGet.mockResolvedValueOnce({ data: { reviews: Array.from({ length: 3 }, (_, i) => review(i + 1)), total: 4 } })
      .mockResolvedValueOnce({ data: { reviews: [review(4)], total: 4 } })
      .mockResolvedValueOnce({ data: { reviews: Array.from({ length: 3 }, (_, i) => review(i + 1)), total: 4 } })
    renderWithProviders(details())
    fireEvent.click(await screen.findByRole('button', { name: 'Next reviews' }))
    expect(await screen.findByText('Feedback 4')).toBeInTheDocument()
    expect(screen.queryByText('Feedback 1')).not.toBeInTheDocument()
    expect(screen.getByText('Showing 4 of 4 reviews')).toBeInTheDocument()
    expect(apiGet).toHaveBeenLastCalledWith('/api/projects/project-1/reviews', expect.objectContaining({ params: { page: 2, limit: 3 } }))
    fireEvent.click(screen.getByRole('button', { name: 'Previous reviews' }))
    expect(await screen.findByText('Feedback 1')).toBeInTheDocument()
  })

  it('distinguishes a load failure from no reviews and retries the failed page', async () => {
    apiGet.mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce({ data: { reviews: [review(1)], total: 1 } })
    renderWithProviders(details())
    expect(await screen.findByRole('alert')).toHaveTextContent('Reviews could not be loaded')
    expect(screen.queryByText(/No reviews yet/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry reviews' }))
    expect(await screen.findByText('Feedback 1')).toBeInTheDocument()
    expect(apiGet).toHaveBeenLastCalledWith('/api/projects/project-1/reviews', expect.objectContaining({ params: { page: 1, limit: 3 } }))
  })

  it('retains the current page when another page fails and retries it', async () => {
    const first = Array.from({ length: 3 }, (_, i) => review(i + 1))
    apiGet.mockResolvedValueOnce({ data: { reviews: first, total: 4 } })
      .mockRejectedValueOnce(new Error('Offline'))
      .mockResolvedValueOnce({ data: { reviews: [review(4)], total: 4 } })
    renderWithProviders(details())
    fireEvent.click(await screen.findByRole('button', { name: 'Next reviews' }))
    await screen.findByRole('alert')
    expect(screen.getByText('Feedback 1')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry reviews' }))
    expect(await screen.findByText('Feedback 4')).toBeInTheDocument()
    expect(screen.queryByText('Feedback 1')).not.toBeInTheDocument()
  })

  it('ignores a late response from a previously selected project', async () => {
    let resolveOld
    apiGet.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve }))
      .mockResolvedValueOnce({ data: { reviews: [review('new')], total: 1 } })
    const Switcher = () => {
      const [id, setId] = React.useState('old-project')
      return <><button onClick={() => setId('new-project')}>Switch project</button>{details(id)}</>
    }
    renderWithProviders(<Switcher />)
    fireEvent.click(screen.getByRole('button', { name: 'Switch project' }))
    await screen.findByText('Feedback new')
    resolveOld({ data: { reviews: [review('old')], total: 1 } })
    await waitFor(() => expect(screen.queryByText('Feedback old')).not.toBeInTheDocument())
    expect(screen.getByText('Feedback new')).toBeInTheDocument()
  })
})
