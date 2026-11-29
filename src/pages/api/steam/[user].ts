import type { APIRoute } from 'astro';
import { getSteamShowcase, isValidSteamUser } from '../../../lib/steam';

export const prerender = false;

export const GET: APIRoute = async ({ params }) => {
  const user = params.user ?? '';

  if (!isValidSteamUser(user)) {
    return new Response(JSON.stringify({ error: 'Invalid Steam user' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const result = await getSteamShowcase(user);

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=900, stale-while-revalidate=3600',
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Failed to fetch Steam profile' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
