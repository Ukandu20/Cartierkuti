import { experienceDateFields, experienceDateErrors, formatExperiencePeriod } from '@/utils/experienceDates'
import { normalizeAboutContent } from '@/utils/aboutContent'
import { educationDateFields, formatStudyPeriod, isStudyInProgress, studyDateErrors } from '@/utils/educationDates'
import { getCategoryLabel, normalizeCategoryValue } from '@/utils/projectCategories'

export const emptyProjectForm = {
  title: '',
  description: '',
  externalLink: '',
  githubLink: '',
  liveDemoLink: '',
  imageUrl: '',
  imageAssetId: '',
  category: '',
  categorySlug: '',
  methods: '',
  tools: '',
  status: '',
  tags: '',
  date: '',
  featured: false,
  visible: true,
}

export const emptyProjectErrors = {}

export const emptyResumeForm = {
  pageContent: normalizeAboutContent(),
  headline: '',
  summary: '',
  highlightsText: '',
  metrics: [],
  experience: [],
  education: [],
  certifications: [],
  personalItems: [],
  gallery: [],
  skillsPrimaryText: '',
  skillsSecondaryText: '',
  skillsToolsText: '',
  resumeFileUrl: '',
  resumeFileName: '',
  resumeFileUpdatedAt: '',
}

export const splitLines = (value) =>
  (value || '')
    .split(/\r?\n|\\n/)
    .map((line) => line.trim())
    .filter(Boolean)

export const splitSkillItems = (value) => {
  const entries = Array.isArray(value) ? value : [value]
  const seen = new Set()

  return entries
    .flatMap((entry) => String(entry || '').split(/(?:\r?\n|\\n|,)/))
    .map((item) => item.trim())
    .filter((item) => {
      if (!item) return false
      const normalized = item.toLowerCase()
      if (seen.has(normalized)) return false
      seen.add(normalized)
      return true
    })
}

export const normalizeStatus = (value) => (value || '').toString().trim().toLowerCase()

export const isInProgress = (value) => {
  const normalized = normalizeStatus(value)
  return normalized === 'in progress' || normalized === 'in-progress' || normalized === 'active'
}

export const isCompleted = (value) => normalizeStatus(value) === 'completed'
export const getProjectVisibility = (project) => project.visible === false ? 'hidden' : isCompleted(project.status) ? 'public' : 'pending'

export const normalizeResumeForm = (data = {}) => {
  const safeArray = (value) => (Array.isArray(value) ? value : [])
  return {
    pageContent: normalizeAboutContent(data.pageContent),
    headline: data.headline || '',
    summary: data.summary || '',
    highlightsText: splitLines(safeArray(data.highlights).join('\n')).join('\n'),
    metrics: safeArray(data.metrics).map((metric, index) => ({
      _editorId: metric?._editorId || `metric-${index}`,
      label: metric?.label || '',
      value: metric?.value || '',
      note: metric?.note || '',
    })),
    experience: safeArray(data.experience).map((item, index) => ({
      _editorId: item?._editorId || `experience-${index}`,
      role: item?.role || '',
      company: item?.company || '',
      location: item?.location || '',
      ...experienceDateFields(item),
      period: item?.period || '',
      bulletsText: splitLines(safeArray(item?.bullets).join('\n')).join('\n'),
    })),
    education: safeArray(data.education).map((item, index) => ({
      _editorId: item?._editorId || `education-${index}`,
      ...educationDateFields(item),
      school: item?.school || '',
      degree: item?.degree || '',
      program: item?.program || item?.degree || '',
      level: item?.level || '',
      status: item?.status || (/present/i.test(item?.period || '') ? 'In progress' : ''),
      visible: item?.visible !== false,
      period: item?.period || '',
      bulletsText: splitLines(safeArray(item?.bullets).join('\n')).join('\n'),
    })),
    certifications: safeArray(data.certifications).map((item, index) => ({
      _editorId: item?._editorId || `certification-${index}`,
      name: item?.name || '',
      issuer: item?.issuer || '',
      year: item?.year || '',
      credentialId: item?.credentialId || '',
      credentialUrl: item?.credentialUrl || '',
      showCredentialLink: Boolean(item?.showCredentialLink),
    })),
    personalItems: safeArray(data.personalItems).map((item, index) => ({
      _editorId: item?._editorId || `personal-${index}`,
      title: item?.title || '', category: item?.category || 'Interest',
      status: item?.status || '', level: item?.level || '', notes: item?.notes || '', visible: item?.visible !== false,
    })),
    gallery: safeArray(data.gallery).map((item, index) => ({
      _editorId: item?._editorId || `gallery-${index}`,
      title: item?.title || '', caption: item?.caption || '', date: item?.date || '', location: item?.location || '',
      imageUrl: item?.imageUrl || '', imageAssetId: item?.imageAssetId || '', altText: item?.altText || '',
      visible: item?.visible !== false, featured: Boolean(item?.featured),
    })),
    resumeFileUrl: data.resumeFileUrl || '',
    resumeFileName: data.resumeFileName || '',
    resumeFileUpdatedAt: data.resumeFileUpdatedAt || '',
    skillsPrimaryText: splitSkillItems(data?.skills?.primary).join('\n'),
    skillsSecondaryText: splitSkillItems(data?.skills?.secondary).join('\n'),
    skillsToolsText: splitSkillItems(data?.skills?.tools).join('\n'),
  }
}

