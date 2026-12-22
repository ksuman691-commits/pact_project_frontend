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

/** How to allow the camera, for the way the app is open right now. An installed app has no address bar. */
export function allowCameraSteps(block: CameraBlock): string[] {
  const last = 'Come back here. The camera opens by itself, or tap Try the camera again.'
  if (block === 'dismissed') return []
  if (isIos()) return ['Open your iPhone Settings, then Safari (or your browser).', 'Tap Camera and choose Allow.', last]
  if (!hasPhoneCamera()) return ['Click the icon to the left of the web address.', 'Open Site settings and allow Camera.', last]
  if (block === 'phone') return ['Open your phone’s Settings, then Apps, then Chrome (or your browser).', 'Tap Permissions, then Camera, and choose Allow.', last]
  const installed = window.matchMedia('(display-mode: standalone)').matches
  return installed
    ? ['Open Chrome. Tap ⋮, then Settings, then Site settings, then Camera.', `Under Blocked, tap ${window.location.hostname} and choose Allow.`, last]
    : ['Tap the icon to the left of the web address.', 'Open Permissions, then turn on Camera.', last]
}
