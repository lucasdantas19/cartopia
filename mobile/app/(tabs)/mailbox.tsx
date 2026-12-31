import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ActivityIndicator,
  AppState,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'
import { useFocusEffect, useRouter } from 'expo-router'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { CartopiaHeader } from '../../src/components/CartopiaHeader'
import { IllustratedEmptyState } from '../../src/components/IllustratedEmptyState'
import { Button, Card, FormField, StatusBadge } from '../../src/components/ui'
import { useSession } from '../../src/context/SessionContext'
import {
  fetchIncomingDeliveries,
  fetchNotificationCounts,
  type IncomingDeliveryFilters,
} from '../../src/api'
import { colors, fontFamilies, radii, spacing } from '../../src/theme'
import type { AccountDelivery, PaginationMeta } from '../../src/domain'
import {
  makeMailboxDateFilter,
  mailboxOpenedFilter,
  mailboxDateOptions,
  pluralizedUnreadSubtitle,
  type MailboxDateFilter,
  type MailboxDatePreset,
  type MailboxOpeningFilter,
} from '../../src/mailboxFilters'

type OpeningFilter = MailboxOpeningFilter

const pageSize = 20

function formatDate(value: string | null) {
  if (!value) return 'Data não disponível'
  return new Date(value).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function dateInputValue(value: string | null | undefined) {
  if (!value) return ''
  const [year, month, day] = value.split('-')
  return `${day}/${month}/${year}`
}

function isFiltered(search: string, opened: OpeningFilter, date: MailboxDateFilter | null) {
  return search.trim().length > 0 || opened !== 'all' || date !== null
}

function SearchGlyph() {
  return (
    <Svg fill="none" height={20} stroke={colors.muted} strokeWidth={1.8} viewBox="0 0 24 24" width={20}>
      <Circle cx={10.8} cy={10.8} r={6.8} />
      <Path d="m16 16 5 5" strokeLinecap="round" />
    </Svg>
  )
}

function CalendarGlyph({ color }: { color: string }) {
  return (
    <Svg fill="none" height={22} stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} viewBox="0 0 24 24" width={22}>
      <RectCalendar />
      <Path d="M8 3v4m8-4v4M4 10h16M7 13h2m3 0h2m3 0h1m-11 4h2m3 0h2" />
    </Svg>
  )
}

function RectCalendar() {
  return <Path d="M5 5h14a2 2 0 0 1 2 2v12H3V7a2 2 0 0 1 2-2Zm3-2v4m8-4v4" />
}

function MailGlyph({ opened }: { opened: boolean }) {
  return (
    <Svg
      accessibilityElementsHidden
      fill="none"
      height={25}
      stroke={opened ? colors.primary : colors.surface}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.6}
      viewBox="0 0 24 24"
      width={25}
    >
      {opened ? (
        <>
          <Path d="M3 9.5 12 16l9-6.5M4 7l8-4 8 4M3 9v10h18V9" />
          <Path d="M3 19l7-6m11 6-7-6" />
        </>
      ) : (
        <>
          <Path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12H3z" />
          <Path d="m4 7 8 6 8-6" />
        </>
      )}
    </Svg>
  )
}

function MailboxCard({ delivery, onPress }: { delivery: AccountDelivery; onPress: () => void }) {
  const opened = Boolean(delivery.opened_at)
  const sender = delivery.sender_name?.trim() || 'Uma carta para você'
  const openedLabel = opened ? 'Aberta' : 'Não aberta'

  return (
    <Pressable
      accessibilityLabel={`Carta entregue e ${openedLabel.toLowerCase()}${delivery.sender_name ? ` de ${delivery.sender_name}` : ''}, recebida em ${formatDate(delivery.arrives_at)}`}
      accessibilityRole="button"
      onPress={onPress}
      android_ripple={{ color: opened ? colors.sand : colors.unreadBorder }}
      style={styles.letterPressable}
    >
      <Card style={[styles.letterCard, opened ? styles.openedCard : styles.unopenedCard]}>
        <View style={[styles.letterIcon, opened ? styles.openedIcon : styles.unopenedIcon]}>
          <MailGlyph opened={opened} />
        </View>
        <View style={styles.letterCopy}>
          <Text numberOfLines={1} style={styles.letterSender}>{sender}</Text>
          <Text numberOfLines={1} style={styles.letterDate}>Recebida em {formatDate(delivery.arrives_at)}</Text>
          <Text numberOfLines={1} style={styles.letterDescription}>Entrega concluída</Text>
        </View>
        <View style={styles.letterState}>
          <StatusBadge label={openedLabel} tone={opened ? 'neutral' : 'info'} />
          {!opened ? <View accessibilityLabel="Não aberta" style={styles.unopenedDot} /> : null}
        </View>
      </Card>
    </Pressable>
  )
}

