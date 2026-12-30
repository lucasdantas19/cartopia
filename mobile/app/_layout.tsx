import { Stack, useRouter } from 'expo-router'
import * as Notifications from 'expo-notifications'
import { useEffect } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { useFonts } from 'expo-font'
import {
  NunitoSans_400Regular,
  NunitoSans_600SemiBold,
  NunitoSans_700Bold,
} from '@expo-google-fonts/nunito-sans'
import { SessionProvider } from '../src/context/SessionContext'
import { colors } from '../src/theme'

export default function RootLayout() {
  const router = useRouter()
  const [fontsLoaded, fontError] = useFonts({
    NunitoSans_400Regular,
    NunitoSans_600SemiBold,
    NunitoSans_700Bold,
  })

  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as {
        publicId?: string
        token?: string
        role?: 'sender' | 'recipient'
      }
      if (!data.publicId || !data.token) return
      router.push({
        pathname: '/track',
        params: {
          publicId: data.publicId,
          token: data.token,
          fromAccount: data.role ?? '',
        },
      })
    })

    return () => subscription.remove()
  }, [router])

  if (!fontsLoaded && !fontError) {
    return (
      <View style={{ alignItems: 'center', backgroundColor: colors.background, flex: 1, justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    )
  }

  return (
    <SessionProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="unlock/[publicId]" options={{ presentation: 'modal' }} />
      </Stack>
    </SessionProvider>
  )
}
