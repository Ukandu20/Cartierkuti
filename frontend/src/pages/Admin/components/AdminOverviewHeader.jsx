import React from 'react'
import { Box, Button, Flex, Heading, Text } from '@chakra-ui/react'
import { HiChartBar, HiCog, HiDocumentText, HiFolder, HiLogout, HiPlus } from 'react-icons/hi'
import { SurfaceCard } from '@/components/ui/DesignSystem'

export default function AdminOverviewHeader({ dialogBg, dialogBorder, onOpenCreate, onOpenCategories, onOpenAnalytics, onOpenAbout, onOpenHome, onOpenFooter, onOpenSecurity, onLogout }) {
  return (
    <SurfaceCard as="header" mb={6} p={{ base: 4, md: 6 }} bg={dialogBg} borderColor={dialogBorder}>
      <Flex justify="space-between" align={{ base: 'stretch', lg: 'center' }} direction={{ base: 'column', lg: 'row' }} gap={5}>
        <Box minW={0}>
          <Text fontSize="xs" fontWeight="semibold" letterSpacing="0.12em" textTransform="uppercase" color="accent.default">Admin overview</Text>
          <Heading as="h1" fontFamily="body" fontSize={{ base: '2xl', md: '3xl' }} fontWeight="bold" lineHeight="1.2" letterSpacing="-0.02em" mt={1}>Portfolio workspace</Heading>
          <Text mt={2} fontSize="sm" color="fg.muted" lineHeight="1.5">Manage projects, content, and performance in one place.</Text>
        </Box>
        <Flex gap={2} wrap="wrap" flexShrink={0}>
          <Button colorPalette="brand" onClick={onOpenCreate}><HiPlus /> New Project</Button>
          <Button variant="outline" colorPalette="brand" onClick={onOpenAnalytics}><HiChartBar /> Analytics</Button>
        </Flex>
      </Flex>
      <Flex as="nav" aria-label="Admin tools" gap={2} wrap="wrap" mt={5} pt={4} borderTopWidth="1px" borderColor="border.subtle">
        <Button size="sm" variant="ghost" onClick={onOpenCategories}><HiFolder /> Categories</Button>
        <Button size="sm" variant="ghost" onClick={onOpenAbout}><HiDocumentText /> Edit About</Button>
        <Button size="sm" variant="ghost" onClick={onOpenHome}><HiDocumentText /> Edit Home</Button>
        <Button size="sm" variant="ghost" onClick={onOpenFooter}><HiDocumentText /> Edit Footer</Button>
        <Button size="sm" variant="ghost" onClick={onOpenSecurity}><HiCog /> Security</Button>
        <Button size="sm" variant="ghost" colorPalette="red" onClick={onLogout}><HiLogout /> Log out</Button>
      </Flex>
    </SurfaceCard>
  )
}
