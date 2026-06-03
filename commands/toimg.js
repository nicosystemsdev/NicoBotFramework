// ===============================
// COMANDO: .toimg
// Responde un sticker y lo convierte
// a imagen (o video si es animado)
// ===============================

const { downloadMediaMessage } = require("@whiskeysockets/baileys")

module.exports = async (sock, msg, args) => {

  const from = msg.key.remoteJid

  await sock.sendPresenceUpdate("composing", from)

  // Verificar que sea una respuesta
  const contextInfo = msg.message?.extendedTextMessage?.contextInfo
  const quoted = contextInfo?.quotedMessage

  if (!quoted) {
    await sock.sendMessage(from, {
      text: "❌ Responde un sticker con *.toimg*"
    }, { quoted: msg })
    return
  }

  // Verificar que el mensaje citado sea un sticker
  const stickerMsg =
    quoted?.stickerMessage ||
    quoted?.ephemeralMessage?.message?.stickerMessage ||
    quoted?.viewOnceMessage?.message?.stickerMessage

  if (!stickerMsg) {
    await sock.sendMessage(from, {
      text: "❌ El mensaje citado no es un sticker."
    }, { quoted: msg })
    return
  }

  const isAnimated = stickerMsg.isAnimated === true

  try {

    const stanzaId = contextInfo?.stanzaId
    const participant = contextInfo?.participant || from

    // Reconstruir el mensaje para descargar
    const fakeMsg = {
      key: {
        remoteJid: from,
        id: stanzaId,
        participant
      },
      message: { stickerMessage: stickerMsg }
    }

    const buffer = await downloadMediaMessage(fakeMsg, "buffer", {})

    if (!buffer || buffer.length === 0) {
      await sock.sendMessage(from, {
        text: "❌ No se pudo descargar el sticker."
      }, { quoted: msg })
      return
    }

    if (isAnimated) {
      // Sticker animado → enviar como video (webm/gif)
      await sock.sendMessage(from, {
        video: buffer,
        mimetype: "video/webm",
        caption: "🎞 Sticker animado convertido"
      }, { quoted: msg })
    } else {
      // Sticker estático → enviar como imagen (webp)
      await sock.sendMessage(from, {
        image: buffer,
        mimetype: "image/webp",
        caption: "🖼 Sticker convertido"
      }, { quoted: msg })
    }

  } catch (err) {
    console.log("toimg error:", err.message)
    await sock.sendMessage(from, {
      text: `❌ Error al convertir: ${err.message}`
    }, { quoted: msg })
  }
}

