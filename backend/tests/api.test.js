import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoMemoryServer } from 'mongodb-memory-server'
import app, { apiLimiter } from '../src/app.js'
import Project from '../src/models/project.model.js'
import Activity from '../src/models/activity.model.js'
import ArchivedProject from '../src/models/archive.model.js'
import Category from '../src/models/category.model.js'
import AdminUser from '../src/models/admin-user.model.js'
import CredentialResetToken from '../src/models/credential-reset-token.model.js'
import Resume from '../src/models/resume.model.js'
import { archiveAndDeleteProject, updateProject } from '../src/services/project.service.js'
import { generateTotpCode } from '../src/services/totp.service.js'
import { migrateProjectClassifications } from '../src/services/project-classification.service.js'
import { ensureDefaultCategories } from '../src/services/category.service.js'

let mongo
let token

const uploadStreamMock = vi.hoisted(() => vi.fn())
const destroyImageMock = vi.hoisted(() => vi.fn())
const securityEmailMock = vi.hoisted(() => vi.fn().mockResolvedValue(true))

vi.mock('../src/config/cloudinary.js', () => ({
  default: {
    uploader: {
      upload_stream: uploadStreamMock,
      destroy: destroyImageMock,
    },
  },
}))

vi.mock('../src/services/security-email.service.js', () => ({
  sendSecurityEmail: securityEmailMock,
}))

const validProject = {
  category: 'Web Applications',
  title: 'Portfolio API',
  description: 'A hardened portfolio project API.',
  methods: ['REST API Design', 'Automated Testing'],
  tools: ['JavaScript', 'Node.js'],
  status: 'Completed',
  tags: ['Portfolio', 'Content Management'],
  metadata: 'Production hardening sample',
  externalLink: 'https://example.com/project',
  githubLink: 'https://github.com/example/project',
  liveDemoLink: 'https://demo.example.com',
  imageUrl: 'https://example.com/image.png',
  featured: true,
}

beforeAll(async () => {
  process.env.NODE_ENV = 'test'
  process.env.ADMIN_USERNAME = 'admin'
  process.env.ADMIN_PASSWORD_HASH = bcrypt.hashSync('correct-password', 10)
  process.env.ADMIN_RECOVERY_EMAIL = 'owner@example.com'
  process.env.JWT_SECRET = 'test-jwt-secret'
  process.env.ADMIN_TOKEN_TTL = '30m'
  process.env.CLIENT_URL = 'https://portfolio.example.com'
  process.env.CLOUDINARY_CLOUD_NAME = 'test-cloud'
  process.env.CLOUDINARY_API_KEY = 'test-key'
  process.env.CLOUDINARY_API_SECRET = 'test-secret'

  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 30_000 } })
  await mongoose.connect(mongo.getUri())
}, 60_000)

beforeEach(async () => {
  // Each test has its own database and client budget, independent of suite size.
  apiLimiter.resetKey('::ffff:127.0.0.1')
  apiLimiter.resetKey('127.0.0.1')
  apiLimiter.resetKey('::1')
  securityEmailMock.mockClear()
  uploadStreamMock.mockReset()
  destroyImageMock.mockReset()
  destroyImageMock.mockResolvedValue({ result: 'ok' })
  uploadStreamMock.mockImplementation((_options, callback) => ({
    end: () => callback(null, {
      secure_url: 'https://res.cloudinary.com/test/raw/upload/cartierkuti/resume/resume.pdf',
    }),
  }))

  await mongoose.connection.db.dropDatabase()
  await ensureDefaultCategories()
  const login = await request(app)
    .post('/api/admin/login')
    .send({ username: 'admin', password: 'correct-password' })
  token = login.body.token
})

afterAll(async () => {
  await mongoose.connection.close()
  await mongo?.stop()
})

const enableMfa = async (authToken = token, password = 'correct-password') => {
  const setup = await request(app)
    .post('/api/admin/account/mfa/setup')
    .set('Authorization', `Bearer ${authToken}`)
    .send({ currentPassword: password })
    .expect(200)
  const confirmed = await request(app)
    .post('/api/admin/account/mfa/confirm')
    .set('Authorization', `Bearer ${authToken}`)
    .send({ code: generateTotpCode(setup.body.secret) })
    .expect(200)
  return { secret: setup.body.secret, recoveryCodes: confirmed.body.recoveryCodes }
}

const loginWithMfa = async ({ username = 'admin', password = 'correct-password', code }) => {
  const login = await request(app)
    .post('/api/admin/login')
    .send({ username, password })
    .expect(200)
  expect(login.body.mfaRequired).toBe(true)
  const verified = await request(app)
    .post('/api/admin/login/mfa')
    .send({ challengeToken: login.body.challengeToken, code })
    .expect(200)
  return verified.body.token
}

