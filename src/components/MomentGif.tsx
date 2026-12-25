import { gifFor } from '@/lib/gifs'

/** The GIF someone added to a moment. Draws nothing for a name this version of the app doesn't know. */
export default function MomentGif({ name, size, className = '', lazy = true }: { name?: string | null; size: number; className?: string; lazy?: boolean }) {
  const gif = gifFor(name)
  if (!gif) return null
  return (
    // An animated picture served as it is: next/image would add nothing.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/gifs/${gif.name}.webp`} alt={`${gif.label} GIF`} width={size} height={size} loading={lazy ? 'lazy' : 'eager'} decoding="async" draggable={false} className={className} style={{ width: size, height: size }} />
  )
}
