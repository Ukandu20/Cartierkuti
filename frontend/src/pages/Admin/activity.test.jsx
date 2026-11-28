import { describe, expect, it } from 'vitest'
import { formatActivityDetail } from './activity'

describe('activity detail', () => {
  it('makes submitted project fields readable without claiming each value changed', () => {
    expect(formatActivityDetail('Changed: categorySlug, visible, githubLink, imageAssetId, status'))
      .toBe('Fields submitted: category identifier, visibility, GitHub link, image asset identifier, status')
  })

  it('preserves other activity descriptions', () => {
    expect(formatActivityDetail('Project was created.')).toBe('Project was created.')
    expect(formatActivityDetail('Changed:')).toBe('Changed:')
  })
})
