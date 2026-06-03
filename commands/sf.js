const fs = require("fs")
const path = require("path")
const { spawn } = require("child_process")
const { downloadContentFromMessage } = require("@whiskeysockets/baileys")

const TMP_DIR = "./tmp_sf"

module.exports = async (sock, msg, args = []) => {
    const from = msg.key.remoteJid
    const mode = (args[0] || "auto").toLowerCase()

    const quoted = getQuotedMessage(msg)

    if (!quoted?.stickerMessage) {
        return sock.sendMessage(from, {
            text: "❌ Responde a un sticker con:\n.sf\n.sf foto\n.sf video"
        }, { quoted: msg })
    }

    if (!fs.existsSync(TMP_DIR)) fs.mkdirSync(TMP_DIR)

    const sticker = quoted.stickerMessage
    const id = Date.now()

    const input = path.join(TMP_DIR, `sticker_${id}.webp`)
    const outputPng = path.join(TMP_DIR, `sticker_${id}.png`)
    const outputMp4 = path.join(TMP_DIR, `sticker_${id}.mp4`)

    try {
        const stream = await downloadContentFromMessage(sticker, "sticker")

        let buffer = Buffer.from([])
        for await (const chunk of stream) {
            buffer = Buffer.concat([buffer, chunk])
        }

        if (!buffer || buffer.length < 500) {
            return sock.sendMessage(from, {
                text: "❌ No pude descargar el sticker."
            }, { quoted: msg })
        }

        fs.writeFileSync(input, buffer)

        const animatedByInfo = sticker.isAnimated === true
        const animatedByFfmpeg = await isAnimatedWebp(input)
        const isAnimated = animatedByInfo || animatedByFfmpeg

        let finalMode = mode

        if (finalMode === "auto") {
            finalMode = isAnimated ? "video" : "foto"
        }

        if (!["foto", "video"].includes(finalMode)) {
            finalMode = isAnimated ? "video" : "foto"
        }

        if (finalMode === "foto") {
            const ok = await webpToPng(input, outputPng)

            if (!ok || !fs.existsSync(outputPng) || fs.statSync(outputPng).size < 500) {
                return sock.sendMessage(from, {
                    text: "❌ No pude convertir ese sticker a PNG."
                }, { quoted: msg })
            }

            await safeSend(sock, from, {
                image: fs.readFileSync(outputPng),
                caption: "✅ Sticker convertido a foto PNG"
            }, msg)
        }

        if (finalMode === "video") {
            const ok = await webpToMp4(input, outputMp4, isAnimated)

            if (!ok || !fs.existsSync(outputMp4) || fs.statSync(outputMp4).size < 1000) {
                return sock.sendMessage(from, {
                    text: "❌ No pude convertir ese sticker a MP4."
                }, { quoted: msg })
            }

            await safeSend(sock, from, {
                video: fs.readFileSync(outputMp4),
                mimetype: "video/mp4",
                caption: "✅ Sticker convertido a video MP4"
            }, msg)
        }

    } catch (err) {
        console.log("SF ERROR:", err)

        await sock.sendMessage(from, {
            text: "❌ Error convirtiendo sticker. Intenta de nuevo."
        }, { quoted: msg })

    } finally {
        safeDelete(input)
        safeDelete(outputPng)
        safeDelete(outputMp4)
    }
}

function getQuotedMessage(msg) {
    const quoted =
        msg.message?.extendedTextMessage?.contextInfo?.quotedMessage ||
        msg.message?.imageMessage?.contextInfo?.quotedMessage ||
        msg.message?.videoMessage?.contextInfo?.quotedMessage ||
        msg.message?.stickerMessage?.contextInfo?.quotedMessage

    if (!quoted) return null

    return (
        quoted.ephemeralMessage?.message ||
        quoted.viewOnceMessage?.message ||
        quoted.viewOnceMessageV2?.message ||
        quoted
    )
}

function isAnimatedWebp(input) {
    return new Promise((resolve) => {
        const ffprobe = spawn("ffprobe", [
            "-v", "error",
            "-select_streams", "v:0",
            "-count_frames",
            "-show_entries", "stream=nb_read_frames",
            "-of", "default=nokey=1:noprint_wrappers=1",
            input
        ])

        let out = ""

        ffprobe.stdout.on("data", d => out += d.toString())

        ffprobe.on("close", () => {
            const frames = parseInt(out.trim()) || 1
            resolve(frames > 1)
        })

        ffprobe.on("error", () => resolve(false))
    })
}

function webpToPng(input, output) {
    return runFFmpeg([
        "-y",
        "-i", input,
        "-frames:v", "1",
        "-update", "1",
        "-vf", "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=white",
        output
    ])
}

function webpToMp4(input, output, isAnimated) {
    if (isAnimated) {
        return runFFmpeg([
            "-y",
            "-ignore_loop", "0",
            "-i", input,
            "-t", "10",
            "-vf", "fps=15,scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=black,format=yuv420p",
            "-c:v", "libx264",
            "-preset", "ultrafast",
            "-movflags", "+faststart",
            "-an",
            output
        ])
    }

    return runFFmpeg([
        "-y",
        "-loop", "1",
        "-i", input,
        "-t", "3",
        "-r", "15",
        "-vf", "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=black,format=yuv420p",
        "-c:v", "libx264",
        "-preset", "ultrafast",
        "-movflags", "+faststart",
        "-an",
        output
    ])
}

function runFFmpeg(args) {
    return new Promise((resolve) => {
        const ffmpeg = spawn("ffmpeg", args)

        ffmpeg.stderr.on("data", d => {
            const txt = d.toString()
            if (
                txt.toLowerCase().includes("error") ||
                txt.toLowerCase().includes("invalid") ||
                txt.toLowerCase().includes("failed")
            ) {
                console.log("ffmpeg:", txt)
            }
        })

        ffmpeg.on("close", code => resolve(code === 0))

        ffmpeg.on("error", err => {
            console.log("ffmpeg error:", err.message)
            resolve(false)
        })
    })
}

async function safeSend(sock, from, content, msg) {
    try {
        return await sock.sendMessage(from, content, { quoted: msg })
    } catch (err) {
        console.log("SEND ERROR:", err.message || err)

        await new Promise(res => setTimeout(res, 3000))

        return await sock.sendMessage(from, content, { quoted: msg })
    }
}

function safeDelete(file) {
    try {
        if (file && fs.existsSync(file)) fs.unlinkSync(file)
    } catch {}
}
