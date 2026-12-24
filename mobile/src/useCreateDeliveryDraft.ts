import { useEffect, useRef, useState } from 'react'
import { Alert } from 'react-native'
import { usePreventRemove } from 'expo-router'
import { deliveryDraftStore } from './deliveryDraft'
import type { DeliveryDraft } from './deliveryDraftStore'

type Options = {
  draft: DeliveryDraft
  hasDraft: boolean
  created: boolean
  onRestore: (draft: DeliveryDraft) => void
}

export function useCreateDeliveryDraft({ draft, hasDraft, created, onRestore }: Options) {
  const [draftReady, setDraftReady] = useState(false)
  const [draftNotice, setDraftNotice] = useState('')
  const draftStopped = useRef(false)

  useEffect(() => {
    let active = true

    void deliveryDraftStore.read().then((savedDraft) => {
      if (!active || !savedDraft) return
      onRestore(savedDraft)
      setDraftNotice('Rascunho recuperado neste dispositivo.')
    }).catch(() => {
      if (active) setDraftNotice('Não foi possível recuperar o rascunho.')
    }).finally(() => {
      if (active) setDraftReady(true)
    })

    return () => {
      active = false
    }
  }, [onRestore])

  useEffect(() => {
    if (!draftReady || created || draftStopped.current) return

    const operation = hasDraft
      ? deliveryDraftStore.save(draft)
      : deliveryDraftStore.clear()

    void operation.then(() => {
      setDraftNotice(hasDraft ? 'Rascunho salvo neste dispositivo.' : '')
    }).catch(() => {
      setDraftNotice('Não foi possível salvar o rascunho. Mantenha esta tela aberta para não perder o texto.')
    })
  }, [created, draft, draftReady, hasDraft])

  const disablePrevention = usePreventRemove(hasDraft && !created, ({ repeat }) => {
    Alert.alert(
      'Sair da criação?',
      'Você pode guardar o rascunho neste dispositivo ou descartá-lo.',
      [
        { text: 'Continuar editando', style: 'cancel' },
        {
          text: 'Guardar e sair',
          onPress: () => {
            void deliveryDraftStore.save(draft).then(() => {
              draftStopped.current = true
              disablePrevention()
              repeat()
            }).catch(() => {
              setDraftNotice('Não foi possível salvar. Tente novamente antes de sair.')
            })
          },
        },
        {
          text: 'Descartar',
          style: 'destructive',
          onPress: () => {
            draftStopped.current = true
            void deliveryDraftStore.clear().then(() => {
              disablePrevention()
              repeat()
            }).catch(() => {
              draftStopped.current = false
              setDraftNotice('Não foi possível descartar o rascunho. Tente novamente.')
            })
          },
        },
      ],
    )
  })

  function setDraftStopped(stopped: boolean) {
    draftStopped.current = stopped
  }

  return {
    draftReady,
    draftNotice,
    setDraftNotice,
    setDraftStopped,
    disablePrevention,
  }
}
