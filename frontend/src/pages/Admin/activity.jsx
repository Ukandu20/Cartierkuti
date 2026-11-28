import React from 'react'
import { Box, Flex, Text } from '@chakra-ui/react'
import { HiPlus, HiPencil, HiTrash, HiEye } from 'react-icons/hi'


// Map activity types to icons
const iconMap = {
  Created: HiPlus,
  Updated: HiPencil,
  Deleted: HiTrash,
}

const fieldLabels = {
  categorySlug: 'category identifier',
  externalLink: 'external link',
  githubLink: 'GitHub link',
  liveDemoLink: 'live demo link',
  imageUrl: 'image',
  imageAssetId: 'image asset identifier',
  visible: 'visibility',
}

export function formatActivityDetail(detail) {
  if (!detail?.startsWith('Changed:')) return detail
  const fields = detail.slice('Changed:'.length).split(',').map((field) => field.trim()).filter(Boolean)
  if (!fields.length) return detail
  const labels = fields.map((field) => fieldLabels[field] || field.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase())
  return `Fields submitted: ${labels.join(', ')}`
}

export default function ActivityCard({ type, title, timestamp, detail }) {
  const IconComp = iconMap[type] || HiEye

  return (
    <Box bg="bg.subtle" borderWidth="1px" borderColor="border.subtle" borderRadius="md" p={3} minW={0}>
      <Flex justify="space-between" align="center" gap={3} wrap="wrap">
        <Flex align="center" gap={2} minW={0}>
          <Box as={IconComp} color="accent.default" flexShrink={0} aria-hidden="true" />
          <Text fontSize="sm" fontWeight="bold">{type}</Text>
        </Flex>
        <Text fontSize="xs" color="fg.muted">{timestamp}</Text>
      </Flex>
      <Text mt={2} fontSize="sm" fontWeight="semibold" overflowWrap="anywhere">{title}</Text>
      {detail ? <Text mt={1} fontSize="xs" color="fg.muted" lineHeight="1.5" overflowWrap="anywhere">{formatActivityDetail(detail)}</Text> : null}
    </Box>
  )
}
