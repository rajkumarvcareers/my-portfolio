const labels = {
  visitor_minute: 'You’ve reached the temporary AI request limit.',
  visitor_day: 'You’ve reached today’s AI request limit.',
  global_minute: 'The portfolio’s AI service is busy.',
  global_day: 'The portfolio’s daily AI limit has been reached.',
  provider_rate: 'The AI provider is busy.',
  provider_quota: 'AI generation is currently unavailable.',
  gateway: 'The API gateway is busy.',
  unknown: 'AI requests are temporarily limited.',
};
export async function rateLimit(response) {
  const body = await response.json().catch(() => null);
  const source = body?.error?.code;
  const code = Object.hasOwn(labels, source)
    ? source
    : response.headers.get('x-amzn-errortype')?.startsWith('TooManyRequestsException')
      ? 'gateway'
      : 'unknown';
  const h = response.headers.get('retry-after');
  const seconds = h && /^\d+$/.test(h) ? Number(h) : body?.error?.retry_after;
  const until =
    Number.isSafeInteger(seconds) && seconds > 0
      ? Date.now() + seconds * 1000
      : h && h.endsWith('GMT')
        ? Date.parse(h)
        : 0;
  return { code, message: labels[code], until: Number.isFinite(until) ? until : 0 };
}
export function notice(limit) {
  const seconds = Math.ceil((limit.until - Date.now()) / 1000);
  return (
    limit.message +
    (seconds > 0 ? ' Retry in ' + seconds + 's.' : limit.until ? ' You can retry now.' : '')
  );
}
