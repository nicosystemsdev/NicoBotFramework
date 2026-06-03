const { spawn } = require('child_process')
const fs = require('fs')

module.exports = async (sock, msg) => {

    const from = msg.key.remoteJid

    await sock.sendMessage(from, { text: "🧪 Test de descarga iniciado..." })

    // 🧹 limpiar restos
    try {
        fs.readdirSync(".")
            .filter(f => f.endsWith(".mp3"))
            .forEach(f => fs.unlinkSync(f))
    } catch {}

    const file = "test.%(ext)s"

    console.log("🚀 Probando yt-dlp...")

    const yt = spawn("yt-dlp", [
        "ytsearch1:bad bunny",
        "-f", "bestaudio",
        "--extract-audio",
        "--audio-format", "mp3",
        "--no-playlist",
        "-o", file
    ])

    yt.stdout.on("data", (d) => console.log("STDOUT:", d.toString()))
    yt.stderr.on("data", (d) => console.log("STDERR:", d.toString()))

    yt.on("close", async (code) => {

        console.log("🔚 Código:", code)

        if (code !== 0) {
            return sock.sendMessage(from, { text: "❌ yt-dlp falló" })
        }

        const mp3 = fs.readdirSync(".").find(f => f.endsWith(".mp3"))

        if (!mp3) {
            return sock.sendMessage(from, { text: "❌ No se generó audio" })
        }

        await sock.sendMessage(from, { text: "✅ Descargado, enviando..." })

        try {
            await sock.sendMessage(from, {
                audio: fs.readFileSync(mp3),
                mimetype: 'audio/mpeg'
            })

            fs.unlinkSync(mp3)

            await sock.sendMessage(from, { text: "🔥 Test completado" })

        } catch (err) {
            console.log(err)
            sock.sendMessage(from, { text: "❌ Error enviando audio" })
        }
    })
}
