
export async function onRequestGet({ env }) {
  const clientId = env.YOUTUBE_CLIENT_ID;

  if (!clientId || !env.YOUTUBE_TOKENS) {
    return new Response(
      "Falta configurar YOUTUBE_CLIENT_ID o YOUTUBE_TOKENS en Cloudflare.",
      { status: 500 }
    );
  }

  const state = crypto.randomUUID();

  const redirectUri =
    "https://bouncing-bot.pages.dev/api/youtube/callback";

  try {
    await env.YOUTUBE_TOKENS.put(
      "youtube_oauth_state",
      state,
      { expirationTtl: 600 }
    );

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "https://www.googleapis.com/auth/youtube.upload",
      access_type: "offline",
      prompt: "consent",
      state: state
    });

    return Response.redirect(
      "https://accounts.google.com/o/oauth2/v2/auth?" +
      params.toString(),
      302
    );

  } catch (error) {
    return new Response(
      "No se pudo iniciar la conexión con YouTube.",
      { status: 500 }
    );
  }
}
