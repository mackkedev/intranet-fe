import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import clsx from 'clsx'
import { Modal, Button } from '@/components/ui'
import { DatePicker } from '@/components/ui/DatePicker'
import { useInviteEmployee } from '@/hooks/useEmployees'
import { useToast } from '@/components/ui/Toast'
import { FieldError } from '@/components/ui/FieldError'
import { FormError } from '@/components/ui/FormError'
import { getApiError, getApiCode } from '@/lib/api'

const schema = z.object({
  firstName:      z.string().min(1, 'Förnamn krävs'),
  lastName:       z.string().min(1, 'Efternamn krävs'),
  email:          z.string().email('Ange en giltig e-postadress'),
  jobTitle:       z.string().optional(),
  role:           z.enum(['ADMIN', 'EMPLOYEE']),
  salaryForm:     z.enum(['MAN', 'TIM'], { required_error: 'Anställningsform krävs' }),
  employmentDate: z.string().optional(),
})

type FormData = z.infer<typeof schema>

interface Props {
  onClose: () => void
}

export function InviteEmployeeModal({ onClose }: Props) {
  const { showToast } = useToast()
  const invite = useInviteEmployee()

  const { register, handleSubmit, setError, control, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { role: 'EMPLOYEE' },
  })

  const onSubmit = (data: FormData) => {
    invite.mutate(
      {
        firstName:      data.firstName,
        lastName:       data.lastName,
        email:          data.email,
        jobTitle:       data.jobTitle,
        role:           data.role,
        salaryForm:     data.salaryForm,
        startDate:      data.employmentDate || null,
        employmentDate: data.employmentDate || null,
      },
      {
        onSuccess: () => {
          showToast('Anställd inbjuden', 'success')
          onClose()
        },
        onError: (err: unknown) => {
          if (getApiCode(err) === 'EMPLOYEE_EMAIL_TAKEN') {
            setError('email', { message: 'Den här e-postadressen används redan.' })
          }
        },
      }
    )
  }

  return (
    <Modal
      title="Bjud in anställd"
      onClose={onClose}
      disableBackdropClose
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Avbryt</Button>
          <Button form="invite-form" type="submit" loading={invite.isPending}>
            Skicka inbjudan
          </Button>
        </>
      }
    >
      <form id="invite-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">Förnamn *</label>
            <input
              {...register('firstName')}
              className={clsx('field-input', errors.firstName && 'field-input-error')}
              placeholder="Anna"
            />
            <FieldError message={errors.firstName?.message} />
          </div>
          <div>
            <label className="field-label">Efternamn *</label>
            <input
              {...register('lastName')}
              className={clsx('field-input', errors.lastName && 'field-input-error')}
              placeholder="Andersson"
            />
            <FieldError message={errors.lastName?.message} />
          </div>
        </div>

        <div>
          <label className="field-label">E-post *</label>
          <input
            {...register('email')}
            type="email"
            className={clsx('field-input', errors.email && 'field-input-error')}
            placeholder="anna@foretaget.se"
          />
          <FieldError message={errors.email?.message} />
        </div>

        <div>
          <label className="field-label">Jobbtitel</label>
          <input {...register('jobTitle')} className="field-input" placeholder="Mjukvaruutvecklare" />
        </div>

        {/* Anställningsform */}
        <div>
          <label className="field-label">Anställningsform *</label>
          <Controller
            name="salaryForm"
            control={control}
            render={({ field }) => (
              <div className="flex gap-2 mt-1">
                {([
                  { value: 'MAN', label: 'Månadsanställd' },
                  { value: 'TIM', label: 'Timanställd'    },
                ] as const).map(opt => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => field.onChange(opt.value)}
                    className={clsx(
                      'flex-1 py-2 px-3 rounded-lg text-sm font-medium border transition-colors',
                      field.value === opt.value
                        ? 'bg-purple-bg border-purple text-purple-light'
                        : 'bg-transparent border-subtle text-text-3 hover:border-mild hover:text-text-2'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          />
          <FieldError message={errors.salaryForm?.message} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">Roll</label>
            <select {...register('role')} className="field-select">
              <option value="EMPLOYEE">Anställd</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>
          <div>
            <label className="field-label">Startdatum</label>
            <Controller
              name="employmentDate"
              control={control}
              render={({ field }) => (
                <DatePicker
                  value={field.value ?? ''}
                  onChange={field.onChange}
                  placeholder="Välj startdatum"
                />
              )}
            />
            <p className="text-[11px] text-text-3 mt-1">Lämna tomt om startdatum inte är bestämt ännu</p>
          </div>
        </div>

        <FormError
          message={
            invite.isError && getApiCode(invite.error) !== 'EMPLOYEE_EMAIL_TAKEN'
              ? getApiError(invite.error)
              : null
          }
        />
      </form>
    </Modal>
  )
}
