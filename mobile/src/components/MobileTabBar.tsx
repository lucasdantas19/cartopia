import { colors, elevation, fontFamilies, radii, spacing } from '../theme'
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { TabIcon } from './TabIcon'
import { notificationBadgeText } from '../notificationBadge'

const labels: Record<string, string> = {
  index: 'Início',
  received: 'Recebidas',
  create: 'Nova carta',
  sent: 'Envios',
  map: 'Mapa',
}

const icons: Record<string, 'home' | 'letter' | 'delivery' | 'map' | 'plus'> = {
  index: 'home',
  received: 'letter',
  create: 'plus',
  sent: 'delivery',
  map: 'map',
}

type TabRoute = { key: string; name: string; params?: object }
type Props = {
  state: { index: number; routes: TabRoute[] }
  navigateToTab: (routeKey: string) => void
  unreadCount: number
  deliveryCount: number
}

export function MobileTabBar({ state, navigateToTab, unreadCount, deliveryCount }: Props) {
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()

  return (
    <View style={[styles.safeArea, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      <View accessibilityRole="tablist" style={styles.bar}>
        {state.routes.filter((route) => labels[route.name] && icons[route.name]).map((route) => {
          const focused = state.routes[state.index]?.key === route.key
          const count = route.name === 'received' ? unreadCount : route.name === 'sent' ? deliveryCount : 0
          const color = focused ? colors.primary : colors.muted
          const isCreate = route.name === 'create'

          return (
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={labels[route.name]}
              key={route.key}
              onPress={() => navigateToTab(route.key)}
              style={styles.item}
            >
              <View style={[styles.iconBox, isCreate && styles.createIconBox]}>
                <TabIcon name={icons[route.name]} color={isCreate ? colors.surface : color} />
                {count > 0 ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{notificationBadgeText(count)}</Text>
                  </View>
                ) : null}
              </View>
              <Text
                numberOfLines={1}
                style={[styles.label, isCreate && styles.createLabel, { color: isCreate ? colors.primaryDark : color }]}
              >
                {isCreate && width < 360 ? 'Nova' : labels[route.name]}
              </Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.background,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  bar: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.xl,
    borderWidth: 1,
    flexDirection: 'row',
    height: 72,
    overflow: 'visible',
    paddingHorizontal: spacing.xs,
    ...elevation.card,
  },
  item: {
    alignItems: 'center',
    flex: 1,
    minHeight: 56,
    gap: 3,
    justifyContent: 'center',
    minWidth: 0,
    overflow: 'visible',
  },
  iconBox: {
    alignItems: 'center',
    borderRadius: radii.md,
    height: 34,
    justifyContent: 'center',
    overflow: 'visible',
    position: 'relative',
    width: 34,
  },
  createIconBox: {
    backgroundColor: colors.primary,
    borderRadius: radii.pill,
  },
  label: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 11,
    lineHeight: 15,
  },
  createLabel: {
    fontFamily: fontFamilies.bold,
  },
  badge: {
    alignItems: 'center',
    backgroundColor: colors.notification,
    borderColor: colors.surface,
    borderRadius: 9,
    borderWidth: 1.5,
    height: 18,
    justifyContent: 'center',
    minWidth: 18,
    paddingHorizontal: 4,
    position: 'absolute',
    right: -5,
    top: -2,
  },
  badgeText: {
    color: colors.surface,
    fontFamily: fontFamilies.bold,
    fontSize: 9,
    lineHeight: 12,
  },
})
