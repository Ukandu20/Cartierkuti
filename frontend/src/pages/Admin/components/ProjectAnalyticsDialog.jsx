import React from 'react'
import { Box, Button, Card, CloseButton, Dialog, Flex, Heading, Portal, SimpleGrid, Stack, Stat, Status, Text } from '@chakra-ui/react'
import { niceDate } from '@/utils/formatDate'
import { getProjectRating } from '@/utils/projectRatings'
import ActivityCard from '../activity'
import { getProjectVisibility } from '../adminDashboardUtils'

function Metric({ label, value, hint }) {
  return <Card.Root bg="bg.subtle" boxShadow="none"><Card.Body p={4}>
    <Stat.Root><Stat.Label>{label}</Stat.Label><Stat.ValueText fontSize="2xl">{value}</Stat.ValueText>{hint ? <Stat.HelpText>{hint}</Stat.HelpText> : null}</Stat.Root>
  </Card.Body></Card.Root>
}

export default function ProjectAnalyticsDialog({ open, onOpenChange, project, activities, loading, error, onRetry, onBack, onClose, dialogBg, dialogBorder, closeHoverBg }) {
  const { avgStars, reviewCount } = getProjectRating(project || {})
  const visibility = getProjectVisibility(project || {})
  return (
    <Dialog.Root placement="center" open={open} onOpenChange={onOpenChange}>
      <Portal><Dialog.Backdrop bg="blackAlpha.600" backdropFilter="blur(3px)" /><Dialog.Positioner p={4}>
        <Dialog.Content w="full" maxW="700px" maxH="calc(100dvh - 2rem)" bg={dialogBg} color="fg.default" borderWidth="1px" borderColor={dialogBorder}>
          <Dialog.Header borderBottomWidth="1px" borderColor={dialogBorder} pr={14}>
            <Box><Text fontSize="xs" color="accent.default" textTransform="uppercase" letterSpacing="0.1em" fontWeight="semibold">Project analytics</Text>
              <Dialog.Title fontFamily="body" fontSize="xl" fontWeight="bold">{project?.title || 'Project analytics'}</Dialog.Title></Box>
            <Dialog.CloseTrigger asChild><CloseButton aria-label="Close project details" position="absolute" right={4} top={4} _hover={{ bg: closeHoverBg }} /></Dialog.CloseTrigger>
          </Dialog.Header>
          <Dialog.Body overflowY="auto" py={5}>
            {project ? <Stack gap={5}>
              <Text fontSize="sm" color="fg.muted">All-time outbound clicks combine live-project and source-code link clicks.</Text>
              <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
                <Metric label="Outbound clicks" value={project.views || 0} />
                <Metric label="Average rating" value={reviewCount ? `${avgStars.toFixed(1)} / 5` : 'No reviews yet'} hint={reviewCount ? `${reviewCount} ${reviewCount === 1 ? 'review' : 'reviews'}` : undefined} />
              </SimpleGrid>
              <Flex gap={4} wrap="wrap" fontSize="sm">
                <Status.Root colorPalette="blue"><Status.Indicator />{project.status || 'Status not set'}</Status.Root>
                <Status.Root colorPalette={visibility === 'public' ? 'green' : visibility === 'pending' ? 'orange' : 'gray'}><Status.Indicator />{visibility === 'public' ? 'Public' : visibility === 'pending' ? 'Pending completion' : 'Hidden'}</Status.Root>
                <Status.Root colorPalette={project.featured ? 'yellow' : 'gray'}><Status.Indicator />{project.featured ? 'Featured' : 'Not featured'}</Status.Root>
              </Flex>
              <Box><Heading as="h3" fontFamily="body" fontSize="lg" mb={3}>Recent activity</Heading>
                {loading ? <Text color="fg.muted" role="status">Loading activity...</Text> : error ? <Box role="alert"><Text color="fg.error">{error}</Text><Button size="sm" variant="outline" mt={3} onClick={onRetry}>Retry activity</Button></Box> : activities.length ? <Stack gap={2}>
                  {activities.map((activity) => <ActivityCard key={activity.id || activity._id} type={activity.type} title={activity.title} timestamp={niceDate(activity.timestamp || activity.createdAt)} detail={activity.detail} />)}
                </Stack> : <Text color="fg.muted">No recent activity for this project.</Text>}
              </Box>
            </Stack> : <Text color="fg.muted">No project selected.</Text>}
          </Dialog.Body>
          <Dialog.Footer borderTopWidth="1px" borderColor={dialogBorder}>{onBack ? <Button variant="outline" onClick={onBack}>Back to analytics</Button> : null}<Button variant="ghost" onClick={onClose}>Close</Button></Dialog.Footer>
        </Dialog.Content>
      </Dialog.Positioner></Portal>
    </Dialog.Root>
  )
}
