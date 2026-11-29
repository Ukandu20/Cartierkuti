import { publicProjectFixture } from '../src/test-utils/projectApi.js'
import { expect, test } from '@playwright/test'
const galleryPhotoFixture = '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="600"><rect width="960" height="600" fill="#e2ded8"/><circle cx="480" cy="300" r="120" fill="#0f766e" opacity=".5"/></svg>'

const baseProjects = () => [
  {
    _id: 'project-1',
    id: 'project-1',
    title: 'Alpha Analytics',
    description: 'Analytics dashboard for portfolio data.',
    category: 'Machine Learning & Forecasting',
    categorySlug: 'machine-learning-forecasting',
    methods: ['Predictive Modeling', 'Model Evaluation'],
    tools: ['React', 'Python'],
    status: 'Completed',
    tags: ['Decision Support', 'Operations'],
    metadata: '',
    externalLink: 'https://example.com/alpha',
    githubLink: 'https://github.com/example/alpha',
    liveDemoLink: 'https://demo.example.com/alpha',
    imageUrl: 'https://picsum.photos/seed/alpha/640/420',
    imageAssetId: '',
    featured: true,
    views: 42,
    reviews: [{ stars: 5, comment: 'Strong work' }],
    createdDate: '2026-01-15T00:00:00.000Z',
    lastUpdatedDate: '2026-01-20T00:00:00.000Z',
  },
  {
    _id: 'project-2',
    id: 'project-2',
    title: 'Beta Portfolio',
    description: 'Public website project.',
    category: 'Web Applications',
    categorySlug: 'web-applications',
    methods: ['Responsive Design'],
    tools: ['React'],
    status: 'Completed',
    tags: ['Frontend'],
    metadata: '',
    externalLink: 'https://example.com/beta',
    githubLink: 'https://github.com/example/beta',
    liveDemoLink: '',
    imageUrl: 'https://picsum.photos/seed/beta/640/420',
    imageAssetId: '',
    featured: false,
    views: 12,
    reviews: [{ stars: 4, comment: 'Useful' }],
    createdDate: '2026-01-10T00:00:00.000Z',
    lastUpdatedDate: '2026-01-11T00:00:00.000Z',
  },
]

const emptyResume = {
  headline: '',
  summary: '',
  location: '',
  email: '',
  phone: '',
  website: '',
  metrics: [],
  skills: [],
  experience: [],
  education: [],
  certifications: [],
}

const setupApi = async (page) => {
  await page.route(/^https:\/\/example\.com\/(?:gallery\/.*|photo\.jpg)$/, route => route.fulfill({ contentType: 'image/svg+xml', body: galleryPhotoFixture }))
  const state = {
    projects: baseProjects(),
    projectWrites: [],
    loginAttempts: [],
    requireMfaAtLogin: false,
    recoveryRequests: [],
    credentialChanges: [],
    account: {
      username: 'admin',
      recoveryEmail: 'owner@example.com',
      passwordChangedAt: '2026-07-01T12:00:00.000Z',
      mfaEnabled: false,
    },
    resume: {
      ...emptyResume,
      headline: 'Data science and analytics practitioner',
      summary: 'I turn complex evidence into useful decisions.',
    },
    resumeWrites: [],
    resumeFileUploads: 0,
    failResumeUpload: false,
    imageUploads: 0,
    projectReads: 0,
    galleryUploads: 0,
    galleryDeletes: [],
    categories: [
      { _id: 'category-1', name: 'Machine Learning & Forecasting', slug: 'machine-learning-forecasting', aliases: [], order: 10 },
      { _id: 'category-2', name: 'Web Applications', slug: 'web-applications', aliases: [], order: 20 },
    ],
  }

  await page.route('**/api/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    const path = url.pathname

    if (path === '/api/admin/verify') {
      return route.fulfill({ status: 200, json: { ok: true } })
    }

    if (path === '/api/admin/login' && method === 'POST') {
      const body = request.postDataJSON()
      state.loginAttempts.push(body)
      if (body.username === 'admin' && body.password === 'valid-password') {
        if (state.requireMfaAtLogin) {
          return route.fulfill({ status: 200, json: { mfaRequired: true, challengeToken: 'e2e-mfa-challenge' } })
        }
        return route.fulfill({ status: 200, json: { token: 'e2e-token' } })
      }
      return route.fulfill({ status: 401, json: { message: 'Invalid credentials' } })
    }

    if (['/api/projects/browse', '/api/projects/selected'].includes(path) && method === 'GET') {
      state.projectReads += 1
      state.publicProjectRequests ||= []
      state.publicProjectRequests.push(url.pathname + url.search)
      if (state.projectFailures > 0) {
        state.projectFailures -= 1
        return route.fulfill({ status: 503, json: { message: 'Temporarily unavailable' } })
      }
      return route.fulfill({ status: 200, json: publicProjectFixture(state.projects, url.href, state.categories) })
    }

    if (path === '/api/projects/admin' && method === 'GET') {
      if (!request.headers().authorization) return route.fulfill({ status: 401, json: { message: 'Unauthorized' } })
      return route.fulfill({ status: 200, json: state.projects })
    }

    if (path === '/api/projects' && method === 'GET') {
      state.projectReads += 1
      return route.fulfill({ status: 200, json: state.projects.filter(project => project.visible !== false && String(project.status || '').trim().toLowerCase() === 'completed') })
    }

    if (path === '/api/categories' && method === 'GET') {
      return route.fulfill({ status: 200, json: state.categories })
    }

    if (path === '/api/admin/login/mfa' && method === 'POST') {
      const body = request.postDataJSON()
      if (body.challengeToken === 'e2e-mfa-challenge' && body.code === '123456') {
        return route.fulfill({ status: 200, json: { token: 'e2e-token' } })
      }
      return route.fulfill({ status: 401, json: { error: 'Invalid verification code' } })
    }

    if (path === '/api/admin/account' && method === 'GET') {
      return route.fulfill({ status: 200, json: state.account })
    }

    if (path === '/api/admin/account/mfa/setup' && method === 'POST') {
      return route.fulfill({ status: 200, json: { secret: 'JBSWY3DPEHPK3PXP', otpauthUri: 'otpauth://totp/test' } })
    }

    if (path === '/api/admin/account/mfa/confirm' && method === 'POST') {
      state.account.mfaEnabled = true
      return route.fulfill({
        status: 200,
        json: {
          message: 'Two-factor authentication enabled. Save these recovery codes and sign in again.',
          recoveryCodes: ['AAAA-BBBB-CCCC-DDDD', 'EEEE-FFFF-GGGG-HHHH'],
          reauthenticationRequired: true,
        },
      })
    }

    if (path === '/api/admin/account/credentials' && method === 'POST') {
      const payload = request.postDataJSON()
      state.credentialChanges.push(payload)
      if (payload.newUsername) state.account.username = payload.newUsername
      return route.fulfill({ status: 200, json: { message: 'Credentials updated. Sign in again.', reauthenticationRequired: true } })
    }

    if (path === '/api/admin/recovery/password/request' && method === 'POST') {
      state.recoveryRequests.push({ type: 'password', ...request.postDataJSON() })
      return route.fulfill({ status: 202, json: { message: 'If the account details match, recovery instructions will be sent.' } })
    }

    if (path === '/api/admin/recovery/username' && method === 'POST') {
      state.recoveryRequests.push({ type: 'username', ...request.postDataJSON() })
      return route.fulfill({ status: 202, json: { message: 'If the account details match, recovery instructions will be sent.' } })
    }

    if (path === '/api/admin/recovery/password/reset' && method === 'POST') {
      return route.fulfill({ status: 200, json: { message: 'Password reset complete. Sign in with your new password.' } })
    }

    if (path === '/api/projects/upload' && method === 'POST') {
      state.imageUploads += 1
      return route.fulfill({ status: 200, json: { imageUrl: 'https://example.com/uploads/project-preview.png', imageAssetId: 'cartierkuti/project-preview' } })
    }

    if (path === '/api/projects' && method === 'POST') {
      const payload = request.postDataJSON()
      state.projectWrites.push(payload)
      const created = {
        ...payload,
        _id: `project-${state.projects.length + 1}`,
        id: `project-${state.projects.length + 1}`,
        views: 0,
        reviews: [],
        createdDate: '2026-02-01T00:00:00.000Z',
        lastUpdatedDate: '2026-02-01T00:00:00.000Z',
      }
      state.projects.unshift(created)
      return route.fulfill({ status: 201, json: created })
    }

    const reviewMatch = path.match(/^\/api\/projects\/([^/]+)\/reviews$/)
    if (reviewMatch) {
      const project = state.projects.find(item => (item.id || item._id) === reviewMatch[1])
      if (!project) return route.fulfill({ status: 404, json: { message: 'Project not found' } })
      project.reviews = (project.reviews || []).map((review, index) => ({ _id: `review-${index}`, ...review }))
      if (method === 'GET') {
        if (state.reviewFailures > 0) {
          state.reviewFailures -= 1
          return route.fulfill({ status: 503, json: { message: 'Temporarily unavailable' } })
        }
        const page = Number(url.searchParams.get('page') || 1)
        const limit = Number(url.searchParams.get('limit') || 20)
        return route.fulfill({ status: 200, json: { reviews: [...project.reviews].reverse().slice((page - 1) * limit, page * limit), total: project.reviews.length, page, limit } })
      }
      if (method === 'POST') {
        const review = { ...request.postDataJSON(), _id: `review-${project.reviews.length}`, date: new Date().toISOString() }
        project.reviews.push(review)
        const avgStars = project.reviews.reduce((sum, item) => sum + item.stars, 0) / project.reviews.length
        return route.fulfill({ status: 201, json: { review, avgStars, total: project.reviews.length } })
      }
    }

    const projectMatch = path.match(/^\/api\/projects\/([^/]+)$/)
    if (projectMatch && method === 'PUT') {
      const id = projectMatch[1]
      const payload = request.postDataJSON()
      state.projectWrites.push(payload)
      const index = state.projects.findIndex((project) => project.id === id || project._id === id)
      const updated = {
        ...state.projects[index],
        ...payload,
        id,
        _id: id,
        lastUpdatedDate: '2026-02-02T00:00:00.000Z',
      }
      state.projects[index] = updated
      return route.fulfill({ status: 200, json: updated })
    }

    if (projectMatch && method === 'DELETE') {
      const id = projectMatch[1]
      state.projects = state.projects.filter((project) => project.id !== id && project._id !== id)
      return route.fulfill({ status: 200, json: { message: 'Deleted' } })
    }

    if (path.match(/^\/api\/projects\/([^/]+)\/hit$/) && method === 'PATCH') {
      return route.fulfill({ status: 200, json: { ok: true } })
    }

    if (path === '/api/activities' && method === 'GET') {
      state.activityRequests ||= []
      state.activityRequests.push(Object.fromEntries(url.searchParams))
      if (state.activityFailures > 0) {
        state.activityFailures -= 1
        return route.fulfill({ status: 503, json: { message: 'Temporarily unavailable' } })
      }
      const filtered = (state.activities || []).filter(item =>
        (!url.searchParams.get('type') || item.type === url.searchParams.get('type')) &&
        (!url.searchParams.get('startDate') || item.timestamp.slice(0, 10) >= url.searchParams.get('startDate')) &&
        (!url.searchParams.get('endDate') || item.timestamp.slice(0, 10) <= url.searchParams.get('endDate')))
      const page = Number(url.searchParams.get('page') || 1)
      const limit = Number(url.searchParams.get('limit') || 20)
      return route.fulfill({ status: 200, json: { activities: filtered.slice((page - 1) * limit, page * limit), total: filtered.length, page, limit } })
    }

    if (path === '/api/activities' && method === 'POST') {
      return route.fulfill({ status: 201, json: { ok: true } })
    }

    if ((path === '/api/resume' || path === '/api/resume/admin') && method === 'GET') {
      const value = { ...state.resume }
      if (path === '/api/resume') {
        for (const key of ['education', 'personalItems', 'gallery']) value[key] = (value[key] || []).filter(item => item.visible !== false)
      }
      return route.fulfill({ status: 200, json: value })
    }

    if (path === '/api/resume/gallery-image' && method === 'POST') {
      state.galleryUploads += 1
      return route.fulfill({ status: 200, json: { imageUrl: 'https://example.com/gallery/conference.jpg', imageAssetId: 'cartierkuti/about-gallery/12345678-1234-1234-1234-123456789abc' } })
    }
    if (path === '/api/resume/gallery-image' && method === 'DELETE') {
      state.galleryDeletes.push(request.postDataJSON().imageAssetId)
      return route.fulfill({ status: 204 })
    }

    if (path === '/api/resume' && method === 'PUT') {
      let payload
      let uploaded = {}
      if (request.headers()['content-type']?.includes('multipart/form-data')) {
        const form = await new Request(request.url(), {
          method: 'PUT', headers: request.headers(), body: request.postDataBuffer(),
        }).formData()
        payload = JSON.parse(form.get('content'))
        state.resumeFileUploads += 1
        if (state.failResumeUpload) {
          return route.fulfill({ status: 502, json: { message: 'PDF upload unavailable' } })
        }
        uploaded = {
          resumeFileUrl: '/uploads/resume.pdf',
          resumeFileName: form.get('resume').name,
          resumeFileUpdatedAt: '2026-07-17T12:00:00.000Z',
        }
      } else {
        payload = request.postDataJSON()
      }
      state.resume = { ...state.resume, ...payload, ...uploaded }
      state.resumeWrites.push(payload)
      return route.fulfill({ status: 200, json: state.resume })
    }

    if (path === '/api/resume/file' && method === 'POST') {
      state.resumeFileUploads += 1
      const uploaded = {
        resumeFileUrl: '/uploads/resume.pdf',
        resumeFileName: 'Preston-Resume.pdf',
        resumeFileUpdatedAt: '2026-07-17T12:00:00.000Z',
      }
      state.resume = { ...state.resume, ...uploaded }
      return route.fulfill({ status: 200, json: uploaded })
    }

    return route.fulfill({ status: 404, json: { message: `Unhandled ${method} ${path}` } })
  })

  return state
}