export default function MailboxScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { session, loading: sessionLoading, sessionExpired } = useSession()
  const [letters, setLetters] = useState<AccountDelivery[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [unopenedCount, setUnopenedCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [openingFilter, setOpeningFilter] = useState<OpeningFilter>('all')
  const [searchText, setSearchText] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [dateFilter, setDateFilter] = useState<MailboxDateFilter | null>(null)
  const [dateSheetOpen, setDateSheetOpen] = useState(false)
  const [draftPreset, setDraftPreset] = useState<MailboxDatePreset>('any')
  const [draftStart, setDraftStart] = useState('')
  const [draftEnd, setDraftEnd] = useState('')
  const [dateError, setDateError] = useState('')
  const [reloadVersion, setReloadVersion] = useState(0)
  const requestId = useRef(0)
  const loadingMoreRef = useRef(false)
  const currentPage = meta?.current_page ?? 1
  const hasFilters = isFiltered(debouncedSearch, openingFilter, dateFilter)

  const requestFilters = useMemo<IncomingDeliveryFilters>(() => ({
    search: debouncedSearch.trim() || undefined,
    receivedFrom: dateFilter?.from,
    receivedTo: dateFilter?.to,
  }), [debouncedSearch, dateFilter])

  const loadUnreadCount = useCallback(async () => {
    if (!session) {
      setUnopenedCount(0)
      return
    }
    try {
      const response = await fetchNotificationCounts(session.token)
      setUnopenedCount(response.data.incoming)
    } catch {
      // A filtered list count is never used as a substitute for the global badge count.
    }
  }, [session?.token])

  useFocusEffect(useCallback(() => {
    void loadUnreadCount()
    setReloadVersion((version) => version + 1)
  }, [loadUnreadCount]))

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedSearch(searchText), 300)
    return () => clearTimeout(timeout)
  }, [searchText])

  useEffect(() => {
    if (!session) {
      setLetters([])
      setMeta(null)
      setLoading(false)
      return
    }

    const request = ++requestId.current
    setLoading(true)
    setLoadingMore(false)
    loadingMoreRef.current = false
    setError('')
    setLetters([])
    setMeta(null)

    const opened = mailboxOpenedFilter(openingFilter)

    void fetchIncomingDeliveries(session.token, 1, pageSize, opened, requestFilters)
      .then((response) => {
        if (requestId.current !== request) return
        setLetters(response.data)
        setMeta(response.meta)
      })
      .catch((caught: unknown) => {
        if (requestId.current !== request) return
        setError(caught instanceof Error ? caught.message : 'Não foi possível carregar sua caixa postal.')
      })
      .finally(() => {
        if (requestId.current === request) {
          setLoading(false)
          setRefreshing(false)
        }
      })

    return () => {
      if (requestId.current === request) requestId.current += 1
    }
  }, [session?.token, openingFilter, requestFilters, reloadVersion])

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void loadUnreadCount()
    })
    return () => subscription.remove()
  }, [loadUnreadCount])

  async function loadNextPage() {
    if (!session || !meta || loading || loadingMoreRef.current || currentPage >= meta.last_page) return

    const request = requestId.current
    const nextPage = currentPage + 1
    const opened = mailboxOpenedFilter(openingFilter)
    loadingMoreRef.current = true
    setLoadingMore(true)
    setError('')
    try {
      const response = await fetchIncomingDeliveries(session.token, nextPage, pageSize, opened, requestFilters)
      if (requestId.current !== request) return
      setLetters((current) => {
        const seen = new Set(current.map((item) => item.public_id))
        return [...current, ...response.data.filter((item) => !seen.has(item.public_id))]
      })
      setMeta(response.meta)
    } catch (caught) {
      if (requestId.current === request) {
        setError(caught instanceof Error ? caught.message : 'Não foi possível carregar mais cartas.')
      }
    } finally {
      loadingMoreRef.current = false
      if (requestId.current === request) setLoadingMore(false)
    }
  }

  function refreshList() {
    setRefreshing(true)
    setReloadVersion((version) => version + 1)
  }

  function openLetter(delivery: AccountDelivery) {
    if (
      delivery.status === 'DELIVERED'
      && !delivery.opened_at
      && (delivery.unlock_type === 'password' || delivery.unlock_type === 'hangman')
      && session?.token
    ) {
      router.push({
        pathname: '/unlock/[publicId]',
        params: {
          publicId: delivery.public_id,
          token: session.token,
          method: delivery.unlock_type,
          fromAccount: '1',
        },
      })
      return
    }

    router.push({
      pathname: '/correspondence/[publicId]',
      params: {
        publicId: delivery.public_id,
      },
    })
  }

  function openDateSheet() {
    setDraftPreset(dateFilter?.preset ?? 'any')
    setDraftStart(dateInputValue(dateFilter?.fromDate))
    setDraftEnd(dateInputValue(dateFilter?.toDate))
    setDateError('')
    setDateSheetOpen(true)
  }

  function applyDateFilter() {
    const nextFilter = makeMailboxDateFilter(draftPreset, new Date(), draftStart, draftEnd)
    if (!nextFilter) {
      setDateError('Informe um intervalo válido, sem datas futuras.')
      return
    }
    setDateFilter(nextFilter.preset === 'any' ? null : nextFilter)
    setDateError('')
    setDateSheetOpen(false)
  }

  function clearAllFilters() {
    setSearchText('')
    setDebouncedSearch('')
    setOpeningFilter('all')
    setDateFilter(null)
  }

  const renderHeader = (
    <View>
      <CartopiaHeader />
      <Text style={styles.pageTitle}>Caixa postal</Text>
      <Text style={styles.subtitle}>{pluralizedUnreadSubtitle(unopenedCount)}</Text>

      <View style={styles.searchRow}>
        <View style={styles.searchField}>
          <SearchGlyph />
          <TextInput
            accessibilityLabel="Buscar cartas recebidas"
            autoCapitalize="none"
            onChangeText={setSearchText}
            onSubmitEditing={() => setDebouncedSearch(searchText)}
            placeholder="Buscar cartas..."
            placeholderTextColor={colors.inactive}
            returnKeyType="search"
            style={styles.searchInput}
            value={searchText}
          />
          {searchText.length > 0 ? (
            <Pressable accessibilityLabel="Limpar busca" accessibilityRole="button" onPress={() => setSearchText('')} style={styles.clearSearch}>
              <Text style={styles.clearSearchText}>×</Text>
            </Pressable>
          ) : null}
        </View>
        <Pressable
          accessibilityLabel={dateFilter ? `Período: ${dateFilter.label}` : 'Filtrar por data'}
          accessibilityRole="button"
          onPress={openDateSheet}
          style={[styles.calendarButton, dateFilter && styles.calendarButtonActive]}
        >
          <CalendarGlyph color={colors.primary} />
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
        {([
          { key: 'all', label: 'Todas' },
          { key: 'unopened', label: unopenedCount > 0 ? `Não abertas (${unopenedCount})` : 'Não abertas' },
          { key: 'opened', label: 'Abertas' },
        ] as Array<{ key: OpeningFilter; label: string }>).map((filter) => {
          const active = openingFilter === filter.key
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              key={filter.key}
              onPress={() => setOpeningFilter(filter.key)}
              style={[styles.filterChip, active ? styles.filterChipActive : styles.filterChipInactive]}
            >
              <Text style={[styles.filterChipText, active ? styles.filterChipTextActive : styles.filterChipTextInactive]}>
                {filter.label}
              </Text>
            </Pressable>
          )
        })}
      </ScrollView>

      {dateFilter ? (
        <View style={styles.activeDateRow}>
          <Text style={styles.activeDateText}>{dateFilter.label}</Text>
          <Pressable accessibilityLabel="Remover filtro de data" accessibilityRole="button" onPress={() => setDateFilter(null)} style={styles.removeDateFilter}>
            <Text style={styles.removeDateFilterText}>×</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  )

  const renderEmpty = () => {
    if (sessionLoading || loading) {
      return (
        <View style={styles.skeletonList}>
          {[0, 1, 2].map((item) => (
            <View key={item} style={styles.skeletonCard}>
              <View style={styles.skeletonIcon} />
              <View style={styles.skeletonCopy}>
                <View style={styles.skeletonLine} />
                <View style={[styles.skeletonLine, styles.skeletonLineShort]} />
              </View>
            </View>
          ))}
        </View>
      )
    }
    if (error) {
      return (
        <Card style={styles.stateCard}>
          <Text accessibilityRole="alert" style={styles.stateTitle}>Não foi possível carregar a caixa postal</Text>
          <Text style={styles.stateBody}>{error}</Text>
          <Button onPress={refreshList} style={styles.stateAction}>Tentar novamente</Button>
        </Card>
      )
    }
    if (!session) {
      return (
        <IllustratedEmptyState
          kind="mailbox"
          title={sessionExpired ? 'Sua sessão terminou' : 'Entre para ver sua caixa postal'}
          description="Suas cartas recebidas aparecem aqui quando você entra na sua conta."
          actionLabel="Entrar ou criar conta"
          onAction={() => router.push('/auth')}
        />
      )
    }
    if (hasFilters) {
      return (
        <IllustratedEmptyState
          kind="mailbox"
          title="Nenhuma carta encontrada"
          description="Tente mudar a busca ou os filtros aplicados."
          actionLabel="Limpar filtros"
          onAction={clearAllFilters}
        />
      )
    }
    return (
      <IllustratedEmptyState
        kind="mailbox"
        title="Sua caixa postal está vazia"
        description="As cartas que chegarem para você aparecerão aqui."
        actionLabel="Escrever uma carta"
        onAction={() => router.push('/create')}
      />
    )
  }

  const renderFooter = () => {
    if (loadingMore) {
      return <ActivityIndicator color={colors.primary} style={styles.footerLoader} />
    }
    if (error && letters.length > 0) {
      return (
        <Button onPress={loadNextPage} variant="secondary" style={styles.loadMoreError}>
          Não foi possível carregar mais. Tentar novamente
        </Button>
      )
    }
    return <View style={styles.listBottomSpace} />
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <FlatList
        data={letters}
        keyExtractor={(item) => item.public_id}
        renderItem={({ item }) => <MailboxCard delivery={item} onPress={() => openLetter(item)} />}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        ListFooterComponent={renderFooter}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.cardSeparator} />}
        onEndReached={() => void loadNextPage()}
        onEndReachedThreshold={0.45}
        keyboardShouldPersistTaps="handled"
        refreshControl={session ? <RefreshControl refreshing={refreshing} onRefresh={refreshList} tintColor={colors.primary} /> : undefined}
      />

      <Modal
        animationType="slide"
        onRequestClose={() => setDateSheetOpen(false)}
        transparent
        visible={dateSheetOpen}
      >
        <View style={styles.modalRoot}>
          <Pressable accessibilityLabel="Fechar filtros de data" onPress={() => setDateSheetOpen(false)} style={styles.modalBackdrop} />
          <View style={[styles.dateSheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Filtrar por data</Text>
              <Pressable accessibilityLabel="Fechar" accessibilityRole="button" onPress={() => setDateSheetOpen(false)} style={styles.sheetClose}>
                <Text style={styles.sheetCloseText}>×</Text>
              </Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <View style={styles.dateOptions}>
                {mailboxDateOptions.map((option) => {
                  const active = draftPreset === option.preset
                  return (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      key={option.preset}
                      onPress={() => {
                        setDraftPreset(option.preset)
                        setDateError('')
                      }}
                      style={[styles.dateOption, active && styles.dateOptionActive]}
                    >
                      <View
                        accessibilityElementsHidden
                        style={[styles.dateRadio, active && styles.dateRadioActive]}
                      >
                        {active ? <View style={styles.dateRadioSelected} /> : null}
                      </View>
                      <Text style={[styles.dateOptionText, active && styles.dateOptionTextActive]}>{option.label}</Text>
                    </Pressable>
                  )
                })}
              </View>

              {draftPreset === 'custom' ? (
                <View style={styles.customDateFields}>
                    <View style={styles.dateInputGroup}>
                      <FormField
                        label="Data inicial"
                        keyboardType="numbers-and-punctuation"
                        onChangeText={setDraftStart}
                        placeholder="DD/MM/AAAA"
                        style={styles.dateInput}
                        value={draftStart}
                      />
                    </View>
                    <View style={styles.dateInputGroup}>
                      <FormField
                        label="Data final"
                        keyboardType="numbers-and-punctuation"
                        onChangeText={setDraftEnd}
                        placeholder="DD/MM/AAAA"
                        style={styles.dateInput}
                        value={draftEnd}
                      />
                    </View>
                </View>
              ) : null}
              {dateError ? <Text accessibilityRole="alert" style={styles.dateError}>{dateError}</Text> : null}
            </ScrollView>
            <View style={styles.sheetActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setDateFilter(null)
                  setDateSheetOpen(false)
                  setDateError('')
                }}
                style={styles.clearDateButton}
              >
                <Text style={styles.clearDateText}>Limpar filtro</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={applyDateFilter} style={styles.applyDateButton}>
                <Text style={styles.applyDateText}>Aplicar filtro</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  listContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  pageTitle: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 25,
    lineHeight: 32,
    marginTop: spacing.xs,
  },
  subtitle: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    marginBottom: spacing.lg,
    marginTop: spacing.xs,
  },
  searchRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  searchField: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    height: 44,
    paddingHorizontal: spacing.md,
  },
  searchInput: {
    color: colors.ink,
    flex: 1,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    minWidth: 0,
    paddingVertical: 0,
  },
  clearSearch: {
    alignItems: 'center',
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  clearSearchText: {
    color: colors.muted,
    fontSize: 23,
    lineHeight: 26,
  },
  calendarButton: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  calendarButtonActive: {
    backgroundColor: colors.sand,
    borderColor: colors.primary,
  },
  filterRow: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  filterChip: {
    borderRadius: radii.pill,
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
  },
  filterChipInactive: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: 1,
  },
  filterChipText: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 12,
  },
  filterChipTextActive: {
    color: colors.surface,
  },
  filterChipTextInactive: {
    color: colors.muted,
  },
  activeDateRow: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.sand,
    borderRadius: radii.sm,
    flexDirection: 'row',
    gap: 6,
    marginBottom: spacing.md,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    paddingVertical: spacing.xs,
  },
  activeDateText: {
    color: colors.primaryDark,
    fontFamily: fontFamilies.semiBold,
    fontSize: 11,
  },
  removeDateFilter: {
    alignItems: 'center',
    height: 25,
    justifyContent: 'center',
    width: 25,
  },
  removeDateFilterText: {
    color: colors.primary,
    fontSize: 19,
    lineHeight: 22,
  },
  letterPressable: {
    borderRadius: radii.lg,
  },
  letterCard: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 74,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    width: '100%',
  },
  openedCard: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
  },
  unopenedCard: {
    backgroundColor: colors.unread,
    borderColor: colors.unreadBorder,
  },
  letterIcon: {
    alignItems: 'center',
    borderRadius: radii.md,
    flexShrink: 0,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  openedIcon: {
    backgroundColor: colors.background,
  },
  unopenedIcon: {
    backgroundColor: colors.primary,
  },
  letterCopy: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  letterSender: {
    color: colors.ink,
    fontFamily: fontFamilies.semiBold,
    fontSize: 14,
  },
  letterDate: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 16,
  },
  letterDescription: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 11,
    lineHeight: 15,
  },
  letterState: {
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  unopenedDot: {
    backgroundColor: colors.notification,
    borderRadius: 4,
    height: 8,
    width: 8,
  },
  cardSeparator: {
    height: spacing.md,
  },
  listBottomSpace: {
    height: spacing.xl,
  },
  footerLoader: {
    marginVertical: spacing.lg,
  },
  loadMoreError: {
    alignItems: 'center',
    padding: 14,
  },
  skeletonList: {
    gap: 12,
    paddingTop: 2,
  },
  skeletonCard: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.lg,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 74,
    padding: spacing.md,
  },
  skeletonIcon: {
    backgroundColor: colors.sand,
    borderRadius: radii.md,
    height: 42,
    width: 42,
  },
  skeletonCopy: {
    flex: 1,
    gap: spacing.sm,
  },
  skeletonLine: {
    backgroundColor: colors.sand,
    borderRadius: radii.sm,
    height: 10,
    width: '72%',
  },
  skeletonLineShort: {
    width: '48%',
  },
  stateCard: {
    alignItems: 'center',
    marginTop: spacing.sm,
    paddingHorizontal: spacing['2xl'],
    paddingVertical: spacing['3xl'],
  },
  stateIcon: {
    alignItems: 'center',
    backgroundColor: colors.sand,
    borderRadius: radii.xl,
    height: 56,
    justifyContent: 'center',
    marginBottom: spacing.md,
    width: 56,
  },
  stateTitle: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 20,
    lineHeight: 26,
    textAlign: 'center',
  },
  stateBody: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    lineHeight: 21,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  stateAction: {
    marginTop: spacing.lg,
    minHeight: 46,
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.scrim,
  },
  dateSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    maxHeight: '88%',
    paddingHorizontal: spacing.lg,
    paddingTop: 10,
  },
  sheetHandle: {
    alignSelf: 'center',
    backgroundColor: colors.line,
    borderRadius: 3,
    height: 4,
    marginBottom: 14,
    width: 38,
  },
  sheetHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sheetTitle: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 20,
  },
  sheetClose: {
    alignItems: 'center',
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  sheetCloseText: {
    color: colors.muted,
    fontSize: 25,
    lineHeight: 28,
  },
  dateOptions: {
    gap: 7,
    paddingBottom: 12,
    paddingTop: 4,
  },
  dateOption: {
    alignItems: 'center',
    backgroundColor: colors.background,
    borderColor: colors.line,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 42,
    justifyContent: 'flex-start',
    paddingHorizontal: 13,
  },
  dateOptionActive: {
    backgroundColor: colors.sand,
    borderColor: colors.primary,
  },
  dateOptionText: {
    color: colors.ink,
    fontFamily: fontFamilies.regular,
    fontSize: 13,
  },
  dateOptionTextActive: {
    color: colors.primaryDark,
    fontFamily: fontFamilies.semiBold,
  },
  dateRadio: {
    alignItems: 'center',
    borderColor: colors.inactive,
    borderRadius: 9,
    borderWidth: 1.5,
    height: 18,
    justifyContent: 'center',
    width: 18,
  },
  dateRadioActive: {
    borderColor: colors.primary,
    borderWidth: 2,
  },
  dateRadioSelected: {
    backgroundColor: colors.primary,
    borderRadius: 4,
    height: 8,
    width: 8,
  },
  customDateFields: {
    flexDirection: 'row',
    gap: 10,
    paddingBottom: 10,
  },
  dateInputGroup: {
    flex: 1,
    gap: 6,
  },
  dateInput: {
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.ink,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    height: 44,
    paddingHorizontal: spacing.md,
  },
  dateError: {
    color: colors.notification,
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    paddingBottom: 8,
  },
  sheetActions: {
    borderTopColor: colors.line,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 10,
    paddingTop: 12,
  },
  clearDateButton: {
    alignItems: 'center',
    borderColor: colors.line,
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 46,
  },
  clearDateText: {
    color: colors.primary,
    fontFamily: fontFamilies.semiBold,
    fontSize: 13,
  },
  applyDateButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 12,
    flex: 1.2,
    justifyContent: 'center',
    minHeight: 46,
  },
  applyDateText: {
    color: colors.surface,
    fontFamily: fontFamilies.semiBold,
    fontSize: 13,
  },
})
