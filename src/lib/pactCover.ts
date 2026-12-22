/** The first photo of a pact, if any (moments are newest first). Videos have no still. */
export function pactCover(pact: any): string | null {
  if (typeof pact?.cover_url === 'string' && pact.cover_url) return pact.cover_url
  const proofs = Array.isArray(pact?.recent_proofs) ? pact.recent_proofs : []
  for (const proof of proofs) {
    const type = String(proof?.proof_type || proof?.type || 'image').toLowerCase()
    const url = proof?.proof_url || proof?.url || proof?.file_url
    if (url && type !== 'video') return url
  }
  return typeof pact?.proof_url === 'string' && pact.proof_type !== 'video' && pact.proof_url ? pact.proof_url : null
}
