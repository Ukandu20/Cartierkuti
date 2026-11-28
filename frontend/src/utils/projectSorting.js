export function sortProjects(projects, sort) {
  return [...projects].sort((a, b) => {
    if (sort === 'date') {
      return new Date(b.createdDate || 0) - new Date(a.createdDate || 0)
    }
    if (sort === 'rating') return (b.avgStars ?? 0) - (a.avgStars ?? 0) || (b.reviewCount ?? 0) - (a.reviewCount ?? 0) || String(a.id || a._id || '').localeCompare(String(b.id || b._id || ''))
    if (sort === 'views') return (b.views ?? 0) - (a.views ?? 0)
    return a.title.localeCompare(b.title)
  })
}