describe('admin auth', () => {
  it('logs in with valid credentials and verifies the token', async () => {
    const login = await request(app)
      .post('/api/admin/login')
      .send({ username: 'admin', password: 'correct-password' })
      .expect(200)

    expect(login.body.token).toBeTruthy()
    expect(login.body.user).toEqual({ username: 'admin', role: 'admin' })

    await request(app)
      .get('/api/admin/verify')
      .set('Authorization', `Bearer ${login.body.token}`)
      .expect(200)
  })

  it('rejects invalid credentials and missing bearer tokens', async () => {
    await request(app)
      .post('/api/admin/login')
      .send({ username: 'admin', password: 'wrong' })
      .expect(401)

    const missingToken = await request(app).post('/api/projects').send(validProject).expect(401)
    expect(missingToken.body).toEqual({ message: 'Missing bearer token' })
  })

  it('changes credentials only after current-password verification and invalidates existing sessions', async () => {
    const { secret } = await enableMfa()
    token = await loginWithMfa({ code: generateTotpCode(secret) })

    await request(app)
      .post('/api/admin/account/credentials')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'wrong-password', newUsername: 'portfolio-owner' })
      .expect(401)

    await request(app)
      .post('/api/admin/account/credentials')
      .set('Authorization', `Bearer ${token}`)
      .send({
        currentPassword: 'correct-password',
        newUsername: 'portfolio-owner',
        newPassword: 'a-new-secure-password',
        confirmPassword: 'a-new-secure-password',
        mfaCode: generateTotpCode(secret),
      })
      .expect(200)

    await request(app)
      .get('/api/admin/verify')
      .set('Authorization', `Bearer ${token}`)
      .expect(401)

    await request(app)
      .post('/api/admin/login')
      .send({ username: 'admin', password: 'correct-password' })
      .expect(401)

    const newToken = await loginWithMfa({
      username: 'portfolio-owner',
      password: 'a-new-secure-password',
      code: generateTotpCode(secret),
    })
    expect(newToken).toBeTruthy()
    expect(securityEmailMock).toHaveBeenCalledWith(expect.objectContaining({
      to: 'owner@example.com',
      subject: expect.stringContaining('credentials changed'),
    }))
  }, 15_000)

  it('enrolls TOTP, requires it at login, and consumes recovery codes once', async () => {
    const { secret, recoveryCodes } = await enableMfa()
    expect(recoveryCodes).toHaveLength(8)

    await request(app)
      .get('/api/admin/verify')
      .set('Authorization', `Bearer ${token}`)
      .expect(401)

    const firstToken = await loginWithMfa({ code: generateTotpCode(secret) })
    expect(firstToken).toBeTruthy()

    const recoveryLogin = await request(app)
      .post('/api/admin/login')
      .send({ username: 'admin', password: 'correct-password' })
      .expect(200)
    await request(app)
      .post('/api/admin/login/mfa')
      .send({ challengeToken: recoveryLogin.body.challengeToken, code: recoveryCodes[0] })
      .expect(200)
    await request(app)
      .post('/api/admin/login/mfa')
      .send({ challengeToken: recoveryLogin.body.challengeToken, code: recoveryCodes[0] })
      .expect(401)

    await request(app)
      .delete('/api/admin/account/mfa')
      .set('Authorization', `Bearer ${firstToken}`)
      .send({ currentPassword: 'correct-password', code: generateTotpCode(secret) })
      .expect(200)
    await request(app)
      .get('/api/admin/verify')
      .set('Authorization', `Bearer ${firstToken}`)
      .expect(401)
    const loginWithoutMfa = await request(app)
      .post('/api/admin/login')
      .send({ username: 'admin', password: 'correct-password' })
      .expect(200)
    expect(loginWithoutMfa.body.token).toBeTruthy()
  })

  it('resets a forgotten password with a hashed, expiring, single-use token', async () => {
    const generic = await request(app)
      .post('/api/admin/recovery/password/request')
      .send({ email: 'owner@example.com' })
      .expect(202)

    expect(generic.body.message).not.toContain('owner@example.com')
    const resetEmail = securityEmailMock.mock.calls.find(([message]) => message.subject.includes('Reset your'))?.[0]
    const resetUrl = new URL(resetEmail.text.match(/https:\/\/\S+/)[0])
    const resetToken = resetUrl.searchParams.get('token')
    expect(resetToken).toBeTruthy()

    const storedToken = await CredentialResetToken.findOne().select('+tokenHash').lean()
    expect(storedToken.tokenHash).not.toBe(resetToken)

    await request(app)
      .post('/api/admin/recovery/password/reset')
      .send({
        token: resetToken,
        password: 'replacement-password',
        confirmPassword: 'replacement-password',
      })
      .expect(200)

    await request(app)
      .post('/api/admin/recovery/password/reset')
      .send({
        token: resetToken,
        password: 'another-replacement',
        confirmPassword: 'another-replacement',
      })
      .expect(400)

    await request(app)
      .get('/api/admin/verify')
      .set('Authorization', `Bearer ${token}`)
      .expect(401)

    await request(app)
      .post('/api/admin/login')
      .send({ username: 'admin', password: 'replacement-password' })
      .expect(200)
  })

  it('returns indistinguishable recovery responses and sends username reminders only out of band', async () => {
    const known = await request(app)
      .post('/api/admin/recovery/username')
      .send({ email: 'owner@example.com' })
      .expect(202)
    const unknown = await request(app)
      .post('/api/admin/recovery/username')
      .send({ email: 'unknown@example.com' })
      .expect(202)

    expect(known.body).toEqual(unknown.body)
    expect(securityEmailMock).toHaveBeenCalledTimes(1)
    expect(securityEmailMock.mock.calls[0][0].text).toContain('admin')
  })

  it('rejects expired password reset tokens', async () => {
    await request(app)
      .post('/api/admin/recovery/password/request')
      .send({ email: 'owner@example.com' })
      .expect(202)
    const resetEmail = securityEmailMock.mock.calls.find(([message]) => message.subject.includes('Reset your'))?.[0]
    const resetToken = new URL(resetEmail.text.match(/https:\/\/\S+/)[0]).searchParams.get('token')
    await CredentialResetToken.updateOne({}, { $set: { expiresAt: new Date(Date.now() - 1000) } })

    await request(app)
      .post('/api/admin/recovery/password/reset')
      .send({ token: resetToken, password: 'replacement-password', confirmPassword: 'replacement-password' })
      .expect(400)
  })

  it('bootstraps credentials once and then uses the database as the source of truth', async () => {
    const admin = await AdminUser.findOne({ key: 'primary' }).select('+passwordHash')
    const originalHash = admin.passwordHash
    process.env.ADMIN_PASSWORD_HASH = bcrypt.hashSync('environment-changed', 10)

    await request(app)
      .post('/api/admin/login')
      .send({ username: 'admin', password: 'environment-changed' })
      .expect(401)

    const unchanged = await AdminUser.findOne({ key: 'primary' }).select('+passwordHash')
    expect(unchanged.passwordHash).toBe(originalHash)
    process.env.ADMIN_PASSWORD_HASH = bcrypt.hashSync('correct-password', 10)
  })
})

