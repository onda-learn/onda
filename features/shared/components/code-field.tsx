import { REGEXP_ONLY_CHARS, REGEXP_ONLY_DIGITS } from 'input-otp'
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/features/shared/components/ui/input-otp'
import { Label } from '@/features/shared/components/ui/label'

// Drops the dash and spaces a copied code can carry, which would otherwise make the field refuse the paste.
const lettersOnly = (pasted: string) => pasted.replace(/[^a-z]/gi, '')

// Eight characters in eight slots. The form still receives one `code` value.
export function CodeField({
  label,
  name,
  kind = 'digits',
  disabled,
  invalid,
}: {
  label: string
  name: string
  // `digits` is a code sent by email, which a phone may fill in. `letters` is one the member reads elsewhere.
  kind?: 'digits' | 'letters'
  disabled?: boolean
  invalid?: boolean
}) {
  const letters = kind === 'letters'
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      <InputOTP
        id={name}
        name={name}
        maxLength={8}
        pattern={letters ? REGEXP_ONLY_CHARS : REGEXP_ONLY_DIGITS}
        inputMode={letters ? 'text' : 'numeric'}
        autoComplete={letters ? 'off' : 'one-time-code'}
        autoCapitalize={letters ? 'characters' : undefined}
        pasteTransformer={letters ? lettersOnly : undefined}
        autoFocus
        disabled={disabled}
        aria-invalid={invalid ? true : undefined}
        containerClassName="w-full"
      >
        <InputOTPGroup className="w-full gap-1.5 uppercase">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <InputOTPSlot key={i} index={i} aria-invalid={invalid ? true : undefined} />
          ))}
        </InputOTPGroup>
      </InputOTP>
    </div>
  )
}
