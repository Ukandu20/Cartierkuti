import React from 'react'
import { Box, Card, Flex, SimpleGrid, Stat, Text } from '@chakra-ui/react'
import { interactiveSurfaceStyles } from '@/components/ui/DesignSystem'

const handleActionKey = (event, action, disabled) => {
  if (disabled || !action || !['Enter', ' '].includes(event.key)) return
  event.preventDefault()
  action()
}

const StatCard = ({ label, value, icon: IconComp, onClick, disabled, selected }) => {
  const interactive = Boolean(onClick) && !disabled
  return (
    <Card.Root
      as={onClick ? 'button' : 'div'}
      type={onClick ? 'button' : undefined}
      disabled={onClick ? disabled : undefined}
      aria-pressed={selected}
      onClick={onClick}
      textAlign="start"
      h="full"
      minH="80px"
      {...interactiveSurfaceStyles}
      borderColor={selected ? 'brand.focusRing' : 'border.subtle'}
      boxShadow={selected ? '0 0 0 1px var(--chakra-colors-brand-focus-ring)' : 'sm'}
      cursor={interactive ? 'pointer' : 'default'}
      _hover={interactive ? { transform: 'translateY(-2px)', boxShadow: 'md', borderColor: 'brand.border' } : {}}
      _focusVisible={{ outline: '2px solid', outlineColor: 'brand.focusRing', outlineOffset: '3px' }}
    >
      <Card.Body px={4} py={3} w="full">
        <Stat.Root size="md" h="full">
          <Flex align="center" justify="space-between" gap={3} h="full">
            <Box minW={0}>
              <Stat.Label fontSize="sm" fontWeight="semibold" color="fg.default">{label}</Stat.Label>
              <Stat.ValueText display="flex" mt={1} color="accent.default">{value}</Stat.ValueText>
            </Box>
            <Box display="grid" placeItems="center" boxSize="36px" flexShrink={0} borderRadius="md" bg="bg.subtle" borderWidth="1px" borderColor="border.subtle" color="accent.default">
              <IconComp size="1.2rem" aria-hidden="true" />
            </Box>
          </Flex>
        </Stat.Root>
      </Card.Body>
    </Card.Root>
  )
}

export const ActionCard = ({ label, value, desc, icon: IconComp, onClick, disabled }) => {
  const accent = 'accent.default'
  const border = 'border.subtle'
  const idleTxt = 'fg.muted'

  return (
    <Box
      p={5}
      h="full"
      minH="124px"
      display="flex"
      flexDirection="column"
      {...interactiveSurfaceStyles}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled || undefined}
      _hover={{
        borderColor: accent,
        boxShadow: 'md',
        transform: 'translateY(-2px)',
      }}
      transition="all 0.15s ease"
      _focusVisible={{ outline: '2px solid', outlineColor: accent, outlineOffset: '3px' }}
      onClick={!disabled ? onClick : undefined}
      onKeyDown={(event) => handleActionKey(event, onClick, disabled)}
      opacity={disabled ? 0.6 : 1}
      cursor={disabled ? 'not-allowed' : 'pointer'}
    >
      <Flex align="flex-start" justify="space-between" gap={4}>
        <Box>
          <Text fontSize="md" fontWeight="bold" mb={1}>{label}</Text>
          <Text fontSize="sm" color={idleTxt}>{desc}</Text>
        </Box>
        <Box
          display="grid"
          placeItems="center"
          boxSize="40px"
          borderRadius="md"
          bg="bg.subtle"
          borderWidth="1px"
          borderColor={border}
        >
          <IconComp size="1.25rem" color={accent} />
        </Box>
      </Flex>
      <Text mt="auto" pt={3} minH="28px" fontSize="xs" color={idleTxt} letterSpacing="0.08em" textTransform="uppercase">
        {value !== '' && value != null ? `${value} total` : ''}
      </Text>
    </Box>
  )
}

export default function DashboardStats({ statCards }) {
  return (
    <SimpleGrid columns={{ base: 1, md: 2, xl: 4 }} gap={4} alignItems="stretch">
      {statCards.map((card) => (
        <StatCard key={card.label} {...card} />
      ))}
    </SimpleGrid>
  )
}
