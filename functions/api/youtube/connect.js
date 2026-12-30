
export async function onRequestGet({ request, env }) {
  const clientId = env.YOUTUBE_CLIENT_ID;

  if (!clientId) {
    return new Response("Falta configurar YOUTUBE_CLIENT_ID en Cloudflare.", {
      status: 500
    });
  }

  const state = crypto.randomUUID();

  const redirectUri =
    "https://bouncing-bot.pages.dev/api/youtube/callback";

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/youtube.upload",
    access_type: "offline",
    prompt: "consent",
    state
  });

  const headers = new Headers({
    Location:
      "https://accounts.google.com/o/oauth2/v2/auth?" +
      params.toString(),
    "Cache-Control": "no-store",
    "Set-Cookie":
      `youtube_oauth_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/api/youtube; Max-Age=600`
  });

  return new Response(null, {
    status: 302,
    headers
  });
}
