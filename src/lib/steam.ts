export interface SteamShowcaseItem {
  href: string;
  image: string;
  srcset?: string;
  borderColor?: string;
  economyItem?: string;
}

export interface SteamShowcaseResult {
  profileUrl: string;
  items: SteamShowcaseItem[];
  totalItems?: number;
}

const FETCH_TIMEOUT_MS = 5000;
const USER_PATTERN = /^[a-zA-Z0-9_-]{2,64}$/;

export function isValidSteamUser(user: string): boolean {
  return USER_PATTERN.test(user);
}

export function getSteamProfileUrl(user: string): string {
  const segment = /^\d{17}$/.test(user) ? 'profiles' : 'id';
  return `https://steamcommunity.com/${segment}/${user}/`;
}

export function parseItemShowcase(
  html: string,
  profileUrl: string,
): SteamShowcaseResult {
  const showcaseStart = html.indexOf('class="item_showcase"');
  if (showcaseStart === -1) {
    return { profileUrl, items: [] };
  }

  const nextBlock = html.indexOf('class="profile_customization"', showcaseStart);
  const section = nextBlock === -1 ? html.slice(showcaseStart) : html.slice(showcaseStart, nextBlock);

  const items: SteamShowcaseItem[] = [];
  const slotRegex =
    /<div\s+class="[^"]*item_showcase_item[^"]*"([^>]*)>([\s\S]*?)<\/div>/g;

  for (const match of section.matchAll(slotRegex)) {
    const attrs = match[1];
    const body = match[2];

    const hrefMatch = body.match(/<a\s+[^>]*href="([^"]+)"/);
    const imgTagMatch = body.match(/<img\s+[^>]*class="[^"]*item_image[^"]*"[^>]*>/);
    if (!hrefMatch || !imgTagMatch) continue;

    const imgTag = imgTagMatch[0];
    const srcMatch = imgTag.match(/\bsrc="([^"]+)"/);
    if (!srcMatch) continue;

    const srcsetMatch = imgTag.match(/\bsrcset="([^"]+)"/);
    const borderMatch = attrs.match(/border-color:\s*([^;"\s]+)/i);
    const economyMatch = attrs.match(/data-economy-item="([^"]+)"/);

    items.push({
      href: hrefMatch[1],
      image: srcMatch[1],
      srcset: srcsetMatch?.[1],
      borderColor: borderMatch?.[1],
      economyItem: economyMatch?.[1],
    });
  }

  const countMatch = section.match(
    /class="showcase_stat item_count_stat"[\s\S]*?<div\s+class="value">([\d,]+)<\/div>/,
  );
  const totalItems = countMatch
    ? Number.parseInt(countMatch[1].replace(/,/g, ''), 10)
    : undefined;

  return {
    profileUrl,
    items,
    totalItems: Number.isNaN(totalItems) ? undefined : totalItems,
  };
}

export async function getSteamShowcase(user: string): Promise<SteamShowcaseResult> {
  if (!isValidSteamUser(user)) {
    throw new Error(`Invalid Steam user identifier: ${user}`);
  }

  const profileUrl = getSteamProfileUrl(user);

  const res = await fetch(profileUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0',
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`Steam responded with HTTP ${res.status}`);
  }

  const html = await res.text();
  return parseItemShowcase(html, profileUrl);
}
