import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import clsx from 'clsx'
import { Modal, Button } from '@/components/ui'
import { useUpdateClient } from '@/hooks/useClients'
import { useToast } from '@/components/ui/Toast'
import { FieldError } from '@/components/ui/FieldError'
import { FormError } from '@/components/ui/FormError'
import { getApiError, getApiCode } from '@/lib/api'
import type { ClientDto } from '@/types'

const schema = z.object({
  companyName:           z.string().min(1, 'Företagsnamn krävs'),
  orgNumber:             z.string().optional(),
  status:                z.enum(['ACTIVE', 'PROSPECT', 'INACTIVE']),
  contactName:           z.string().optional(),
  contactEmail:          z.string().email('Ogiltig e-post').optional().or(z.literal('')),
  phone:                 z.string().optional(),
  fortnoxCustomerNumber: z.string().optional(),
})

type FormData = z.infer<typeof schema>

interface Props {
  client:  ClientDto
  onClose: () => void
}

export function EditClientModal({ client, onClose }: Props) {
  const { showToast } = useToast()
  const mutation = useUpdateClient(client.id)

  const { register, handleSubmit, setError, setValue, control, formState: { errors, isDirty } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      companyName:           client.companyName,
      orgNumber:             client.orgNumber             ?? '',
      status:                client.status,
      contactName:           client.contactName           ?? '',
      contactEmail:          client.contactEmail          ?? '',
      phone:                 client.phone                 ?? '',
      fortnoxCustomerNumber: client.fortnoxCustomerNumber ?? '',
    },
  })

  function handleOrgNumberChange(e: React.ChangeEvent<HTMLInputElement>) {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 10)
    const formatted = digits.length > 6 ? `${digits.slice(0, 6)}-${digits.slice(6)}` : digits
    setValue('orgNumber', formatted, { shouldValidate: errors.orgNumber !== undefined })
  }

  const onSubmit = (data: FormData) => {
    mutation.mutate({
      companyName:           data.companyName,
      orgNumber:             data.orgNumber             || null,
      contactName:           data.contactName           || null,
      contactEmail:          data.contactEmail          || null,
      phone:                 data.phone                 || null,
      status:                data.status,
      fortnoxCustomerNumber: data.fortnoxCustomerNumber || null,
    }, {
      onSuccess: () => {
        showToast('Kund uppdaterad', 'success')
        onClose()
      },
      onError: (err: unknown) => {
        if (getApiCode(err) === 'CLIENT_ORG_NUMBER_TAKEN') {
          setError('orgNumber', { message: 'Det här org-numret används redan av en annan kund.' })
        }
      },
    })
  }

  return (
    <Modal
      title="Redigera kund"
      onClose={onClose}
      disableBackdropClose
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Avbryt</Button>
          <Button form="edit-client-form" type="submit" loading={mutation.isPending} disabled={!isDirty}>
            Spara ändringar
          </Button>
        </>
      }
    >
      <form id="edit-client-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label className="field-label">Företagsnamn *</label>
          <input {...register('companyName')} className={clsx('field-input', errors.companyName && 'field-input-error')} />
          <FieldError message={errors.companyName?.message} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">Org-nummer</label>
            <input {...register('orgNumber')} onChange={handleOrgNumberChange} className="field-input" placeholder="556000-0000" />
          </div>
          <div>
            <label className="field-label">Status</label>
            <Controller
              name="status"
              control={control}
              render={({ field }) => (
                <div className="flex rounded border border-mild overflow-hidden">
                  {(['ACTIVE', 'PROSPECT', 'INACTIVE'] as const).map(s => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => field.onChange(s)}
                      className={`flex-1 px-2 py-2 text-xs font-medium transition-colors border-r border-mild last:border-r-0 ${
                        field.value === s
                          ? 'bg-purple/20 text-purple-light'
                          : 'text-text-3 hover:text-text-2 hover:bg-bg-hover'
                      }`}
                    >
                      {s === 'ACTIVE' ? 'Aktiv' : s === 'PROSPECT' ? 'Prospect' : 'Inaktiv'}
                    </button>
                  ))}
                </div>
              )}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">Kontaktperson</label>
            <input {...register('contactName')} className="field-input" />
          </div>
          <div>
            <label className="field-label">Telefon</label>
            <input {...register('phone')} className="field-input" />
          </div>
        </div>

        <div>
          <label className="field-label">Kontakt-e-post</label>
          <input {...register('contactEmail')} type="email" className={clsx('field-input', errors.contactEmail && 'field-input-error')} />
          <FieldError message={errors.contactEmail?.message} />
        </div>

        <div className="border-t border-subtle pt-4">
          <p className="section-label mb-3">Fortnox</p>
          <div>
            <label className="field-label">Kundnummer i Fortnox</label>
            <input
              {...register('fortnoxCustomerNumber')}
              className="field-input"
              placeholder="t.ex. 1234"
            />
            <p className="text-[11px] text-text-3 mt-1">Krävs för att skicka faktura från Fortnox.</p>
          </div>
        </div>

        {mutation.isError && getApiCode(mutation.error) !== 'CLIENT_ORG_NUMBER_TAKEN' && (
          <FormError message={getApiError(mutation.error)} />
        )}
      </form>
    </Modal>
  )
}
