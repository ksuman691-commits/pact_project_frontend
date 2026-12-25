'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AtSign, Camera, ChevronLeft, IndianRupee, Lock, LogOut, Mail } from 'lucide-react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import api, { authService } from '@/services/api';
import { useAuthStore } from '@/store/auth';
import { useSmartBack } from '@/hooks/useSmartBack';
import { useMyTipSettings } from '@/hooks/useTips';
import HeroMark from '@/components/brand/HeroMark';
import DeleteAccount from '@/components/profile/DeleteAccount';
import PhotoViewer from '@/components/profile/PhotoViewer';
import PrivacyChoices from '@/components/profile/PrivacyChoices';
import ProfilePhoto from '@/components/profile/ProfilePhoto';
import { SettingsButton, SettingsGroup, SettingsInfo, SettingsLink } from '@/components/profile/SettingsGroup';

const NAME_MAX = 100;
const BIO_MAX = 160;
const SOFT = '#D4DBFA';

/**
 * Edit profile. The navy top is the profile as other people see it and follows what you type;
 * below it, everything you can change, one card per subject.
 */
export default function EditProfilePage() {
  const goBack = useSmartBack('/profile');
  const { user, setUser } = useAuthStore();
  const logout = useAuthStore((state) => state.logout);
  const router = useRouter();
  // Null until you type. The profile can arrive after this page opens (a refresh), so copying it
  // into the boxes up front left them blank, and saving then wiped the bio.
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [bioDraft, setBioDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [viewingPhoto, setViewingPhoto] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const bioRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const tips = useMyTipSettings(Boolean(user)).data;

  // /profile/edit#bio (from "Add a bio" on the profile) lands with the bio focused.
  const ready = Boolean(user);
  useEffect(() => {
    if (ready && window.location.hash === '#bio') bioRef.current?.focus();
  }, [ready]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!user) return null;

  const name = nameDraft ?? user.full_name ?? '';
  const bio = bioDraft ?? user.bio ?? '';
  const changed = name.trim() !== (user.full_name || '') || bio.trim() !== (user.bio || '');
  const shownName = name.trim() || user.username;

  const save = async () => {
    if (!name.trim()) {
      toast.error("Your name can't be empty");
      return;
    }
    setSaving(true);
    try {
      const response = await api.patch('/api/users/me', { full_name: name.trim(), bio: bio.trim() });
      setUser({ ...user, full_name: response.data.full_name, bio: response.data.bio ?? '' });
      toast.success('Profile saved');
      goBack();
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || 'Could not save your profile');
    } finally {
      setSaving(false);
    }
  };

  const uploadAvatar = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const response = await authService.uploadAvatar(file);
      setUser(response.data);
      toast.success('Photo updated');
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || 'Could not upload that photo');
    } finally {
      setUploading(false);
    }
  };

  const pickPhoto = () => fileRef.current?.click();

  // White, like every box you can type in; rows you can't edit stay cream.
  const fieldRow = 'block bg-white px-4 pb-3 pt-3 focus-within:shadow-[inset_0_0_0_2px_var(--navy)]';
  const fieldInput = 'mt-0.5 block w-full bg-transparent text-[16px] text-[var(--ink)] !outline-none placeholder:text-[#7A7C83]';

  return (
    <main id="main" className="min-h-screen bg-[var(--paper)] pb-32 text-[var(--ink)]">
      <header className="sticky top-0 z-30 text-white" style={{ background: scrolled ? 'var(--navy)' : 'transparent' }}>
        <div className="mx-auto flex h-14 max-w-md items-center gap-2 px-4">
          <button
            type="button"
            onClick={goBack}
            aria-label="Go back"
            className="flex size-10 shrink-0 items-center justify-center rounded-full transition active:scale-95"
            style={{ background: 'rgba(255,255,255,0.12)', boxShadow: 'inset 0 0 0 1.5px rgba(255,255,255,0.45)' }}
          >
            <ChevronLeft className="size-5" strokeWidth={2.4} />
          </button>
          <h1 className="min-w-0 flex-1 truncate text-[17px] font-extrabold tracking-[-0.01em]" style={{ color: '#FFFFFF' }}>Edit profile</h1>
          <button
            type="button"
            onClick={() => void save()}
            disabled={!changed || saving}
            className="h-10 shrink-0 rounded-full px-5 text-[14.5px] font-extrabold transition active:scale-95"
            style={changed ? { background: '#FFFFFF', color: 'var(--navy)', boxShadow: '0 0 0 1.5px #17181D' } : { background: 'var(--navy)', color: SOFT, boxShadow: 'inset 0 0 0 1.5px rgba(255,255,255,0.35)' }}
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </header>

      {/* Your profile as people see it. It sits under the header, which turns solid as you scroll. */}
      <div className="relative isolate -mt-14 overflow-hidden rounded-b-[30px] bg-[var(--navy)] px-4 pb-6 pt-[72px] text-white">
        <span aria-hidden="true" className="pointer-events-none absolute -z-10" style={{ right: -78, top: -84 }}>
          <HeroMark size={200} color="#2A4CB0" stroke="rgba(255,255,255,0.55)" ringColor="rgba(255,255,255,0.16)" />
        </span>
        <div className="mx-auto flex max-w-md items-center gap-4">
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => (user.avatar_url ? setViewingPhoto(true) : pickPhoto())}
              aria-label={user.avatar_url ? 'View your photo' : 'Add a photo'}
              className="block rounded-full bg-white p-[3px] transition active:scale-95"
              style={{ boxShadow: '0 0 0 2px #17181D' }}
            >
              <span className="relative flex size-[98px] items-center justify-center overflow-hidden rounded-full text-[34px] font-extrabold text-white" style={{ background: '#8C6F63', opacity: uploading ? 0.5 : 1 }}>
                <ProfilePhoto name={shownName} url={user.avatar_url} />
              </span>
            </button>
            <button
              type="button"
              onClick={pickPhoto}
              disabled={uploading}
              aria-label="Change photo"
              className="absolute -bottom-1.5 -right-1.5 flex size-11 items-center justify-center rounded-full"
            >
              <span className="flex size-9 items-center justify-center rounded-full" style={{ background: 'var(--dare)', color: '#17181D', boxShadow: '0 0 0 2px #17181D' }}>
                <Camera className="size-[17px]" strokeWidth={2.4} />
              </span>
            </button>
            <input ref={fileRef} type="file" accept="image/*" onChange={(e) => void uploadAvatar(e)} className="hidden" tabIndex={-1} />
          </div>
          <div className="min-w-0 flex-1" role="group" aria-label="How people see you">
            <div className="line-clamp-2 break-words text-[24px] font-extrabold leading-[1.08] tracking-[-0.03em]">{shownName}</div>
            <div className="mt-1 truncate text-[13.5px] font-semibold" style={{ color: SOFT }}>@{user.username}</div>
            {uploading ? (
              <div role="status" className="mt-2 text-[14px] font-semibold">Uploading your photo…</div>
            ) : (
              <p className="mt-2 line-clamp-3 break-words text-[14px] leading-[1.35]" style={{ color: bio.trim() ? '#FFFFFF' : SOFT }}>
                {bio.trim() || 'Your bio shows here.'}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-md px-4">
        <SettingsGroup title="About you">
          <label className={`${fieldRow} rounded-t-[19px]`}>
            <span className="text-[13px] font-bold text-[var(--muted)]">Name</span>
            <input value={name} onChange={(e) => setNameDraft(e.target.value)} maxLength={NAME_MAX} autoComplete="name" placeholder="Your name" className={`${fieldInput} h-7 font-semibold`} />
          </label>
          <label className={`${fieldRow} rounded-b-[19px]`} id="bio">
            <span className="flex items-baseline justify-between text-[13px] text-[var(--muted)]">
              <span className="font-bold">Bio</span>
              <span className="tabular-nums" style={bio.length > BIO_MAX - 20 ? { color: 'var(--navy)', fontWeight: 700 } : undefined}>{bio.length}/{BIO_MAX}</span>
            </span>
            <textarea
              ref={bioRef}
              value={bio}
              onChange={(e) => setBioDraft(e.target.value.slice(0, BIO_MAX))}
              rows={3}
              placeholder="What are you working on? e.g. Gym at 6. Writing the rest of the day."
              className={`${fieldInput} resize-none leading-[1.4]`}
            />
          </label>
        </SettingsGroup>

        <SettingsGroup title="Account">
          <SettingsInfo icon={<AtSign />} title="Username" sub={`@${user.username}`} value={<Lock className="size-4" role="img" aria-label="Can't be changed" />} />
          <SettingsInfo icon={<Mail />} title="Email" sub={<>{user.email}<br />Only you can see this.</>} value={<Lock className="size-4" role="img" aria-label="Can't be changed" />} />
          <SettingsLink href="/profile/tips" icon={<IndianRupee />} title="Tips" sub="Let people tip you by UPI." value={tips ? (tips.enabled && tips.upi_id ? 'On' : 'Off') : undefined} />
        </SettingsGroup>

        <PrivacyChoices />

        {/* Log out lives here since the profile's top bar was simplified (12 Dec 2026). */}
        <SettingsGroup>
          <SettingsButton
            icon={<LogOut />}
            title="Log out"
            onClick={async () => {
              await logout();
              router.push('/auth/login');
            }}
          />
          <DeleteAccount />
        </SettingsGroup>

        <p className="mt-6 text-center text-[13px] text-[var(--muted)]">
          <Link href="/terms" className="font-semibold underline">Terms of Service</Link>
          {' · '}
          <Link href="/privacy" className="font-semibold underline">Privacy Policy</Link>
        </p>
      </div>

      <PhotoViewer
        open={viewingPhoto}
        url={user.avatar_url}
        name={shownName}
        username={user.username}
        onClose={() => setViewingPhoto(false)}
        onChange={() => {
          pickPhoto();
          setViewingPhoto(false);
        }}
      />
    </main>
  );
}