describe('project API', () => {
  it('lists categories without writing to the database', async () => {
    const upsert = vi.spyOn(Category, 'updateOne')
    try {
      const categories = await request(app).get('/api/categories').expect(200)
      expect(categories.body).toHaveLength(5)
      expect(upsert).not.toHaveBeenCalled()
    } finally {
      upsert.mockRestore()
    }
  })

  it('lets admins manage categories while protecting categories used by projects', async () => {
    const publicCategories = await request(app).get('/api/categories').expect(200)
    expect(publicCategories.body).toHaveLength(5)

    await request(app).post('/api/categories').send({ name: 'Decision Science' }).expect(401)
    const createdCategory = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Decision Science', aliases: ['Decision Analytics'], order: 25 })
      .expect(201)
    expect(createdCategory.body).toMatchObject({ name: 'Decision Science', slug: 'decision-science' })

    const project = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validProject, category: 'Decision Science', categorySlug: 'decision-science' })
      .expect(201)
    expect(project.body).toMatchObject({ category: 'Decision Science', categorySlug: 'decision-science' })

    await request(app)
      .put(`/api/categories/${createdCategory.body._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Decision Intelligence' })
      .expect(200)
    expect(await Project.findById(project.body._id).lean()).toMatchObject({
      category: 'Decision Intelligence',
      categorySlug: 'decision-science',
    })

    await request(app)
      .delete(`/api/categories/${createdCategory.body._id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(409)
    await request(app)
      .put(`/api/projects/${project.body._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ category: 'Web Applications', categorySlug: 'web-applications' })
      .expect(200)
    await request(app)
      .delete(`/api/categories/${createdCategory.body._id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(204)
    expect(await Category.findById(createdCategory.body._id).lean()).toMatchObject({ active: false })
  })

  it('migrates legacy categories and language lists into the new classification model', async () => {
    const legacy = await Project.create({
      ...validProject,
      title: 'FIFA World Cup Forecaster',
      category: 'Data Science',
      methods: [],
      tools: [],
      languages: ['Python', 'pandas', 'scikit-learn'],
      tags: ['Machine Learning', 'Data Analysis'],
    })
    await Project.collection.updateOne(
      { _id: legacy._id },
      { $unset: { classificationVersion: '' } },
    )

    expect(await migrateProjectClassifications()).toBe(1)
    const migrated = await Project.findById(legacy._id).select('+classificationVersion').lean()
    expect(migrated).toMatchObject({
      category: 'Sports Analytics',
      classificationVersion: 1,
      methods: ['Predictive Modeling', 'Tournament Forecasting', 'Model Evaluation'],
      tools: ['Python', 'pandas', 'scikit-learn'],
      tags: ['Football', 'FIFA World Cup', 'Tournament Prediction'],
    })
    expect(await migrateProjectClassifications()).toBe(0)
  })

  it('creates, updates, and deletes a project with admin auth', async () => {
    const created = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${token}`)
      .send(validProject)
      .expect(201)

    expect(created.body.title).toBe(validProject.title)
    expect(created.body.featured).toBe(true)
    expect(created.body).toMatchObject({ methods: validProject.methods, tools: validProject.tools, tags: validProject.tags })

    const updated = await request(app)
      .put(`/api/projects/${created.body._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Updated Portfolio API' })
      .expect(200)

    expect(updated.body.title).toBe('Updated Portfolio API')

    const afterUpdate = await Activity.find({ projectId: created.body._id }).sort({ timestamp: 1 }).lean()
    expect(afterUpdate.map(({ type }) => type)).toEqual(['Created', 'Updated'])

    await request(app)
      .delete(`/api/projects/${created.body._id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(204)

    expect(await Project.exists({ _id: created.body._id })).toBeNull()
    expect(await ArchivedProject.exists({ originalId: created.body._id })).toBeTruthy()
    const activityTypes = await Activity.find({ projectId: created.body._id }).distinct('type')
    expect(activityTypes.sort()).toEqual(['Created', 'Deleted', 'Updated'])
  })

  it('rejects malformed project bodies and bad ObjectIds', async () => {
    const invalidProject = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validProject, externalLink: 'not-a-url' })
      .expect(400)
    expect(invalidProject.body.message).toBe('Validation failed')
    expect(invalidProject.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: 'externalLink',
          message: 'Invalid url',
        }),
      ])
    )

    const badId = await request(app).get('/api/projects/not-an-id').expect(400)
    expect(badId.body).toMatchObject({
      message: 'Validation failed',
      errors: [
        {
          path: 'id',
          message: 'Invalid Mongo ObjectId',
        },
      ],
    })
  })

  it('rolls back a project when its audit record cannot be written', async () => {
    const activityCreate = vi.spyOn(Activity, 'create').mockRejectedValueOnce(new Error('audit unavailable'))

    await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${token}`)
      .send(validProject)
      .expect(500)

    expect(await Project.countDocuments()).toBe(0)
    activityCreate.mockRestore()
  })

  it('does not create audit noise for public view counters', async () => {
    const created = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${token}`)
      .send(validProject)
      .expect(201)

    await request(app).patch(`/api/projects/${created.body._id}/hit`).expect(200)
    expect(await Activity.countDocuments({ projectId: created.body._id })).toBe(1)
  })

  it('rolls back edited fields without losing concurrent views and reviews', async () => {
    const project = await Project.create(validProject)
    const audit = vi.spyOn(Activity, 'create').mockImplementationOnce(async () => {
      await Project.updateOne({ _id: project._id }, {
        $inc: { views: 1 },
        $push: { reviews: { stars: 5, comment: 'Arrived during edit' } },
      })
      throw new Error('audit unavailable')
    })
    try {
      await expect(updateProject(project.id, { title: 'Failed edit', visible: false })).rejects.toThrow('audit unavailable')
      const saved = await Project.findById(project.id)
      expect(saved.title).toBe(validProject.title)
      expect(saved.visible).toBe(true)
      expect(saved.views).toBe(1)
      expect(saved.reviews[0].comment).toBe('Arrived during edit')
    } finally {
      audit.mockRestore()
    }
  })

  it('does not roll back a newer admin edit when an older audit write fails', async () => {
    const project = await Project.create(validProject)
    const audit = vi.spyOn(Activity, 'create').mockImplementationOnce(async () => {
      await updateProject(project.id, { title: 'Newer edit' })
      throw new Error('older audit unavailable')
    })
    try {
      await expect(updateProject(project.id, { title: 'Older edit' })).rejects.toThrow('older audit unavailable')
      expect((await Project.findById(project.id)).title).toBe('Newer edit')
    } finally {
      audit.mockRestore()
    }
  })

  it('does not recreate a project deleted while an update audit write fails', async () => {
    const project = await Project.create(validProject)
    const audit = vi.spyOn(Activity, 'create').mockImplementationOnce(async () => {
      await Project.deleteOne({ _id: project._id })
      throw new Error('audit unavailable')
    })
    try {
      await expect(updateProject(project.id, { title: 'Failed edit' })).rejects.toThrow('audit unavailable')
      expect(await Project.findById(project.id)).toBeNull()
    } finally {
      audit.mockRestore()
    }
  })

  it('rejects a stale deletion rather than losing a concurrent view', async () => {
    const project = await Project.create(validProject)
    const originalCreate = ArchivedProject.create.bind(ArchivedProject)
    const archive = vi.spyOn(ArchivedProject, 'create').mockImplementationOnce(async (...args) => {
      const snapshot = await originalCreate(...args)
      await Project.updateOne({ _id: project._id }, { $inc: { views: 1 } })
      return snapshot
    })
    try {
      await expect(archiveAndDeleteProject(project.id)).rejects.toMatchObject({ status: 409 })
      expect((await Project.findById(project.id)).views).toBe(1)
      expect(await ArchivedProject.countDocuments()).toBe(0)
    } finally {
      archive.mockRestore()
    }
  })

  it('does not overwrite a concurrent restoration when deletion audit fails', async () => {
    const project = await Project.create(validProject)
    const audit = vi.spyOn(Activity, 'create').mockImplementationOnce(async () => {
      await Project.create({ ...validProject, _id: project._id, title: 'Restored independently', views: 9 })
      throw new Error('audit unavailable')
    })
    try {
      await expect(archiveAndDeleteProject(project.id)).rejects.toThrow('audit unavailable')
      const restored = await Project.findById(project.id)
      expect(restored.title).toBe('Restored independently')
      expect(restored.views).toBe(9)
    } finally {
      audit.mockRestore()
    }
  })

  it('rejects image content that does not match its declared MIME type', async () => {
    await request(app)
      .post('/api/projects/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('image', Buffer.from('not an image'), {
        filename: 'forged.png',
        contentType: 'image/png',
      })
      .expect(400)

    await request(app)
      .post('/api/projects/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('image', Buffer.from('89504e470d0a1a0a00000000', 'hex'), {
        filename: 'valid-signature.png',
        contentType: 'image/png',
      })
      .expect(200)
  })

  it('returns asset IDs and removes abandoned, replaced, and deleted project images', async () => {
    uploadStreamMock.mockImplementationOnce((_options, callback) => ({
      end: () => callback(null, {
        secure_url: 'https://res.cloudinary.com/test/image/upload/cartierkuti/preview.png',
        public_id: 'cartierkuti/preview',
      }),
    }))
    const uploaded = await request(app)
      .post('/api/projects/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('image', Buffer.from('89504e470d0a1a0a00000000', 'hex'), { filename: 'preview.png', contentType: 'image/png' })
      .expect(200)
    expect(uploaded.body).toMatchObject({ imageAssetId: 'cartierkuti/preview' })

    await request(app)
      .delete('/api/projects/upload')
      .set('Authorization', `Bearer ${token}`)
      .send({ imageAssetId: 'cartierkuti/preview' })
      .expect(204)
    expect(destroyImageMock).toHaveBeenCalledWith('cartierkuti/preview', expect.objectContaining({ invalidate: true }))

    const created = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validProject, imageAssetId: 'cartierkuti/old' })
      .expect(201)
    await request(app)
      .put(`/api/projects/${created.body._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ imageUrl: 'https://example.com/new.png', imageAssetId: 'cartierkuti/new' })
      .expect(200)
    expect(destroyImageMock).toHaveBeenCalledWith('cartierkuti/old', expect.any(Object))

    await request(app)
      .delete(`/api/projects/${created.body._id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(204)
    expect(destroyImageMock).toHaveBeenCalledWith('cartierkuti/new', expect.any(Object))
  })
})

describe('bounded public project browsing', () => {
  it('hides projects across public reads while keeping all content editable by admins', async () => {
    const project = await Project.create({ ...validProject, views: 42, imageAssetId: 'cartierkuti/kept', reviews: [{ stars: 5, comment: 'Keep this feedback' }] })
    const legacy = await Project.create({ ...validProject, title: 'Legacy visible project', featured: false })
    await Project.collection.updateOne({ _id: legacy._id }, { $unset: { visible: '' } })
    await request(app).get('/api/projects/admin').expect(401)
    await request(app).put(`/api/projects/${project.id}`).send({ visible: false }).expect(401)
    await request(app).put(`/api/projects/${project.id}`).set('Authorization', `Bearer ${token}`).send({ visible: 'false' }).expect(400)
    const hidden = await request(app).put(`/api/projects/${project.id}`).set('Authorization', `Bearer ${token}`).send({ visible: false }).expect(200)
    expect(hidden.body.visible).toBe(false)
    const admin = await request(app).get('/api/projects/admin').set('Authorization', `Bearer ${token}`).expect(200)
    expect(admin.body).toHaveLength(2)
    expect(admin.body.find(item => item._id === project.id)).toMatchObject({ visible: false, views: 42, reviewCount: 1, imageAssetId: 'cartierkuti/kept' })
    const publicList = await request(app).get('/api/projects').expect(200)
    expect(publicList.body.map(item => item._id)).toEqual([legacy.id])
    const selected = await request(app).get('/api/projects/selected').expect(200)
    expect(selected.body.map(item => item._id)).toEqual([legacy.id])
    const browse = await request(app).get('/api/projects/browse').expect(200)
    expect(browse.body).toMatchObject({ total: 1, totalProjects: 1, featuredProject: { _id: legacy.id } })
    expect(browse.body.categories[0].count).toBe(1)
    const search = await request(app).get('/api/projects/browse').query({ search: validProject.title }).expect(200)
    expect(search.body.total).toBe(0)
    await request(app).get(`/api/projects/${project.id}`).expect(404)
    await request(app).get(`/api/projects/${project.id}/reviews`).expect(404)
    await request(app).patch(`/api/projects/${project.id}/hit`).expect(404)
    await request(app).post(`/api/projects/${project.id}/reviews`).send({ stars: 1, comment: 'Hidden feedback' }).expect(404)
    await request(app).put(`/api/projects/${project.id}`).set('Authorization', `Bearer ${token}`).send({ title: 'Still editable' }).expect(200)
    expect((await Project.findById(project.id)).visible).toBe(false)
    expect(await ArchivedProject.countDocuments()).toBe(0)
    expect(destroyImageMock).not.toHaveBeenCalled()
    await request(app).put(`/api/projects/${project.id}`).set('Authorization', `Bearer ${token}`).send({ visible: true }).expect(200)
    const restored = await request(app).get(`/api/projects/${project.id}`).expect(200)
    expect(restored.body).toMatchObject({ visible: true, title: 'Still editable', views: 42, reviewCount: 1 })
    const restoredBrowse = await request(app).get('/api/projects/browse').expect(200)
    expect(restoredBrowse.body.total).toBe(2)
    expect(await Activity.countDocuments({ projectId: project._id, type: 'Updated' })).toBe(3)
  })

  it('publishes only visible completed projects across public routes while retaining admin access', async () => {
    const completed = await Project.create({ ...validProject, title: 'Completed public', status: 'Completed' })
    const active = await Project.create({ ...validProject, title: 'In progress', status: 'In Progress', featured: true })
    const notStarted = await Project.create({ ...validProject, title: 'Not started', status: 'Not Started' })
    const hidden = await Project.create({ ...validProject, title: 'Hidden completed', status: 'Completed', visible: false })
    const legacy = await Project.create({ ...validProject, title: 'Legacy completed', status: ' completed ' })
    const admin = await request(app).get('/api/projects/admin').set('Authorization', `Bearer ${token}`).expect(200)
    expect(admin.body).toHaveLength(5)
    const list = await request(app).get('/api/projects').expect(200)
    expect(list.body.map(item => item._id).sort()).toEqual([completed.id, legacy.id].sort())
    const selected = await request(app).get('/api/projects/selected').expect(200)
    expect(selected.body.map(item => item._id).sort()).toEqual([completed.id, legacy.id].sort())
    const browse = await request(app).get('/api/projects/browse').expect(200)
    expect(browse.body.totalProjects).toBe(2)
    expect(browse.body.projects.map(item => item._id).sort()).toEqual([completed.id, legacy.id].sort())
    for (const project of [active, notStarted, hidden]) {
      await request(app).get(`/api/projects/${project.id}`).expect(404)
      await request(app).get(`/api/projects/${project.id}/reviews`).expect(404)
      await request(app).patch(`/api/projects/${project.id}/hit`).expect(404)
      await request(app).post(`/api/projects/${project.id}/reviews`).send({ stars: 5, comment: 'Not public' }).expect(404)
    }
    await request(app).put(`/api/projects/${active.id}`).set('Authorization', `Bearer ${token}`).send({ status: 'Completed' }).expect(200)
    await request(app).get(`/api/projects/${active.id}`).expect(200)
    await request(app).put(`/api/projects/${active.id}`).set('Authorization', `Bearer ${token}`).send({ status: 'In Progress' }).expect(200)
    await request(app).get(`/api/projects/${active.id}`).expect(404)
  })

  it('can create a hidden project and returns empty public lists when all projects are hidden', async () => {
    await request(app).post('/api/projects').set('Authorization', `Bearer ${token}`).send({ ...validProject, visible: false }).expect(201)
    const selected = await request(app).get('/api/projects/selected').expect(200)
    expect(selected.body).toEqual([])
    const browse = await request(app).get('/api/projects/browse').expect(200)
    expect(browse.body).toMatchObject({ projects: [], total: 0, totalProjects: 0, categories: [], featuredProject: null })
    const legacy = await request(app).get('/api/projects').expect(200)
    expect(legacy.body).toEqual([])
  })

  it('limits selected work and paginates filtered projects with collection-wide counts', async () => {
    await Project.insertMany(Array.from({ length: 22 }, (_, index) => ({
      ...validProject, title: `Project ${String(index).padStart(2, '0')}`, views: index, featured: index === 2,
      category: index < 10 ? 'Web Applications' : 'Sports Analytics',
      categorySlug: index < 10 ? 'web-applications' : 'sports-analytics',
      reviews: [{ stars: 5 }, { stars: 3 }],
    })))
    const selected = await request(app).get('/api/projects/selected?limit=3').expect(200)
    expect(selected.body.map(item => item.title)).toEqual(['Project 02', 'Project 21', 'Project 20'])
    expect(selected.body[0]).toMatchObject({ avgStars: 4, reviewCount: 2 })
    expect(selected.body[0]).not.toHaveProperty('reviews')
    const first = await request(app).get('/api/projects/browse?page=1&limit=9&sort=title').expect(200)
    const second = await request(app).get('/api/projects/browse?page=2&limit=9&sort=title').expect(200)
    expect(first.body).toMatchObject({ total: 22, totalProjects: 22, page: 1, limit: 9 })
    expect(first.body.projects).toHaveLength(9)
    expect(second.body.projects).toHaveLength(9)
    expect(first.body.projects[0].title).toBe('Project 00')
    expect(second.body.projects[0].title).toBe('Project 09')
    expect(first.body.featuredProject.title).toBe('Project 02')
    expect(first.body.projects.every(item => item.reviews === undefined)).toBe(true)
    const filtered = await request(app).get('/api/projects/browse?category=sports-analytics&sort=views&limit=9').expect(200)
    expect(filtered.body).toMatchObject({ total: 12, totalProjects: 22 })
    expect(filtered.body.projects[0].title).toBe('Project 21')
    expect(filtered.body.categories).toEqual(expect.arrayContaining([
      expect.objectContaining({ slug: 'web-applications', count: 10 }),
      expect.objectContaining({ slug: 'sports-analytics', count: 12 }),
    ]))
    const legacy = await request(app).get('/api/projects').expect(200)
    expect(Array.isArray(legacy.body)).toBe(true)
    expect(legacy.body).toHaveLength(22)
  })

  it('sorts by average review rating before pagination, breaking ties by review count', async () => {
    await Project.insertMany([
      { ...validProject, title: 'Unrated', reviews: [] },
      { ...validProject, title: 'Four', reviews: [{ stars: 4 }] },
      { ...validProject, title: 'Five once', reviews: [{ stars: 5 }] },
      { ...validProject, title: 'Five twice', reviews: [{ stars: 5 }, { stars: 5 }] },
    ])
    const first = await request(app).get('/api/projects/browse?sort=rating&limit=2&page=1').expect(200)
    const second = await request(app).get('/api/projects/browse?sort=rating&limit=2&page=2').expect(200)
    expect(first.body.projects.map(project => project.title)).toEqual(['Five twice', 'Five once'])
    expect(second.body.projects.map(project => project.title)).toEqual(['Four', 'Unrated'])
  })

  it('handles legacy categories, literal searches, empty results, and query limits', async () => {
    await Project.create({ ...validProject, category: 'Machine Learning/AI', categorySlug: '', title: 'Literal [x].*' })
    const category = await request(app).get('/api/projects/browse?category=machine-learning-forecasting').expect(200)
    expect(category.body.total).toBe(1)
    expect(category.body.categories[0].slug).toBe('machine-learning-forecasting')
    const literal = await request(app).get('/api/projects/browse').query({ search: '[x].*' }).expect(200)
    expect(literal.body.total).toBe(1)
    const empty = await request(app).get('/api/projects/browse?search=missing').expect(200)
    expect(empty.body).toMatchObject({ projects: [], total: 0, totalProjects: 1 })
    await request(app).get('/api/projects/browse?limit=25').expect(400)
    await request(app).get('/api/projects/selected?limit=4').expect(400)
  })
})

describe('reviews and resume', () => {
  it('protects and validates footer edits without changing Home or About content', async () => {
    const footer = { eyebrow: 'Hello', title: 'Let’s talk', description: 'Get in touch.', email: 'new@example.com', linkedin: '', x: '', github: 'https://github.com/example' }
    await request(app).put('/api/resume').set('Authorization', `Bearer ${token}`).send({ headline: 'Analyst', summary: 'About me' }).expect(200)
    await request(app).put('/api/resume/footer-content').send(footer).expect(401)
    await request(app).put('/api/resume/footer-content').set('Authorization', `Bearer ${token}`).send({ ...footer, email: 'bad' }).expect(400)
    await request(app).put('/api/resume/footer-content').set('Authorization', `Bearer ${token}`).send({ ...footer, github: 'javascript:alert(1)' }).expect(400)
    await request(app).put('/api/resume/footer-content').set('Authorization', `Bearer ${token}`).send(footer).expect(200)
    await request(app).put('/api/resume').set('Authorization', `Bearer ${token}`).send({ headline: 'Updated' }).expect(200)
    const result = await request(app).get('/api/resume').expect(200)
    expect(result.body.footerContent).toEqual(footer)
    expect(result.body.headline).toBe('Updated')
    const custom = { eyebrow: footer.eyebrow, title: footer.title, description: footer.description, email: footer.email, socialLinks: [{ label: 'Mastodon', url: 'https://example.social/user' }] }
    await request(app).put('/api/resume/footer-content').set('Authorization', `Bearer ${token}`).send({ ...custom, socialLinks: [{ label: 'Bad', url: 'javascript:alert(1)' }] }).expect(400)
    await request(app).put('/api/resume/footer-content').set('Authorization', `Bearer ${token}`).send(custom).expect(200)
    expect((await request(app).get('/api/resume').expect(200)).body.footerContent.socialLinks).toEqual(custom.socialLinks)
    await request(app).put('/api/resume/footer-content').set('Authorization', `Bearer ${token}`).send({ ...custom, socialLinks: [] }).expect(200)
    expect((await request(app).get('/api/resume').expect(200)).body.footerContent.socialLinks).toEqual([])
  })
  it('publishes validated Home text independently of About content', async () => {
    const homeContent = Object.fromEntries([
      'heroEyebrow', 'heroLead', 'heroAccent', 'heroDescription', 'workTitle', 'workDescription',
      'capabilitiesTitle', 'capability1Title', 'capability1Description', 'capability2Title',
      'capability2Description', 'capability3Title', 'capability3Description', 'profileTitle',
      'ctaEyebrow', 'ctaTitle', 'ctaDescription',
    ].map(key => [key, `Example ${key}`]))
    await request(app).put('/api/resume').set('Authorization', `Bearer ${token}`).send({ headline: 'About headline', summary: 'About summary' }).expect(200)
    await request(app).put('/api/resume/home-content').send(homeContent).expect(401)
    await request(app).put('/api/resume/home-content').set('Authorization', `Bearer ${token}`).send({ ...homeContent, heroLead: '' }).expect(400)
    await request(app).put('/api/resume/home-content').set('Authorization', `Bearer ${token}`).send(homeContent).expect(200)
    let publicPage = await request(app).get('/api/resume').expect(200)
    expect(publicPage.body.homeContent).toEqual(homeContent)
    expect(publicPage.body.summary).toBe('About summary')
    await request(app).put('/api/resume').set('Authorization', `Bearer ${token}`).send({ headline: 'Updated About' }).expect(200)
    publicPage = await request(app).get('/api/resume').expect(200)
    expect(publicPage.body.homeContent).toEqual(homeContent)
  })

  it('saves structured education and personal content while excluding hidden entries from public reads', async () => {
    const payload = {
      headline: 'Analyst', summary: 'About me',
      pageContent: { heroTitle: 'My learning journey', principles: [], metaDescription: 'My research and learning.' },
      education: [
        { school: 'Example University', program: 'Data Science', level: 'Master’s degree', status: 'In progress', startDate: '2025-09', expectedFinishDate: '2027-06', visible: true },
        { school: 'Private school', program: 'Private program', visible: false },
      ],
      personalItems: [
        { title: 'French', category: 'Language', status: 'Currently learning', level: 'Beginner', notes: 'Practising conversation.', visible: true },
        { title: 'Private learning plan', category: 'Learning', visible: false },
      ],
      gallery: [
        { title: 'Conference', imageUrl: 'https://example.com/conference.jpg', caption: 'A useful experience.', visible: true },
        { title: 'Private trip', imageUrl: 'https://example.com/private.jpg', visible: false },
      ],
    }
    await request(app).put('/api/resume').set('Authorization', `Bearer ${token}`).send(payload).expect(200)
    const publicPage = await request(app).get('/api/resume').expect(200)
    expect(publicPage.body.education).toHaveLength(1)
    expect(publicPage.body.pageContent).toEqual(payload.pageContent)
    expect(publicPage.body.education[0]).toMatchObject({ program: 'Data Science', level: 'Master’s degree', status: 'In progress', startDate: '2025-09', finishDate: '', expectedFinishDate: '2027-06' })
    expect(publicPage.body.personalItems.map(item => item.title)).toEqual(['French'])
    expect(publicPage.body.gallery.map(item => item.title)).toEqual(['Conference'])
    expect(JSON.stringify(publicPage.body)).not.toMatch(/Private|private.jpg/)
    await request(app).get('/api/resume/admin').expect(401)
    const adminPage = await request(app).get('/api/resume/admin').set('Authorization', `Bearer ${token}`).expect(200)
    expect(adminPage.body.education).toHaveLength(2)
    expect(adminPage.body.personalItems).toHaveLength(2)
    expect(adminPage.body.gallery).toHaveLength(2)
    expect(adminPage.headers['cache-control']).toBe('no-store')
    // Older clients can still update the page without clearing the new optional collections.
    await request(app).put('/api/resume').set('Authorization', `Bearer ${token}`).send({ headline: 'Updated' }).expect(200)
    expect((await Resume.findOne()).personalItems).toHaveLength(2)
  })

  it('validates personal cards and gallery entries before saving', async () => {
    for (const payload of [
      { personalItems: [{ title: 'French', category: 'Unsupported' }] },
      { gallery: [{ title: 'Missing photo' }] },
      { gallery: [{ title: 'Bad URL', imageUrl: 'javascript:alert(1)' }] },
      { gallery: Array.from({ length: 31 }, () => ({ title: 'Hidden', visible: false })) },
    ]) {
      await request(app).put('/api/resume').set('Authorization', `Bearer ${token}`).send(payload).expect(400)
    }
    expect(await Resume.countDocuments()).toBe(0)
  })

  it('stages gallery uploads without publishing and protects saved images from draft cleanup', async () => {
    const assetId = 'cartierkuti/about-gallery/12345678-1234-1234-1234-123456789abc'
    const signature = Buffer.from('89504e470d0a1a0a00000000', 'hex')
    await request(app).post('/api/resume/gallery-image').attach('image', signature, { filename: 'photo.png', contentType: 'image/png' }).expect(401)
    await request(app).post('/api/resume/gallery-image').set('Authorization', `Bearer ${token}`)
      .attach('image', Buffer.from('forged image'), { filename: 'photo.png', contentType: 'image/png' }).expect(400)
    uploadStreamMock.mockImplementationOnce((_options, callback) => ({ end: () => callback(null, { secure_url: 'https://example.com/photo.png', public_id: assetId }) }))
    const uploaded = await request(app).post('/api/resume/gallery-image').set('Authorization', `Bearer ${token}`)
      .attach('image', signature, { filename: 'photo.png', contentType: 'image/png' }).expect(200)
    expect(uploaded.body.imageAssetId).toBe(assetId)
    expect(await Resume.countDocuments()).toBe(0)
    expect(uploadStreamMock).toHaveBeenCalledWith(expect.objectContaining({ resource_type: 'image', overwrite: false }), expect.any(Function))
    await Resume.create({ key: 'primary', gallery: [{ title: 'Saved', imageUrl: uploaded.body.imageUrl, imageAssetId: assetId, visible: false }] })
    await request(app).delete('/api/resume/gallery-image').set('Authorization', `Bearer ${token}`).send({ imageAssetId: assetId }).expect(409)
    expect(destroyImageMock).not.toHaveBeenCalled()
    await Resume.deleteMany()
    await request(app).delete('/api/resume/gallery-image').set('Authorization', `Bearer ${token}`).send({ imageAssetId: assetId }).expect(204)
    expect(destroyImageMock).toHaveBeenCalledWith(assetId, { resource_type: 'image', invalidate: true })
    await request(app).delete('/api/resume/gallery-image').set('Authorization', `Bearer ${token}`).send({ imageAssetId: 'another-folder/image' }).expect(400)
  })

  it('validates public review submissions', async () => {
    const project = await Project.create({ ...validProject, reviews: [{ stars: 3, comment: 'Earlier feedback.' }] })

    const submitted = await request(app)
      .post(`/api/projects/${project._id}/reviews`)
      .send({ stars: 5, comment: 'Strong work.' })
      .expect(201)

    expect(submitted.body.review).toMatchObject({ stars: 5, comment: 'Strong work.' })

    const reviews = await request(app)
      .get(`/api/projects/${project._id}/reviews?limit=1`)
      .expect(200)
    expect(reviews.body).toMatchObject({ total: 2, page: 1, limit: 1 })
    expect(reviews.body.reviews).toHaveLength(1)
    expect(reviews.body.reviews[0].comment).toBe('Strong work.')
    const older = await request(app).get(`/api/projects/${project._id}/reviews?page=2&limit=1`).expect(200)
    expect(older.body.reviews[0].comment).toBe('Earlier feedback.')
    const listing = await request(app).get('/api/projects').expect(200)
    expect(listing.body.find(item => item._id === String(project._id))).toMatchObject({ avgStars: 4, reviewCount: 2 })
    expect(submitted.body).toMatchObject({ avgStars: 4, total: 2 })

    await request(app)
      .get(`/api/projects/${project._id}/reviews?limit=51`)
      .expect(400)

    await request(app)
      .post(`/api/projects/${project._id}/reviews`)
      .send({ stars: 9, comment: 'Invalid score.' })
      .expect(400)

    await request(app)
      .post(`/api/projects/${project._id}/reviews`)
      .send({ stars: 5, comment: 'Extra field.', date: new Date().toISOString() })
      .expect(400)
  })

  it('protects and validates activity history queries', async () => {
    await request(app).get('/api/activities').expect(401)

    await request(app)
      .get('/api/activities?limit=101')
      .set('Authorization', `Bearer ${token}`)
      .expect(400)

    await request(app)
      .get('/api/activities?startDate=not-a-date')
      .set('Authorization', `Bearer ${token}`)
      .expect(400)
  })

  it('updates resume with admin auth and rejects invalid payloads', async () => {
    await request(app)
      .put('/api/resume')
      .set('Authorization', `Bearer ${token}`)
      .send({
        headline: 'Data analyst',
        summary: 'Security-minded analytics work.',
        highlights: ['Dashboards'],
        metrics: [{ label: 'Projects', value: '20+', note: 'Delivered' }],
        experience: [],
        education: [],
        certifications: [{
          name: 'Applied Analytics',
          issuer: 'Example Institute',
          year: '2025',
          credentialId: 'AA-2025-101',
          credentialUrl: 'https://credentials.example.com/AA-2025-101',
          showCredentialLink: true,
        }],
        skills: { primary: ['Python'], secondary: ['React'], tools: ['Git'] },
      })
      .expect(200)

    const resume = await request(app).get('/api/resume').expect(200)
    expect(resume.body.certifications[0]).toMatchObject({
      credentialId: 'AA-2025-101',
      credentialUrl: 'https://credentials.example.com/AA-2025-101',
      showCredentialLink: true,
    })

    await request(app)
      .put('/api/resume')
      .set('Authorization', `Bearer ${token}`)
      .send({
        headline: 'Data analyst',
        summary: 'Invalid credential URL.',
        highlights: [],
        metrics: [],
        experience: [],
        education: [],
        certifications: [{
          name: 'Applied Analytics',
          issuer: 'Example Institute',
          year: '2025',
          credentialId: 'AA-2025-101',
          credentialUrl: 'javascript:alert(1)',
          showCredentialLink: true,
        }],
        skills: { primary: [], secondary: [], tools: [] },
      })
      .expect(400)

    await request(app)
      .put('/api/resume')
      .set('Authorization', `Bearer ${token}`)
      .send({ headline: 42 })
      .expect(400)
  })

  it('publishes About content and its PDF together', async () => {
    await Resume.create({ key: 'primary', headline: 'Original', resumeFileUrl: 'https://example.com/old.pdf' })
    const saved = await request(app)
      .put('/api/resume')
      .set('Authorization', `Bearer ${token}`)
      .field('content', JSON.stringify({ headline: 'Updated', summary: 'New summary' }))
      .attach('resume', Buffer.from('%PDF-1.4 new'), { filename: 'new.pdf', contentType: 'application/pdf' })
      .expect(200)
    expect(saved.body).toMatchObject({ headline: 'Updated', summary: 'New summary', resumeFileName: 'new.pdf' })
    const published = await Resume.findOne({ key: 'primary' })
    expect(published.headline).toBe('Updated')
    expect(published.resumeFileUrl).toBe(saved.body.resumeFileUrl)
  })

  it('keeps published content and PDF unchanged when the combined upload fails', async () => {
    await Resume.create({ key: 'primary', headline: 'Original', resumeFileUrl: 'https://example.com/old.pdf' })
    uploadStreamMock.mockImplementationOnce((_options, callback) => ({
      end: () => callback(new Error('Cloudinary unavailable')),
    }))
    await request(app)
      .put('/api/resume')
      .set('Authorization', `Bearer ${token}`)
      .field('content', JSON.stringify({ headline: 'Must not publish' }))
      .attach('resume', Buffer.from('%PDF-1.4 new'), { filename: 'new.pdf', contentType: 'application/pdf' })
      .expect(500)
    const published = await Resume.findOne({ key: 'primary' })
    expect(published.headline).toBe('Original')
    expect(published.resumeFileUrl).toBe('https://example.com/old.pdf')
  })

  it('removes the unpublished PDF when the combined database write fails', async () => {
    await Resume.create({ key: 'primary', headline: 'Original', resumeFileUrl: 'https://example.com/old.pdf' })
    const write = vi.spyOn(Resume, 'findOneAndUpdate').mockRejectedValueOnce(new Error('Database unavailable'))
    try {
      await request(app)
        .put('/api/resume')
        .set('Authorization', `Bearer ${token}`)
        .field('content', JSON.stringify({ headline: 'Must not publish' }))
        .attach('resume', Buffer.from('%PDF-1.4 new'), { filename: 'new.pdf', contentType: 'application/pdf' })
        .expect(500)
      expect(destroyImageMock).toHaveBeenCalledWith(
        expect.stringMatching(/^cartierkuti\/resume\/[\w-]+\.pdf$/), { resource_type: 'raw' },
      )
      const published = await Resume.findOne({ key: 'primary' })
      expect(published.headline).toBe('Original')
      expect(published.resumeFileUrl).toBe('https://example.com/old.pdf')
    } finally {
      write.mockRestore()
    }
  })

  it('validates combined content and PDF before publishing or uploading', async () => {
    await Resume.create({ key: 'primary', headline: 'Original' })
    for (const content of ['not JSON', JSON.stringify({ headline: 42 })]) {
      await request(app)
        .put('/api/resume')
        .set('Authorization', `Bearer ${token}`)
        .field('content', content)
        .attach('resume', Buffer.from('%PDF-1.4 new'), { filename: 'new.pdf', contentType: 'application/pdf' })
        .expect(400)
    }
    await request(app)
      .put('/api/resume')
      .set('Authorization', `Bearer ${token}`)
      .field('content', JSON.stringify({ headline: 'Must not publish' }))
      .attach('resume', Buffer.from('forged PDF'), { filename: 'new.pdf', contentType: 'application/pdf' })
      .expect(400)
    expect(uploadStreamMock).not.toHaveBeenCalled()
    expect((await Resume.findOne({ key: 'primary' })).headline).toBe('Original')
  })

  it('uploads the downloadable resume PDF with admin auth', async () => {
    const uploaded = await request(app)
      .post('/api/resume/file')
      .set('Authorization', `Bearer ${token}`)
      .attach('resume', Buffer.from('%PDF-1.4 test'), {
        filename: 'Preston-Resume.pdf',
        contentType: 'application/pdf',
      })
      .expect(200)

    expect(uploaded.body).toMatchObject({
      resumeFileUrl: 'https://res.cloudinary.com/test/raw/upload/cartierkuti/resume/resume.pdf',
      resumeFileName: 'Preston-Resume.pdf',
    })
    expect(uploadStreamMock).toHaveBeenCalledWith(
      expect.objectContaining({
        public_id: expect.stringMatching(/^cartierkuti\/resume\/[\w-]+\.pdf$/),
        overwrite: false,
        resource_type: 'raw',
      }),
      expect.any(Function),
    )

    const resume = await request(app).get('/api/resume').expect(200)
    expect(resume.body.resumeFileUrl).toBe(uploaded.body.resumeFileUrl)
    expect(resume.body.resumeFileName).toBe('Preston-Resume.pdf')
    expect(resume.body.resumeFileUpdatedAt).toBeTruthy()

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('%PDF-1.4 test'))

    const downloaded = await request(app).get('/api/resume/file/download').expect(200)
    expect(downloaded.headers['content-type']).toMatch(/application\/pdf/)
    expect(downloaded.headers['content-disposition']).toBe('attachment; filename="Preston-Resume.pdf"')
    expect(downloaded.body.toString()).toBe('%PDF-1.4 test')
    expect(downloaded.headers['cache-control']).toBe('public, max-age=300')
    expect(fetchMock).toHaveBeenCalledWith(uploaded.body.resumeFileUrl, { signal: expect.any(AbortSignal) })
    fetchMock.mockRestore()
  })

  it('rejects unauthorized, missing, non-PDF, and oversized resume uploads', async () => {
    await request(app)
      .post('/api/resume/file')
      .attach('resume', Buffer.from('%PDF-1.4 test'), {
        filename: 'resume.pdf',
        contentType: 'application/pdf',
      })
      .expect(401)

    await request(app)
      .post('/api/resume/file')
      .set('Authorization', `Bearer ${token}`)
      .expect(400)

    await request(app)
      .post('/api/resume/file')
      .set('Authorization', `Bearer ${token}`)
      .attach('resume', Buffer.from('not a pdf'), {
        filename: 'resume.txt',
        contentType: 'text/plain',
      })
      .expect(400)

    await request(app)
      .post('/api/resume/file')
      .set('Authorization', `Bearer ${token}`)
      .attach('resume', Buffer.from('not really a pdf'), {
        filename: 'forged.pdf',
        contentType: 'application/pdf',
      })
      .expect(400)

    await request(app)
      .post('/api/resume/file')
      .set('Authorization', `Bearer ${token}`)
      .attach('resume', Buffer.alloc((5 * 1024 * 1024) + 1), {
        filename: 'large-resume.pdf',
        contentType: 'application/pdf',
      })
      .expect(400)
  })

  it('returns an upstream failure without buffering or publishing a PDF response', async () => {
    await Resume.create({ key: 'primary', resumeFileUrl: 'https://example.com/unavailable.pdf' })
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('unavailable', { status: 503 }))
    try {
      await request(app).get('/api/resume/file/download').expect(502)
    } finally {
      fetchMock.mockRestore()
    }
  })
})