export const buildResumePayload = (form) => ({
  pageContent: normalizeAboutContent(form.pageContent),
  headline: form.headline?.trim() || '',
  summary: form.summary?.trim() || '',
  highlights: splitLines(form.highlightsText),
  metrics: (form.metrics || [])
    .filter((item) => item.label || item.value || item.note)
    .map((item) => ({
      label: item.label?.trim() || '',
      value: item.value?.trim() || '',
      note: item.note?.trim() || '',
    })),
  experience: (form.experience || [])
    .filter((item) => item.role || item.company || item.period || item.bulletsText)
    .map((item) => ({
      role: item.role?.trim() || '',
      company: item.company?.trim() || '',
      location: item.location?.trim() || '',
      startDate: item.startDate?.trim() || '',
      endDate: item.current ? '' : item.endDate?.trim() || '',
      current: Boolean(item.current),
      period: formatExperiencePeriod(item),
      bullets: splitLines(item.bulletsText),
    })),
  education: (form.education || [])
    .filter((item) => item.school || item.program || item.degree || item.level || item.status || item.startDate || item.finishDate || item.expectedFinishDate || item.period || item.bulletsText)
    .map((item) => ({
      startDate: item.startDate?.trim() || '',
      finishDate: isStudyInProgress(item.status) ? '' : item.finishDate?.trim() || '',
      expectedFinishDate: isStudyInProgress(item.status) ? item.expectedFinishDate?.trim() || '' : '',
      school: item.school?.trim() || '',
      degree: item.degree?.trim() || '',
      program: (item.program || item.degree || '').trim(),
      level: item.level?.trim() || '',
      status: item.status?.trim() || '',
      visible: item.visible !== false,
      period: formatStudyPeriod(item),
      bullets: splitLines(item.bulletsText),
    })),
  certifications: (form.certifications || [])
    .filter((item) => item.name || item.issuer || item.year || item.credentialId || item.credentialUrl)
    .map((item) => ({
      name: item.name?.trim() || '',
      issuer: item.issuer?.trim() || '',
      year: item.year?.trim() || '',
      credentialId: item.credentialId?.trim() || '',
      credentialUrl: item.credentialUrl?.trim() || '',
      showCredentialLink: Boolean(item.showCredentialLink),
    })),
  personalItems: (form.personalItems || []).map(item => ({
    title: item.title?.trim() || '', category: item.category || 'Interest', status: item.status?.trim() || '',
    level: item.level?.trim() || '', notes: item.notes?.trim() || '', visible: item.visible !== false,
  })),
  gallery: (form.gallery || []).map(item => ({
    title: item.title?.trim() || '', caption: item.caption?.trim() || '', date: item.date?.trim() || '',
    location: item.location?.trim() || '', imageUrl: item.imageUrl?.trim() || '',
    imageAssetId: item.imageAssetId || '', altText: item.altText?.trim() || '',
    visible: item.visible !== false, featured: Boolean(item.featured),
  })),
  skills: {
    primary: splitSkillItems(form.skillsPrimaryText),
    secondary: splitSkillItems(form.skillsSecondaryText),
    tools: splitSkillItems(form.skillsToolsText),
  },
})

