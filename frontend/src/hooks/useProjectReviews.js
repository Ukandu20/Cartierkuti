import { useCallback, useEffect, useRef, useState } from 'react'
import apiClient from '@/utils/axiosConfig'

export const REVIEW_PAGE_SIZE = 3

export function useProjectReviews(projectId) {
  const [reviews, setReviews] = useState([])
  const [page, setPage] = useState(0)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const generation = useRef(0)
  const pending = useRef(false)
  const controller = useRef(null)
  const failedPage = useRef(1)

  const loadPage = useCallback(async nextPage => {
    if (!projectId || pending.current) return
    const version = generation.current
    pending.current = true
    controller.current = new AbortController()
    setLoading(true)
    setError('')
    try {
      const { data } = await apiClient.get(`/api/projects/${projectId}/reviews`, {
        params: { page: nextPage, limit: REVIEW_PAGE_SIZE }, signal: controller.current.signal,
      })
      if (version !== generation.current) return
      const incoming = Array.isArray(data) ? data : data?.reviews || []
      const count = Number.isFinite(data?.total) ? data.total : incoming.length
      setReviews(incoming.slice(0, REVIEW_PAGE_SIZE))
      setPage(nextPage)
      setTotal(count)
    } catch {
      if (version === generation.current) { failedPage.current = nextPage; setError('Reviews could not be loaded. Please try again.') }
    } finally {
      if (version === generation.current) {
        pending.current = false
        setLoading(false)
      }
    }
  }, [projectId])

  useEffect(() => {
    generation.current += 1
    pending.current = false
    setReviews([])
    setPage(0)
    setTotal(0)
    setError('')
    loadPage(1)
    return () => { generation.current += 1; controller.current?.abort() }
  }, [loadPage])

  const addReview = (review, count) => {
    if (!review) return
    setTotal(current => Number.isFinite(count) ? count : current + 1)
    if (page !== 1) {
      loadPage(1)
      return
    }
    setReviews(current => [review, ...current.filter(item => !review._id || item._id !== review._id)].slice(0, REVIEW_PAGE_SIZE))
  }

  return { reviews, page, total, loading, error, addReview, loadPage, retry: () => loadPage(failedPage.current) }
}
