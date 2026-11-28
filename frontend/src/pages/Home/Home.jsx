import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  Box,
  Button,
  ButtonGroup,
  Flex,
  Heading,
  IconButton,
  Link as ChakraLink,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
} from '@chakra-ui/react'
import { Helmet } from 'react-helmet-async'
import {
  FaArrowRight,
  FaChevronLeft,
  FaChevronRight,
  FaDownload,
} from 'react-icons/fa'
import { Link } from 'react-router-dom'
import { useResumeDownload } from '@/hooks/useResumeDownload'
import { SectionLabel, SurfaceCard } from '@/components/ui/DesignSystem'
import apiClient from '@/utils/axiosConfig'
import { getSelectedPublicProjects } from '@/services/projectService'
import { ErrorState } from '@/components/ui/StateFeedback'
import { absoluteUrl, siteTitle } from '@/utils/siteConfig'
import PortfolioProjectCard from '@/pages/Portfolio/ProjectCard'
import { getPublicResume } from '@/services/resumeService'
import { normalizeHomeContent } from '@/utils/homeContent'

const Hero = ({ content }) => {
  const resumeDownload = useResumeDownload()

  return (
    <Box as="section" aria-labelledby="hero-heading" bg={'bg.canvas'} px={{ base: 5, md: 10 }} py={{ base: 14, md: 20 }}>
      <Box maxW="7xl" mx="auto">
        <Stack gap={7} align="flex-start">
          <Text fontFamily={'mono'} fontSize="xs" letterSpacing="0.2em" textTransform="uppercase" color={'accent.default'}>
            {content.heroEyebrow}
          </Text>
          <Heading
            as="h1"
            id="hero-heading"
            fontFamily={'heading'}
            fontSize={{ base: '4xl', sm: '5xl', md: '6xl' }}
            fontWeight="500"
            color={'fg.default'}
            letterSpacing="-0.035em"
            lineHeight={{ base: '1.2', md: '1.12' }}
            maxW="760px"
          >
            {content.heroLead}{' '}
            <Box as="span" color={'accent.default'}>{content.heroAccent}</Box>
          </Heading>
          <Text fontFamily={'body'} fontSize={{ base: 'lg', md: 'xl' }} lineHeight="1.7" color={'fg.muted'} maxW="680px">
            {content.heroDescription}
          </Text>
          <Flex align="center" gap={{ base: 4, md: 6 }} wrap="wrap">
            <Button asChild size="lg" variant="outline" colorPalette="brand" fontFamily={'body'}>
              <Link to="/contact">Let&apos;s collaborate</Link>
            </Button>
            <ChakraLink
              href={resumeDownload.url}
              download={resumeDownload.filename}
              display="inline-flex"
              alignItems="center"
              gap={2}
              minH="44px"
              fontFamily={'body'}
              fontWeight="600"
              color={'fg.muted'}
              _hover={{ color: 'accent.default' }}
            >
              <FaDownload /> Download résumé
            </ChakraLink>
          </Flex>
        </Stack>
      </Box>
    </Box>
  )
}

