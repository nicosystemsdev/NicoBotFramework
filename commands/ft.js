// ===============================
// COMANDO: .ft
// - .ft <url>       → descarga foto/video desde URL
// - .ft (reply)     → revela foto/video viewOnce
// ===============================

const https = require("https")
const http = require("http")
const { URL } = require("url")
const { downloadMediaMessage } = require("@whiskeysockets/baileys")

const VIDEO_EXTS = [".mp4", ".mov", ".avi", ".mkv", ".webm", ".3gp"]
const IMAGE_EXTS = [".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp"]

// ===============================
// DESCARGA DESDE URL
// ===============================

function downloadBuffer(rawUrl) {
  return new Promise((resolve, reject) => {
    let parsedUrl
    try { parsedUrl = new URL(rawUrl) }
    catch { return reject(new Error("URL inválida")) }

    const protocol = parsedUrl.protocol === "https:" ? https : http
    const options = {
      hostname: parsedUrl.hostname,
      path: parsedUrl.pathname + parsedUrl.search,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; WhatsAppBot/1.0)" }
    }

    const request = protocol.get(options, (res) => {
      if ([301, 302, 307, 308].includes(res.statusCode) && res.headers.location) {
        return downloadBuffer(res.headers.location).then(resolve).catch(reject)
      }
      if (res.statusCode !== 200) return reject(new Error(`HTTP ${res.statusCode}`))

      const contentType = res.headers["content-type"] || ""
      const chunks = []
      res.on("data", (chunk) => chunks.push(chunk))
      res.on("end", () => resolve({ buffer: Buffer.concat(chunks), contentType }))
      res.on("error", reject)
    })

    request.on("error", reject)
    request.setTimeout(20000, () => {
      request.destroy()
      reject(new Error("Timeout al descargar"))
    })
  })
}

function detectType(url, contentType) {
  const lower = url.toLowerCase().split("?")[0]
  for (const ext of VIDEO_EXTS) if (lower.endsWith(ext)) return "video"
  for (const ext of IMAGE_EXTS) if (lower.endsWith(ext)) return "image"
  if (contentType.startsWith("video/")) return "video"
  if (contentType.startsWith("image/")) return "image"
  return null
}

// ===============================
// BUSCA EL MEDIA EN TODAS LAS
// POSIBLES ESTRUCTURAS DE BAILEYS
// ===============================

function extraerMedia(quoted) {
  if (!quoted) return null

  // Todas las rutas posibles donde Baileys puede meter el viewOnce
  const rutas = [
    // Empaquetado normal
    quoted?.viewOnceMessage?.message?.imageMessage,
    quoted?.viewOnceMessage?.message?.videoMessage,
    quoted?.viewOnceMessageV2?.message?.imageMessage,
    quoted?.viewOnceMessageV2?.message?.videoMessage,
    quoted?.viewOnceMessageV2Extension?.message?.imageMessage,
    quoted?.viewOnceMessageV2Extension?.message?.videoMessage,

    // A veces Baileys lo desempaqueta directo
    quoted?.imageMessage,
    quoted?.videoMessage,

    // Dentro de ephemeral o document
    quoted?.ephemeralMessage?.message?.imageMessage,
    quoted?.ephemeralMessage?.message?.videoMessage,
    quoted?.documentWithCaptionMessage?.message?.imageMessage,
    quoted?.documentWithCaptionMessage?.message?.videoMessage,
  ]

  for (const media of rutas) {
    if (media && (media.url || media.directPath || media.fileSha256)) {
      // Detectar si es imagen o video por mimetype
      const isVideo = media.mimetype?.startsWith("video/")
      return { media, type: isVideo ? "video" : "image" }
    }
  }

  return null
}

// ===============================
// REVELA VIEWONCE
// ===============================

async function revelarViewOnce(sock, msg, from) {

  const contextInfo = msg.message?.extendedTextMessage?.contextInfo
  const quoted = contextInfo?.quotedMessage

  // Debug: imprimir estructura para diagnóstico
  console.log("📦 quoted keys:", quoted ? Object.keys(quoted) : "null")

  const resultado = extraerMedia(quoted)

  if (!resultado) {
    // Mostrar las keys que llegaron para poder diagnosticar
    const keys = quoted ? Object.keys(quoted).join(", ") : "ninguna"
    await sock.sendMessage(from, {
      text: `❌ No se encontró el media.\nKeys recibidas: ${keys}\n\nAsegúrate de responder directo al viewOnce.`
    }, { quoted: msg })
    return
  }

  const { media, type } = resultado
  const stanzaId = contextInfo?.stanzaId
  const participant = contextInfo?.participant || from

  // Construir el fakeMsg con el media correcto
  const fakeMsg = {
    key: {
      remoteJid: from,
      id: stanzaId,
      participant
    },
    message: type === "image"
      ? { imageMessage: media }
      : { videoMessage: media }
  }

  const buffer = await downloadMediaMessage(fakeMsg, "buffer", {})

  if (!buffer || buffer.length === 0) {
    await sock.sendMessage(from, {
      text: "❌ Buffer vacío. El viewOnce puede haber expirado o ya fue visto."
    }, { quoted: msg })
    return
  }

  const caption = media.caption || "👁 ViewOnce revelado"

  if (type === "image") {
    await sock.sendMessage(from, {
      image: buffer,
      mimetype: media.mimetype || "image/jpeg",
      caption
    }, { quoted: msg })
  } else {
    await sock.sendMessage(from, {
      video: buffer,
      mimetype: media.mimetype || "video/mp4",
      caption
    }, { quoted: msg })
  }
}

// ===============================
// DESCARGA DESDE URL
// ===============================

async function descargarDesdeURL(sock, msg, from, url) {
  try { new URL(url) }
  catch {
    await sock.sendMessage(from, {
      text: "❌ URL inválida. Asegúrate de incluir https://"
    }, { quoted: msg })
    return
  }

  const { buffer, contentType } = await downloadBuffer(url)
  const type = detectType(url, contentType)

  if (!type) {
    await sock.sendMessage(from, {
      text: `⚠ No se reconoció el tipo de archivo.\nContent-Type: ${contentType || "desconocido"}`
    }, { quoted: msg })
    return
  }

  if (type === "image") {
    await sock.sendMessage(from, {
      image: buffer,
      mimetype: contentType.startsWith("image/") ? contentType.split(";")[0].trim() : "image/jpeg",
      caption: "📸 Aquí tienes"
    }, { quoted: msg })
  } else {
    await sock.sendMessage(from, {
      video: buffer,
      mimetype: contentType.startsWith("video/") ? contentType.split(";")[0].trim() : "video/mp4",
      caption: "🎬 Aquí tienes"
    }, { quoted: msg })
  }
}

// ===============================
// EXPORTA EL COMANDO
// ===============================

module.exports = async (sock, msg, args) => {

  const from = msg.key.remoteJid
  await sock.sendPresenceUpdate("composing", from)

  try {

    // CASO 1: .ft <url>
    if (args[0]) {
      await descargarDesdeURL(sock, msg, from, args[0])
      return
    }

    // CASO 2: .ft respondiendo a algo
    const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage

    if (quoted) {
      await revelarViewOnce(sock, msg, from)
      return
    }

    await sock.sendMessage(from, {
      text: "❌ Uso:\n• *.ft <url>* → descarga foto/video desde URL\n• *.ft* (responde un viewOnce) → revela la foto/video"
    }, { quoted: msg })

  } catch (err) {
    console.log("ft error:", err.message)
    await sock.sendMessage(from, {
      text: `❌ Error: ${err.message}`
    }, { quoted: msg })
  }
}

