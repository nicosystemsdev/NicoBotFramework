const { spawn } = require('child_process')
const fs = require('fs')

const sleep = (ms) => new Promise(res => setTimeout(res, ms))

module.exports = async (sock, msg, args) => {

    const from = msg.key.remoteJid
    const query = args.join(" ").trim()

    if (!query) {
        return sock.sendMessage(from, 
            { text: "❌ Usa: .ytmp4 nombre o link" }, 
            { quoted: msg }
        )
    }

    // 🧹 limpiar
    try {
        fs.readdirSync(".")
            .filter(f => f.endsWith(".mp4"))
            .forEach(f => fs.unlinkSync(f))
    } catch {}

    const barra = (p) => {
        const llenos = Math.floor(p / 10)
        return "▰".repeat(llenos) + "▱".repeat(10 - llenos)
    }

    const pasos = [
        { p: 10, t: "⚡ Inicializando..." },
        { p: 20, t: "🔎 Buscando video..." },
        { p: 30, t: "🌐 Conectando..." },
        { p: 40, t: "📡 Preparando descarga..." },
        { p: 50, t: "📥 Descargando..." },
        { p: 60, t: "⚙️ Procesando..." },
        { p: 70, t: "🧠 Optimizando..." },
        { p: 80, t: "📦 Preparando archivo..." },
        { p: 90, t: "🚀 Finalizando..." }
    ]

    let msgLoad = await sock.sendMessage(from, {
        text: `${pasos[0].t}\n${barra(10)} 10%`
    }, { quoted: msg })

    for (let i = 1; i < pasos.length; i++) {
        await sleep(700)
        await safeEdit(sock, from, msgLoad,
            `${pasos[i].t}\n${barra(pasos[i].p)} ${pasos[i].p}%`
        )
    }

    // 🎥 intentar FULL HD primero
    console.log("🎥 Intentando 1080p...")

    let success = await descargar("1080")

    // 🔽 fallback automático
    if (!success) {
        console.log("⚠️ Bajando a 720p...")
        success = await descargar("720")
    }

    if (!success) {
        return safeEdit(sock, from, msgLoad,
            "❌ No se pudo descargar el video"
        )
    }

    const mp4 = fs.readdirSync(".").find(f => f.endsWith(".mp4"))

    if (!mp4) {
        return safeEdit(sock, from, msgLoad,
            "❌ No se generó el video"
        )
    }

    await safeEdit(sock, from, msgLoad,
        `✅ Completado\n▰▰▰▰▰▰▰▰▰▰ 100%`
    )

    await sleep(5000)

    try {
        await sock.sendMessage(from, {
            video: fs.readFileSync(mp4),
            mimetype: 'video/mp4'
        }, { quoted: msg })

        fs.unlinkSync(mp4)

    } catch (err) {
        console.log(err)
        sock.sendMessage(from, 
            { text: "❌ Error enviando (muy pesado)" }, 
            { quoted: msg }
        )
    }

    // 🔧 función descarga
    function descargar(calidad) {
        return new Promise((resolve) => {

            const formato = calidad === "1080"
                ? "bestvideo[height<=1080]+bestaudio/best[height<=1080]"
                : "bestvideo[height<=720]+bestaudio/best[height<=720]"

            const yt = spawn("yt-dlp", [
                "--no-playlist",
                "--default-search", "ytsearch",
                "--extractor-args", "youtube:player_client=android",
                "-f", formato,
                "-o", "video.%(ext)s",
                query
            ])

            yt.stderr.on("data", (d) => console.log("yt-dlp:", d.toString()))

            yt.on("close", (code) => {
                resolve(code === 0)
            })
        })
    }
}

// 🔒 editar seguro
async function safeEdit(sock, to, msg, text) {
    try {
        await sock.sendMessage(to, {
            text,
            edit: msg.key
        })
    } catch {}
}
