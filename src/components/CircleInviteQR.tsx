'use client';

import { circleInviteMessage } from '@/lib/inviteMessages';

import { useMemo, useState } from 'react';
import QRCode from 'qrcode';
import toast from 'react-hot-toast';
import { Check, Download, Link2, Share } from 'lucide-react';
import Avatar from '@/components/Avatar';
import { RowAction, SearchField } from '@/components/search/SearchParts';
import Sheet, { SheetTiles } from '@/components/ui/Sheet';
import { useCirclePeople } from '@/hooks/useCirclePeople';
import { useInviteUserToCircle, usePendingCircleInvites } from '@/hooks/useCircleMutations';
import { useSearchUsers } from '@/hooks/useUserQueries';
import { copyText } from '@/lib/circleInvite';
import { shareOrigin } from '@/lib/siteUrl';
import { circleInitials } from '@/lib/circleInitials';

/**
 * Invite people to a circle: the one sheet behind both Invite and the share icon (22 Dec 2026).
 * A red ticket with the QR, three ways to send it, and, for members, people to invite by name.
 *
 * The QR is deliberately its own: it shares nothing with the UPI/tip QR (CircleQR.tsx). Every
 * link here is the circle's public wall; a private circle's carries its invite key.
 *  - Share link: the phone's share sheet with the card image and the invite text (link included,
 *    for someone reading it on their own phone). Falls back to text, then to copying it.
 *  - Save image: the same card as a PNG.
 */

type CircleLike = { id: number; name: string; icon_emoji?: string | null; member_count?: number; qr_seed?: string | null };

/** A private circle's wall opens only with its invite key (members get it from the API), so the link carries it. */
export const circleWallUrl = (id: number, key?: string | null) => {
  const origin = shareOrigin();
  return `${origin}/circles/${id}/wall${key ? `?k=${encodeURIComponent(key)}` : ''}`;
};

const INK = '#20232B';
// The app's own font: next/font gives it a made-up name, so it is read off the page.
const appFont = () => getComputedStyle(document.body).fontFamily || 'sans-serif';
const QUIET_MODULES = 4;

type Matrix = { size: number; data: boolean[] };

function buildMatrix(url: string): Matrix {
  // Level Q with no logo over the code keeps it sparse and reliably scannable.
  const qr = QRCode.create(url, { errorCorrectionLevel: 'Q' }) as any;
  return { size: qr.modules.size as number, data: Array.from(qr.modules.data) as boolean[] };
}

function monogram(circle: CircleLike): string {
  if (circle.icon_emoji) return circle.icon_emoji;
  return circleInitials(circle.name);
}

function fileName(circle: CircleLike) {
  const slug = circle.name.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '');
  return `CirclePact-Circle-${slug || circle.id}.png`;
}

