/** What you can say to someone who said yes to your dare. The server keeps the same list
 *  (CHEERS in backend app/api/dares.py): change both together. */
export const DARE_CHEERS = [
  { line: 'got_this', text: "You've got this!" },
  { line: 'cant_wait', text: "Can't wait to see it" },
  { line: 'no_backing_out', text: 'No backing out now' },
  { line: 'proud', text: 'Proud of you already' },
] as const

export type DareCheerLine = (typeof DARE_CHEERS)[number]['line']
