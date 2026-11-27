export const youtubeLoadTimeout = 15_000;

export function youtubeEmbedUrl(videoId, origin) {
  if (typeof videoId !== 'string' || !/^[\w-]{11}$/.test(videoId)) return null;
  const parameters = `playsinline=1&enablejsapi=1${origin ? `&origin=${encodeURIComponent(origin)}` : ''}`;
  return `https://www.youtube.com/embed/${videoId}?${parameters}`;
}

export function youtubeErrorMessage(code) {
  switch (Number(code)) {
    case 100:
      return 'YouTube видео олдсонгүй эсвэл нийтэд нээлтгүй байна.';
    case 101:
    case 150:
      return 'Энэ видеог зөвхөн YouTube дээр үзэх боломжтой.';
    case 153:
      return 'YouTube апп дотор видеог нээж чадсангүй. YouTube дээр нээгээрэй.';
    default:
      return 'YouTube тоглуулагч ачаалж чадсангүй. Дахин оролдох эсвэл YouTube дээр нээгээрэй.';
  }
}
