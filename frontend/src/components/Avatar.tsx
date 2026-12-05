import { initials } from '../lib/format'

const palette = [
  'bg-amber-200',
  'bg-sky-200',
  'bg-rose-200',
  'bg-lime-200',
  'bg-violet-200',
  'bg-teal-200',
]

export function Avatar({
  name,
  id,
  size = 'md',
}: {
  name: string
  id: number
  size?: 'sm' | 'md' | 'lg'
}) {
  const sizes = { sm: 'h-7 w-7 text-xs', md: 'h-9 w-9 text-sm', lg: 'h-16 w-16 text-xl' }
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-stone-800 ${palette[id % palette.length]} ${sizes[size]}`}
    >
      {initials(name)}
    </span>
  )
}