export const validateResumeForm = (form) => {
  const errors = {}
  const content = normalizeAboutContent(form.pageContent)
  for (const key of ['heroTitle', 'pageTitle', 'contactButtonLabel', 'resumeButtonLabel', 'credentialButtonLabel']) {
    if (!content[key]?.trim()) errors[`pageContent.${key}`] = 'Add text for this heading or button.'
  }
  if (!form.headline?.trim()) errors.headline = 'Add the About page headline.'
  if (!form.summary?.trim()) errors.summary = 'Add the About page summary.'
  if (form.headline?.length > 120) errors.headline = 'Keep the headline to 120 characters or fewer.'
  if (form.summary?.length > 800) errors.summary = 'Keep the summary to 800 characters or fewer.'

  ;(form.metrics || []).forEach((item, index) => {
    if ((item.label || item.value || item.note) && !item.label?.trim()) errors[`metrics.${index}.label`] = `Metric ${index + 1} needs a label.`
    if ((item.label || item.value || item.note) && !item.value?.trim()) errors[`metrics.${index}.value`] = `Metric ${index + 1} needs a value.`
  })
  ;(form.experience || []).forEach((item, index) => {
    Object.entries(experienceDateErrors({ ...item, endDate: item.current ? '' : item.endDate })).forEach(([field, message]) => { errors[`experience.${index}.${field}`] = message })
    if ((item.role || item.company || item.period || item.bulletsText) && !item.role?.trim()) errors[`experience.${index}.role`] = `Experience ${index + 1} needs a role.`
    if ((item.role || item.company || item.period || item.bulletsText) && !item.company?.trim()) errors[`experience.${index}.company`] = `Experience ${index + 1} needs a company.`
  })
  ;(form.education || []).forEach((item, index) => {
    Object.entries(studyDateErrors(item)).forEach(([field, message]) => { errors[`education.${index}.${field}`] = message })
    const hasContent = item.school || item.program || item.degree || item.level || item.status || item.startDate || item.finishDate || item.expectedFinishDate || item.period || item.bulletsText
    if (hasContent && !item.school?.trim()) errors[`education.${index}.school`] = `Education ${index + 1} needs an institution.`
    if (hasContent && !(item.program || item.degree)?.trim()) errors[`education.${index}.program`] = `Education ${index + 1} needs a program name.`
  })
  ;(form.certifications || []).forEach((item, index) => {
    const hasContent = item.name || item.issuer || item.year || item.credentialId || item.credentialUrl
    if (hasContent && !item.name?.trim()) errors[`certifications.${index}.name`] = `Certification ${index + 1} needs a name.`
    if (hasContent && !item.issuer?.trim()) errors[`certifications.${index}.issuer`] = `Certification ${index + 1} needs an issuer.`
    if (item.showCredentialLink && !item.credentialUrl?.trim()) {
      errors[`certifications.${index}.credentialUrl`] = 'Add a verification URL or disable the public credential link.'
    } else if (item.credentialUrl?.trim() && !isValidUrl(item.credentialUrl.trim())) {
      errors[`certifications.${index}.credentialUrl`] = 'Credential URL must be a valid http or https URL.'
    }
  })

  ;(form.personalItems || []).forEach((item, index) => {
    if (!item.title?.trim()) errors[`personalItems.${index}.title`] = 'Add a title for this personal card.'
    if (item.title?.length > 100) errors[`personalItems.${index}.title`] = 'Keep the title to 100 characters.'
    if (item.notes?.length > 800) errors[`personalItems.${index}.notes`] = 'Keep the note to 800 characters.'
  })
  ;(form.gallery || []).forEach((item, index) => {
    if (!item.title?.trim()) errors[`gallery.${index}.title`] = 'Add a title for this gallery entry.'
    if (item.title?.length > 160) errors[`gallery.${index}.title`] = 'Keep the title to 160 characters.'
    if (item.visible !== false && !item.imageUrl) errors[`gallery.${index}.imageUrl`] = 'Upload a photo or hide this entry.'
    else if (item.imageUrl && !isValidUrl(item.imageUrl)) errors[`gallery.${index}.imageUrl`] = 'Use a valid http or https image URL.'
    if (item.caption?.length > 1000) errors[`gallery.${index}.caption`] = 'Keep the story to 1,000 characters.'
  })
  if ((form.personalItems || []).length > 20) errors.personalItems = 'Keep up to 20 personal cards.'
  if ((form.gallery || []).length > 30) errors.gallery = 'Keep up to 30 gallery entries.'
  return errors
}

export const projectToFormData = (project = {}) => ({
  ...emptyProjectForm,
  title: project.title || '',
  description: project.description || '',
  externalLink: project.externalLink || '',
  githubLink: project.githubLink || '',
  liveDemoLink: project.liveDemoLink || '',
  imageUrl: project.imageUrl || '',
  imageAssetId: project.imageAssetId || '',
  category: project.categorySlug ? project.category : getCategoryLabel(project.category || project.categoryValue),
  categorySlug: project.categorySlug || normalizeCategoryValue(project.category || project.categoryValue),
  methods: (project.methods || []).join(', '),
  tools: (project.tools?.length ? project.tools : project.languages || []).join(', '),
  status: project.status || '',
  tags: (project.tags || []).join(', '),
  date: project.createdDate ? new Date(project.createdDate).toISOString().slice(0, 10) : '',
  previewDate: project.lastUpdatedDate || project.createdDate || '',
  featured: project.featured || false,
  visible: project.visible !== false,
})

