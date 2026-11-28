import { isStudyDate } from './educationDates'

export function experienceDateFields(item = {}) {
  const structured = Boolean(item.startDate || item.endDate || item.current)
  if (structured) return { startDate: item.startDate || '', endDate: item.endDate || '', current: Boolean(item.current) }
  const match = (item.period || '').match(/^(\d{4}(?:-\d{2})?)\s+(?:-|\u2013|\u2014)\s+(\d{4}(?:-\d{2})?|Present)$/i)
  return { startDate: match?.[1] || '', endDate: match && !/^present$/i.test(match[2]) ? match[2] : '', current: Boolean(match && /^present$/i.test(match[2])) }
}

export function formatExperiencePeriod(item = {}) {
  if (!item.startDate && !item.endDate && !item.current && item.period) return item.period
  const { startDate, endDate, current } = experienceDateFields(item)
  if (!startDate && !endDate && !current) return item.period || ''
  const format = value => value?.length === 7 && isStudyDate(value)
    ? new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}-01T00:00:00Z`))
    : value
  return [format(startDate), current ? 'Present' : format(endDate)].filter(Boolean).join(' \u2013 ')
}

export function experienceDateErrors(item) {
  const errors = {}
  for (const key of ['startDate', 'endDate']) {
    if (!isStudyDate(item[key])) errors[key] = 'Use a year (2025) or year and month (2025-09).'
  }
  if (!errors.startDate && !errors.endDate && item.startDate && item.endDate && item.endDate.slice(0, item.startDate.length) < item.startDate.slice(0, item.endDate.length)) errors.endDate = 'The end must be on or after the start.'
  return errors
}
