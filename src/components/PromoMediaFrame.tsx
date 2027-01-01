import { useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { extractYouTubeEmbedUrl, isSafeMediaUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface PromoMediaFrameProps {
  mediaType?: 'image' | 'video';
  imageUrl?: string;
  videoUrl?: string;
  title: string;
  className?: string;
  controls?: boolean;
  autoPlayMuted?: boolean;
  showMuteToggle?: boolean;
}

export function PromoMediaFrame({
  mediaType = 'image',
  imageUrl,
  videoUrl,
  title,
  className = 'w-full h-full object-cover',
  controls = true,
  autoPlayMuted = false,
  showMuteToggle = false,
}: PromoMediaFrameProps) {
  const [muted, setMuted] = useState(true);

  if (mediaType === 'video' && videoUrl && isSafeMediaUrl(videoUrl)) {
    const ytEmbed = extractYouTubeEmbedUrl(videoUrl);
    if (ytEmbed) {
      const idMatch = ytEmbed.match(/\/embed\/([a-zA-Z0-9_-]{11})/);
      const autoParams = autoPlayMuted
        ? `&autoplay=1&mute=1&loop=1${idMatch ? `&playlist=${idMatch[1]}` : ''}`
        : '';
      return (
        <iframe
          src={`${ytEmbed}${autoParams}`}
          title={title}
          className="w-full h-full border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          loading="lazy"
        />
      );
    }

    return (
      <div className="relative w-full h-full bg-[#0E131B]">
        <video
          src={videoUrl}
          poster={imageUrl && isSafeMediaUrl(imageUrl) ? imageUrl : undefined}
          className={className}
          controls={controls}
          autoPlay={autoPlayMuted}
          loop={autoPlayMuted}
          muted={autoPlayMuted ? muted : undefined}
          playsInline
          preload="metadata"
        />
        {autoPlayMuted && showMuteToggle && (
          <button
            type="button"
            onClick={() => setMuted((prev) => !prev)}
            aria-label={muted ? 'Unmute video' : 'Mute video'}
            className="absolute bottom-3 right-3 z-20 inline-flex items-center justify-center w-10 h-10 bg-black/55 text-white hover:bg-black/75 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        )}
      </div>
    );
  }

  return (
    <SafeImage
      src={imageUrl}
      alt={title}
      fallbackLabel={title}
      className={className}
    />
  );
}