export const buildProjectPayload = (formData) => ({
  title: formData.title?.trim() || '',
  description: formData.description?.trim() || '',
  externalLink: formData.externalLink?.trim() || '',
  githubLink: formData.githubLink?.trim() || '',
  liveDemoLink: formData.liveDemoLink?.trim() || '',
  imageUrl: formData.imageUrl?.trim() || '',
  imageAssetId: formData.imageAssetId?.trim() || '',
  category: formData.category?.trim() || getCategoryLabel(formData.categorySlug),
  categorySlug: formData.categorySlug?.trim() || normalizeCategoryValue(formData.category),
  methods: splitCommaList(formData.methods),
  tools: splitCommaList(formData.tools),
  status: formData.status?.trim() || '',
  tags: formData.tags.split(',').map((item) => item.trim()).filter(Boolean),
  metadata: formData.metadata?.trim() || '',
  featured: Boolean(formData.featured),
  visible: formData.visible !== false,
})

const isValidUrl = (value) => {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

const splitCommaList = (value) =>
  (value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)

export const validateProjectForm = (formData) => {
  const errors = {}
  const requiredText = {
    title: 'Project title is required.',
    description: 'Project description is required.',
    category: 'Category is required.',
    status: 'Project status is required.',
  }

  Object.entries(requiredText).forEach(([key, message]) => {
    if (!formData[key]?.trim()) errors[key] = message
  })

  if (formData.title?.length > 90) errors.title = 'Project title must be 90 characters or fewer.'
  if (formData.description?.length > 500) errors.description = 'Project description must be 500 characters or fewer.'

  if (!formData.externalLink?.trim()) {
    errors.externalLink = 'External link is required.'
  } else if (!isValidUrl(formData.externalLink.trim())) {
    errors.externalLink = 'External link must be a valid http or https URL.'
  }

  if (!formData.githubLink?.trim()) {
    errors.githubLink = 'GitHub link is required.'
  } else if (!isValidUrl(formData.githubLink.trim())) {
    errors.githubLink = 'GitHub link must be a valid http or https URL.'
  }

  if (formData.liveDemoLink?.trim() && !isValidUrl(formData.liveDemoLink.trim())) {
    errors.liveDemoLink = 'Live link must be a valid http or https URL.'
  }

  if (formData.imageUrl?.trim() && !isValidUrl(formData.imageUrl.trim())) {
    errors.imageUrl = 'Image URL must be a valid http or https URL.'
  }

  if (!splitCommaList(formData.methods).length) {
    errors.methods = 'Add at least one method.'
  } else if (splitCommaList(formData.methods).length > 12) {
    errors.methods = 'Use no more than 12 methods.'
  }

  if (!splitCommaList(formData.tools).length) {
    errors.tools = 'Add at least one tool or technology.'
  } else if (splitCommaList(formData.tools).length > 20) {
    errors.tools = 'Use no more than 20 tools.'
  }

  if (!splitCommaList(formData.tags).length) {
    errors.tags = 'Add at least one tag.'
  } else if (splitCommaList(formData.tags).length > 8) {
    errors.tags = 'Use no more than 8 tags.'
  }

  return errors
}

export const projectWriteContractFields = Object.freeze([
  'category',
  'categorySlug',
  'description',
  'externalLink',
  'featured',
  'githubLink',
  'imageAssetId',
  'imageUrl',
  'liveDemoLink',
  'metadata',
  'methods',
  'status',
  'tags',
  'title',
  'tools',
  'visible',
])

export const getAvgStars = (project) => {
  if (!project) return 0
  if (typeof project.avgStars === 'number') return project.avgStars
  const reviews = Array.isArray(project.reviews) ? project.reviews : []
  if (!reviews.length) return 0
  const sum = reviews.reduce((acc, review) => acc + (review.stars || 0), 0)
  return Math.round((sum / reviews.length) * 10) / 10
}

export const getProjectCounts = (projects) => ({
  started: projects.filter((project) => isInProgress(project.status)).length,
  finished: projects.filter((project) => isCompleted(project.status)).length,
  total: projects.length,
})

export const getProjectAnalytics = (projects) => {
  const totalViews = projects.reduce((sum, project) => sum + (project.views || 0), 0)
  const avgViews = projects.length ? Math.round(totalViews / projects.length) : 0
  const featured = projects.filter((project) => project.featured).length
  const topViewed = [...projects]
    .sort((a, b) => (b.views || 0) - (a.views || 0))
    .slice(0, 5)

  return { totalViews, avgViews, featured, topViewed }
}

export const getFilteredProjects = (projects, projectFilter) => {
  if (projectFilter === 'active') return projects.filter((project) => isInProgress(project.status))
  if (projectFilter === 'featured') return projects.filter((project) => project.featured)
  const normalizedFilter = normalizeCategoryValue(projectFilter)
  if (normalizedFilter !== 'all') {
    return projects.filter((project) => normalizeCategoryValue(project.categoryValue || project.category) === normalizedFilter)
  }
  return projects
}

export const getProjectFilterLabel = (projectFilter) => {
  if (projectFilter === 'active') return 'Active'
  if (projectFilter === 'featured') return 'Featured'
  return 'All'
}
