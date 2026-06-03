const fs = require("fs")
const path = require("path")
const { downloadContentFromMessage } = require("@whiskeysockets/baileys")

const DOWNLOAD_DIR = "./downloads"

module.exports = async (sock, msg) => {
    const from = msg.key.remoteJid

    const quoted = getQuotedMessage(msg)
    if (!quoted) return

    const media = getMediaInfo(quoted)
    if (!media) return

    if (!fs.existsSync(DOWNLOAD_DIR)) {
        fs.mkdirSync(DOWNLOAD_DIR, { recursive: true })
    }

    const id = Date.now()
    const filename = `${media.type}_${id}.${media.ext}`
    const filepath = path.join(DOWNLOAD_DIR, filename)

    try {
        const stream = await downloadContentFromMessage(media.message, media.type)

        let buffer = Buffer.from([])

        for await (const chunk of stream) {
            buffer = Buffer.concat([buffer, chunk])
        }

        if (!buffer || buffer.length < 500) return

        fs.writeFileSync(filepath, buffer)

        if (media.type === "image") {
            await sock.sendMessage(from, {
                image: buffer
            }, { quoted: msg })
        }

        if (media.type === "video") {
            await sock.sendMessage(from, {
                video: buffer,
                mimetype: media.mimetype || "video/mp4"
            }, { quoted: msg })
        }

    } catch (err) {
        console.log("D ERROR:", err.message)
    }
}

function getQuotedMessage(msg) {
    const quoted =
        msg.message?.extendedTextMessage?.contextInfo?.quotedMessage ||
        msg.message?.imageMessage?.contextInfo?.quotedMessage ||
        msg.message?.videoMessage?.contextInfo?.quotedMessage ||
        msg.message?.documentMessage?.contextInfo?.quotedMessage

    if (!quoted) return null

    return (
        quoted.ephemeralMessage?.message ||
        quoted.viewOnceMessage?.message ||
        quoted.viewOnceMessageV2?.message ||
        quoted.viewOnceMessageV2Extension?.message ||
        quoted.documentWithCaptionMessage?.message ||
        quoted
    )
}

function getMediaInfo(quoted) {
    if (quoted.imageMessage) {
        return {
            type: "image",
            message: quoted.imageMessage,
            ext: getExt(quoted.imageMessage.mimetype, "jpg"),
            mimetype: quoted.imageMessage.mimetype || "image/jpeg"
        }
    }

    if (quoted.videoMessage) {
        return {
            type: "video",
            message: quoted.videoMessage,
            ext: getExt(quoted.videoMessage.mimetype, "mp4"),
            mimetype: quoted.videoMessage.mimetype || "video/mp4"
        }
    }

    return null
}

function getExt(mimetype = "", fallback = "bin") {
    if (mimetype.includes("jpeg")) return "jpg"
    if (mimetype.includes("jpg")) return "jpg"
    if (mimetype.includes("png")) return "png"
    if (mimetype.includes("webp")) return "webp"
    if (mimetype.includes("mp4")) return "mp4"
    return fallback
}
