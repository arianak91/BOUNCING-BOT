
export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const returnedError = url.searchParams.get("error");

  const cookie = request.headers.get("Cookie") || "";
  const savedState = cookie
    .split(";")
    .map(x => x.trim())
    .find(x => x.startsWith("youtube_oauth_state="))
    ?.split("=")[1];

  const headers = {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "Set-Cookie":
      "youtube_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/api/youtube; Max-Age=0"
  };

  if (returnedError) {
    return new Response("Google canceló la autorización. Puedes volver a intentarlo.", {
      status: 400,
      headers
    });
  }

  if (!code || !state || !savedState || state !== savedState) {
    return new Response("Autorización no válida. Intenta conectar YouTube nuevamente.", {
      status: 400,
      headers
    });
  }

  if (
    !env.YOUTUBE_CLIENT_ID ||
    !env.YOUTUBE_CLIENT_SECRET ||
    !env.YOUTUBE_TOKENS
  ) {
    return new Response("Falta configurar la conexión segura de YouTube en Cloudflare.", {
      status: 500,
      headers
    });
  }

  const redirectUri =
    "https://bouncing-bot.pages.dev/api/youtube/callback";

  try {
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
      return new Response("Google no pudo completar la autorización. Revisa la configuración OAuth.", {
        status: 400,
        headers
      });
    }

    if (!data.refresh_token) {
      return new Response("Google no devolvió un permiso permanente. Revoca el acceso de BOUNCING BOT en tu cuenta Google y vuelve a conectar.", {
        status: 400,
        headers
      });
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
    return new Response("Error interno al conectar YouTube. Intenta nuevamente.", {
      status: 500,
      headers
    });
  }
}
