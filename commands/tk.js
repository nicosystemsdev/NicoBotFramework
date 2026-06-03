const fs = require("fs")
const path = require("path")
const { spawn } = require("child_process")

const DOWNLOAD_DIR = "./downloads"

module.exports = async (sock, msg, args = []) => {
    const from = msg.key.remoteJid
    const url = args[0]

    if (!url) {
        return sock.sendMessage(from, {
            text: "❌ Usa:\n.tk link_de_tiktok"
        }, { quoted: msg })
    }

    if (!/tiktok\.com|vm\.tiktok\.com|vt\.tiktok\.com/i.test(url)) {
        return sock.sendMessage(from, {
            text: "❌ Ese no parece un link de TikTok."
        }, { quoted: msg })
    }

    if (!fs.existsSync(DOWNLOAD_DIR)) {
        fs.mkdirSync(DOWNLOAD_DIR, { recursive: true })
    }

    const id = Date.now()
    const output = path.join(DOWNLOAD_DIR, `tiktok_${id}.%(ext)s`)

    try {
        await sock.sendMessage(from, {
            text: "📥 Descargando TikTok..."
        }, { quoted: msg })

        const yt = spawn("yt-dlp", [
            "--no-playlist",
            "-f", "bv*+ba/best",
            "--merge-output-format", "mp4",
            "-o", output,
            url
        ])

        let errorText = ""

        yt.stderr.on("data", d => {
            const txt = d.toString()
            errorText += txt
            console.log("TK yt-dlp:", txt)
        })

        yt.on("error", async (err) => {
            console.log("TK SPAWN ERROR:", err.message)

            await sock.sendMessage(from, {
                text:
`❌ No encontré yt-dlp.

Instala con:
pip install -U yt-dlp`
            }, { quoted: msg })
        })

        yt.on("close", async (code) => {
            if (code !== 0) {
                return sock.sendMessage(from, {
                    text:
`❌ No pude descargar ese TikTok.

Puede ser privado, eliminado o bloqueado.`
                }, { quoted: msg })
            }

            const file = fs.readdirSync(DOWNLOAD_DIR)
                .filter(f => f.startsWith(`tiktok_${id}`))
                .map(f => path.join(DOWNLOAD_DIR, f))[0]

            if (!file || !fs.existsSync(file)) {
                return sock.sendMessage(from, {
                    text: "❌ No se generó el video."
                }, { quoted: msg })
            }

            const buffer = fs.readFileSync(file)
            const sizeMB = buffer.length / 1024 / 1024

            if (sizeMB > 95) {
                fs.unlinkSync(file)

                return sock.sendMessage(from, {
                    text: `❌ El video pesa demasiado: ${sizeMB.toFixed(2)} MB`
                }, { quoted: msg })
            }

            await sock.sendMessage(from, {
                video: buffer,
                mimetype: "video/mp4",
                caption: "✅ TikTok descargado"
            }, { quoted: msg })

            try {
                fs.unlinkSync(file)
            } catch {}
        })

    } catch (err) {
        console.log("TK ERROR:", err)

        await sock.sendMessage(from, {
            text: "❌ Error descargando TikTok."
        }, { quoted: msg })
    }
}