function inviteText(circle: CircleLike, url: string) {
  return `${circleInviteMessage(circle.name, Boolean((circle as any).visibility === 'private' || (circle as any).is_private), (circle as any).description)} ${url}`;
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Shrinks the font until the text fits the width, so long circle names never overflow. */
function fitFont(ctx: CanvasRenderingContext2D, text: string, weight: number, maxPx: number, minPx: number, maxWidth: number) {
  let px = maxPx;
  while (px > minPx) {
    ctx.font = `${weight} ${px}px ${appFont()}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    px -= 2;
  }
  ctx.font = `${weight} ${px}px ${appFont()}`;
}

/**
 * The shareable card (1080 x 1350, 4:5): circle name, QR on a white quiet
 * zone, "Scan to join" and the printed link. Used by both Share QR and Save
 * image so people always get the same thing.
 */
async function buildCard(circle: CircleLike, url: string, matrix: Matrix): Promise<Blob | null> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // Brand
  ctx.fillStyle = '#5F6572';
  ctx.font = `700 34px ${appFont()}`;
  ctx.fillText('CIRCLEPACT', width / 2, 96);

  // Monogram
  const cy = 210;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(width / 2, cy, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 48px ${appFont()}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(monogram(circle), width / 2, cy + 3);
  ctx.textBaseline = 'alphabetic';

  // Name + subtitle
  ctx.fillStyle = INK;
  fitFont(ctx, circle.name, 700, 72, 40, 900);
  ctx.fillText(circle.name, width / 2, 350);
  ctx.fillStyle = '#5F6572';
  ctx.font = `400 32px ${appFont()}`;
  const members = circle.member_count && circle.member_count > 0 ? ` · ${circle.member_count} ${circle.member_count === 1 ? 'member' : 'members'}` : '';
  ctx.fillText(`A circle on CirclePact${members}`, width / 2, 404);

  // QR on a white card with a proper quiet zone
  const card = 600;
  const cx = (width - card) / 2;
  const cardY = 450;
  ctx.save();
  ctx.shadowColor = 'rgba(60,45,20,0.22)';
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 14;
  roundedRect(ctx, cx, cardY, card, card, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  const modules = matrix.size + QUIET_MODULES * 2;
  const px = Math.floor((card - 24) / modules);
  const qrSize = px * modules;
  const ox = cx + (card - qrSize) / 2 + QUIET_MODULES * px;
  const oy = cardY + (card - qrSize) / 2 + QUIET_MODULES * px;
  ctx.fillStyle = INK;
  for (let i = 0; i < matrix.data.length; i++) {
    if (matrix.data[i]) ctx.fillRect(ox + (i % matrix.size) * px, oy + Math.floor(i / matrix.size) * px, px, px);
  }

  // Call to action + link
  ctx.fillStyle = INK;
  ctx.font = `700 52px ${appFont()}`;
  ctx.fillText('Scan to join', width / 2, cardY + card + 96);
  ctx.fillStyle = '#243B70';
  fitFont(ctx, url.replace(/^https?:\/\//, ''), 600, 30, 20, 940);
  ctx.fillText(url.replace(/^https?:\/\//, ''), width / 2, cardY + card + 148);

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
}

export default function CircleInviteSheet({ circle, onClose, memberIds, canInvite }: { circle: CircleLike; onClose: () => void; memberIds: number[]; canInvite: boolean }) {
  const url = circleWallUrl(circle.id, circle.qr_seed);
  const matrix = useMemo(() => buildMatrix(url), [url]);
  const [busy, setBusy] = useState<'share' | 'save' | null>(null);
  const [copied, setCopied] = useState(false);
  const isPrivate = Boolean((circle as any).visibility === 'private' || (circle as any).is_private);

  const copyLink = async () => {
    const ok = await copyText(url);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } else toast.error('Could not copy. Try Share link.');
  };

  const shareLink = async () => {
    if (busy) return;
    setBusy('share');
    try {
      const text = inviteText(circle, url);
      const title = `${circle.name} on CirclePact`;
      const png = await buildCard(circle, url, matrix);
      const file = png ? new File([png], fileName(circle), { type: 'image/png' }) : null;

      if (file && typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
        // The link rides in the text; some apps drop a separate url field when a file is attached.
        await navigator.share({ files: [file], title, text });
        return;
      }
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({ title, text: inviteText(circle, url) });
        return;
      }
      const ok = await copyText(text);
      if (ok) toast.success('Invite copied. Paste it anywhere.');
      else toast.error('Could not share. Try Save image instead.');
    } catch (error: any) {
      // Closing the share sheet isn't an error worth a toast.
      if (error?.name !== 'AbortError') toast.error('Could not share. Try Save image instead.');
    } finally {
      setBusy(null);
    }
  };

  const saveImage = async () => {
    if (busy) return;
    setBusy('save');
    try {
      const png = await buildCard(circle, url, matrix);
      if (!png) throw new Error('no image');
      const href = URL.createObjectURL(png);
      const a = document.createElement('a');
      a.href = href;
      a.download = fileName(circle);
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(href), 1000);
      toast.success('Image saved');
    } catch {
      toast.error('Could not save. Try Share link instead.');
    } finally {
      setBusy(null);
    }
  };

  const total = matrix.size + QUIET_MODULES * 2;

  const members = Number(circle.member_count ?? 0);
  const [query, setQuery] = useState('');

  return (
    <Sheet open onClose={onClose} label={`Invite to ${circle.name}`}>
      {/* While you look someone up, the ticket steps aside so the results stay above the keyboard. */}
      {!query.trim() && (
        <>
          <div className="cp-inline flex items-center gap-4 rounded-[22px] bg-[#C62A2F] p-[18px] text-white [--cp-inline-gap:4px] [--cp-r:22px]">
            <svg role="img" aria-label={`QR code to join ${circle.name}`} viewBox={`0 0 ${total} ${total}`} shapeRendering="crispEdges" className="block size-[148px] shrink-0 rounded-[12px] bg-white max-[359px]:size-[124px]">
              {matrix.data.map((dark, i) =>
                dark ? <rect key={i} x={(i % matrix.size) + QUIET_MODULES} y={Math.floor(i / matrix.size) + QUIET_MODULES} width={1} height={1} fill={INK} /> : null,
              )}
            </svg>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold">Join us in</p>
              <p className="mt-0.5 line-clamp-3 break-words text-[20px] font-extrabold leading-[1.1] tracking-[-0.015em]">{circle.name}</p>
              {members > 0 && <p className="mt-1.5 text-[13px] font-semibold">{members === 1 ? '1 member' : `${members} members`}</p>}
            </div>
          </div>
          <SheetTiles
            tiles={[
              { icon: <Share strokeWidth={2.1} />, label: 'Share link', solid: true, disabled: busy !== null, onClick: () => void shareLink() },
              { icon: copied ? <Check strokeWidth={2.6} /> : <Link2 strokeWidth={2.1} />, label: copied ? 'Copied' : 'Copy', onClick: () => void copyLink() },
              { icon: <Download strokeWidth={2.1} />, label: 'Save image', disabled: busy !== null, onClick: () => void saveImage() },
            ]}
          />
          <p className="px-1 text-[12.5px] leading-snug text-[var(--muted)]">{isPrivate ? 'People with the link can ask to join. You let each person in.' : 'Anyone with the link can join.'}</p>
        </>
      )}
      {canInvite && <InviteByName title={query.trim() ? `Invite to ${circle.name}` : 'Or add someone you know'} circleId={circle.id} memberIds={memberIds} query={query} setQuery={setQuery} />}
    </Sheet>
  );
}

/** Invite someone in the app: people from your other circles first, anyone by name or @username. */
function InviteByName({ title, circleId, memberIds, query, setQuery }: { title: string; circleId: number; memberIds: number[]; query: string; setQuery: (next: string) => void }) {
  const trimmed = query.trim().replace(/^@/, '');
  const { data: found, isLoading } = useSearchUsers(trimmed, 20);
  const known = useCirclePeople(true, circleId);
  const { data: invitedIds = [] } = usePendingCircleInvites(circleId);
  const invite = useInviteUserToCircle(circleId);
  const people = trimmed
    ? ((found?.data || []) as any[]).map((p) => ({ id: Number(p.id), name: p.full_name || p.username, username: p.username, avatarUrl: p.avatar_url ?? null, onFire: Boolean(p.on_fire), sub: `@${p.username}` }))
    : known.filter((p) => !memberIds.includes(p.id)).slice(0, 6).map((p) => ({ ...p, sub: `In ${p.circle} with you` }));

  return (
    <div>
      <h3 className="mb-2 px-1 text-[13.5px] font-extrabold tracking-[-0.005em]">{title}</h3>
      <SearchField label="Find someone to invite" placeholder="Name or @username" value={query} onChange={setQuery} />
      {trimmed && isLoading ? (
        <div className="pact-shimmer mt-3 h-[124px] rounded-[20px]" aria-busy="true" />
      ) : people.length > 0 ? (
        <ul className="mt-3 divide-y divide-[#ECEEF2] overflow-hidden rounded-[20px] border border-[var(--hairline)] bg-white">
          {people.map((person) => {
            const sending = invite.isPending && invite.variables?.userId === person.id;
            return (
              <li key={person.id} className="flex min-h-[62px] items-center gap-3 px-3.5 py-2">
                <Avatar name={person.name} avatarUrl={person.avatarUrl} onFire={person.onFire} size={42} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-bold leading-snug">{person.name}</span>
                  <span className="block truncate text-[12.5px] text-[var(--muted)]">{person.sub}</span>
                </span>
                {memberIds.includes(person.id) ? (
                  <span className="shrink-0 px-1 text-[13px] font-bold text-[var(--muted)]">Already in</span>
                ) : (
                  <RowAction label="Invite" doneLabel="Invited" name={person.name} done={invitedIds.includes(person.id)} busy={sending} onClick={() => !invite.isPending && invite.mutate({ userId: person.id })} />
                )}
              </li>
            );
          })}
        </ul>
      ) : trimmed ? (
        <p className="px-1 pt-3 text-[13px] text-[var(--muted)]">No one called “{trimmed}” here. Send them the link instead.</p>
      ) : null}
    </div>
  );
}
