/**
 * The GIFs people can add to a photo or video. They live in public/gifs, so nothing is asked of
 * another company while someone posts. The server stores only the name, so a name never changes
 * meaning: to change a picture, add a new name.
 *
 * Google's Noto animated emoji, CC BY 4.0 (public/gifs/LICENSE.txt). The licence asks for the
 * credit shown in the picker.
 */
export const GIFS = [
  { name: 'fire', label: 'Fire' },
  { name: 'strong', label: 'Strong arm' },
  { name: 'party', label: 'Party popper' },
  { name: 'clap', label: 'Clapping' },
  { name: 'hundred', label: 'Hundred' },
  { name: 'rocket', label: 'Rocket' },
  { name: 'laugh', label: 'Crying with laughter' },
  { name: 'rofl', label: 'Rolling with laughter' },
  { name: 'phew', label: 'Phew' },
  { name: 'hot', label: 'Sweating' },
  { name: 'cry', label: 'Crying' },
  { name: 'melting', label: 'Melting' },
  { name: 'star_eyes', label: 'Star eyes' },
  { name: 'love_eyes', label: 'Heart eyes' },
  { name: 'cool', label: 'Cool' },
  { name: 'yum', label: 'Yum' },
  { name: 'sleepy', label: 'Sleepy' },
  { name: 'mind_blown', label: 'Mind blown' },
  { name: 'salute', label: 'Salute' },
  { name: 'eyes', label: 'Eyes' },
  { name: 'heart', label: 'Heart' },
  { name: 'thumbs_up', label: 'Thumbs up' },
  { name: 'hands_up', label: 'Hands up' },
  { name: 'thanks', label: 'Folded hands' },
] as const

export const GIF_CREDIT = 'Animated emoji by Google Noto, CC BY 4.0'

export const gifFor = (name?: string | null) => GIFS.find((gif) => gif.name === name) ?? null
