import React from 'react'
import { Box, Button, Card, CloseButton, Dialog, Flex, Heading, Portal, SimpleGrid, Stack, Stat, Text } from '@chakra-ui/react'
import { ErrorState, LoadingState } from '@/components/ui/StateFeedback'
import { getProjectVisibility } from '../adminDashboardUtils'

function Metric({ label, value, hint }) {
  return <Card.Root bg="bg.subtle" boxShadow="none"><Card.Body p={4}>
    <Stat.Root><Stat.Label>{label}</Stat.Label><Stat.ValueText fontSize="2xl">{value}</Stat.ValueText>{hint ? <Stat.HelpText>{hint}</Stat.HelpText> : null}</Stat.Root>
  </Card.Body></Card.Root>
}

export default function ActivityAnalyticsDialog({ open, onOpenChange, projects, analytics, loading, error, onRetry, onSelectProject, onClose, dialogBg, dialogBorder, closeHoverBg }) {
  const maxClicks = analytics.topViewed[0]?.views || 0
  const hidden = projects.filter((project) => getProjectVisibility(project) === 'hidden').length
  const pending = projects.filter((project) => getProjectVisibility(project) === 'pending').length
  const publicCount = projects.length - hidden - pending
  return (
    <Dialog.Root placement="center" open={open} onOpenChange={onOpenChange}>
      <Portal><Dialog.Backdrop bg="blackAlpha.600" backdropFilter="blur(3px)" /><Dialog.Positioner p={4}>
        <Dialog.Content w="full" maxW="760px" maxH="calc(100dvh - 2rem)" bg={dialogBg} color="fg.default" borderWidth="1px" borderColor={dialogBorder}>
          <Dialog.Header borderBottomWidth="1px" borderColor={dialogBorder} pr={14}>
            <Box><Dialog.Title fontFamily="body" fontSize="xl" fontWeight="bold">Project analytics</Dialog.Title>
              <Text fontSize="sm" color="fg.muted" mt={1}>All-time totals across all projects, including hidden projects.</Text></Box>
            <Dialog.CloseTrigger asChild><CloseButton aria-label="Close project analytics" position="absolute" right={4} top={4} _hover={{ bg: closeHoverBg }} /></Dialog.CloseTrigger>
          </Dialog.Header>
          <Dialog.Body overflowY="auto" py={5}>
            {loading ? <LoadingState label="Loading analytics..." compact /> : error ? <ErrorState title="Analytics unavailable" description={error} onRetry={onRetry} compact /> : !projects.length ? <Text color="fg.muted">No projects available yet.</Text> : <Stack gap={6}>
              <Text fontSize="sm" color="fg.muted">Outbound clicks combine live-project and source-code link clicks. They do not count case-study opens or unique visitors.</Text>
              <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
                <Metric label="Outbound clicks" value={analytics.totalViews} hint="All-time total" />
                <Metric label="Average clicks per project" value={analytics.avgViews} hint={`Across ${projects.length} projects`} />
                <Metric label="Featured projects" value={analytics.featured} />
                <Metric label="Total projects" value={projects.length} hint={`${publicCount} public, ${hidden} hidden, ${pending} pending completion`} />
              </SimpleGrid>
              <Box><Heading as="h3" fontFamily="body" fontSize="lg" mb={1}>Top projects by outbound clicks</Heading>
                <Text fontSize="sm" color="fg.muted" mb={3}>Select a project for its details.</Text>
                <Stack gap={2}>{analytics.topViewed.map((project, index) => {
                  const clicks = project.views || 0
                  return <Box as="button" type="button" key={project.id || project._id} onClick={() => onSelectProject(project)} textAlign="left" p={3} borderWidth="1px" borderColor="border.subtle" borderRadius="md" bg="bg.subtle" _hover={{ borderColor: 'brand.border' }} _focusVisible={{ outline: '2px solid', outlineColor: 'brand.focusRing', outlineOffset: '2px' }}>
                    <Flex justify="space-between" gap={3} align="start"><Box minW={0}><Text fontWeight="semibold" overflowWrap="anywhere">{index + 1}. {project.title || 'Untitled project'}</Text><Text fontSize="xs" color="fg.muted">{project.category || 'Uncategorized'}{getProjectVisibility(project) === 'hidden' ? ' (Hidden)' : getProjectVisibility(project) === 'pending' ? ' (Pending completion)' : ''}</Text></Box><Text flexShrink={0} fontWeight="bold">{clicks} {clicks === 1 ? 'click' : 'clicks'}</Text></Flex>
                    <Box mt={2} h="1.5" borderRadius="full" bg="bg.raised" aria-hidden="true"><Box h="full" borderRadius="full" bg="accent.default" w={`${maxClicks ? (clicks / maxClicks) * 100 : 0}%`} /></Box>
                  </Box>
                })}</Stack>
              </Box>
            </Stack>}
          </Dialog.Body>
          <Dialog.Footer borderTopWidth="1px" borderColor={dialogBorder}><Button variant="ghost" onClick={onClose}>Close</Button></Dialog.Footer>
        </Dialog.Content>
      </Dialog.Positioner></Portal>
    </Dialog.Root>
  )
}
