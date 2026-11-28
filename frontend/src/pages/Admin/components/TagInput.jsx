import React, { useEffect, useId, useState } from 'react'
import { Box, TagsInput, Text } from '@chakra-ui/react'

const parseItems = (value, commitOnComma) => String(value || '')
  .split(commitOnComma ? /[,\n]/ : /\n/)
  .map((item) => item.trim())
  .filter(Boolean)

export default function TagInput({ value, onChange, name, placeholder, ariaLabel, emptyText = 'No items added yet.', delimiter = ', ', commitOnComma = true, suggestions = [], maxItems }) {
  const [draft, setDraft] = useState('')
  const items = parseItems(value, commitOnComma)
  const suggestionsId = useId()

  useEffect(() => {
    if (!value) setDraft('')
  }, [value])

  const updateItems = (nextValues) => {
    const next = []
    nextValues.flatMap((item) => parseItems(item, commitOnComma)).forEach((item) => {
      const canonical = suggestions.find((suggestion) => suggestion.toLowerCase() === item.toLowerCase()) || item
      if (!next.some((existing) => existing.toLowerCase() === canonical.toLowerCase()) && (!maxItems || next.length < maxItems)) {
        next.push(canonical)
      }
    })
    onChange(next.join(delimiter))
    if (nextValues.length > items.length) setDraft('')
  }

  return (
    <Box w="full">
      <TagsInput.Root
        colorPalette="brand"
        value={items}
        onValueChange={({ value: next }) => updateItems(next)}
        delimiter={commitOnComma ? ',' : '\n'}
        blurBehavior="clear"
        editable={false}
      >
        <TagsInput.Control minH="44px" gap={2} bg="bg.surface" borderColor="border.subtle" borderRadius="md" px={3} py={2} _focusWithin={{ borderColor: 'brand.focusRing', boxShadow: '0 0 0 1px var(--chakra-colors-brand-focus-ring)' }}>
          {items.map((item, index) => (
            <TagsInput.Item key={item} index={index} value={item}>
              <TagsInput.ItemPreview borderRadius="full">
                <TagsInput.ItemText>{item}</TagsInput.ItemText>
                <TagsInput.ItemDeleteTrigger aria-label={`Remove ${item}`} />
              </TagsInput.ItemPreview>
            </TagsInput.Item>
          ))}
          <TagsInput.Input
            name={name}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => {
              if (draft.trim()) updateItems([...items, draft])
              setDraft('')
            }}
            onKeyDownCapture={(event) => {
              if (event.key === 'Backspace' && !draft && items.length) {
                event.preventDefault()
                event.stopPropagation()
                updateItems(items.slice(0, -1))
              } else if (event.key === 'Enter' || (commitOnComma && event.key === ',')) {
                event.preventDefault()
                event.stopPropagation()
                updateItems([...items, draft])
                setDraft('')
              }
            }}
            placeholder={items.length ? 'Add another?' : placeholder}
            aria-label={ariaLabel || placeholder}
            list={suggestions.length ? suggestionsId : undefined}
            flex="1 1 150px"
            minW="120px"
          />
        </TagsInput.Control>
      </TagsInput.Root>
      {suggestions.length ? (
        <datalist id={suggestionsId}>
          {suggestions.map((suggestion) => <option key={suggestion} value={suggestion} />)}
        </datalist>
      ) : null}
      {!items.length && !draft ? <Text mt={1.5} fontSize="xs" color="fg.muted">{emptyText}</Text> : null}
    </Box>
  )
}
