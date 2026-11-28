import React, { useMemo } from 'react'
import {
  Box,
  Button,
  Flex,
  Heading,
  IconButton,
  Input,
  Menu,
  NativeSelect,
  Portal,
  Stack,
  Status,
  Table,
  Text,
} from '@chakra-ui/react'
import { HiDotsVertical, HiEye, HiPencil, HiTrash } from 'react-icons/hi'
import PaginationControls from '@/components/pagination/pagination'
import ProjectImage from '@/components/ui/ProjectImage'
import { fieldStyles, interactiveSurfaceStyles, SurfaceCard } from '@/components/ui/DesignSystem'
import { calendarDate } from '@/utils/formatDate'
import { getProjectVisibility } from '../adminDashboardUtils'

const statusPalette = (status = '') => {
  const normalized = status.toLowerCase()
  if (normalized.includes('complete') || normalized.includes('finish')) return 'green'
  if (normalized.includes('progress') || normalized.includes('active')) return 'blue'
  return 'gray'
}

const ProjectStatus = ({ project }) => (
  <Status.Root colorPalette={statusPalette(project.status)} size="sm">
    <Status.Indicator />{project.status || 'Not set'}
  </Status.Root>
)

const FeaturedStatus = ({ project }) => (
  <Status.Root colorPalette={project.featured ? 'yellow' : 'gray'} size="sm">
    <Status.Indicator />{project.featured ? 'Featured' : 'Not featured'}
  </Status.Root>
)

const VisibilityStatus = ({ project }) => {
  const visibility = getProjectVisibility(project)
  const labels = { hidden: 'Hidden', pending: 'Pending completion', public: 'Public' }
  const colors = { hidden: 'gray', pending: 'orange', public: 'green' }
  return <Status.Root colorPalette={colors[visibility]} size="sm"><Status.Indicator />{labels[visibility]}</Status.Root>
}

const projectDate = (project) => {
  const value = project.lastUpdatedDate || project.updatedAt || project.createdDate || project.createdAt
  if (!value) return '—'
  return calendarDate(value)
}

const ProjectIdentity = ({ project, compact = false }) => (
  <Flex align="center" gap={3} minW={0}>
    <Box
      boxSize={compact ? '40px' : '44px'}
      flexShrink={0}
      borderRadius="md"
      overflow="hidden"
      bg="bg.subtle"
      borderWidth="1px"
      borderColor="border.subtle"
    >
      {project.imageUrl ? (
        <ProjectImage imageUrl={project.imageUrl} thumbnail alt="" boxSize="full" objectFit="contain" />
      ) : (
        <Flex boxSize="full" align="center" justify="center" color="fg.muted" fontWeight="bold">
          {(project.title || 'P').slice(0, 1).toUpperCase()}
        </Flex>
      )}
    </Box>
    <Box minW={0}>
      <Text fontWeight="semibold" lineClamp={1}>{project.title || 'Untitled project'}</Text>
      <Text fontSize="xs" color="fg.muted" lineClamp={1}>{project.category || 'Uncategorized'}</Text>
    </Box>
  </Flex>
)

const ProjectActions = ({ project, onEdit, onDelete, onAnalytics, onToggleVisibility, changingVisibility }) => (
  <Menu.Root positioning={{ placement: 'bottom-end' }}>
    <Menu.Trigger asChild>
      <IconButton size="sm" variant="ghost" disabled={changingVisibility} aria-label={`Actions for ${project.title || 'project'}`}>
        <HiDotsVertical />
      </IconButton>
    </Menu.Trigger>
    <Portal>
      <Menu.Positioner>
        <Menu.Content minW="160px">
          <Menu.Item value="edit" onClick={() => onEdit(project)}>
            <HiPencil /> Edit
          </Menu.Item>
          <Menu.Item value="analytics" onClick={() => onAnalytics(project)}>
            <HiEye /> Analytics
          </Menu.Item>
          <Menu.Separator />
          <Menu.Item value="visibility" onClick={() => onToggleVisibility(project)}>
            <HiEye /> {project.visible === false ? (getProjectVisibility({ ...project, visible: true }) === 'pending' ? 'Show when completed' : 'Show on website') : 'Hide from website'}
          </Menu.Item>
          <Menu.Item value="delete" color="fg.error" onClick={() => onDelete(project)}>
            <HiTrash /> Delete
          </Menu.Item>
        </Menu.Content>
      </Menu.Positioner>
    </Portal>
  </Menu.Root>
)

