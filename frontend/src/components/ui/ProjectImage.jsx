import React, { useEffect, useState } from 'react'
import { Image } from '@chakra-ui/react'
import { projectImageProps } from '@/utils/projectImages'

export default function ProjectImage({ imageUrl, detail, featured, thumbnail, alt, ...props }) {
  const [failedUrl, setFailedUrl] = useState(null)
  useEffect(() => { setFailedUrl(null) }, [imageUrl])
  const failed = Boolean(imageUrl) && failedUrl === imageUrl
  const image = projectImageProps(failed ? undefined : imageUrl, { detail, featured, thumbnail })

  return <Image {...image} {...props} alt={failed && alt ? `${alt} (image unavailable)` : alt} onError={() => {
    if (imageUrl && !failed) setFailedUrl(imageUrl)
  }} />
}
