import { colors, fontFamilies, radii, spacing } from '../src/theme'
import { useCallback, useState } from 'react'
import { Link, useFocusEffect, useRouter } from 'expo-router'
import { Alert, ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ApiError, deleteTrackedDelivery, fetchTrackedDeliveries, saveTrackedDelivery } from '../src/api'
import { useSession } from '../src/context/SessionContext'
import { parseDeliveryLink } from '../src/deepLinks'
import type { PaginationMeta, TrackedDelivery } from '../src/domain'
import { deliveryStatusLabel, deliveryStatusTone } from '../src/trackingDisplay'
import { StatusBadge } from '../src/components/ui'

export default function TrackedScreen() {
  const router = useRouter()
  const { session } = useSession()
  const [items, setItems] = useState<TrackedDelivery[]>([])
  const [link, setLink] = useState('')
  const [label, setLabel] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [page, setPage] = useState(1)
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(async (currentPage = page) => {
    if (!session) return
    setLoading(true)
    setError('')
    try {
      const response = await fetchTrackedDeliveries(session.token, currentPage)
      setItems(response.data)
      setMeta(response.meta)
      setPage(response.meta.current_page)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Não foi possível carregar seus acompanhamentos.')
    } finally {
      setLoading(false)
    }
  }, [page, session?.token])

  useFocusEffect(useCallback(() => {
    void load()
  }, [load]))

  async function add() {
    if (!session) return
    const parsed = parseDeliveryLink(link.trim())
    if (!parsed) {
      setError('Cole um link de entrega válido, com o token de acesso.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await saveTrackedDelivery({
        public_id: parsed.publicId,
        access_token: parsed.token,
        role: parsed.role,
        label: label.trim() || undefined,
      }, session.token)
      setLink('')
      setLabel('')
      await load()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Não foi possível salvar este acompanhamento.')
    } finally {
      setSaving(false)
    }
  }

  function remove(item: TrackedDelivery) {
    if (!session) return
    Alert.alert('Remover acompanhamento?', 'A entrega continuará existindo, mas deixará de aparecer na sua conta.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: () => {
          void deleteTrackedDelivery(item.id, session.token).then(() => load()).catch(() => setError('Não foi possível remover o acompanhamento.'))
        },
      },
    ])
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <Link href="/account" style={styles.back}>← Perfil</Link>
        <Text style={styles.eyebrow}>ACOMPANHAMENTOS</Text>
        <Text style={styles.title}>Entregas salvas</Text>
        <Text style={styles.description}>Guarde um link para encontrar a viagem em qualquer aparelho.</Text>

        <View style={styles.formCard}>
          <Text style={styles.sectionTitle}>Adicionar acompanhamento</Text>
          <TextInput accessibilityLabel="Link da entrega" autoCapitalize="none" autoCorrect={false} onChangeText={setLink} placeholder="Cole o link completo" style={styles.input} value={link} />
          <TextInput accessibilityLabel="Nome do acompanhamento" onChangeText={setLabel} placeholder="Nome opcional" style={styles.input} value={label} />
          <Pressable accessibilityRole="button" disabled={saving} onPress={() => void add()} style={styles.primaryButton}>
            {saving ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.primaryText}>Salvar acompanhamento</Text>}
          </Pressable>
        </View>

        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {loading ? <ActivityIndicator color={colors.primary} style={styles.loading} /> : null}
        {!loading && items.length === 0 ? <Text style={styles.empty}>Nenhum acompanhamento salvo.</Text> : null}
        {items.map((item) => (
          <View key={item.id} style={styles.card}>
            <Text style={styles.cardTitle}>{item.label || `Para ${item.recipient_name}`}</Text>
            <Text style={styles.cardSub}>{item.origin} → {item.destination}</Text>
            <View style={styles.statusRow}>
              <StatusBadge
                label={deliveryStatusLabel(item.status)}
                tone={deliveryStatusTone(item.status)}
              />
              <Text style={styles.cardStatus}>{item.progress}%</Text>
            </View>
            <View style={styles.actions}>
              <Pressable onPress={() => router.push({ pathname: '/track', params: { publicId: item.public_id, fromAccount: item.role } })} style={styles.actionButton}>
                <Text style={styles.actionText}>Acompanhar</Text>
              </Pressable>
              <Pressable onPress={() => remove(item)} style={styles.actionButton}>
                <Text style={styles.removeText}>Remover</Text>
              </Pressable>
            </View>
          </View>
        ))}
        {meta && meta.last_page > 1 ? (
          <View style={styles.pagination}>
            <Pressable disabled={page === 1} onPress={() => void load(page - 1)} style={styles.actionButton}>
              <Text style={styles.actionText}>Anterior</Text>
            </Pressable>
            <Text style={styles.pageLabel}>Página {page} de {meta.last_page}</Text>
            <Pressable disabled={page === meta.last_page} onPress={() => void load(page + 1)} style={styles.actionButton}>
              <Text style={styles.actionText}>Próxima</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  container: {
    flexGrow: 1,
    padding: spacing.xl,
    paddingBottom: 40,
  },
  back: {
    color: colors.primary,
    fontFamily: fontFamilies.semiBold,
    fontSize: 14,
    marginBottom: 24,
    minHeight: 44,
    textAlignVertical: 'center',
  },
  eyebrow: {
    color: colors.primary,
    fontFamily: fontFamilies.bold,
    fontSize: 11,
    letterSpacing: 1.4,
    marginBottom: 8,
  },
  title: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 28,
    lineHeight: 36,
  },
  description: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 6,
  },
  formCard: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.lg,
    borderWidth: 1,
    marginTop: 20,
    padding: spacing.lg,
  },
  sectionTitle: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 17,
    marginBottom: 12,
  },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.ink,
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    marginTop: 10,
    minHeight: 48,
    paddingHorizontal: 12,
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    justifyContent: 'center',
    minHeight: 48,
    marginTop: 12,
  },
  primaryText: {
    color: colors.surface,
    fontFamily: fontFamilies.bold,
    fontSize: 14,
  },
  error: {
    color: colors.notification,
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 16,
  },
  loading: {
    marginVertical: 28,
  },
  empty: {
    color: colors.muted,
    marginTop: 24,
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.lg,
    borderWidth: 1,
    marginTop: 12,
    padding: 16,
  },
  cardTitle: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 16,
  },
  cardSub: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    marginTop: 5,
  },
  statusRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  cardStatus: {
    color: colors.primaryDark,
    fontFamily: fontFamilies.semiBold,
    fontSize: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 12,
  },
  actionButton: {
    justifyContent: 'center',
    minHeight: 40,
  },
  actionText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  removeText: {
    color: '#b42318',
    fontSize: 14,
    fontWeight: '700',
  },
  pagination: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  pageLabel: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '700',
  },
})
