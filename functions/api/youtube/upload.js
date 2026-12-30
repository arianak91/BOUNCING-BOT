
export async function onRequestPost({ request, env }) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  };

  const json = (data, status = 200) =>
    new Response(JSON.stringify(data), { status, headers });

  // Comprobar que la petición viene de la propia página.
  const origin = request.headers.get("Origin");
  const requestOrigin = new URL(request.url).origin;

  if (!origin || origin !== requestOrigin) {
    return json({ error: "Solicitud no autorizada." }, 403);
  }

  if (
    !env.YOUTUBE_TOKENS ||
    !env.YOUTUBE_CLIENT_ID ||
    !env.YOUTUBE_CLIENT_SECRET
  ) {
    return json({
      error: "Falta configurar la conexión de YouTube en Cloudflare."
    }, 500);
  }

  try {
    const form = await request.formData();

    const video = form.get("video");
    const title = String(form.get("title") || "").trim();
    const description = String(form.get("description") || "").trim();
    const privacy = String(form.get("privacyStatus") || "private");

    if (!(video instanceof Blob) || video.size === 0) {
      return json({ error: "No se recibió ningún video." }, 400);
    }

    if (video.size > 100 * 1024 * 1024) {
      return json({ error: "El video supera el límite de 100 MB." }, 413);
    }

    if (!["video/mp4", "video/webm", "video/quicktime"].includes(video.type)) {
      return json({ error: "Formato de video no compatible." }, 400);
    }

    if (!title || title.length > 100) {
      return json({ error: "El título es obligatorio y admite hasta 100 caracteres." }, 400);
    }

    if (description.length > 5000) {
      return json({ error: "La descripción es demasiado larga." }, 400);
    }

    if (!["private", "unlisted", "public"].includes(privacy)) {
      return json({ error: "Privacidad no válida." }, 400);
    }

    const refreshToken = await env.YOUTUBE_TOKENS.get(
      "youtube_refresh_token"
    );

    if (!refreshToken) {
      return json({ error: "YouTube no está conectado." }, 401);
    }

    // Renovar el access token.
    const tokenResponse = await fetch(
      "https://oauth2.googleapis.com/token",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
          client_id: env.YOUTUBE_CLIENT_ID,
          client_secret: env.YOUTUBE_CLIENT_SECRET,
          refresh_token: refreshToken,
          grant_type: "refresh_token"
        })
      }
    );

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok || !tokenData.access_token) {
      return json({
        error: "No se pudo renovar la autorización de YouTube."
      }, 401);
    }

    // Preparar los datos del video.
    const metadata = {
      snippet: {
        title,
        description,
        categoryId: "22"
      },
      status: {
        privacyStatus: privacy,
        selfDeclaredMadeForKids: false
      }
    };

    // Iniciar la carga reanudable.
    const uploadStart = await fetch(
      "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${tokenData.access_token}`,
          "Content-Type": "application/json; charset=UTF-8",
          "X-Upload-Content-Type": video.type,
          "X-Upload-Content-Length": String(video.size)
        },
        body: JSON.stringify(metadata)
      }
    );

    if (!uploadStart.ok) {
      return json({
        error: "YouTube no pudo iniciar la carga del video.",
        details: await uploadStart.text()
      }, 502);
    }

    const uploadUrl = uploadStart.headers.get("Location");

    if (!uploadUrl) {
      return json({
        error: "YouTube no devolvió la dirección de carga."
      }, 502);
    }

    // Enviar el archivo a YouTube.
    const uploadResponse = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": video.type,
        "Content-Length": String(video.size)
      },
      body: video
    });

    const result = await uploadResponse.json();

    if (!uploadResponse.ok) {
      return json({
        error: "YouTube rechazó el video.",
        details: result
      }, 502);
    }

    return json({
      success: true,
      message: "Video publicado correctamente.",
      videoId: result.id,
      url: `https://www.youtube.com/watch?v=${result.id}`
    });

  } catch (error) {
    return json({
      error: "Error interno al publicar el video."
    }, 500);
  }
}
