import { useId } from 'react'

interface Props {
  value: number
  onChange?: (value: number) => void
  size?: 'sm' | 'lg'
}

/** Read-only stars, or a native radio group (keyboard accessible) when `onChange` is given. */
export function StarRating({ value, onChange, size = 'sm' }: Props) {
  const name = useId()
  const cls = size === 'lg' ? 'text-2xl' : 'text-sm'
  if (!onChange) {
    const rounded = Math.round(value)
    return (
      <span className={`${cls} text-amber-500`} aria-label={`${value.toFixed(1)} out of 5 stars`}>
        {'★'.repeat(rounded)}
        <span className="text-stone-300">{'★'.repeat(5 - rounded)}</span>
      </span>
    )
  }
  return (
    <fieldset className="flex gap-1">
      <legend className="sr-only">Rating</legend>
      {[1, 2, 3, 4, 5].map((n) => (
        <label key={n} className="cursor-pointer">
          <input
            type="radio"
            name={name}
            value={n}
            checked={value === n}
            onChange={() => onChange(n)}
            className="peer sr-only"
          />
          <span className="sr-only">{`${n} star${n > 1 ? 's' : ''}`}</span>
          <span
            aria-hidden
            className={`${cls} rounded transition peer-focus-visible:outline-2 peer-focus-visible:outline-brand-600 ${
              n <= value ? 'text-amber-500' : 'text-stone-300 hover:text-amber-300'
            }`}
          >
            ★
          </span>
        </label>
      ))}
    </fieldset>
  )
}
