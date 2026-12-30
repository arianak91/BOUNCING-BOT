export async function onRequestGet({ request, env }) {
  try {
    if (!env.YOUTUBE_CLIENT_ID || !env.YOUTUBE_TOKENS) {
      return new Response("Falta configurar YouTube OAuth en Cloudflare.", {
        status: 500
      });
    }

    const redirectUri = new URL(
      "/api/youtube/callback",
      request.url
    ).toString();

    const state = crypto.randomUUID();

    await env.YOUTUBE_TOKENS.put(
      "youtube_oauth_state",
      state,
      { expirationTtl: 600 }
    );

    const params = new URLSearchParams({
      client_id: env.YOUTUBE_CLIENT_ID,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "https://www.googleapis.com/auth/youtube.upload",
      access_type: "offline",
      prompt: "consent",
      state: state
    });

    const googleUrl =
      "https://accounts.google.com/o/oauth2/v2/auth?" +
      params.toString();

    return Response.redirect(googleUrl, 302);

  } catch (error) {
    return new Response("Error iniciando conexión con YouTube.", {
      status: 500
    });
  }
}
