import { Image, Pressable, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { colors, elevation, radii } from '../theme'
import { useSession } from '../context/SessionContext'
import { TabIcon } from './TabIcon'

export function CartopiaHeader() {
  const router = useRouter()
  const { session } = useSession()

  return (
    <View style={styles.header}>
      <View style={styles.brand}>
        <Image
          accessibilityLabel="Cartopia"
          resizeMode="contain"
          source={require('../../assets/brand/logo-horizontal.png')}
          style={styles.logo}
        />
      </View>
      <View style={styles.actions}>
        <Pressable
          accessibilityLabel={session ? 'Perfil e configurações' : 'Entrar ou criar conta'}
          accessibilityRole="button"
          onPress={() => router.push(session ? '/account' : '/auth')}
          style={styles.profileButton}
        >
          <TabIcon name="account" color={colors.primary} />
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
    minHeight: 57,
  },
  brand: {
    alignItems: 'center',
    height: 48,
    justifyContent: 'center',
  },
  actions: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  profileButton: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    ...elevation.card,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  logo: {
    height: 48,
    width: 174,
  },
})
