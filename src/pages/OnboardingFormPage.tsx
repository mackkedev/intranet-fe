import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { useSubmitOnboardingInfo } from '@/hooks/useOnboardingForm'
import { useToast } from '@/components/ui/Toast'
import { Button } from '@/components/ui'
import clsx from 'clsx'
import type { OnboardingInfo } from '@/types'

const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'] as const

type AlcoholChoice = 'yes' | 'no' | 'prefer_not'

function toAlcoholBool(choice: AlcoholChoice | ''): boolean | null {
  if (choice === 'yes')        return true
  if (choice === 'no')         return false
  return null
}

export function OnboardingFormPage() {
  const navigate            = useNavigate()
  const { refreshEmployee } = useAuth()
  const { showToast }       = useToast()
  const mutation            = useSubmitOnboardingInfo()

  const [allergies,     setAllergies]     = useState('')
  const [tShirtSize,    setTShirtSize]    = useState('')
  const [dietaryPrefs,  setDietaryPrefs]  = useState('')
  const [hoodieSize,    setHoodieSize]    = useState('')
  const [alcoholChoice, setAlcoholChoice] = useState<AlcoholChoice | ''>('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const payload: OnboardingInfo = {
      allergies:     allergies    || null,
      tShirtSize:    tShirtSize   || null,
      dietaryPrefs:  dietaryPrefs || null,
      hoodieSize:    hoodieSize   || null,
      drinksAlcohol: toAlcoholBool(alcoholChoice),
    }
    mutation.mutate(payload, {
      onSuccess: async () => {
        await refreshEmployee()
        showToast('Tack! Din information har sparats.', 'success')
        navigate('/dashboard', { replace: true })
      },
      onError: () => {
        showToast('Något gick fel. Försök igen.', 'error')
      },
    })
  }

  return (
    <div className="flex-1 flex items-start justify-center pt-16 px-4">
      <div className="w-full max-w-lg">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-text-1 mb-2">Välkommen!</h1>
          <p className="text-sm text-text-3">
            Hjälp oss lära känna dig lite bättre. Informationen används internt och det tar bara ett ögonblick.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">

          {/* Allergies */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-text-1">Allergier</label>
            <p className="text-xs text-text-3">T.ex. nötter, gluten, laktos</p>
            <textarea
              className="field-input w-full resize-none"
              rows={3}
              placeholder="Inga allergier"
              value={allergies}
              onChange={e => setAllergies(e.target.value)}
            />
          </div>

          {/* T-shirt size */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-text-1">T-shirt-storlek</label>
            <select
              className="field-input w-full"
              value={tShirtSize}
              onChange={e => setTShirtSize(e.target.value)}
            >
              <option value="">Välj storlek...</option>
              {SIZES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          {/* Hoodie / jacket size */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-text-1">Huvtröja / jacka-storlek</label>
            <select
              className="field-input w-full"
              value={hoodieSize}
              onChange={e => setHoodieSize(e.target.value)}
            >
              <option value="">Välj storlek...</option>
              {SIZES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          {/* Dietary preferences */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-text-1">Kostpreferenser</label>
            <p className="text-xs text-text-3">T.ex. vegetarisk, vegan, glutenfri</p>
            <textarea
              className="field-input w-full resize-none"
              rows={3}
              placeholder="Inga preferenser"
              value={dietaryPrefs}
              onChange={e => setDietaryPrefs(e.target.value)}
            />
          </div>

          {/* Drinks alcohol */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-text-1">Dricker du alkohol?</label>
            <div className="flex gap-2">
              {(['yes', 'no', 'prefer_not'] as const).map(choice => {
                const label = choice === 'yes' ? 'Ja' : choice === 'no' ? 'Nej' : 'Föredrar ej att svara'
                const active = alcoholChoice === choice
                return (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => setAlcoholChoice(active ? '' : choice)}
                    className={clsx(
                      'px-3 py-1.5 rounded text-sm border transition-colors',
                      active
                        ? 'bg-purple-bg border-purple/40 text-purple-light font-medium'
                        : 'border-subtle text-text-2 hover:bg-bg-hover hover:text-text-1'
                    )}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="pt-2">
            <Button type="submit" loading={mutation.isPending} className="w-full">
              Spara och fortsätt
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
