import { describe, expect, it } from 'vitest'
import { sortProjects } from './projectSorting'

const projects = [
  { title: 'Zulu', views: 2, createdDate: '2025-01-01' },
  { title: 'Alpha', views: 10, createdDate: '2026-01-01' },
]

describe('sortProjects', () => {
  it('sorts ratings before review count and puts unrated projects last', () => {
    const rated = [{ title: 'Unrated' }, { title: 'Four', avgStars: 4, reviewCount: 9 }, { title: 'Five', avgStars: 5, reviewCount: 1 }, { title: 'Five more', avgStars: 5, reviewCount: 2 }]
    expect(sortProjects(rated, 'rating').map(item => item.title)).toEqual(['Five more', 'Five', 'Four', 'Unrated'])
  })

  it.each([
    ['date', ['Alpha', 'Zulu']],
    ['views', ['Alpha', 'Zulu']],
    ['title', ['Alpha', 'Zulu']],
  ])('sorts by %s without mutating the input', (sort, expected) => {
    const original = [...projects]
    expect(sortProjects(projects, sort).map(({ title }) => title)).toEqual(expected)
    expect(projects).toEqual(original)
  })
})
