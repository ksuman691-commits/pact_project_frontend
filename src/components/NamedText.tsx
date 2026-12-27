import type { ReactNode } from 'react'
import ProfileLink from '@/components/ProfileLink'

type Person = { username?: string | null; full_name?: string | null }

/** Text that mentions people ("Asha and Vikram", "Asha dared you: …"), with each name opening its profile. */
export default function NamedText({ text, people, className }: { text: string; people: Person[]; className?: string }) {
  const out: ReactNode[] = []
  let rest = text
  for (const person of people) {
    if (!person.username) continue
    const full = (person.full_name || '').trim()
    // Longest first, so "Asha Rao" isn't linked as just "Asha".
    const name = [full, person.username, full.split(/\s+/)[0], person.username.split('@')[0]].find((candidate) => {
      if (!candidate) return false
      const at = rest.indexOf(candidate)
      return at >= 0 && !/[\p{L}\p{N}_]/u.test(rest[at - 1] ?? '') && !/[\p{L}\p{N}_]/u.test(rest[at + candidate.length] ?? '')
    })
    if (!name) continue
    const at = rest.indexOf(name)
    out.push(rest.slice(0, at), <ProfileLink key={person.username} username={person.username} className={className}>{name}</ProfileLink>)
    rest = rest.slice(at + name.length)
  }
  return <>{out}{rest}</>
}
