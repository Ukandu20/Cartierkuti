'use client'

import React from 'react'
import {
  Badge,
  Box,
  Button,
  Card,
  CloseButton,
  Dialog,
  Flex,
  Heading,
  HStack,
  Icon,
  Portal,
  SimpleGrid,
  Stack,
  Text,
} from '@chakra-ui/react'
import {
  FaArrowRight,
  FaStar,
} from 'react-icons/fa'
import { interactiveSurfaceStyles } from '@/components/ui/DesignSystem'
import ProjectDetails from './ProjectDetails'
import ProjectImage from '@/components/ui/ProjectImage'
import { getProjectRating } from '@/utils/projectRatings'

const formatProjectDate = (value) => {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric' }).format(date)
}

export default function ProjectCard({
  project,
  hitAndOpen,
  onReviewSaved,
  featured = false,
}) {
  const allTechnologies = project.tools?.length ? project.tools : project.languages || []
  const technologies = allTechnologies.slice(0, 4)
  const remainingTechnologies = allTechnologies.length - technologies.length
  const projectDate = formatProjectDate(project.lastUpdatedDate || project.createdDate)
  const { avgStars, reviewCount } = getProjectRating(project)
  const hasReviews = reviewCount > 0

  return (
    <Dialog.Root size="xl" placement="center" motionPreset="slide-in-bottom">
      <Card.Root
        as="article"
        w="full"
        maxW={featured ? '900px' : '320px'}
        mx="auto"
        h="full"
        color={'fg.default'}
        {...interactiveSurfaceStyles}
        overflow="hidden"
      >
        <SimpleGrid columns={{ base: 1, lg: featured ? 2 : 1 }} h="full">
          <Box position="relative" bg={'bg.raised'} display="flex" alignItems="center" justifyContent="center" h={featured ? { base: '200px', md: '240px', lg: 'full' } : { base: '180px', md: '200px' }} minH={featured ? { lg: '240px' } : undefined}>
            <ProjectImage
              imageUrl={project.imageUrl}
              featured={featured}
              alt={`${project.title} project preview`}
              w="full"
              h="full"
              maxH={featured ? { base: '200px', md: '240px', lg: '280px' } : { base: '180px', md: '200px' }}
              objectFit="contain"
              loading="lazy"
            />
            {project.featured ? (
              <Badge position="absolute" top={4} left={4} bg="accent.default" color="brand.contrast" px={3} py={1} borderRadius="full">
                Featured
              </Badge>
            ) : null}
          </Box>

          <Stack p={{ base: 4, md: featured ? 6 : 5 }} gap={4} justify="space-between" minW="0">
            <Stack gap={3}>
              <Stack gap={2} align="start">
                <Text fontFamily={'mono'} fontSize="xs" color={'accent.default'} textTransform="uppercase" letterSpacing="0.14em">
                  {project.category || 'Project'}
                </Text>
                <HStack gap={2}>
                  {projectDate ? <Text fontFamily={'mono'} fontSize="xs" color={'fg.muted'}>{projectDate}</Text> : null}
                </HStack>
              </Stack>

              <Heading
                as="h3"
                fontFamily={'heading'}
                fontSize={featured ? { base: '2xl', md: '4xl' } : '2xl'}
                fontWeight="600"
                lineHeight="1.25"
                overflowWrap="break-word"
              >
                {project.title}
              </Heading>

              <Text color={'fg.muted'} fontSize={featured ? 'lg' : 'md'} lineHeight="1.7" lineClamp={featured ? 5 : 3}>
                {project.description || 'A closer look at the methods, tools, and decisions behind this project.'}
              </Text>

              {technologies.length ? (
                <Flex gap={2} wrap="wrap" aria-label="Project technologies">
                  {technologies.map((technology) => (
                    <Badge key={technology} bg={'accent.subtle'} color={'fg.default'} borderRadius="full" px={3} py={1} fontWeight="600">
                      {technology}
                    </Badge>
                  ))}
                  {remainingTechnologies > 0 ? <Badge variant="subtle" colorPalette="gray" borderRadius="full" px={3} py={1} aria-label={`${remainingTechnologies} more technologies`}>+{remainingTechnologies}</Badge> : null}
                </Flex>
              ) : null}

            </Stack>

            <Flex pt={2} borderTop="1px solid" borderColor={'border.subtle'} justify="space-between" align="center" gap={3} wrap="wrap">
              {hasReviews ? (
                <HStack gap={1} align="center" color="fg.muted" fontSize="sm" aria-label={`${avgStars.toFixed(1)} average rating`}>
                  <Icon as={FaStar} color="yellow.500" boxSize="3.5" flexShrink={0} display="block" aria-hidden="true" />
                  <Text lineHeight="1">{avgStars.toFixed(1)} {'\u00b7'} {reviewCount} review{reviewCount === 1 ? '' : 's'}</Text>
                </HStack>
              ) : null}
              <Dialog.Trigger asChild>
                <Button colorPalette="brand" size="sm">
                  View project <FaArrowRight />
                </Button>
              </Dialog.Trigger>
            </Flex>
          </Stack>
        </SimpleGrid>
      </Card.Root>

      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner p={{ base: 3, md: 6 }}>
          <Dialog.Content
            maxW="6xl"
            maxH="calc(100dvh - 2rem)"
            overflow="hidden"
            borderRadius="lg"
            border="1px solid"
            borderColor={'border.subtle'}
            bg={'bg.surface'}
            color={'fg.default'}
          >
            <Dialog.Header borderBottom="1px solid" borderColor={'border.subtle'} pr={16} py={5}>
              <Stack gap={1}>
                <Text fontFamily={'mono'} fontSize="xs" color={'accent.default'} textTransform="uppercase" letterSpacing="0.14em">
                  {project.category || 'Project case study'}
                </Text>
                <Dialog.Title fontFamily={'heading'} fontSize={{ base: '2xl', md: '3xl' }} lineHeight="1.25">
                  {project.title}
                </Dialog.Title>
              </Stack>
              <Dialog.CloseTrigger asChild>
                <CloseButton aria-label="Close case study" position="absolute" top={5} right={5} />
              </Dialog.CloseTrigger>
            </Dialog.Header>
            <Dialog.Body p={0} overflowY="auto">
              <ProjectDetails
                project={project}
                openLink={hitAndOpen}
                onReviewSaved={summary => onReviewSaved?.(project.id, summary)}
              />
            </Dialog.Body>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}
