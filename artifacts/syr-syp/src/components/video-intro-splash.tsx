import React, { useEffect, useRef, useCallback, useState } from 'react';
import { motion } from 'framer-motion';

const ONCE_KEY = 'syp-intro-seen';
// Persistent splash: use localStorage + timestamp so the tab being killed/restored
// in the background (mobile browser behaviour) doesn't re-trigger the video.
// The flag expires after 30 minutes so regular revisits still see it.
const PERSISTENT_KEY = 'syp-persistent-shown-at';
const PERSISTENT_TTL_MS = 30 * 60 * 1000; // 30 minutes

export type IntroVideoType = 'once' | 'persistent';

interface VideoIntroSplashProps {
  onDone: () => void;
  type: IntroVideoType;
  /** رابط مُحمَّل مسبقاً — يتجاوز الجلب من API */
  preloadedUrl?: string;
}

export function VideoIntroSplash({ onDone, type, preloadedUrl }: VideoIntroSplashProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const doneCalledRef = useRef(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(preloadedUrl ?? null);

  const finish = useCallback(() => {
    if (doneCalledRef.current) return;
    doneCalledRef.current = true;
    if (type === 'once') {
      try { localStorage.setItem(ONCE_KEY, 'true'); } catch {}
    }
    onDone();
  }, [onDone, type]);

  // جلب الرابط فقط إذا لم يُحمَّل مسبقاً
  useEffect(() => {
    if (preloadedUrl) {
      setVideoUrl(preloadedUrl);
      return;
    }
    const endpoint = type === 'once'
      ? '/api/settings/intro-video'
      : '/api/settings/persistent-video';

    fetch(endpoint)
      .then(r => r.json())
      .then((d: { enabled?: boolean; url?: string; fileExists?: boolean }) => {
        if (!d.enabled || !d.fileExists) { finish(); return; }
        setVideoUrl(d.url ?? (type === 'once' ? '/intro.mp4' : '/persistent-intro.mp4'));
      })
      .catch(() => finish());
  }, [finish, type, preloadedUrl]);

  // تشغيل الفيديو فور معرفة الرابط
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !videoUrl) return;
    v.muted = false;
    v.play().catch(() => {
      // المتصفح يمنع التشغيل بصوت — شغّل بصمت بدون أي overlay
      v.muted = true;
      v.play().catch(() => finish());
    });
  }, [videoUrl, finish]);

  if (!videoUrl) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
      className="fixed inset-0 z-[9999] bg-black"
    >
      <video
        ref={videoRef}
        src={videoUrl}
        className="w-full h-full object-cover"
        playsInline
        autoPlay
        controls={false}
        disablePictureInPicture
        onEnded={finish}
        onError={finish}
        style={{ display: 'block' }}
      />
    </motion.div>
  );
}

/** يجب عرض فيديو المرة الواحدة؟ (لم يُعرض بعد) */
export function shouldShowOnce(): boolean {
  try { return localStorage.getItem(ONCE_KEY) !== 'true'; } catch { return false; }
}

/** يجب عرض الفيديو الدائم؟
 *  يستخدم localStorage مع timestamp بدلاً من sessionStorage حتى لا يُعيد
 *  المتصفح عرض الفيديو عند استعادة الـ tab من الخلفية (سلوك iOS/Android).
 *  يُعاد العرض فقط بعد انقضاء 30 دقيقة من آخر مشاهدة. */
export function shouldShowPersistent(): boolean {
  try {
    const raw = localStorage.getItem(PERSISTENT_KEY);
    if (!raw) return true;
    const shownAt = Number(raw);
    return Date.now() - shownAt > PERSISTENT_TTL_MS;
  } catch { return false; }
}

/** سجّل أن الفيديو الدائم عُرض الآن */
export function markPersistentShown(): void {
  try { localStorage.setItem(PERSISTENT_KEY, String(Date.now())); } catch {}
}

/** أعد ضبط فيديو المرة الواحدة (للاختبار) */
export function resetIntroSeen(): void {
  try { localStorage.removeItem(ONCE_KEY); } catch {}
}
