// Cloudflare Pages Function. Accept only bounded counters, with no request logging.
const stripEvents = new Set(['banner_view', 'banner_reveal', 'banner_click']);
const events = new Set([...stripEvents, 'demo_open', 'first_edit', 'exhibit_used', 'checkout_click']);
const tabs = new Set(['bridge', 'worth', 'cash', 'store']);
const creatives = new Set('banner x_board x_story x_source x_edit x_files x_bio puzzle maker valuation review handoff reclass profile buy document checklist pin pdf feedback rate runway_email runway case half rate_quiz carousel reel short listing reply other'.split(' '));
const reply = status => new Response(null, {status, headers: {'Cache-Control': 'no-store'}});
export async function onRequestPost({request, env}) {
  const origin = request.headers.get('Origin');
  if (!origin || origin !== new URL(request.url).origin) return reply(403);
  if (request.headers.get('DNT') === '1' || request.headers.get('Sec-GPC') === '1') return reply(204);
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') return reply(415);
  if (Number(request.headers.get('Content-Length')) > 160 || !request.body) return reply(413);
  const reader = request.body.getReader(), bytes = new Uint8Array(160);
  let length = 0, item;
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      if (length + value.length > bytes.length) { await reader.cancel(); return reply(413); }
      bytes.set(value, length);
      length += value.length;
    }
    item = JSON.parse(new TextDecoder().decode(bytes.subarray(0, length)));
  } catch { return reply(400); }
  if (!item || Object.keys(item).sort().join() !== 'creative,event,tab' ||
      !events.has(item.event) || !tabs.has(item.tab) || !creatives.has(item.creative) ||
      (stripEvents.has(item.event)
        ? item.tab !== 'store' || item.creative !== 'banner'
        : item.tab === 'store' && item.event !== 'checkout_click')) return reply(400);
  if (!env.EXHIBIT_COUNTS) return reply(204);
  try {
    await env.EXHIBIT_COUNTS.prepare(
      "INSERT INTO exhibit_counts(day,event,tab,creative,total) VALUES(date('now'),?,?,?,1) " +
      "ON CONFLICT(day,event,tab,creative) DO UPDATE SET total=total+1"
    ).bind(item.event,item.tab,item.creative).run();
    return reply(204);
  } catch { return reply(204); }
}