const login = async (page) => {
  await page.goto('/admin')
  await page.getByLabel('Username').fill('admin')
  await page.locator('input[name="password"]').fill('valid-password')
  await page.getByRole('button', { name: 'Login' }).click()
  await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible()
}

const fillProjectForm = async (page, title) => {
  await page.getByLabel('Project Title').fill(title)
  await page.getByLabel('Project Description').fill(`${title} description`)
  await page.getByLabel('Primary project URL').fill('https://example.com/project')
  await page.getByLabel('GitHub repository').fill('https://github.com/example/project')
  await page.getByLabel('Live demo URL').fill('https://demo.example.com/project')
  await page.locator('select[name="categorySlug"]').selectOption('web-applications')
  await page.getByLabel('Topics and domains').fill('Portfolio, Personal Branding')
  await page.getByLabel('Project methods').fill('Responsive Design, REST API Design')
  await page.getByLabel('Tools and technologies').fill('React, Node.js')
  await page.locator('select[name="status"]').selectOption('Completed')
}

const clickNewProject = async (page) => {
  await page.getByRole('button', { name: 'New Project' }).first().click()
}

test.beforeEach(async ({ page }) => {
  await page.context().clearCookies()
  await page.addInitScript(() => window.sessionStorage.clear())
})

test('home page leads with data science and sports analytics work', async ({ page }) => {
  await setupApi(page)
  await page.goto('/')

  await expect(page.getByRole('heading', { name: /data science for clearer business and sports decisions/i })).toBeVisible()
  await expect(page.getByText(/data science & sports analytics/i)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Alpha Analytics' })).toBeVisible()
  const carousel = page.getByRole('region', { name: 'Selected projects', exact: true })
  const slides = carousel.locator('[aria-roledescription="slide"]')
  await expect(slides).toHaveCount(2)
  await expect(slides.nth(0)).toHaveAttribute('aria-hidden', 'false')
  await expect(carousel.getByRole('button', { name: /view project/i })).toBeVisible()
  const titleRow = carousel.getByRole('heading', { name: 'Alpha Analytics' }).locator('..')
  const titleBox = await titleRow.getByRole('heading').boundingBox()
  const dateBox = await titleRow.getByText('Jan 2026').boundingBox()
  expect(dateBox.x).toBeGreaterThan(titleBox.x + titleBox.width - 1)
  expect(dateBox.y - titleBox.y).toBeLessThan(10)

  await carousel.getByRole('button', { name: 'Next selected project' }).click()
  await expect(slides.nth(1)).toHaveAttribute('aria-hidden', 'false')
  await expect(page.getByRole('link', { name: /explore all projects/i })).toHaveAttribute('href', '/portfolio')
  await expect(page.getByRole('link', { name: /start a conversation/i })).toHaveAttribute('href', '/contact')
  await expect(page.locator('main')).toHaveCount(1)
})

test('selected work advances automatically and pauses on hover', async ({ page, isMobile }) => {
  await page.clock.install()
  await setupApi(page)
  await page.goto('/')
  const carousel = page.getByRole('region', { name: 'Selected projects', exact: true })
  await expect(carousel.getByText('Project 1 of 2')).toBeVisible()
  await page.clock.fastForward(6100)
  await expect(carousel.getByText('Project 2 of 2')).toBeVisible()
  if (!isMobile) {
    await carousel.hover()
    await page.clock.fastForward(12000)
    await expect(carousel.getByText('Project 2 of 2')).toBeVisible()
    await page.mouse.move(0, 0)
    await page.clock.fastForward(6100)
    await expect(carousel.getByText('Project 1 of 2')).toBeVisible()
  }
  await expect(carousel.getByRole('button', { name: /pause carousel/i })).toHaveCount(0)
})

test('home capability links open the matching portfolio category', async ({ page }) => {
  const api = await setupApi(page)
  api.categories.push({ name: 'Sports Analytics', slug: 'sports-analytics' })
  await page.goto('/')
  await page.getByRole('link', { name: 'Explore sports analytics projects' }).click()
  await expect.poll(() => api.publicProjectRequests.some(request => new URL(request, 'http://fixture.test').searchParams.get('category') === 'sports-analytics')).toBe(true)
})

test('public project lists request three selected projects and one filtered archive page at a time', async ({ page }) => {
  const api = await setupApi(page)
  const sample = api.projects[0]
  api.projects = Array.from({ length: 25 }, (_, index) => ({ ...sample, id: `project-${index}`, _id: `project-${index}`, title: `Project ${String(index).padStart(2, '0')}`, featured: index === 0, category: index < 5 ? 'Sports Analytics' : 'Web Applications', categorySlug: index < 5 ? 'sports-analytics' : 'web-applications' }))
  api.categories.push({ name: 'Sports Analytics', slug: 'sports-analytics' })
  await page.goto('/')
  const carousel = page.getByRole('region', { name: 'Selected projects' })
  await expect(carousel.locator('[aria-roledescription="slide"]')).toHaveCount(3)
  expect(api.publicProjectRequests).toEqual(['/api/projects/selected?limit=3'])
  await page.getByRole('link', { name: /explore all projects/i }).click()
  const archive = page.getByRole('region', { name: 'Explore the full body of work.' })
  await expect(archive.getByRole('article')).toHaveCount(9)
  await expect(archive.getByText('25 of 25 projects')).toBeVisible()
  await archive.getByRole('button', { name: 'Next page' }).click()
  await expect.poll(() => new URL(api.publicProjectRequests.at(-1), 'http://fixture.test').searchParams.get('page')).toBe('2')
  await expect(archive.getByRole('article')).toHaveCount(9)
  await archive.getByRole('tab', { name: 'Sports Analytics', exact: true }).click()
  await expect(archive.getByRole('article')).toHaveCount(5)
  await expect(archive.getByText('5 of 25 projects')).toBeVisible()
  const filtered = new URL(api.publicProjectRequests.at(-1), 'http://fixture.test')
  expect(filtered.searchParams.get('page')).toBe('1')
  expect(filtered.searchParams.get('category')).toBe('sports-analytics')
  expect(filtered.searchParams.get('limit')).toBe('9')
  const beforeSearch = api.publicProjectRequests.length
  await archive.getByRole('textbox', { name: 'Search projects' }).fill('Project 02')
  await expect(archive.getByRole('article')).toHaveCount(1)
  expect(api.publicProjectRequests).toHaveLength(beforeSearch + 1)
  expect(api.projectReads).toBe(api.publicProjectRequests.length)
})

test('public navigation caches its bounded project requests', async ({ page }) => {
  const api = await setupApi(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Alpha Analytics' })).toBeVisible()
  expect(api.projectReads).toBe(1)
  await page.getByRole('link', { name: /explore all projects/i }).click()
  await expect(page.getByRole('heading', { name: /work built to move/i })).toBeVisible()
  await expect(page.getByText('Beta Portfolio').first()).toBeVisible()
  expect(api.projectReads).toBe(2)
  await page.getByRole('link', { name: 'Home', exact: true }).first().click()
  await expect(page.getByRole('heading', { name: 'Alpha Analytics' })).toBeVisible()
  expect(api.projectReads).toBe(2)
})

test('project card images stay compact and uncropped', async ({ page }) => {
  await setupApi(page)
  await page.goto('/portfolio')
  const featured = page.getByAltText('Alpha Analytics project preview').first()
  const standard = page.getByAltText('Beta Portfolio project preview').first()
  await expect(featured).toBeVisible()
  await expect(standard).toBeVisible()
  const standardCard = await standard.locator('xpath=ancestor::article').boundingBox()
  const featuredCard = await featured.locator('xpath=ancestor::article').boundingBox()
  expect(standardCard.width).toBeLessThanOrEqual(320)
  expect(featuredCard.width).toBeLessThanOrEqual(320)
  if (page.viewportSize().width >= 768) {
    const archive = page.getByRole('region', { name: 'Explore the full body of work.' })
    const cards = archive.locator('article')
    const first = await cards.nth(0).boundingBox()
    const second = await cards.nth(1).boundingBox()
    expect(second.x - (first.x + first.width)).toBeLessThanOrEqual(33)
  }
  for (const [image, maxHeight] of [[featured, 200], [standard, 200]]) {
    const dimensions = await image.evaluate((element) => ({ width: element.getBoundingClientRect().width, height: element.getBoundingClientRect().height, fit: getComputedStyle(element).objectFit }))
    expect(dimensions.height).toBeGreaterThan(0)
    expect(dimensions.height).toBeLessThanOrEqual(maxHeight)
    expect(dimensions.fit).toBe('contain')
    expect(dimensions.width / dimensions.height).toBeCloseTo(16 / 9, 1)
  }
  await standard.locator('xpath=ancestor::article').getByRole('button', { name: 'View project' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  const dialogSize = await dialog.boundingBox()
  expect(dialogSize.width).toBeLessThanOrEqual(896)
  const detailImage = dialog.getByAltText('Beta Portfolio project overview')
  await expect(detailImage).toBeVisible()
  const detail = await detailImage.evaluate(element => ({ height: element.getBoundingClientRect().height, fit: getComputedStyle(element).objectFit }))
  expect(detail.height).toBeLessThanOrEqual(320)
  expect(detail.fit).toBe('contain')
})

test('portfolio reserves its project grid while project data loads', async ({ page }) => {
  await setupApi(page)
  let releaseProjects
  const pendingProjects = new Promise(resolve => { releaseProjects = resolve })
  await page.route('**/api/projects/browse?**', async route => { await pendingProjects; await route.fallback() })
  try {
    await page.goto('/portfolio', { waitUntil: 'domcontentloaded' })
    await expect(page.getByLabel('Loading projects')).toBeVisible()
    const footer = await page.locator('footer').boundingBox()
    expect(footer.y).toBeGreaterThanOrEqual(page.viewportSize().height)
    releaseProjects()
    await expect(page.getByRole('heading', { name: 'Alpha Analytics' }).first()).toBeVisible()
    await expect(page.getByLabel('Loading projects')).toHaveCount(0)
  } finally {
    releaseProjects()
  }
})

test('shared navigation and footer adapt to the active viewport', async ({ page }) => {
  await setupApi(page)
  await page.goto('/about')

  await expect(page.getByRole('link', { name: /Preston Ukandu home/i })).toBeVisible()
  await expect(page.getByRole('link', { name: /skip to content/i })).toHaveAttribute('href', '#main-content')
  await expect(page.locator('main footer')).toHaveCount(0)
  await expect(page.getByRole('contentinfo')).toBeVisible()
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Portfolio' })).toHaveAttribute('href', '/portfolio')

  if ((page.viewportSize()?.width || 0) >= 768) {
    const primaryNavigation = page.getByRole('navigation', { name: /primary navigation/i })
    await expect(primaryNavigation).toBeVisible()
    await expect(primaryNavigation.getByRole('link', { name: 'About' })).toHaveAttribute('aria-current', 'page')
    const portfolioLink = primaryNavigation.getByRole('link', { name: 'Portfolio' })
    await portfolioLink.click()
    await expect(page).toHaveURL(/\/portfolio$/)
    expect(await portfolioLink.evaluate((link) => window.getComputedStyle(link).outlineStyle)).toBe('none')
  } else {
    await page.getByRole('button', { name: /open navigation menu/i }).click()
    const drawer = page.getByRole('dialog')
    await expect(drawer).toBeVisible()
    await expect(drawer.getByRole('navigation', { name: /mobile navigation/i })).toBeVisible()
    await expect(drawer.getByRole('link', { name: 'About' })).toHaveAttribute('aria-current', 'page')
  }
})

test('about page headings keep readable spacing when text wraps', async ({ page }) => {
  await setupApi(page)
  await page.goto('/about')

  await expect(page.getByRole('heading', { name: /I make analytical work useful, explainable/i })).toBeVisible()

  const headingMetrics = await page.locator('main h1, main h2, main h3').evaluateAll((headings) =>
    headings.map((heading) => {
      const styles = window.getComputedStyle(heading)
      return {
        text: heading.textContent?.trim(),
        fontSize: Number.parseFloat(styles.fontSize),
        lineHeight: Number.parseFloat(styles.lineHeight),
        whiteSpace: styles.whiteSpace,
      }
    })
  )

  expect(headingMetrics.length).toBeGreaterThan(0)
  headingMetrics.forEach(({ text, fontSize, lineHeight, whiteSpace }) => {
    expect(lineHeight, `${text} needs enough line spacing`).toBeGreaterThanOrEqual(fontSize * 1.1)
    expect(whiteSpace, `${text} must wrap normally`).toBe('normal')
  })
})

test('admin login succeeds and invalid login fails', async ({ page }) => {
  await setupApi(page)

  await page.goto('/admin')
  await page.getByLabel('Username').fill('admin')
  await page.locator('input[name="password"]').fill('bad-password')
  await page.getByRole('button', { name: 'Login' }).click()
  await expect(page.getByText('Unable to sign in').first()).toBeVisible()

  await page.locator('input[name="password"]').fill('valid-password')
  await page.getByRole('button', { name: 'Login' }).click()
  await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible()
})

test('admin recovery requests remain non-enumerating and reset links accept a new password', async ({ page }) => {
  const api = await setupApi(page)
  await page.goto('/admin')

  await page.getByRole('link', { name: 'Forgot password?' }).click()
  await page.getByLabel('Recovery email').fill('owner@example.com')
  await page.getByRole('button', { name: 'Email password reset link' }).click()
  await expect(page.getByRole('status')).toContainText('If the account details match')

  await page.getByRole('button', { name: 'Username' }).click()
  await page.getByRole('button', { name: 'Email username reminder' }).click()
  expect(api.recoveryRequests).toEqual([
    { type: 'password', email: 'owner@example.com' },
    { type: 'username', email: 'owner@example.com' },
  ])

  await page.goto('/admin/reset-password?token=abcdefghijklmnopqrstuvwxyz1234567890')
  await page.getByLabel('New password', { exact: true }).fill('replacement-password')
  await page.getByLabel('Confirm new password').fill('replacement-password')
  await page.getByRole('button', { name: 'Reset password' }).click()
  await expect(page.getByRole('status')).toContainText('Password reset complete')
})

test('admin login completes the second-factor challenge before creating a session', async ({ page }) => {
  const api = await setupApi(page)
  api.requireMfaAtLogin = true
  await page.goto('/admin')
  await page.getByLabel('Username').fill('admin')
  await page.locator('input[name="password"]').fill('valid-password')
  await page.getByRole('button', { name: 'Login' }).click()

  await expect(page.getByLabel('Verification code')).toBeVisible()
  await expect(page.getByLabel('Username')).toHaveCount(0)
  await page.getByLabel('Verification code').fill('123456')
  await page.getByRole('button', { name: 'Verify and sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible()
})

test('admin security enrolls MFA and protects credential changes with step-up verification', async ({ page }) => {
  const api = await setupApi(page)
  await login(page)
  await page.getByRole('button', { name: 'Security' }).click()

  await page.getByLabel('Current password').fill('valid-password')
  await page.getByRole('button', { name: 'Start authenticator setup' }).click()
  await expect(page.getByText('JBSWY3DPEHPK3PXP')).toBeVisible()
  await page.getByLabel('6-digit verification code').fill('123456')
  await page.getByRole('button', { name: 'Verify and enable 2FA' }).click()
  await expect(page.getByRole('heading', { name: 'Save your recovery codes now' })).toBeVisible()
  await expect(page.getByText('AAAA-BBBB-CCCC-DDDD')).toBeVisible()

  await page.getByRole('button', { name: /saved them/i }).click()
  await login(page)
  api.account.mfaEnabled = true
  await page.getByRole('button', { name: 'Security' }).click()
  const credentialCard = page.getByRole('heading', { name: 'Change login credentials' }).locator('..')
  await credentialCard.getByLabel('New username').fill('portfolio-owner')
  await credentialCard.getByLabel('Current password').fill('valid-password')
  await credentialCard.getByLabel('Authenticator or recovery code').fill('123456')
  await credentialCard.getByRole('button', { name: 'Update credentials and sign out' }).click()
  expect(api.credentialChanges).toEqual([{
    currentPassword: 'valid-password',
    mfaCode: '123456',
    newUsername: 'portfolio-owner',
  }])
  await expect(page).toHaveURL(/\/admin$/)
})

test('project form rejects invalid data before submit', async ({ page }) => {
  const api = await setupApi(page)
  await login(page)

  await clickNewProject(page)
  await page.getByRole('button', { name: 'Create project' }).click()

  await expect(page.getByText('Project title is required.').last()).toBeVisible()
  await expect(page.getByText('External link is required.').last()).toBeVisible()
  expect(api.projectWrites).toHaveLength(0)
})

test('project editor warns before discarding unsaved changes', async ({ page }) => {
  await setupApi(page)
  await login(page)
  await clickNewProject(page)
  await page.getByLabel('Project Title').fill('Unsaved project')

  await page.getByRole('button', { name: 'Cancel' }).click()
  const discardDialog = page.getByRole('alertdialog')
  await expect(discardDialog.getByRole('heading', { name: 'Discard project changes?' })).toBeVisible()
  await discardDialog.getByRole('button', { name: 'Keep editing' }).click()
  await expect(discardDialog).toHaveCount(0)
  await expect(page.getByRole('heading', { name: /create a project/i })).toBeVisible()

  await page.getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click()
  await expect(page.getByRole('heading', { name: /create a project/i })).toHaveCount(0)
})

test('create project sends the backend write contract payload', async ({ page }) => {
  const api = await setupApi(page)
  await login(page)

  await clickNewProject(page)
  await fillProjectForm(page, 'Gamma Launch')
  await page.getByLabel('Select preview image').setInputFiles({
    name: 'project-preview.png',
    mimeType: 'image/png',
    buffer: Buffer.from('project preview'),
  })
  await expect(page.getByAltText('Current project preview')).toHaveAttribute('src', 'https://example.com/uploads/project-preview.png')
  const cardPreview = page.locator('details').filter({ hasText: 'Preview public card' })
  await cardPreview.locator('summary').click()
  await expect(cardPreview.getByRole('heading', { name: 'Gamma Launch' })).toBeVisible()
  await expect(cardPreview.getByText('Portfolio', { exact: true })).toBeVisible()
  await expect(cardPreview.getByText('Personal Branding', { exact: true })).toBeVisible()
  await expect(cardPreview.getByText('React', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Create project' }).click()

  const savedProjectTitles = page.locator('[aria-labelledby="admin-projects-heading"]').getByText('Gamma Launch', { exact: true })
  await expect.poll(() => savedProjectTitles.evaluateAll((items) => items.some((item) => {
    const style = window.getComputedStyle(item)
    return style.display !== 'none' && style.visibility !== 'hidden' && item.getBoundingClientRect().width > 0
  }))).toBe(true)
  expect(api.projectWrites[0]).toEqual({
    title: 'Gamma Launch',
    description: 'Gamma Launch description',
    category: 'Web Applications',
    categorySlug: 'web-applications',
    methods: ['Responsive Design', 'REST API Design'],
    tools: ['React', 'Node.js'],
    status: 'Completed',
    tags: ['Portfolio', 'Personal Branding'],
    metadata: '',
    externalLink: 'https://example.com/project',
    githubLink: 'https://github.com/example/project',
    liveDemoLink: 'https://demo.example.com/project',
    imageUrl: 'https://example.com/uploads/project-preview.png',
    imageAssetId: 'cartierkuti/project-preview',
    featured: false,
    visible: true,
  })
  expect(api.projectWrites[0]).not.toHaveProperty('date')
  expect(api.imageUploads).toBe(1)
})

test('edit project updates displayed data', async ({ page }) => {
  const api = await setupApi(page)
  await login(page)

  await page.getByRole('button', { name: 'Actions for Alpha Analytics' }).click()
  await page.getByRole('menuitem', { name: 'Edit' }).click()
  const toolsInput = page.getByLabel('Tools and technologies', { exact: true })
  const tagControl = toolsInput.locator('..')
  const tag = tagControl.locator('[data-part="item-preview"]').first()
  await expect(tag).toBeVisible()
  const { tagBox, removeBox } = await tag.evaluate((element) => {
    const text = element.querySelector('[data-part="item-text"]').getBoundingClientRect()
    const button = element.querySelector('button').getBoundingClientRect()
    return { tagBox: { x: text.x, y: text.y, height: text.height }, removeBox: { x: button.x, y: button.y, height: button.height } }
  })
  const controlBox = await tagControl.boundingBox()
  const fieldBox = await tagControl.locator('xpath=../../..').boundingBox()
  expect(Math.abs((tagBox.y + tagBox.height / 2) - (removeBox.y + removeBox.height / 2))).toBeLessThan(3)
  expect(removeBox.x).toBeGreaterThan(tagBox.x)
  expect(controlBox.width / fieldBox.width).toBeGreaterThan(0.9)
  await page.getByLabel('Project Title').fill('Alpha Analytics Updated')
  await page.getByRole('button', { name: 'Save changes' }).click()

  await expect(page.getByText('Alpha Analytics Updated', { exact: true }).filter({ visible: true })).toBeVisible()
  expect(api.projectWrites.at(-1).title).toBe('Alpha Analytics Updated')
})

test('dashboard KPI cards filter projects and open analytics', async ({ page }) => {
  const api = await setupApi(page)
  api.projects[0].status = 'In Progress'
  await login(page)
  const overviewHeading = page.getByRole('heading', { name: 'Portfolio workspace', level: 1 })
  await expect(overviewHeading).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Admin tools' })).toBeVisible()
  const headingFonts = await Promise.all(['Portfolio workspace', 'Projects', 'Recent activity'].map((name) => page.getByRole('heading', { name, exact: true }).evaluate((element) => getComputedStyle(element).fontFamily)))
  expect(new Set(headingFonts).size).toBe(1)
  const total = page.getByRole('button', { name: /Total Projects/ })
  const active = page.getByRole('button', { name: /Active Projects/ })
  const featured = page.getByRole('button', { name: /Featured Projects/ })
  const mostViewed = page.getByRole('button', { name: /Most Clicked/ })
  const projects = page.getByRole('region', { name: 'Projects', exact: true })
  const activity = page.getByRole('region', { name: 'Recent activity' })
  const toolbarFields = await Promise.all(['Search projects', 'Filter by status', 'Filter by category', 'Filter by visibility'].map((label) => projects.getByLabel(label).boundingBox()))
  expect(Math.max(...toolbarFields.map((box) => box.y)) - Math.min(...toolbarFields.map((box) => box.y))).toBeLessThan(2)
  const projectBox = await projects.boundingBox()
  const activityBox = await activity.boundingBox()
  if (page.viewportSize().width >= 1280) {
    expect(Math.abs(projectBox.y - activityBox.y)).toBeLessThan(2)
    expect(projectBox.width / activityBox.width).toBeGreaterThan(1.95)
    expect(projectBox.width / activityBox.width).toBeLessThan(2.05)
  } else {
    expect(activityBox.y).toBeGreaterThanOrEqual(projectBox.y + projectBox.height)
  }

  await expect(total).toHaveAttribute('aria-pressed', 'true')
  const labelBox = await total.getByText('Total Projects', { exact: true }).boundingBox()
  const valueBox = await total.getByText('2', { exact: true }).boundingBox()
  const cardBox = await total.boundingBox()
  expect(valueBox.y).toBeGreaterThanOrEqual(labelBox.y + labelBox.height)
  expect(cardBox.height).toBeLessThan(120)
  await expect(total.getByText('all projects', { exact: true })).toHaveCount(0)
  await active.focus()
  await page.keyboard.press('Enter')
  await expect(active).toHaveAttribute('aria-pressed', 'true')
  await expect(total).toHaveAttribute('aria-pressed', 'false')
  await expect(projects.getByText('1 of 2 projects')).toBeVisible()
  await featured.click()
  await expect(featured).toHaveAttribute('aria-pressed', 'true')
  await expect(active).toHaveAttribute('aria-pressed', 'false')
  await expect(projects.getByText('1 of 2 projects')).toBeVisible()
  await total.click()
  await expect(projects.getByText('2 of 2 projects')).toBeVisible()
  await mostViewed.click()
  await expect(page.getByRole('dialog', { name: 'Alpha Analytics' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Back to analytics' })).toHaveCount(0)
})

test('analytics explains outbound clicks and links to project details with retry', async ({ page }) => {
  const api = await setupApi(page)
  api.projects[1].visible = false
  api.projects[1].reviews = []
  await login(page)
  await expect(page.getByRole('region', { name: 'Recent activity' }).getByText('No activity yet.')).toBeVisible()
  await page.getByRole('button', { name: 'Analytics', exact: true }).click()
  const overview = page.getByRole('dialog', { name: 'Project analytics' })
  await expect(overview.getByText('Outbound clicks', { exact: true })).toBeVisible()
  await expect(overview.getByText('54', { exact: true })).toBeVisible()
  await expect(overview.getByText('27', { exact: true })).toBeVisible()
  await expect(overview.getByText('1 public, 1 hidden, 0 pending completion')).toBeVisible()
  await expect(overview.getByText(/do not count case-study opens or unique visitors/)).toBeVisible()
  api.activityFailures = 1
  await overview.getByRole('button', { name: /Beta Portfolio/ }).click()
  const details = page.getByRole('dialog', { name: 'Beta Portfolio' })
  await expect(details.getByText('No reviews yet')).toBeVisible()
  await expect(details.getByText('Hidden', { exact: true })).toBeVisible()
  await expect(details.getByRole('alert')).toContainText('Project activity could not be loaded')
  await details.getByRole('button', { name: 'Retry activity' }).click()
  await expect(details.getByText('No recent activity for this project.')).toBeVisible()
  await details.getByRole('button', { name: 'Back to analytics' }).click()
  await expect(overview.getByText('54', { exact: true })).toBeVisible()
  await overview.getByRole('button', { name: /Alpha Analytics/ }).click()
  await expect(page.getByRole('dialog', { name: 'Alpha Analytics' })).toBeVisible()
})

test('only completed visible projects appear publicly while incomplete work remains in admin', async ({ page }) => {
  const api = await setupApi(page)
  api.projects[0].status = 'In Progress'
  await page.goto('/portfolio')
  await expect(page.getByRole('heading', { name: 'Beta Portfolio' }).first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Alpha Analytics' })).toHaveCount(0)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Beta Portfolio' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Alpha Analytics' })).toHaveCount(0)
  await login(page)
  const projects = page.getByRole('region', { name: 'Projects', exact: true })
  await expect(projects.getByText('Alpha Analytics').filter({ visible: true })).toBeVisible()
  await expect(projects.getByText('Pending completion').filter({ visible: true })).toBeVisible()
  await projects.getByLabel('Filter by visibility').selectOption('pending')
  await expect(projects.getByText('1 of 2 projects')).toBeVisible()
})

test('admin hides and restores projects without deleting their saved content', async ({ page }) => {
  const api = await setupApi(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Alpha Analytics' })).toBeVisible()
  await login(page)
  const projects = page.getByRole('region', { name: 'Projects', exact: true })
  const actions = () => projects.getByRole('button', { name: 'Actions for Alpha Analytics', exact: true }).filter({ visible: true })
  const statuses = projects.locator('.chakra-status__root').filter({ visible: true })
  await expect(statuses.filter({ hasText: /^Completed$/ }).first()).toBeVisible()
  await expect(statuses.filter({ hasText: /^Featured$/ })).toBeVisible()
  await expect(statuses.filter({ hasText: /^Not featured$/ })).toBeVisible()
  await expect(statuses.filter({ hasText: 'Public' }).first()).toBeVisible()
  await actions().click()
  await page.getByRole('menuitem', { name: 'Hide from website' }).click()
  await expect.poll(() => api.projects[0].visible).toBe(false)
  await expect(statuses.filter({ hasText: 'Hidden' })).toBeVisible()
  expect(api.projects).toHaveLength(2)
  expect(api.projectWrites.at(-1)).toEqual({ visible: false })
  await projects.getByRole('combobox', { name: 'Filter by visibility' }).selectOption('hidden')
  await expect(projects.getByText('1 of 2 projects')).toBeVisible()
  await expect(projects.getByRole('button', { name: 'Actions for Beta Portfolio', exact: true })).toHaveCount(0)
  await expect(actions()).toBeEnabled()
  await page.getByRole('link', { name: 'Home', exact: true }).first().click()
  await expect(page.getByRole('heading', { name: 'Beta Portfolio' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Alpha Analytics' })).toHaveCount(0)
  await page.getByRole('link', { name: /explore all projects/i }).click()
  await expect(page.getByText('1 of 1 projects')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Alpha Analytics' })).toHaveCount(0)
  await page.goBack()
  await page.goBack()
  await expect(actions()).toBeVisible()
  await actions().click()
  await page.getByRole('menuitem', { name: 'Show on website' }).click()
  await expect.poll(() => api.projects[0].visible).toBe(true)
  expect(api.projects[0]).toMatchObject({ title: 'Alpha Analytics', featured: true, views: 42 })
  await expect(actions()).toBeEnabled()
  await page.getByRole('link', { name: 'Home', exact: true }).first().click()
  await expect(page.getByRole('heading', { name: 'Alpha Analytics' })).toBeVisible()
})

test('admin activity filters apply once from a later page and recover from load failures', async ({ page }) => {
  const api = await setupApi(page)
  api.activities = Array.from({ length: 16 }, (_, index) => ({ _id: `activity-${index}`, title: `Activity ${index + 1}`, type: index % 2 ? 'Updated' : 'Created', timestamp: '2026-01-15T12:00:00Z', detail: 'Changed: category, description, methods, tools, status, tags and visibility' }))
  api.activityFailures = 1
  await login(page)
  const activity = page.getByRole('region', { name: 'Recent activity' })
  await expect(activity.getByRole('alert')).toContainText('Activity could not be loaded.')
  await expect(activity.getByText('No activity yet.')).toHaveCount(0)
  await activity.getByRole('button', { name: 'Retry activity' }).click()
  await expect(activity.getByText('Activity 1', { exact: true })).toBeVisible()
  const activityTitle = await activity.getByText('Activity 1', { exact: true }).boundingBox()
  const activityDetail = await activity.getByText('Fields submitted: category, description, methods, tools, status, tags and visibility').first().boundingBox()
  expect(activityDetail.y).toBeGreaterThanOrEqual(activityTitle.y + activityTitle.height)
  await activity.getByRole('button', { name: 'Page 3', exact: true }).click()
  await expect(activity.getByText('Activity 11', { exact: true })).toBeVisible()
  const beforeEditing = api.activityRequests.length
  await activity.getByRole('button', { name: 'Filters', exact: true }).click()
  await activity.getByLabel('Filter activity type').selectOption('Updated')
  await activity.getByLabel('Activity start date').fill('2026-01-01')
  await activity.getByLabel('Activity end date').fill('2026-01-31')
  expect(api.activityRequests).toHaveLength(beforeEditing)
  await activity.getByRole('button', { name: 'Apply', exact: true }).click()
  await expect(activity.getByText('Activity 2', { exact: true })).toBeVisible()
  expect(api.activityRequests).toHaveLength(beforeEditing + 1)
  expect(api.activityRequests.at(-1)).toEqual({ page: '1', limit: '5', type: 'Updated', startDate: '2026-01-01', endDate: '2026-01-31' })
  await expect(activity.getByText('Type: Updated')).toBeVisible()
  await activity.getByRole('button', { name: 'Clear', exact: true }).click()
  await expect(activity.getByText('Activity 1', { exact: true })).toBeVisible()
  expect(api.activityRequests).toHaveLength(beforeEditing + 2)
  expect(api.activityRequests.at(-1)).toEqual({ page: '1', limit: '5' })
})

test('project reviews retry failed loads, reveal older feedback, and update card ratings after submission', async ({ page }) => {
  const api = await setupApi(page)
  api.projects[0].reviews = Array.from({ length: 21 }, (_, index) => ({ _id: `feedback-${index}`, stars: 4, comment: `Reader feedback ${index + 1}` }))
  api.reviewFailures = 1
  await page.goto('/portfolio')
  await expect(page.getByLabel('4.0 average rating').first()).toBeVisible()
  await page.getByRole('button', { name: 'View project' }).first().click()
  const dialog = page.getByRole('dialog', { name: 'Alpha Analytics' })
  await expect(dialog.getByRole('alert')).toContainText('Reviews could not be loaded')
  await expect(dialog.getByText(/No reviews yet/)).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Retry reviews' }).click()
  await expect(dialog.getByText('Showing 1-3 of 21 reviews')).toBeVisible()
  await dialog.getByRole('button', { name: 'Next reviews' }).click()
  await expect(dialog.getByText('Reader feedback 18', { exact: true })).toBeVisible()
  await expect(dialog.getByText('Showing 4-6 of 21 reviews')).toBeVisible()
  await expect(dialog.getByText('Reader feedback 21', { exact: true })).toHaveCount(0)
  const existingRating = dialog.getByRole('radiogroup', { name: '4 out of 5 stars' }).first()
  const rating = dialog.getByRole('radiogroup', { name: 'Choose a project rating' })
  const stars = rating.getByRole('radio')
  await expect(existingRating.locator('svg[data-fg]').first()).toBeVisible()
  await expect(stars).toHaveCount(5)
  const firstStar = await stars.nth(0).boundingBox()
  const lastStar = await stars.nth(4).boundingBox()
  expect(firstStar.width).toBeGreaterThan(10)
  expect(firstStar.width).toBeLessThan(50)
  expect(Math.abs(firstStar.y - lastStar.y)).toBeLessThan(2)
  expect(lastStar.x).toBeGreaterThan(firstStar.x)
  await stars.nth(4).click()
  await expect(stars.nth(4)).toHaveAttribute('aria-checked', 'true')
  await dialog.getByLabel('Review comment').fill('A useful and clearly explained project.')
  await dialog.getByRole('button', { name: 'Submit review' }).click()
  await expect(dialog.getByText('Showing 1-3 of 22 reviews')).toBeVisible()
  await expect(dialog.getByText('A useful and clearly explained project.', { exact: true })).toBeVisible()
  await dialog.getByRole('button', { name: 'Close case study' }).click()
  await expect(page.getByText('4.0 · 22 reviews').first()).toBeVisible()
})

test('About editor structures content, stages the PDF, previews, and saves as one workflow', async ({ page }) => {
  const api = await setupApi(page)
  await login(page)

  await page.getByRole('button', { name: 'Edit About' }).click()
  await expect(page).toHaveURL(/\/admin\/about$/)
  await expect(page.getByRole('heading', { name: 'Edit About page' })).toBeVisible()

  await page.getByLabel('Headline').fill('Decision intelligence and sports analytics practitioner')
  await page.getByLabel('Summary').fill('I frame complex analytical questions clearly.\n\nI turn the evidence into useful decisions.')
  await page.getByRole('button', { name: /Metrics.*Profile proof points/i }).click()
  await page.getByRole('button', { name: 'Add metric' }).click()
  await page.getByLabel('Metric label').fill('Focus')
  await page.getByLabel('Displayed value').fill('Sports analytics')
  await page.getByLabel('Supporting note').fill('Evidence for performance decisions')

  await page.getByRole('button', { name: /Certifications.*Professional credentials/i }).click()
  await page.getByRole('button', { name: 'Add certification' }).click()
  await page.getByLabel('Certification name').fill('Applied Analytics')
  await page.getByLabel('Issuer').fill('Example Institute')
  await page.getByLabel('Year').fill('2025')
  await page.getByLabel('Credential ID').fill('AA-2025-101')
  await page.getByLabel('Verification URL').fill('https://credentials.example.com/AA-2025-101')
  const credentialToggle = page.getByLabel('Show public link for Applied Analytics')
  const credentialControl = credentialToggle.locator('..').locator('[data-part="control"]')
  await expect(credentialToggle).toBeChecked()
  await credentialControl.click()
  await expect(credentialToggle).not.toBeChecked()
  await credentialControl.click()
  await expect(credentialToggle).toBeChecked()

  await page.getByRole('button', { name: /Résumé PDF.*Downloadable document/i }).click()
  await page.getByLabel('Choose résumé PDF').setInputFiles({
    name: 'Preston-Resume.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 test'),
  })
  expect(api.resumeFileUploads).toBe(0)
  await expect(page.getByText(/staged locally/i)).toBeVisible()

  await page.getByRole('button', { name: 'Preview public page' }).click()
  const preview = page.getByRole('dialog', { name: 'About page preview' })
  await expect(preview.getByText('Decision intelligence and sports analytics practitioner')).toBeVisible()
  await expect(preview.getByRole('group', { name: 'About summary preview' }).locator('p')).toHaveCount(2)
  await expect(preview.getByText('Credential ID: AA-2025-101')).toBeVisible()
  await expect(preview.getByRole('link', { name: 'View credential' })).toHaveAttribute('href', 'https://credentials.example.com/AA-2025-101')
  await preview.getByRole('button', { name: 'Mobile' }).click()
  await preview.getByRole('button', { name: /close/i }).click()

  await page.getByRole('button', { name: 'Save About page' }).first().click()
  await expect(page.getByText(/saved at/i)).toBeVisible()
  expect(api.resumeWrites.at(-1).headline).toBe('Decision intelligence and sports analytics practitioner')
  expect(api.resumeWrites.at(-1).summary).toBe('I frame complex analytical questions clearly.\n\nI turn the evidence into useful decisions.')
  expect(api.resumeWrites.at(-1).certifications).toEqual([{
    name: 'Applied Analytics',
    issuer: 'Example Institute',
    year: '2025',
    credentialId: 'AA-2025-101',
    credentialUrl: 'https://credentials.example.com/AA-2025-101',
    showCredentialLink: true,
  }])
  expect(api.resumeFileUploads).toBe(1)
})

test('About page copy remains editable through preview, publishing and reopening', async ({ page }) => {
  test.setTimeout(60_000)
  const api = await setupApi(page)
  await login(page)
  await page.getByRole('button', { name: 'Edit About' }).click()
  await page.getByRole('button', { name: /Page text.*Headings, approach, labels and search details/i }).click()
  await page.getByLabel('Main page heading', { exact: true }).fill('My research and learning journey')
  await page.getByLabel('Browser page title', { exact: true }).fill('My story | Preston')
  await page.getByLabel('Search description', { exact: true }).fill('Research, learning, and experience.')
  await page.getByLabel('Contact button text', { exact: true }).fill('Get in touch')
  await page.getByLabel('Approach 1 title', { exact: true }).fill('Ask useful questions')
  await page.getByRole('button', { name: 'Remove approach 3', exact: true }).click()
  await page.getByRole('button', { name: 'Preview public page' }).click()
  const preview = page.getByRole('dialog', { name: 'About page preview' })
  await expect(preview.getByRole('heading', { name: 'My research and learning journey', exact: true })).toBeVisible()
  await expect(preview.getByRole('heading', { name: 'Ask useful questions', exact: true })).toBeVisible()
  await expect(preview.getByRole('heading', { name: 'Make it useful', exact: true })).toHaveCount(0)
  await preview.getByRole('button', { name: /close/i }).click()
  await page.getByRole('button', { name: 'Save About page' }).first().click()
  await expect(page.getByText(/saved at/i)).toBeVisible()
  expect(api.resumeWrites.at(-1).pageContent.principles).toHaveLength(2)
  await page.goto('/about')
  await expect(page).toHaveTitle('My story | Preston')
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', 'Research, learning, and experience.')
  await expect(page.getByRole('heading', { name: 'My research and learning journey', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Get in touch', exact: true }).first()).toBeVisible()
  await login(page)
  await page.getByRole('button', { name: 'Edit About' }).click()
  await page.getByRole('button', { name: /Page text.*Headings, approach, labels and search details/i }).click()
  await expect(page.getByLabel('Main page heading', { exact: true })).toHaveValue('My research and learning journey')
})

test('About education and personal cards distinguish programs, levels, and learning interests', async ({ page }, testInfo) => {
  test.setTimeout(60_000)
  const api = await setupApi(page)
  await login(page)
  await page.getByRole('button', { name: 'Edit About' }).click()
  await page.getByRole('button', { name: /Education.*Schools and qualifications/i }).click()
  await page.getByRole('button', { name: 'Add education' }).click()
  await page.getByLabel('Institution', { exact: true }).fill('Example University')
  await page.getByLabel('Program name', { exact: true }).fill('Data Science')
  await page.getByLabel('Program level', { exact: true }).fill('Master’s degree')
  await page.getByLabel('Education status').fill('In progress')
  await page.getByLabel('Study start date').fill('2025-09')
  await expect(page.getByLabel('Study finish date', { exact: true })).toHaveCount(0)
  await page.getByLabel('Expected finish date (optional)', { exact: true }).fill('2027-06')
  await page.getByRole('button', { name: /Outside my work.*Languages, interests and learning/i }).click()
  await page.getByRole('button', { name: 'Add personal card' }).click()
  await page.getByLabel('Personal card title').fill('French')
  await page.getByLabel('Type of personal card').selectOption('Language')
  await page.getByLabel('Current status').fill('Currently learning')
  await page.getByLabel('Proficiency or experience level').fill('Beginner')
  await page.getByLabel('Personal note').fill('I practise conversation each week.')
  await page.getByRole('button', { name: 'Add personal card' }).click()
  await page.getByLabel('Personal card title').last().fill('Hiking')
  await page.getByRole('button', { name: 'Move Hiking up', exact: true }).click()
  await page.getByRole('button', { name: 'Add personal card' }).click()
  await page.getByLabel('Personal card title').last().fill('Private learning plan')
  await page.getByLabel('Show personal card Private learning plan').locator('..').locator('[data-part="control"]').click()
  await page.getByRole('button', { name: 'Preview public page' }).click()
  const preview = page.getByRole('dialog', { name: 'About page preview' })
  await expect(preview.getByRole('heading', { name: 'Data Science', exact: true })).toBeVisible()
  await expect(preview.getByText('Master’s degree', { exact: true })).toBeVisible()
  await expect(preview.getByText('Beginner', { exact: true })).toBeVisible()
  await expect(preview.getByText('Private learning plan', { exact: true })).toHaveCount(0)
  await preview.getByRole('button', { name: /close/i }).click()
  await page.getByRole('button', { name: 'Save About page' }).first().click()
  await expect(page.getByText(/saved at/i)).toBeVisible()
  expect(api.resumeWrites.at(-1).education[0]).toMatchObject({ program: 'Data Science', level: 'Master’s degree', status: 'In progress', startDate: '2025-09', finishDate: '', expectedFinishDate: '2027-06' })
  expect(api.resumeWrites.at(-1).personalItems.map(item => item.title)).toEqual(['Hiking', 'French', 'Private learning plan'])
  await page.goto('/about')
  await expect(page.getByRole('heading', { name: 'Data Science', exact: true })).toBeVisible()
  await expect(page.getByText('Sep 2025 – Expected Jun 2027', { exact: true })).toBeVisible()
  await expect(page.getByText('Master’s degree', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'French', exact: true })).toBeVisible()
  await expect(page.getByText('Currently learning', { exact: true })).toBeVisible()
  await expect(page.getByText('Private learning plan', { exact: true })).toHaveCount(0)
  await page.getByRole('heading', { name: 'Data Science', exact: true }).locator('..').screenshot({ path: testInfo.outputPath('education.png') })
  await page.locator('section[aria-labelledby="about-personal-heading"]').screenshot({ path: testInfo.outputPath('personal-cards.png') })
})

test('About experience gallery stages a photo, previews it, and publishes it with its story', async ({ page }) => {
  test.setTimeout(60_000)
  const api = await setupApi(page)
  await login(page)
  await page.getByRole('button', { name: 'Edit About' }).click()
  await page.getByRole('button', { name: /Experience gallery.*Photos and personal stories/i }).click()
  await page.getByRole('button', { name: 'Add gallery entry' }).click()
  await page.getByLabel('Gallery title', { exact: true }).fill('Analytics conference')
  await page.getByLabel('Upload gallery photo').setInputFiles({ name: 'conference.png', mimeType: 'image/png', buffer: Buffer.from('89504e470d0a1a0a00000000', 'hex') })
  await expect(page.getByAltText('Analytics conference')).toBeVisible()
  expect(api.galleryUploads).toBe(1)
  expect(api.resume.gallery || []).toHaveLength(0)
  await page.getByLabel('Photo description for accessibility').fill('Participants sharing ideas at a conference')
  await page.getByLabel('Caption or story').fill('Sharing analytical ideas.\n\nA memorable day of learning.')
  await page.getByLabel('Gallery date or period').fill('June 2026')
  await page.getByLabel('Gallery location', { exact: true }).fill('Toronto')
  await page.getByLabel('Feature this photo').locator('..').locator('[data-part="control"]').click()
  await page.getByRole('button', { name: 'Preview public page' }).click()
  const preview = page.getByRole('dialog', { name: 'About page preview' })
  await expect(preview.getByRole('heading', { name: 'Experiences in pictures' })).toBeVisible()
  await expect(preview.getByRole('button', { name: 'Open photo: Analytics conference' })).toBeVisible()
  await preview.getByRole('button', { name: /close/i }).click()
  await page.getByRole('button', { name: 'Save About page' }).first().click()
  await expect(page.getByText(/saved at/i)).toBeVisible()
  expect(api.resumeWrites.at(-1).gallery[0]).toMatchObject({ title: 'Analytics conference', date: 'June 2026', location: 'Toronto', featured: true, visible: true })
  await page.goto('/about')
  await page.getByRole('button', { name: 'Open photo: Analytics conference' }).click()
  const photo = page.getByRole('dialog', { name: 'Analytics conference' })
  await expect(photo).toBeVisible()
  await expect(photo.getByAltText('Participants sharing ideas at a conference')).toBeVisible()
  await expect(photo.getByText('A memorable day of learning.', { exact: true })).toBeVisible()
  await photo.getByRole('button', { name: 'Close photo' }).click()
})

test('About gallery prioritizes featured photos and reveals the rest on demand', async ({ page }, testInfo) => {
  const api = await setupApi(page)
  api.resume.gallery = Array.from({ length: 8 }, (_, index) => ({ title: `Experience ${index + 1}`, imageUrl: 'https://example.com/photo.jpg', featured: index === 7, visible: true }))
  api.resume.gallery.push({ title: 'Private photo', imageUrl: 'https://example.com/private.jpg', visible: false })
  await page.goto('/about')
  const photos = page.getByRole('button', { name: /^Open photo:/ })
  await expect(photos).toHaveCount(6)
  await page.locator('section[aria-labelledby="about-gallery-heading"]').screenshot({ path: testInfo.outputPath('gallery.png'), style: 'header { visibility: hidden !important; }' })
  await expect(photos.first()).toHaveAttribute('aria-label', 'Open photo: Experience 8')
  await page.getByRole('button', { name: 'View more photos (2)' }).click()
  await expect(photos).toHaveCount(8)
  await expect(page.getByText('Private photo', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Show fewer photos' }).click()
  await expect(photos).toHaveCount(6)
})

test('About gallery discards unpublished uploads without changing the saved page', async ({ page }) => {
  const api = await setupApi(page)
  await login(page)
  await page.getByRole('button', { name: 'Edit About' }).click()
  await page.getByRole('button', { name: /Experience gallery.*Photos and personal stories/i }).click()
  await page.getByRole('button', { name: 'Add gallery entry' }).click()
  await page.getByLabel('Gallery title', { exact: true }).fill('Unsaved photo')
  await page.getByLabel('Upload gallery photo').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from('89504e470d0a1a0a00000000', 'hex') })
  await expect(page.getByAltText('Unsaved photo')).toBeVisible()
  await page.getByRole('button', { name: 'Remove', exact: true }).click()
  await page.getByRole('button', { name: 'Back to dashboard' }).click()
  const discard = page.getByRole('alertdialog')
  await discard.getByRole('button', { name: 'Discard changes' }).click()
  await expect(page).toHaveURL(/\/admin$/)
  await expect.poll(() => api.galleryDeletes.length).toBe(1)
  expect(api.resume.gallery || []).toHaveLength(0)
  expect(api.resumeWrites).toHaveLength(0)
})

test('About highlights remain separate tags through editing, saving, and reopening', async ({ page }) => {
  const api = await setupApi(page)
  api.resume.highlights = ['Existing outcome\\nEarlier outcome']
  api.resume.experience = [{ role: 'Analyst', company: 'Example', bullets: ['Initial outcome'] }]
  api.resume.education = [{ school: 'Example University', degree: 'Statistics', bullets: ['Initial course'] }]
  await login(page)
  await page.getByRole('button', { name: 'Edit About' }).click()
  await expect(page.getByRole('button', { name: 'Remove Existing outcome', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove Earlier outcome', exact: true })).toBeVisible()

  const highlights = page.getByLabel('Add a capability or outcome…')
  await highlights.fill('Dashboards, reporting')
  await highlights.press('Enter')
  await highlights.fill('Forecasting')
  await highlights.press('Enter')
  await expect(page.getByRole('button', { name: 'Remove Dashboards, reporting', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove Forecasting', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Remove Earlier outcome', exact: true }).click()

  await page.getByRole('button', { name: /Experience.*Roles and outcomes/i }).click()
  const experience = page.getByLabel('Add an outcome or responsibility…')
  for (const item of ['Built pipelines', 'Automated reporting']) {
    await experience.fill(item)
    await experience.press('Enter')
    await expect(page.getByRole('button', { name: `Remove ${item}`, exact: true })).toBeVisible()
  }
  await page.getByRole('button', { name: /Education.*Schools and qualifications/i }).click()
  const education = page.getByLabel('Add a relevant course or achievement…')
  for (const item of ['Statistics', 'Machine learning']) {
    await education.fill(item)
    await education.press('Enter')
    await expect(page.getByRole('button', { name: `Remove ${item}`, exact: true })).toBeVisible()
  }
  await page.getByRole('button', { name: 'Save About page' }).first().click()
  await expect(page.getByText(/saved at/i)).toBeVisible()
  expect(api.resumeWrites.at(-1)).toMatchObject({
    highlights: ['Existing outcome', 'Dashboards, reporting', 'Forecasting'],
    experience: [{ bullets: ['Initial outcome', 'Built pipelines', 'Automated reporting'] }],
    education: [{ bullets: ['Initial course', 'Statistics', 'Machine learning'] }],
  })
  await page.goto('/about')
  await expect(page.getByText('Dashboards, reporting', { exact: true })).toBeVisible()
  await expect(page.getByText('Forecasting', { exact: true })).toBeVisible()
  await login(page)
  await page.getByRole('button', { name: 'Edit About' }).click()
  await expect(page.getByRole('button', { name: 'Remove Dashboards, reporting', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove Forecasting', exact: true })).toBeVisible()
})

test('About editor retains text and staged PDF after a failed save and can retry', async ({ page }) => {
  const api = await setupApi(page)
  const originalHeadline = api.resume.headline
  api.failResumeUpload = true
  await login(page)
  await page.getByRole('button', { name: 'Edit About' }).click()
  await page.getByLabel('Headline').fill('Publish text and PDF together')
  await page.getByRole('button', { name: /Résumé PDF.*Downloadable document/i }).click()
  await page.getByLabel('Choose résumé PDF').setInputFiles({
    name: 'Retry-Resume.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 test'),
  })
  await page.getByRole('button', { name: 'Save About page' }).first().click()
  await expect(page.getByText('About page could not be saved')).toBeVisible()
  expect(api.resume.headline).toBe(originalHeadline)
  expect(api.resumeWrites).toHaveLength(0)
  await expect(page.getByText(/staged locally/i)).toBeVisible()
  await expect(page.getByText('Retry-Resume.pdf', { exact: true })).toBeVisible()

  api.failResumeUpload = false
  await page.getByRole('button', { name: 'Save About page' }).first().click()
  await expect(page.getByText(/saved at/i)).toBeVisible()
  expect(api.resume.headline).toBe('Publish text and PDF together')
  expect(api.resume.resumeFileName).toBe('Retry-Resume.pdf')
  expect(api.resumeWrites).toHaveLength(1)
  await expect(page.getByText(/staged locally/i)).toHaveCount(0)
})

test('About editor rejects PDFs above the API size limit before staging', async ({ page }) => {
  const api = await setupApi(page)
  await login(page)
  await page.getByRole('button', { name: 'Edit About' }).click()
  await page.getByRole('button', { name: /Résumé PDF.*Downloadable document/i }).click()
  await page.getByLabel('Choose résumé PDF').setInputFiles({
    name: 'Too-Large.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
  })
  await expect(page.getByText('Choose a PDF no larger than 5 MB.')).toBeVisible()
  await expect(page.getByText(/staged locally/i)).toHaveCount(0)
  expect(api.resumeFileUploads).toBe(0)
})

test('About editor keeps the sticky section navigation beside the form while scrolling', async ({ page }) => {
  await setupApi(page)
  await login(page)
  await page.getByRole('button', { name: 'Edit About' }).click()

  const navigation = page.getByRole('navigation', { name: 'About editor sections' })
  const content = page.locator('[data-about-editor-content]')
  await expect(navigation).toBeVisible()
  await expect(content).toBeVisible()
  expect(await navigation.getByRole('button').evaluateAll(buttons => buttons.every(button => button.scrollWidth <= button.clientWidth + 1))).toBe(true)

  const summaryLabel = page.getByText('Summary', { exact: true })
  const summaryCount = page.getByText(/^\d+\/800$/)
  const summaryField = page.getByLabel('Summary')
  const [labelBox, countBox, fieldBox] = await Promise.all([
    summaryLabel.boundingBox(),
    summaryCount.boundingBox(),
    summaryField.boundingBox(),
  ])
  expect(labelBox).not.toBeNull()
  expect(countBox).not.toBeNull()
  expect(fieldBox).not.toBeNull()
  expect(countBox.x).toBeGreaterThan(labelBox.x + labelBox.width)
  expect(Math.abs((countBox.x + countBox.width) - (fieldBox.x + fieldBox.width))).toBeLessThanOrEqual(2)

  if ((page.viewportSize()?.width || 0) >= 992) {
    const expectSideBySide = async () => {
      const navigationBox = await navigation.boundingBox()
      const contentBox = await content.boundingBox()
      expect(navigationBox).not.toBeNull()
      expect(contentBox).not.toBeNull()
      expect(navigationBox.x + navigationBox.width).toBeLessThan(contentBox.x)
    }

    await expectSideBySide()
    await page.evaluate(() => window.scrollTo(0, 500))
    await expectSideBySide()
  }
})

test('About editor protects unsaved changes with the themed discard flow', async ({ page }) => {
  await setupApi(page)
  await login(page)
  await page.getByRole('button', { name: 'Edit About' }).click()
  await page.getByLabel('Headline').fill('Unsaved About headline')

  await page.getByRole('button', { name: 'Back to dashboard' }).click()
  const discardDialog = page.getByRole('alertdialog')
  await expect(discardDialog.getByRole('heading', { name: 'Discard About page changes?' })).toBeVisible()
  await discardDialog.getByRole('button', { name: 'Keep editing' }).click()
  await expect(page).toHaveURL(/\/admin\/about$/)

  await page.getByRole('button', { name: 'Back to dashboard' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click()
  await expect(page).toHaveURL(/\/admin$/)
})

test('delete project removes it from the admin list', async ({ page }) => {
  await setupApi(page)
  await login(page)

  await page.getByRole('button', { name: 'Actions for Beta Portfolio' }).click()
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  await page.getByRole('button', { name: 'Delete' }).last().click()

  await expect(page.getByText('Beta Portfolio')).toHaveCount(0)
})

test('admin project search and status filters narrow the management view', async ({ page }) => {
  const api = await setupApi(page)
  api.projects[0].status = 'In Progress'
  await login(page)
  const projectsSection = page.locator('[aria-labelledby="admin-projects-heading"]')

  await page.getByLabel('Search projects').fill('Beta')
  await expect(projectsSection.getByText('Beta Portfolio').filter({ visible: true })).toBeVisible()
  await expect(projectsSection.getByText('Alpha Analytics')).toHaveCount(0)

  await page.getByLabel('Search projects').fill('')
  await page.getByLabel('Filter by status').selectOption('In Progress')
  await expect(projectsSection.getByText('Alpha Analytics').filter({ visible: true })).toBeVisible()
  await expect(projectsSection.getByText('Beta Portfolio')).toHaveCount(0)
})

test('portfolio shows only populated categories and filters canonical aliases', async ({ page }) => {
  await setupApi(page)
  await page.goto('/portfolio')

  await expect(page.getByRole('tab', { name: 'Sports Analytics' })).toHaveCount(0)
  await expect(page.getByRole('tab', { name: 'Data Systems & Pipelines' })).toHaveCount(0)
  await page.getByRole('tab', { name: 'Machine Learning & Forecasting' }).click({ force: true })
  await expect(page.getByText('Alpha Analytics').first()).toBeVisible()
  await expect(page.getByText('Beta Portfolio')).toHaveCount(0)
})

test('portfolio can sort projects by their review ratings', async ({ page }) => {
  const api = await setupApi(page)
  api.projects[0].reviews = [{ stars: 2 }]
  api.projects[1].reviews = [{ stars: 5 }]
  await page.goto('/portfolio')
  await page.getByRole('combobox', { name: 'Sort projects' }).click()
  await page.getByRole('option', { name: 'Highest rated' }).click()
  const archive = page.getByRole('region', { name: 'Explore the full body of work.' })
  await expect(archive.locator('article').first().getByRole('heading', { name: 'Beta Portfolio' })).toBeVisible()
})

test('portfolio cards open a structured case-study view', async ({ page }) => {
  const api = await setupApi(page)
  api.projects[0].tools = ['React', 'Python', 'SQL', 'Node.js', 'Docker']
  await page.goto('/portfolio')

  const firstCard = page.getByRole('article').first()
  await expect(firstCard.getByText('Analytics dashboard for portfolio data.')).toBeVisible()
  await expect(firstCard.getByText('React')).toBeVisible()
  const rating = firstCard.getByLabel('5.0 average rating')
  const starAlignment = await rating.evaluate((element) => {
    const star = element.querySelector('svg').getBoundingClientRect()
    const text = element.querySelector('p').getBoundingClientRect()
    return Math.abs((star.y + star.height / 2) - (text.y + text.height / 2))
  })
  expect(starAlignment).toBeLessThan(2)
  const ratingBox = await rating.boundingBox()
  const actionBox = await firstCard.getByRole('button', { name: 'View project' }).boundingBox()
  expect(Math.abs((ratingBox.y + ratingBox.height / 2) - (actionBox.y + actionBox.height / 2))).toBeLessThan(2)
  await expect(firstCard.getByLabel('1 more technologies')).toBeVisible()
  await expect(firstCard.getByText(/outbound clicks/i)).toHaveCount(0)
  await expect(firstCard.getByRole('button', { name: /favourites/i })).toHaveCount(0)
  await firstCard.getByRole('button', { name: /view project/i }).click()

  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: 'Alpha Analytics' })).toBeVisible()
  await expect(dialog.getByRole('heading', { name: /the question, method, and delivery/i })).toBeVisible()
  await expect(dialog.getByText('Project overview')).toBeVisible()
  await expect(dialog.getByText('Approach and delivery')).toBeVisible()
  await expect(dialog.getByRole('button', { name: /save project|favourite/i })).toHaveCount(0)
})

test('mobile project card actions are visible without hover', async ({ page }) => {
  await setupApi(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/portfolio')

  await expect(page.getByRole('button', { name: /view project/i }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: /live project/i })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /source/i })).toHaveCount(0)
  await page.getByRole('button', { name: /view project/i }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('button', { name: /live project/i })).toBeVisible()
  await expect(dialog.getByRole('button', { name: /source code/i })).toBeVisible()
})

test('shared theme tokens drive contact controls in light and dark modes', async ({ page }) => {
  await setupApi(page)
  await page.goto('/contact')

  const pageHeading = page.getByRole('heading', { name: /make the next decision clearer/i })
  const submitButton = page.getByRole('button', { name: /send message/i })
  await expect(pageHeading).toBeVisible()
  await expect(submitButton).toBeVisible()
  await page.getByLabel(/^Name/).fill('Taylor')
  await page.getByLabel(/^Email/).fill('taylor@example.com')
  await page.getByRole('combobox', { name: 'Subject' }).selectOption('Collaboration')
  await page.getByLabel(/^Message/).fill('I would like to discuss a project.')
  expect(await page.locator('form').evaluate(form => Object.fromEntries(new FormData(form)))).toMatchObject({ subject: 'Collaboration', user_name: 'Taylor', user_email: 'taylor@example.com', message: 'I would like to discuss a project.' })

  const lightTheme = await page.evaluate(() => ({
    bodyFont: getComputedStyle(document.body).fontFamily,
    headingFont: getComputedStyle(document.querySelector('h1')).fontFamily,
    canvas: getComputedStyle(document.body).backgroundColor,
    button: getComputedStyle(document.querySelector('button[type="submit"]')).backgroundColor,
    hasHorizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
  }))
  expect(lightTheme.bodyFont).toContain('Source Sans 3')
  expect(lightTheme.headingFont).toContain('Playfair Display')
  expect(lightTheme.canvas).toBe('rgb(246, 244, 241)')
  expect(lightTheme.button).toBe('rgb(15, 118, 110)')
  expect(lightTheme.hasHorizontalOverflow).toBe(false)

  await page.getByRole('button', { name: /toggle light or dark mode/i }).first().click()
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(20, 20, 20)')
  await expect.poll(() => submitButton.evaluate((button) => getComputedStyle(button).backgroundColor)).toBe('rgb(94, 234, 212)')
})

test('not-found state uses the shared responsive surface', async ({ page }) => {
  await setupApi(page)
  await page.goto('/missing-page')

  await expect(page.getByRole('heading', { name: /this page has left the dataset/i })).toBeVisible()
  await expect(page.getByRole('link', { name: /return home/i })).toHaveAttribute('href', '/')
  await expect(page.getByRole('link', { name: /view portfolio/i })).toHaveAttribute('href', '/portfolio')
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false)
})
