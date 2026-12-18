import { useEffect } from 'react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useLinkingURL } from 'expo-linking'
import { ActivityIndicator } from 'react-native'
import { parseDeliveryLink } from '../../src/deepLinks'
import { colors } from '../../src/theme'

export default function DeliveryDeepLinkScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{ publicId?: string }>()
  const url = useLinkingURL()

  useEffect(() => {
    const parsed = url ? parseDeliveryLink(url) : null
    const matchingLink = parsed?.publicId === params.publicId ? parsed : null
    router.replace({
      pathname: '/track',
      params: {
        publicId: params.publicId,
        token: matchingLink?.token,
      },
    })
  }, [params.publicId, router, url])

  return <ActivityIndicator style={{ flex: 1 }} color={colors.primary} />
}