const ProjectCard = ({ project, onEdit, onDelete, onAnalytics, onToggleVisibility, changingVisibility }) => (
  <Box p={4} {...interactiveSurfaceStyles}>
    <Flex justify="space-between" align="flex-start" gap={3}>
      <ProjectIdentity project={project} compact />
      <ProjectActions project={project} onEdit={onEdit} onDelete={onDelete} onAnalytics={onAnalytics} onToggleVisibility={onToggleVisibility} changingVisibility={changingVisibility} />
    </Flex>
    <Flex mt={4} gap={2} wrap="wrap">
      <ProjectStatus project={project} />
      <FeaturedStatus project={project} />
      <VisibilityStatus project={project} />
    </Flex>
    <Flex mt={4} pt={3} borderTopWidth="1px" borderColor="border.subtle" justify="space-between" gap={4}>
      <Box><Text fontSize="xs" color="fg.muted">Outbound clicks</Text><Text fontWeight="semibold">{project.views || 0}</Text></Box>
      <Box textAlign="right"><Text fontSize="xs" color="fg.muted">Updated</Text><Text fontSize="sm" fontWeight="medium">{projectDate(project)}</Text></Box>
    </Flex>
  </Box>
)

export default function ProjectTableSection({
  projects,
  paginatedProjects,
  filteredProjectCount,
  projectPage,
  projectPageCount,
  projectPageSize,
  onProjectPageChange,
  onOpenEdit,
  onConfirmDelete,
  onOpenAnalytics,
  onToggleVisibility,
  changingVisibility = false,
  visibilityFilter = 'all',
  onVisibilityFilterChange,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  categoryFilter,
  onCategoryFilterChange,
  onClearFilters,
  dialogBg,
  dialogBorder,
}) {
  const categories = useMemo(
    () => [...new Set(projects.map((project) => project.category).filter(Boolean))].sort(),
    [projects],
  )
  const hasFilters = Boolean(search || statusFilter !== 'all' || categoryFilter !== 'all' || visibilityFilter !== 'all')

  return (
    <SurfaceCard
      as="section"
      aria-labelledby="admin-projects-heading"
      borderColor={dialogBorder}
      overflow="hidden"
    >
      <Flex p={{ base: 4, md: 5 }} justify="space-between" align="center" wrap="wrap" gap={3} borderBottomWidth="1px" borderColor={dialogBorder}>
        <Box>
          <Heading as="h2" id="admin-projects-heading" fontFamily="body" fontSize="lg" fontWeight="bold" lineHeight="1.3">Projects</Heading>
          <Text mt={1} fontSize="sm" color="fg.muted">{filteredProjectCount} of {projects.length} projects</Text>
        </Box>
      </Flex>

      <Flex p={{ base: 4, md: 5 }} gap={2} align="center" wrap="nowrap" overflowX="auto" bg="bg.subtle" aria-label="Project search and filters">
        <Input
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search projects…"
          aria-label="Search projects"
          bg={dialogBg}
          {...fieldStyles}
          flex="2 1 200px" minW="160px"
        />
        <NativeSelect.Root flex="1 1 145px" minW="135px">
          <NativeSelect.Field value={statusFilter} onChange={(event) => onStatusFilterChange(event.target.value)} {...fieldStyles} aria-label="Filter by status">
            <option value="all">All statuses</option>
            <option value="Not Started">Not Started</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </NativeSelect.Field>
          <NativeSelect.Indicator />
        </NativeSelect.Root>
        <NativeSelect.Root flex="1 1 165px" minW="145px">
          <NativeSelect.Field value={categoryFilter} onChange={(event) => onCategoryFilterChange(event.target.value)} {...fieldStyles} aria-label="Filter by category">
            <option value="all">All categories</option>
            {categories.map((category) => <option key={category} value={category}>{category}</option>)}
          </NativeSelect.Field>
          <NativeSelect.Indicator />
        </NativeSelect.Root>
        <NativeSelect.Root flex="1 1 145px" minW="135px">
          <NativeSelect.Field value={visibilityFilter} onChange={(event) => onVisibilityFilterChange(event.target.value)} {...fieldStyles} aria-label="Filter by visibility">
            <option value="all">All visibility</option>
            <option value="public">Public projects</option>
            <option value="hidden">Hidden projects</option>
            <option value="pending">Pending completion</option>
          </NativeSelect.Field>
          <NativeSelect.Indicator />
        </NativeSelect.Root>
        {hasFilters && <Button size="sm" variant="ghost" flexShrink={0} onClick={onClearFilters}>Clear filters</Button>}
      </Flex>

      {paginatedProjects.length ? (
        <>
          <Box display={{ base: 'none', md: 'block' }} overflowX="auto">
            <Table.Root size="sm" variant="line">
              <Table.Header>
                <Table.Row>
                  <Table.ColumnHeader pl={5}>Project</Table.ColumnHeader>
                  <Table.ColumnHeader>Status</Table.ColumnHeader>
                  <Table.ColumnHeader>Featured</Table.ColumnHeader>
                  <Table.ColumnHeader textAlign="end">Outbound clicks</Table.ColumnHeader>
                  <Table.ColumnHeader>Visibility</Table.ColumnHeader>
                  <Table.ColumnHeader>Updated</Table.ColumnHeader>
                  <Table.ColumnHeader width="56px"><Text srOnly>Actions</Text></Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {paginatedProjects.map((project) => (
                  <Table.Row key={project.id || project._id}>
                    <Table.Cell pl={5} minW="240px"><ProjectIdentity project={project} /></Table.Cell>
                    <Table.Cell><ProjectStatus project={project} /></Table.Cell>
                    <Table.Cell><FeaturedStatus project={project} /></Table.Cell>
                    <Table.Cell textAlign="end" fontWeight="medium">{project.views || 0}</Table.Cell>
                    <Table.Cell><VisibilityStatus project={project} /></Table.Cell>
                    <Table.Cell whiteSpace="nowrap">{projectDate(project)}</Table.Cell>
                    <Table.Cell><ProjectActions project={project} onEdit={onOpenEdit} onDelete={onConfirmDelete} onAnalytics={onOpenAnalytics} onToggleVisibility={onToggleVisibility} changingVisibility={changingVisibility} /></Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </Box>
          <Stack display={{ base: 'flex', md: 'none' }} p={4} gap={3} bg="bg.subtle">
            {paginatedProjects.map((project) => (
              <ProjectCard key={project.id || project._id} project={project} onEdit={onOpenEdit} onDelete={onConfirmDelete} onAnalytics={onOpenAnalytics} onToggleVisibility={onToggleVisibility} changingVisibility={changingVisibility} />
            ))}
          </Stack>
        </>
      ) : (
        <Box py={12} px={5} textAlign="center">
          <Text fontWeight="semibold">{hasFilters ? 'No projects match these filters.' : 'No projects yet.'}</Text>
          <Text mt={1} fontSize="sm" color="fg.muted">{hasFilters ? 'Try changing or clearing the filters.' : 'Create your first project to get started.'}</Text>
          {hasFilters && <Button mt={4} size="sm" variant="outline" onClick={onClearFilters}>Clear filters</Button>}
        </Box>
      )}

      {projectPageCount > 1 && (
        <Flex justify="center" p={5} borderTopWidth="1px" borderColor={dialogBorder}>
          <PaginationControls count={filteredProjectCount} pageSize={projectPageSize} page={projectPage} onPageChange={onProjectPageChange} />
        </Flex>
      )}
    </SurfaceCard>
  )
}
