import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Badge,
  Box,
  Button,
  ButtonGroup,
  Flex,
  Heading,
  HStack,
  RatingGroup,
  Separator,
  SimpleGrid,
  Spinner,
  Stack,
  Text,
  Textarea,
} from '@chakra-ui/react'
import {
  FaExternalLinkAlt,
  FaGithub,
} from 'react-icons/fa'
import { toaster } from '../../components/ui/toaster'
import apiClient from '@/utils/axiosConfig'
import ProjectImage from '@/components/ui/ProjectImage'
import { REVIEW_PAGE_SIZE, useProjectReviews } from '@/hooks/useProjectReviews'

const formatDate = (value) => {
  if (!value) return 'Not specified'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Not specified'
    : new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(date)
}

const DetailRow = ({ label, children }) => (
  <Box py={4} borderBottom="1px solid" borderColor={'border.subtle'}>
    <Text fontFamily={'mono'} fontSize="xs" color={'fg.muted'} textTransform="uppercase" letterSpacing="0.12em">
      {label}
    </Text>
    <Text mt={1} color={'fg.default'} fontWeight="600">{children}</Text>
  </Box>
)

const ClassificationBadges = ({ label, items }) => (
  <Box>
    <Text fontFamily={'mono'} fontSize="xs" color={'fg.muted'} textTransform="uppercase" letterSpacing="0.12em" mb={3}>
      {label}
    </Text>
    <Flex gap={2} wrap="wrap">
      {items.map((item) => (
        <Badge key={item} bg={'accent.subtle'} color={'fg.default'} borderRadius="full" px={3} py={1.5} fontWeight="600">
          {item}
        </Badge>
      ))}
    </Flex>
  </Box>
)

