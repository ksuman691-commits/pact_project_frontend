/** Why the camera was refused: this site's setting, the phone's own setting, or the question was closed. */
export type CameraBlock = 'site' | 'phone' | 'dismissed'

async function permission(name: 'camera' | 'microphone'): Promise<PermissionState | null> {
  try {
    return (await navigator.permissions.query({ name: name as PermissionName })).state
  } catch {
    return null // This browser won't say.
  }
}

/**
 * Opens the camera with sound, or without it when only the microphone is the problem.
 *
 * Asked for together, a blocked (or missing, or busy in a call) microphone refuses the camera too,
 * so people who had allowed the camera were told it was blocked and couldn't take a photo.
 */
export async function openCameraStream(video: MediaTrackConstraints): Promise<{ stream: MediaStream; silent: boolean }> {
  try {
    return { stream: await navigator.mediaDevices.getUserMedia({ video, audio: true }), silent: false }
  } catch (err: any) {
    if (err?.name === 'NotAllowedError' && !/system/i.test(err?.message || '')) {
      const [camera, microphone] = await Promise.all([permission('camera'), permission('microphone')])
      // They said no to the camera itself, or closed the question: don't ask twice in a row.
      if (camera !== 'granted' && !(microphone === 'denied' && camera !== 'denied')) throw err
    }
    return { stream: await navigator.mediaDevices.getUserMedia({ video, audio: false }), silent: true }
  }
}

export async function cameraBlock(err: any): Promise<CameraBlock | null> {
  if (err?.name !== 'NotAllowedError') return null
  const message = String(err?.message || '')
  if (/system/i.test(message)) return 'phone'
  if (/dismiss/i.test(message)) return 'dismissed'
  // Still "ask" means the site isn't blocked: trying again brings the question back.
  return !isIos() && (await permission('camera')) === 'prompt' ? 'dismissed' : 'site'
}

export async function cameraAllowed() {
  return (await permission('camera')) === 'granted'
}

export function isIos() {
  return typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1))
}

/** Phones and tablets, where a file box can open the phone's own camera app. */
export function hasPhoneCamera() {
  return isIos() || (typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent))
}

/** What to tap to allow the camera, for the way the app is open right now. An installed app has no address bar. */
export type CameraStep = { text: string; tap?: string }

export function allowCameraSteps(block: CameraBlock): CameraStep[] {
  if (block === 'dismissed') return [] // Trying again brings the question back.
  const allow: CameraStep = { text: 'Camera', tap: 'Allow' }
  if (isIos()) return [{ text: 'iPhone Settings, then Safari', tap: 'Camera' }, allow]
  if (!hasPhoneCamera()) return [{ text: 'Click the icon before the web address' }, { text: 'Site settings', tap: 'Camera' }, allow]
  if (block === 'phone') return [{ text: 'Phone Settings, then Apps', tap: 'Chrome' }, { text: 'Permissions', tap: 'Camera' }, allow]
  if (window.matchMedia('(display-mode: standalone)').matches) {
    return [{ text: 'Open Chrome, then tap', tap: '⋮' }, { text: 'Settings, then Site settings', tap: 'Camera' }, { text: window.location.hostname, tap: 'Allow' }]
  }
  return [{ text: 'Tap the icon before the web address' }, { text: 'Permissions', tap: 'Camera' }, allow]
}
