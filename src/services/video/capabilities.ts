export type ExportStrategy =
  | 'webcodecs-mp4'
  | 'mediarecorder-mp4'
  | 'webm-fallback'
  | 'png-pack-only';

export interface VideoCapabilityReport {
  userAgent: string;
  hasWebCodecs: boolean;
  hasOffscreenCanvas2d: boolean;
  supportedH264Codecs: string[];
  preferredCodec: string | null;
  supports60Fps: boolean;
  mediaRecorderMp4Types: string[];
  mediaRecorderWebmTypes: string[];
  recommendedStrategy: ExportStrategy;
  explanation: string;
}

const H264_CANDIDATES = [
  'avc1.4d002a', // Main Profile L4.2 (1080p30)
  'avc1.42002a', // Baseline Profile L4.2 (1080p30)
  'avc1.640028', // High Profile L4.0
  'avc1.42E01F', // Constrained Baseline L3.1
];

const MP4_MIME_CANDIDATES = [
  'video/mp4;codecs=avc1.42E01E',
  'video/mp4;codecs=avc1.4d002a',
  'video/mp4;codecs=h264',
  'video/mp4',
];

const WEBM_MIME_CANDIDATES = [
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
];

function testOffscreenCanvas2d(): boolean {
  if (typeof OffscreenCanvas === 'undefined') return false;
  try {
    const c = new OffscreenCanvas(16, 16);
    return Boolean(c.getContext('2d'));
  } catch {
    return false;
  }
}

export async function detectVideoCapabilities(): Promise<VideoCapabilityReport> {
  const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown';
  const hasWebCodecs = typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';
  const hasOffscreenCanvas2d = testOffscreenCanvas2d();

  const supportedH264Codecs: string[] = [];
  let supports60Fps = false;

  if (hasWebCodecs && typeof VideoEncoder.isConfigSupported === 'function') {
    for (const codec of H264_CANDIDATES) {
      try {
        const res = await VideoEncoder.isConfigSupported({
          codec,
          width: 1080,
          height: 1920,
          bitrate: 8_000_000,
          framerate: 30,
        });
        if (res.supported) {
          supportedH264Codecs.push(codec);
        }
      } catch {
        // Ignore unsupported codec string errors
      }
    }

    if (supportedH264Codecs.length > 0) {
      try {
        const res60 = await VideoEncoder.isConfigSupported({
          codec: supportedH264Codecs[0],
          width: 1080,
          height: 1920,
          bitrate: 10_000_000,
          framerate: 60,
        });
        supports60Fps = Boolean(res60.supported);
      } catch {
        supports60Fps = false;
      }
    }
  }

  const mediaRecorderMp4Types: string[] = [];
  const mediaRecorderWebmTypes: string[] = [];
  if (typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function') {
    for (const mime of MP4_MIME_CANDIDATES) {
      try {
        if (MediaRecorder.isTypeSupported(mime)) mediaRecorderMp4Types.push(mime);
      } catch {
        // Ignore invalid MIME query
      }
    }
    for (const mime of WEBM_MIME_CANDIDATES) {
      try {
        if (MediaRecorder.isTypeSupported(mime)) mediaRecorderWebmTypes.push(mime);
      } catch {
        // Ignore invalid MIME query
      }
    }
  }

  const preferredCodec = supportedH264Codecs[0] ?? null;
  let recommendedStrategy: ExportStrategy = 'png-pack-only';
  let explanation =
    'Perangkat/browser ini tidak memiliki encoder MP4 H.264 atau WebM yang aman. Gunakan unduhan Paket Story PNG (1080x1920) sebagai alternatif.';

  if (preferredCodec) {
    recommendedStrategy = 'webcodecs-mp4';
    explanation = `Mendukung WebCodecs H.264 (${preferredCodec}) + mp4-muxer untuk ekspor MP4 1080x1920 deterministik.`;
  } else if (mediaRecorderMp4Types.length > 0) {
    recommendedStrategy = 'mediarecorder-mp4';
    explanation = `WebCodecs H.264 tidak tersedia; browser melaporkan dukungan MediaRecorder MP4 (${mediaRecorderMp4Types[0]}).`;
  } else if (mediaRecorderWebmTypes.length > 0) {
    recommendedStrategy = 'webm-fallback';
    explanation =
      'Encoder MP4 H.264 tidak tersedia di browser ini. Tersedia fallback jujur ke format WebM (.webm) atau Paket Story PNG.';
  }

  return {
    userAgent,
    hasWebCodecs,
    hasOffscreenCanvas2d,
    supportedH264Codecs,
    preferredCodec,
    supports60Fps,
    mediaRecorderMp4Types,
    mediaRecorderWebmTypes,
    recommendedStrategy,
    explanation,
  };
}
