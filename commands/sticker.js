const fs = require("fs")
const path = require("path")
const { downloadContentFromMessage } = require("@whiskeysockets/baileys")
const { spawn } = require("child_process")

const TMP_DIR = "./tmp_sticker"

module.exports = async (sock, msg, args = []) => {
    const from = msg.key.remoteJid

    const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage

    if (!quoted) {
        return sock.sendMessage(from, {
            text: "❌ Responde a una foto con:\n.sticker"
        }, { quoted: msg })
    }

    const imageMessage = quoted.imageMessage

    if (!imageMessage) {
        return sock.sendMessage(from, {
            text: "❌ Eso no parece una foto.\nResponde a una imagen normal."
        }, { quoted: msg })
    }

    if (!fs.existsSync(TMP_DIR)) fs.mkdirSync(TMP_DIR)

    const input = path.join(TMP_DIR, `img_${Date.now()}.jpg`)
    const output = path.join(TMP_DIR, `sticker_${Date.now()}.webp`)

    try {
        const stream = await downloadContentFromMessage(imageMessage, "image")

        let buffer = Buffer.from([])

        for await (const chunk of stream) {
            buffer = Buffer.concat([buffer, chunk])
        }

        if (!buffer || buffer.length < 1000) {
            return sock.sendMessage(from, {
                text: "❌ No pude descargar la imagen."
            }, { quoted: msg })
        }

        fs.writeFileSync(input, buffer)

        const ok = await convertirSticker(input, output)

        safeDelete(input)

        if (!ok || !fs.existsSync(output)) {
            return sock.sendMessage(from, {
                text: "❌ No pude convertir la foto a sticker.\nRevisa que ffmpeg funcione."
            }, { quoted: msg })
        }

        await sock.sendMessage(from, {
            sticker: fs.readFileSync(output)
        }, { quoted: msg })

        safeDelete(output)

    } catch (err) {
        console.log("STICKER ERROR:", err)

        safeDelete(input)
        safeDelete(output)

        await sock.sendMessage(from, {
            text: "❌ Error creando sticker."
        }, { quoted: msg })
    }
}

function convertirSticker(input, output) {
    return new Promise((resolve) => {
        const ffmpeg = spawn("ffmpeg", [
            "-y",
            "-i", input,
            "-vf",
            "scale=512:512:force_original_aspect_ratio=increase,crop=512:512",
            "-vcodec", "libwebp",
            "-lossless", "1",
            "-q:v", "80",
            "-preset", "default",
            "-an",
            "-vsync", "0",
            output
        ])

        ffmpeg.stderr.on("data", d => {
            const txt = d.toString()
            if (txt.toLowerCase().includes("error")) {
                console.log("ffmpeg:", txt)
            }
        })

        ffmpeg.on("close", code => {
            resolve(code === 0)
        })

        ffmpeg.on("error", err => {
            console.log("ffmpeg error:", err.message)
            resolve(false)
        })
    })
}

function safeDelete(file) {
    try {
        if (fs.existsSync(file)) fs.unlinkSync(file)
    } catch {}
}
