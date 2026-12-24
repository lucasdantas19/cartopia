import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, FlatList, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { Link, useFocusEffect, useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'
import { IllustratedEmptyState } from '../../src/components/IllustratedEmptyState'
import { CartopiaHeader } from '../../src/components/CartopiaHeader'
import { Card, StatusBadge } from '../../src/components/ui'
import { useSession } from '../../src/context/SessionContext'
import { fetchAccountDeliveries, type SentDeliveryFilters } from '../../src/api'
import type { AccountDelivery, PaginationMeta } from '../../src/domain'
import { colors, fontFamilies } from '../../src/theme'
import { arrivalLabel, deliveryProgressPercent, deliveryStatusLabel, deliveryStatusTone } from '../../src/trackingDisplay'

type Filter = 'all' | 'journey' | 'delivered'

function SentCard({ delivery, onPress }: { delivery: AccountDelivery; onPress: () => void }) {
  const progress = deliveryProgressPercent(delivery.progress)
  const delivered = delivery.status === 'DELIVERED'
  const arrival = arrivalLabel(delivery.arrives_at)

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Correspondência para ${delivery.recipient_name}, ${deliveryStatusLabel(delivery.status)}. Ver detalhes`}
      onPress={onPress}
    >
      <Card style={[styles.card, delivered && !delivery.delivery_confirmation_viewed_at && styles.newCard]}>
        <View style={styles.cardTop}>
          <View style={[styles.iconTile, delivered ? styles.successTile : styles.travelTile]}>
            <Svg fill="none" height={22} stroke={delivered ? '#116B4B' : '#096B83'} strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} viewBox="0 0 24 24" width={22}>
              {delivered ? <Path d="m5 12 4 4L19 6" /> : <Path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13" />}
            </Svg>
          </View>
          <View style={styles.cardCopy}>
            <Text numberOfLines={1} style={styles.recipient}>Para {delivery.recipient_name}</Text>
            <Text numberOfLines={1} style={styles.cardSubtitle}>
              {delivered
                ? `Entregue em ${arrival ?? 'data indisponível'}`
                : arrival
                  ? `Chegada prevista ${arrival}`
                  : 'Jornada iniciada'}
            </Text>
          </View>
          <StatusBadge label={delivered ? 'Entregue' : deliveryStatusLabel(delivery.status)} tone={deliveryStatusTone(delivery.status)} />
        </View>
        {delivered ? (
          <View style={styles.confirmationRow}>
            <Text style={[styles.confirmation, delivery.delivery_confirmation_viewed_at ? styles.confirmationSeen : null]}>
              {delivery.delivery_confirmation_viewed_at ? '✓ Confirmação visualizada' : '● Nova confirmação de entrega'}
            </Text>
            <Text style={styles.detailsLink}>Ver detalhes ›</Text>
          </View>
        ) : (
          <>
            <View style={styles.progressHeading}>
              <Text style={styles.progressLabel}>Progresso estimado</Text>
              <Text style={styles.progressPercent}>{progress}%</Text>
            </View>
            <View
              accessibilityRole="progressbar"
              accessibilityLabel="Progresso estimado da jornada"
              accessibilityValue={{ min: 0, max: 100, now: progress }}
              style={styles.progressTrack}
            >
              <View style={[styles.progressValue, { width: `${progress}%` }]} />
            </View>
            <Text style={styles.detailsLink}>Acompanhar jornada ›</Text>
          </>
        )}
        {delivered && delivery.opened_at ? <Text style={styles.openedLabel}>✉ Correspondência aberta pelo destinatário</Text> : null}
      </Card>
    </Pressable>
  )
}

export default function SentTab() {
  const router = useRouter()
  const { session, loading: sessionLoading, sessionExpired } = useSession()
  const [items, setItems] = useState<AccountDelivery[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [dateOpen, setDateOpen] = useState(false)
  const [recentPeriod, setRecentPeriod] = useState(false)
  const requestId = useRef(0)

  const dateFilters: SentDeliveryFilters = recentPeriod ? {
    sentFrom: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    sentTo: new Date().toISOString().slice(0, 10),
  } : {}
  const load = useCallback(async (nextPage = page, refresh = false) => {
    const request = ++requestId.current
    if (!session) {
      setItems([])
      setMeta(null)
      setLoading(false)
      return
    }
    setError('')
    setLoading(!refresh)
    setRefreshing(refresh)
    if (!refresh) {
      setItems([])
      setMeta(null)
    }
    try {
      const response = await fetchAccountDeliveries(session.token, nextPage, 20, {
        ...dateFilters,
        search: debouncedSearch.trim() || undefined,
        status: filter === 'all' ? undefined : filter,
      })
      if (requestId.current !== request) return
      setItems(response.data)
      setMeta(response.meta)
      setPage(response.meta.current_page)
    } catch (caught) {
      if (requestId.current === request) {
        setError(caught instanceof Error ? caught.message : 'Não foi possível carregar seus envios.')
      }
    } finally {
      if (requestId.current === request) {
        setLoading(false)
        setRefreshing(false)
      }
    }
  }, [dateFilters.sentFrom, dateFilters.sentTo, debouncedSearch, filter, page, session?.token])

  useFocusEffect(useCallback(() => { void load(1) }, [session?.token]))

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(timeout)
  }, [search])

  useEffect(() => {
    if (!session) return
    setPage(1)
    void load(1)
  }, [debouncedSearch, filter, recentPeriod])

  function renderEmptyState() {
    if (sessionLoading || loading) {
      return <ActivityIndicator color={colors.primary} style={styles.loader} />
    }
    if (error) {
      return (
        <View style={styles.messagePanel}>
          <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => void load(page)}>
            <Text style={styles.actionText}>Tentar novamente</Text>
          </Pressable>
        </View>
      )
    }
    if (!session) {
      return (
        <IllustratedEmptyState
          kind="delivery"
          title={sessionExpired ? 'Sua sessão terminou' : 'Entre para ver seus envios'}
          description="As cartas associadas à sua conta aparecem aqui."
          actionLabel="Entrar ou criar conta"
          onAction={() => router.push('/auth')}
        />
      )
    }
    if (meta?.total === 0 && (search.trim() || filter !== 'all' || recentPeriod)) {
      return (
        <IllustratedEmptyState
          kind="delivery"
          title="Nenhuma correspondência encontrada"
          description="Ajuste a busca ou os filtros para ver outros envios."
          actionLabel="Limpar filtros"
          onAction={() => { setSearch(''); setFilter('all'); setRecentPeriod(false) }}
        />
      )
    }
    if (meta?.total === 0) {
      return (
        <IllustratedEmptyState
          kind="delivery"
          title="Nenhuma carta enviada"
          description="Comece uma nova jornada enviando uma carta para alguém especial."
          actionLabel="Escrever uma carta"
          onAction={() => router.push('/create')}
        />
      )
    }
    return null
  }

  function renderListHeader() {
    return (
      <View>
        <CartopiaHeader />
        <Text style={styles.title}>Envios</Text>
        <Text style={styles.intro}>Acompanhe suas cartas enviadas</Text>
        <View style={styles.searchRow}>
          <TextInput
            accessibilityLabel="Buscar correspondências enviadas"
            onChangeText={setSearch}
            placeholder="Buscar pelo destinatário..."
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
            value={search}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Filtrar por período"
            accessibilityState={{ selected: recentPeriod }}
            onPress={() => setDateOpen(true)}
            style={[styles.calendarButton, recentPeriod && styles.calendarButtonActive]}
          >
            <Text style={styles.calendarGlyph}>▦</Text>
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {([{ id: 'all', label: 'Todas' }, { id: 'journey', label: 'Em jornada' }, { id: 'delivered', label: 'Entregues' }] as const).map((option) => (
            <Pressable
              key={option.id}
              accessibilityRole="button"
              accessibilityState={{ selected: filter === option.id }}
              onPress={() => setFilter(option.id)}
              style={[styles.filterChip, filter === option.id && styles.filterChipActive]}
            >
              <Text style={[styles.filterText, filter === option.id && styles.filterTextActive]}>{option.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {sessionExpired ? (
          <View style={styles.messagePanel}>
            <Text style={styles.errorText}>Sua sessão terminou. Entre novamente para ver seus envios.</Text>
            <Link href="/auth" style={styles.actionText}>Entrar novamente</Link>
          </View>
        ) : undefined}
      </View>
    )
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <FlatList
        contentContainerStyle={styles.listContent}
        data={session && !loading && !error ? items : []}
        keyExtractor={(item) => item.public_id}
        ListEmptyComponent={renderEmptyState}
        ListFooterComponent={session && !loading && !error && meta && meta.last_page > 1 ? (
          <View style={styles.pagination}>
            <Pressable disabled={page <= 1} onPress={() => void load(page - 1)}><Text style={styles.actionText}>‹ Anterior</Text></Pressable>
            <Text style={styles.pageLabel}>Página {page} de {meta.last_page}</Text>
            <Pressable disabled={page >= meta.last_page} onPress={() => void load(page + 1)}><Text style={styles.actionText}>Próxima ›</Text></Pressable>
          </View>
        ) : undefined}
        ListHeaderComponent={renderListHeader}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(page, true)} tintColor={colors.primary} />}
        renderItem={({ item }) => (
          <SentCard
            delivery={item}
            onPress={() => router.push({ pathname: '/track', params: { publicId: item.public_id, fromAccount: 'sender' } })}
          />
        )}
      />
      <Modal animationType="slide" onRequestClose={() => setDateOpen(false)} transparent visible={dateOpen}>
        <Pressable style={styles.modalBackdrop} onPress={() => setDateOpen(false)}>
          <View style={styles.dateSheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Período dos envios</Text>
            <Text style={styles.intro}>Escolha quais correspondências deseja ver.</Text>
            <Pressable
              style={styles.periodOption}
              onPress={() => {
                setRecentPeriod(false)
                setDateOpen(false)
              }}
            >
              <Text style={styles.periodText}>Qualquer período</Text>
              <Text>{!recentPeriod ? '●' : '○'}</Text>
            </Pressable>
            <Pressable
              style={styles.periodOption}
              onPress={() => {
                setRecentPeriod(true)
                setDateOpen(false)
              }}
            >
              <Text style={styles.periodText}>Últimos 30 dias</Text>
              <Text>{recentPeriod ? '●' : '○'}</Text>
            </Pressable>
            <Pressable style={styles.clearAction} onPress={() => { setRecentPeriod(false); setDateOpen(false) }}><Text style={styles.actionText}>Limpar período</Text></Pressable>
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    flexGrow: 1,
    padding: 18,
    paddingBottom: 32,
  },
  title: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 28,
    marginTop: 12,
  },
  intro: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 3,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 18,
  },
  searchInput: {
    flex: 1,
    minHeight: 46,
    borderColor: colors.line,
    borderRadius: 13,
    borderWidth: 1,
    backgroundColor: colors.surface,
    color: colors.ink,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    paddingHorizontal: 14,
  },
  calendarButton: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: 13,
    borderWidth: 1,
    justifyContent: 'center',
    width: 46,
  },
  calendarButtonActive: {
    backgroundColor: colors.brandVioletTint,
    borderColor: colors.primary,
  },
  calendarGlyph: {
    color: colors.primary,
    fontSize: 22,
  },
  filters: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  filterChip: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: 10,
    borderWidth: 1,
    flexShrink: 0,
    height: 36,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterText: {
    color: colors.muted,
    fontFamily: fontFamilies.semiBold,
    fontSize: 13,
  },
  filterTextActive: {
    color: colors.surface,
  },
  card: {
    borderRadius: 17,
    marginBottom: 12,
    padding: 14,
  },
  newCard: {
    backgroundColor: colors.unread,
    borderColor: colors.unreadBorder,
  },
  cardTop: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  iconTile: {
    alignItems: 'center',
    borderRadius: 13,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  travelTile: {
    backgroundColor: '#E1F8FC',
  },
  successTile: {
    backgroundColor: '#DDF8EC',
  },
  cardCopy: {
    flex: 1,
    minWidth: 0,
  },
  recipient: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 15,
  },
  cardSubtitle: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    marginTop: 3,
  },
  progressHeading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  progressLabel: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 12,
  },
  progressPercent: {
    color: colors.primary,
    fontFamily: fontFamilies.bold,
    fontSize: 13,
  },
  progressTrack: {
    backgroundColor: colors.brandVioletTint,
    borderRadius: 99,
    height: 6,
    marginTop: 7,
    overflow: 'hidden',
  },
  progressValue: {
    backgroundColor: colors.primary,
    borderRadius: 99,
    height: 6,
  },
  confirmationRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  confirmation: {
    color: colors.notification,
    fontFamily: fontFamilies.bold,
    fontSize: 12,
  },
  confirmationSeen: {
    color: colors.muted,
    fontFamily: fontFamilies.semiBold,
  },
  detailsLink: {
    alignSelf: 'flex-end',
    color: colors.primary,
    fontFamily: fontFamilies.semiBold,
    fontSize: 12,
    marginTop: 10,
  },
  openedLabel: {
    color: colors.cyan,
    fontFamily: fontFamilies.semiBold,
    fontSize: 12,
    marginTop: 8,
  },
  loader: {
    marginVertical: 28,
  },
  messagePanel: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: 15,
    borderWidth: 1,
    marginTop: 14,
    padding: 16,
  },
  errorText: {
    color: colors.notification,
    fontFamily: fontFamilies.semiBold,
    fontSize: 14,
    lineHeight: 20,
  },
  actionText: {
    color: colors.primary,
    fontFamily: fontFamilies.bold,
    fontSize: 14,
    marginTop: 10,
  },
  emptyPanel: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: 18,
    borderWidth: 1,
    marginTop: 12,
    padding: 22,
  },
  emptyIcon: {
    alignItems: 'center',
    backgroundColor: colors.brandVioletTint,
    borderRadius: 28,
    height: 88,
    justifyContent: 'center',
    width: 88,
  },
  emptyPlane: {
    color: colors.primary,
    fontSize: 36,
  },
  emptyTitle: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 18,
    marginTop: 12,
    textAlign: 'center',
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 12,
    marginTop: 18,
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  primaryText: {
    color: colors.surface,
    fontFamily: fontFamilies.bold,
    fontSize: 14,
  },
  pagination: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  pageLabel: {
    color: colors.muted,
    fontSize: 13,
  },
  modalBackdrop: {
    backgroundColor: 'rgba(37,22,56,.36)',
    flex: 1,
    justifyContent: 'flex-end',
  },
  dateSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 22,
    paddingBottom: 34,
  },
  sheetHandle: {
    alignSelf: 'center',
    backgroundColor: colors.line,
    borderRadius: 4,
    height: 4,
    marginBottom: 16,
    width: 36,
  },
  sheetTitle: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 20,
  },
  periodOption: {
    alignItems: 'center',
    borderBottomColor: colors.line,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 50,
  },
  periodText: {
    color: colors.ink,
    fontFamily: fontFamilies.semiBold,
    fontSize: 15,
  },
  clearAction: {
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
    marginTop: 8,
  },
})
