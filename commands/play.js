const { spawn } = require('child_process')
const fs = require('fs')

const sleep = (ms) => new Promise(res => setTimeout(res, ms))

module.exports = async (sock, msg, args) => {

    const from = msg.key.remoteJid
    const query = args.join(" ").trim()

    console.log("📥 .play:", query)

    if (!query) {
        return sock.sendMessage(from, 
            { text: "❌ Usa: .play nombre de la canción" }, 
            { quoted: msg }
        )
    }

    // 🧹 limpiar archivos viejos
    try {
        fs.readdirSync(".")
            .filter(f => f.endsWith(".mp3"))
            .forEach(f => fs.unlinkSync(f))
    } catch {}

    const barra = (p) => {
        const llenos = Math.floor(p / 10)
        return "▰".repeat(llenos) + "▱".repeat(10 - llenos)
    }

    const pasos = [
        { p: 10, t: "⚡ Inicializando módulo..." },
        { p: 20, t: "🔎 Analizando solicitud..." },
        { p: 30, t: "🌐 Conectando al servidor..." },
        { p: 40, t: "📡 Sincronizando datos..." },
        { p: 50, t: "🧩 Procesando búsqueda..." },
        { p: 60, t: "📥 Extrayendo audio..." },
        { p: 70, t: "⚙️ Optimizando calidad..." },
        { p: 80, t: "🧠 Preparando envío..." },
        { p: 90, t: "📦 Finalizando proceso..." }
    ]

    // 👇 AQUÍ RESPONDE
    let msgLoad = await sock.sendMessage(from, {
        text: `${pasos[0].t}\n${barra(10)} 10%`
    }, { quoted: msg })

    for (let i = 1; i < pasos.length; i++) {
        await sleep(700)
        await safeEdit(sock, from, msgLoad,
            `${pasos[i].t}\n${barra(pasos[i].p)} ${pasos[i].p}%`
        )
    }

    console.log("🚀 ejecutando yt-dlp...")

    const yt = spawn("yt-dlp", [
        "--no-playlist",
        "--default-search", "ytsearch",
        "-f", "bestaudio",
        "-x",
        "--audio-format", "mp3",
        "--audio-quality", "5",
        query
    ])

    yt.stderr.on("data", (d) => console.log("yt-dlp:", d.toString()))

    yt.on("close", async (code) => {

        console.log("🔚 yt-dlp terminó:", code)

        if (code !== 0) {
            return safeEdit(sock, from, msgLoad,
                "❌ No se pudo descargar la canción"
            )
        }

        const mp3 = fs.readdirSync(".").find(f => f.endsWith(".mp3"))

        if (!mp3) {
            return safeEdit(sock, from, msgLoad,
                "❌ No se generó el audio"
            )
        }

        await safeEdit(sock, from, msgLoad,
            `✅ Completado\n▰▰▰▰▰▰▰▰▰▰ 100%`
        )

        await sleep(5000)

        try {
            // 👇 AQUÍ TAMBIÉN RESPONDE CON EL AUDIO
            await sock.sendMessage(from, {
                audio: fs.readFileSync(mp3),
                mimetype: 'audio/mpeg'
            }, { quoted: msg })

            fs.unlinkSync(mp3)

        } catch (err) {
            console.log(err)
            sock.sendMessage(from, 
                { text: "❌ Error enviando audio" }, 
                { quoted: msg }
            )
        }
    })
}

// 🔒 editar seguro (no necesita quoted)
async function safeEdit(sock, to, msg, text) {
    try {
        await sock.sendMessage(to, {
            text,
            edit: msg.key
        })
    } catch {}
}