const SelectedWorkCarousel = ({ projects, onReviewSaved }) => {
  const [activeIndex, setActiveIndex] = useState(0)
  const touchStart = useRef(null)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!query) return undefined
    const update = () => setReducedMotion(query.matches)
    update()
    query.addEventListener?.('change', update)
    return () => query.removeEventListener?.('change', update)
  }, [])

  useEffect(() => {
    if (reducedMotion || hovered || focused || projects.length < 2) return undefined
    const timer = window.setInterval(() => {
      if (!document.hidden) setActiveIndex(current => (current + 1) % projects.length)
    }, 6000)
    return () => window.clearInterval(timer)
  }, [reducedMotion, hovered, focused, projects.length])

  useEffect(() => {
    setActiveIndex((current) => Math.min(current, Math.max(projects.length - 1, 0)))
  }, [projects.length])

  const showPrevious = () => {
    setActiveIndex((current) => (current - 1 + projects.length) % projects.length)
  }

  const showNext = () => {
    setActiveIndex((current) => (current + 1) % projects.length)
  }

  const hitAndOpen = (id, url, event) => {
    event?.preventDefault?.()
    event?.stopPropagation?.()
    if (!url) return
    apiClient.patch(`/api/projects/${id}/hit`).catch(() => {})
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  return (
    <Box
      role="region"
      aria-roledescription="carousel"
      aria-label="Selected projects"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false) }}
    >
      <Box
        overflow="hidden"
        borderRadius="lg"
        data-carousel-viewport
        onTouchStart={event => { const touch = event.touches[0]; touchStart.current = { x: touch.clientX, y: touch.clientY } }}
        onTouchEnd={event => {
          if (!touchStart.current || projects.length < 2) return
          const touch = event.changedTouches[0]
          const dx = touch.clientX - touchStart.current.x
          const dy = touch.clientY - touchStart.current.y
          touchStart.current = null
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2) dx < 0 ? showNext() : showPrevious()
        }}
        onTouchCancel={() => { touchStart.current = null }}
      >
        <Flex
          align="stretch"
          gap={{ base: 0, lg: projects.length > 1 ? '16px' : 0 }}
          transform={{ base: `translateX(-${activeIndex * 100}%)`, lg: projects.length > 1 ? `translateX(calc(-${activeIndex * 100}% + ${activeIndex * 144}px))` : `translateX(-${activeIndex * 100}%)` }}
          transition="transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)"
          _motionReduce={{ transition: 'none' }}
        >
          {projects.map((project, index) => (
            <Box
              key={project.id}
              flex={{ base: '0 0 100%', lg: projects.length > 1 ? '0 0 calc(100% - 160px)' : '0 0 100%' }}
              minW={0}
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${projects.length}: ${project.title}`}
              aria-hidden={index !== activeIndex}
              inert={index !== activeIndex ? '' : undefined}
            >
              <PortfolioProjectCard
                project={project}
                hitAndOpen={hitAndOpen}
                onReviewSaved={onReviewSaved}
                featured
              />
            </Box>
          ))}
        </Flex>
      </Box>

      {projects.length > 1 ? (
        <Flex mt={6} align="center" justify="space-between" gap={4} wrap="wrap">
          <Text fontSize="sm" color="fg.muted" aria-live={!reducedMotion && !hovered && !focused ? 'off' : 'polite'} aria-atomic="true">
            Project {activeIndex + 1} of {projects.length}
          </Text>

          <ButtonGroup size="sm" variant="outline" colorPalette="brand">
            <IconButton aria-label="Previous selected project" onClick={showPrevious}>
              <FaChevronLeft />
            </IconButton>
            <IconButton aria-label="Next selected project" onClick={showNext}>
              <FaChevronRight />
            </IconButton>
          </ButtonGroup>
        </Flex>
      ) : null}
    </Box>
  )
}

const FeaturedWork = ({ content }) => {
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)

  const [error, setError] = useState('')
  const load = useCallback(async (fresh = false) => {
    setLoading(true)
    setError('')
    try { setProjects(await getSelectedPublicProjects({ fresh })) }
    catch { setError('Selected projects could not be loaded.') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])
  const selected = projects

  return (
    <Box as="section" aria-labelledby="featured-heading" bg={'bg.raised'} px={{ base: 5, md: 10 }} py={{ base: 16, md: 24 }}>
      <Box maxW="7xl" mx="auto">
        <Flex justify="space-between" align="flex-end" gap={6} wrap="wrap" mb={10}>
          <Stack gap={3} maxW="700px">
            <SectionLabel number="01" color={'accent.default'}>Selected work</SectionLabel>
            <Heading id="featured-heading" fontFamily={'heading'} fontSize={{ base: '3xl', md: '5xl' }} color={'fg.default'}>
              {content.workTitle}
            </Heading>
            <Text fontFamily={'body'} fontSize="lg" color={'fg.muted'}>
              {content.workDescription}
            </Text>
          </Stack>
          <Button asChild variant="outline" colorPalette="brand">
            <Link to="/portfolio">Explore all projects <FaArrowRight /></Link>
          </Button>
        </Flex>

        {loading ? (
          <Box aria-label="Loading selected projects" role="status" overflow="hidden" borderRadius="lg">
            <Flex gap={{ base: 0, lg: '16px' }} align="stretch">
              <Skeleton flex={{ base: '0 0 100%', lg: '0 0 calc(100% - 160px)' }} minH={{ base: '420px', lg: '300px' }} borderRadius="lg" />
              <Skeleton display={{ base: 'none', lg: 'block' }} flex="0 0 calc(100% - 160px)" minH="300px" borderRadius="lg" />
            </Flex>
          </Box>
        ) : error ? (
          <ErrorState title={error} description="Please try loading the selected work again." onRetry={() => load(true)} />
        ) : selected.length ? (
          <SelectedWorkCarousel projects={selected} onReviewSaved={(id, summary) => setProjects(current => current.map(project => project.id === id ? { ...project, ...summary } : project))} />
        ) : (
          <Box py={12} borderY="1px solid" borderColor={'border.subtle'}>
            <Text fontFamily={'body'} color={'fg.muted'}>Selected projects are being prepared. Visit the full portfolio to explore the latest work.</Text>
          </Box>
        )}
      </Box>
    </Box>
  )
}

const Capabilities = ({ content }) => {
  const capabilities = [1, 2, 3].map(number => ({
    number: String(number).padStart(2, '0'),
    title: content[`capability${number}Title`],
    desc: content[`capability${number}Description`],
    category: ['data-analytics-bi', 'machine-learning-forecasting', 'sports-analytics'][number - 1],
    linkLabel: ['Explore analytics and BI projects', 'Explore machine learning projects', 'Explore sports analytics projects'][number - 1],
  }))

  return (
    <Box as="section" aria-labelledby="capabilities-heading" bg={'bg.canvas'} px={{ base: 5, md: 10 }} py={{ base: 16, md: 24 }}>
      <Box maxW="7xl" mx="auto">
        <Stack gap={3} mb={10} maxW="720px">
          <SectionLabel number="02" color={'accent.default'}>Capabilities</SectionLabel>
          <Heading id="capabilities-heading" fontFamily={'heading'} fontSize={{ base: '3xl', md: '5xl' }} color={'fg.default'}>
            {content.capabilitiesTitle}
          </Heading>
        </Stack>
        <SimpleGrid columns={{ base: 1, lg: 3 }} gap={5}>
          {capabilities.map((capability) => (
            <SurfaceCard key={capability.number} p={{ base: 6, md: 7 }} boxShadow="none">
              <Stack gap={5}>
              <Text fontFamily={'mono'} fontSize="sm" color={'accent.default'}>{capability.number}</Text>
              <Heading as="h3" fontFamily={'heading'} fontSize="2xl" color={'fg.default'}>{capability.title}</Heading>
              <Text fontFamily={'body'} fontSize="lg" color={'fg.muted'}>{capability.desc}</Text>
              <Button asChild variant="outline" colorPalette="brand" alignSelf="flex-start" whiteSpace="normal" h="auto" minH="40px" py={2}><Link to={`/portfolio?category=${capability.category}`}>{capability.linkLabel} <FaArrowRight /></Link></Button>
              </Stack>
            </SurfaceCard>
          ))}
        </SimpleGrid>
      </Box>
    </Box>
  )
}

export function HomeContent({ content }) {
  return <>
    <Hero content={content} />
    <FeaturedWork content={content} />
    <Capabilities content={content} />
  </>
}

export default function Home() {
  const [content, setContent] = useState(() => normalizeHomeContent())
  useEffect(() => {
    let active = true
    getPublicResume().then(data => { if (active) { setContent(normalizeHomeContent(data?.homeContent)) } }).catch(() => {})
    return () => { active = false }
  }, [])
  return (
    <>
      <Helmet>
        <title>{siteTitle}</title>
        <meta name="description" content="Portfolio of Preston Ukandu, a data science and sports analytics practitioner building decision-ready dashboards, models, and reproducible analytical workflows." />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={siteTitle} />
        <meta property="og:description" content="Explore data science, decision intelligence, and sports analytics projects by Preston Ukandu." />
        <meta property="og:url" content={absoluteUrl('/')} />
        <meta property="og:image" content={absoluteUrl('/personalportfolio.png')} />
        <meta name="twitter:card" content="summary_large_image" />
      </Helmet>
      <HomeContent content={content} />
    </>
  )
}
