
export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const returnedError = url.searchParams.get("error");

  const headers = {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store"
  };

  if (returnedError) {
    return new Response(
      "Google canceló la autorización. Puedes volver a intentarlo.",
      { status: 400, headers }
    );
  }

  if (
    !code ||
    !state ||
    !env.YOUTUBE_TOKENS ||
    !env.YOUTUBE_CLIENT_ID ||
    !env.YOUTUBE_CLIENT_SECRET
  ) {
    return new Response(
      "Faltan datos o configuración para completar la autorización.",
      { status: 400, headers }
    );
  }

  try {
    const savedState = await env.YOUTUBE_TOKENS.get(
      "youtube_oauth_state"
    );

    await env.YOUTUBE_TOKENS.delete("youtube_oauth_state");

    if (!savedState || state !== savedState) {
      return new Response(
        "Autorización no válida. Inicia la conexión nuevamente.",
        { status: 400, headers }
      );
    }

    const redirectUri =
      "https://bouncing-bot.pages.dev/api/youtube/callback";

    const response = await fetch(
      "https://oauth2.googleapis.com/token",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
          code,
          client_id: env.YOUTUBE_CLIENT_ID,
          client_secret: env.YOUTUBE_CLIENT_SECRET,
          redirect_uri: redirectUri,
          grant_type: "authorization_code"
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return new Response(
        "Google no pudo completar la autorización. Revisa la configuración OAuth.",
        { status: 400, headers }
      );
    }

    if (!data.refresh_token) {
      return new Response(
        "Google no devolvió un permiso permanente. Revoca el acceso de BOUNCING BOT en Google y vuelve a conectar.",
        { status: 400, headers }
      );
    }

    await env.YOUTUBE_TOKENS.put(
      "youtube_refresh_token",
      data.refresh_token
    );

    return new Response(
      "<!doctype html><html lang='es'><meta charset='utf-8'>" +
      "<meta name='viewport' content='width=device-width,initial-scale=1'>" +
      "<body style='background:#080812;color:white;font-family:Arial;text-align:center;padding:50px 20px'>" +
      "<h1 style='color:#a779ff'>BOUNCING BOT</h1>" +
      "<h2>¡YouTube conectado!</h2>" +
      "<p>La autorización se guardó de forma segura.</p>" +
      "<p>Ya podemos preparar la publicación automática de Shorts.</p>" +
      "<a style='color:#a779ff' href='/'>Volver al simulador</a>" +
      "</body></html>",
      { status: 200, headers }
    );

  } catch (error) {
    return new Response(
      "Error interno al conectar YouTube. Intenta nuevamente.",
      { status: 500, headers }
    );
  }
}
