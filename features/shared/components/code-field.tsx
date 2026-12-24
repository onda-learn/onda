import { REGEXP_ONLY_DIGITS } from 'input-otp'
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/features/shared/components/ui/input-otp'
import { Label } from '@/features/shared/components/ui/label'

// Eight digits in eight slots. The form still receives one `code` value.
export function CodeField({
  label,
  name,
  disabled,
  invalid,
}: {
  label: string
  name: string
  disabled?: boolean
  invalid?: boolean
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      <InputOTP
        id={name}
        name={name}
        maxLength={8}
        pattern={REGEXP_ONLY_DIGITS}
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        disabled={disabled}
        aria-invalid={invalid ? true : undefined}
        containerClassName="w-full"
      >
        <InputOTPGroup className="w-full gap-1.5">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <InputOTPSlot key={i} index={i} aria-invalid={invalid ? true : undefined} />
          ))}
        </InputOTPGroup>
      </InputOTP>
    </div>
  )
}