export default function ProjectDetails({ project, openLink, onReviewSaved }) {
  const [tempStars, setTempStars] = useState(0)
  const [comment, setComment] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)
  const submitting = useRef(false)
  const projectId = project?._id ?? project?.id
  const { reviews, page, total, loading: loadingReviews, error: reviewError, loadPage, retry, addReview } = useProjectReviews(projectId)
  const liveUrl = project.liveDemoLink || project.externalLink
  const tags = useMemo(() => Array.from(new Set(project.tags || [])), [project.tags])
  const methods = useMemo(() => Array.from(new Set(project.methods || [])), [project.methods])
  const tools = useMemo(
    () => Array.from(new Set(project.tools?.length ? project.tools : project.languages || [])),
    [project.tools, project.languages]
  )

  useEffect(() => { setTempStars(0); setComment('') }, [projectId])

  const submitReview = async () => {
    if (!projectId || submitting.current || loadingReviews || !tempStars || !comment.trim()) return
    submitting.current = true
    setSubmittingReview(true)
    try {
      const payload = { stars: tempStars, comment: comment.trim() }
      const { data } = await apiClient.post(`/api/projects/${projectId}/reviews`, payload)
      addReview(data?.review, data?.total)
      const summary = {}
      if (Number.isFinite(data?.avgStars)) summary.avgStars = data.avgStars
      if (Number.isFinite(data?.total)) summary.reviewCount = data.total
      onReviewSaved?.(summary)
      setTempStars(0)
      setComment('')
      toaster.create({ title: 'Review submitted', description: 'Thanks for the review!', type: 'success' })
    } catch {
      toaster.create({ title: 'Review not saved', description: 'Could not save review.', type: 'error' })
    } finally {
      submitting.current = false
      setSubmittingReview(false)
    }
  }

  return (
    <Stack gap={0}>
      <Box bg="bg.raised" h={{ base: '200px', md: 'min(38vh, 320px)' }}>
        <ProjectImage
          imageUrl={project.imageUrl}
          detail
          alt={`${project.title} project overview`}
          w="full"
          h="full"
          objectFit="contain"
          loading="lazy"
        />
      </Box>

      <Box px={{ base: 5, md: 8 }} py={{ base: 7, md: 10 }}>
        <Stack gap={10}>
          <SimpleGrid columns={{ base: 1, lg: 12 }} gap={{ base: 8, lg: 14 }} alignItems="start">
            <Stack gridColumn={{ lg: 'span 8' }} gap={6}>
              <Box>
                <Text fontFamily={'mono'} fontSize="xs" color={'accent.default'} textTransform="uppercase" letterSpacing="0.14em">
                  Project overview
                </Text>
                <Heading as="h3" fontFamily={'heading'} fontSize={{ base: '2xl', md: '4xl' }} fontWeight="500" lineHeight="1.22" mt={3}>
                  The question, method, and delivery.
                </Heading>
              </Box>

              <Text fontSize={{ base: 'md', md: 'lg' }} color={'fg.muted'} lineHeight="1.8">
                {project.description || 'This case study documents the decisions, tools, and delivery behind the project.'}
              </Text>

              <ButtonGroup gap={3} flexWrap="wrap">
                {liveUrl ? (
                  <Button colorPalette="brand" onClick={(event) => openLink(projectId, liveUrl, event)}>
                    Live project <FaExternalLinkAlt />
                  </Button>
                ) : null}
                {project.githubLink ? (
                  <Button variant="outline" onClick={(event) => openLink(projectId, project.githubLink, event)}>
                    <FaGithub /> Source code
                  </Button>
                ) : null}
              </ButtonGroup>

              <Separator borderColor={'border.subtle'} />

              <Box>
                <Heading as="h4" fontFamily={'heading'} fontSize="2xl" lineHeight="1.3" mb={3}>
                  Approach and delivery
                </Heading>
                <Text color={'fg.muted'} lineHeight="1.8">
                  {project.metadata || (
                    tools.length
                      ? `The project was delivered with ${tools.join(', ')}, connecting the technical implementation to the project objective.`
                      : 'The implementation was shaped around the project objective and the clearest practical route to delivery.'
                  )}
                </Text>
              </Box>

              {tags.length ? <ClassificationBadges label="Topics and domains" items={tags} /> : null}
              {methods.length ? <ClassificationBadges label="Methods" items={methods} /> : null}
              {tools.length ? <ClassificationBadges label="Tools and technologies" items={tools} /> : null}
            </Stack>

            <Box gridColumn={{ lg: 'span 4' }} borderTop="2px solid" borderColor={'accent.default'}>
              <DetailRow label="Discipline">{project.category || 'Not specified'}</DetailRow>
              <DetailRow label="Status">{project.status || 'Not specified'}</DetailRow>
              <DetailRow label="Updated">{formatDate(project.lastUpdatedDate || project.createdDate)}</DetailRow>
            </Box>
          </SimpleGrid>

          <Box bg={'bg.raised'} border="1px solid" borderColor={'border.subtle'} p={{ base: 5, md: 7 }}>
            <SimpleGrid columns={{ base: 1, lg: 2 }} gap={{ base: 10, lg: 14 }}>
              <Box>
                <Text fontFamily={'mono'} fontSize="xs" color={'accent.default'} textTransform="uppercase" letterSpacing="0.14em">
                  Community feedback
                </Text>
                <Heading as="h3" fontFamily={'heading'} fontSize="2xl" lineHeight="1.3" mt={2} mb={5}>
                  Reviews
                </Heading>

                {loadingReviews && !reviews.length ? (
                  <HStack color={'fg.muted'} role="status"><Spinner size="sm" /><Text>Loading reviews</Text></HStack>
                ) : reviews.length === 0 && !reviewError ? (
                  <Text color={'fg.muted'}>No reviews yet. Be the first to leave thoughtful feedback.</Text>
                ) : (
                  <Stack gap={5}>
                    {reviews.map((review, index) => (
                      <Box key={review._id ?? `${review.date}-${index}`} pb={5} borderBottom="1px solid" borderColor={'border.subtle'}>
                        <HStack gap={2} mb={2}>
                          <RatingGroup.Root count={5} value={review.stars} readOnly size="sm" aria-label={`${review.stars} out of 5 stars`} colorPalette="yellow">
                            <RatingGroup.Control aria-label={`${review.stars} out of 5 stars`}><RatingGroup.Items /></RatingGroup.Control>
                          </RatingGroup.Root>
                          <Text fontFamily={'mono'} fontSize="xs" color={'fg.muted'}>
                            {review.date ? new Date(review.date).toLocaleDateString() : ''}
                          </Text>
                        </HStack>
                        <Text color={'fg.default'}>{review.comment}</Text>
                      </Box>
                    ))}
                  </Stack>
                )}
                {reviewError ? <Box role="alert" mt={4}>
                  <Text color="fg.muted">{reviewError}</Text>
                  <Button variant="outline" size="sm" mt={3} onClick={retry} disabled={loadingReviews || submittingReview}>Retry reviews</Button>
                </Box> : null}
                {reviews.length ? <Text fontSize="sm" color="fg.muted" mt={4} role="status">
                  Showing {(page - 1) * REVIEW_PAGE_SIZE + 1}{reviews.length > 1 ? `-${(page - 1) * REVIEW_PAGE_SIZE + reviews.length}` : ''} of {total} reviews
                </Text> : null}
                {total > REVIEW_PAGE_SIZE ? <HStack mt={4} gap={3} flexWrap="wrap">
                  <Button variant="outline" size="sm" onClick={() => loadPage(page - 1)} disabled={page <= 1 || loadingReviews || submittingReview}>Previous reviews</Button>
                  <Text fontSize="sm" color="fg.muted">Page {page} of {Math.ceil(total / REVIEW_PAGE_SIZE)}</Text>
                  <Button variant="outline" size="sm" onClick={() => loadPage(page + 1)} disabled={page * REVIEW_PAGE_SIZE >= total || loadingReviews || submittingReview}>Next reviews</Button>
                </HStack> : null}
              </Box>

              <Box>
                <Heading as="h3" fontFamily={'heading'} fontSize="2xl" lineHeight="1.3" mb={2}>
                  Leave a review
                </Heading>
                <Text color={'fg.muted'} mb={4}>Share a rating and a concise note about the work.</Text>
                <RatingGroup.Root count={5} value={tempStars} onValueChange={({ value }) => setTempStars(value)} disabled={submittingReview} aria-label="Choose a project rating" colorPalette="yellow" mb={3}>
                  <RatingGroup.HiddenInput />
                  <RatingGroup.Control aria-label="Choose a project rating"><RatingGroup.Items /></RatingGroup.Control>
                </RatingGroup.Root>
                <Textarea
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  maxLength={1000}
                  aria-label="Review comment"
                  disabled={submittingReview}
                  placeholder="What did you think?"
                  bg={'bg.surface'}
                  color={'fg.default'}
                  borderColor={'border.subtle'}
                  minH="110px"
                  mb={3}
                  _focusVisible={{ borderColor: 'accent.default', boxShadow: 'none' }}
                />
                <Button
                  onClick={submitReview}
                  colorPalette="brand"
                  disabled={loadingReviews || submittingReview || !tempStars || comment.trim() === ''}
                  loading={submittingReview}
                  loadingText="Submitting"
                >
                  Submit review
                </Button>
              </Box>
            </SimpleGrid>
          </Box>
        </Stack>
      </Box>
    </Stack>
  )
}
