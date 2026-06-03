const { spawn } = require("child_process")
const fs = require("fs")
const path = require("path")

const sleep = (ms) => new Promise(res => setTimeout(res, ms))

const DIR = "./downloads_ig"
const MAX_MB = 95

module.exports = async (sock, msg, args = []) => {
    const from = msg.key.remoteJid
    const url = args[0]

    if (!url) {
        return sock.sendMessage(from, {
            text: "❌ Usa:\n.ig URL_DE_INSTAGRAM"
        }, { quoted: msg })
    }

    if (!isInstagramUrl(url)) {
        return sock.sendMessage(from, {
            text: "❌ Eso no parece un link de Instagram."
        }, { quoted: msg })
    }

    if (!fs.existsSync(DIR)) fs.mkdirSync(DIR)
    limpiar()

    const barra = (p) => {
        const llenos = Math.floor(p / 10)
        return "▰".repeat(llenos) + "▱".repeat(10 - llenos)
    }

    const pasos = [
        { p: 10, t: "⚡ Inicializando módulo IG..." },
        { p: 20, t: "🔎 Analizando enlace..." },
        { p: 30, t: "🌐 Conectando a Instagram..." },
        { p: 40, t: "📡 Obteniendo metadatos..." },
        { p: 50, t: "📥 Preparando descarga..." },
        { p: 60, t: "⚙️ Extrayendo video..." },
        { p: 70, t: "🧠 Optimizando archivo..." },
        { p: 80, t: "📦 Preparando envío..." },
        { p: 90, t: "🚀 Finalizando..." }
    ]

    let load = await sock.sendMessage(from, {
        text: `${pasos[0].t}\n${barra(10)} 10%`
    }, { quoted: msg })

    for (let i = 1; i < pasos.length; i++) {
        await sleep(500)
        await edit(sock, from, load, `${pasos[i].t}\n${barra(pasos[i].p)} ${pasos[i].p}%`)
    }

    try {
        const result = await descargarInstagram(url)

        if (!result.ok || !result.file) {
            return edit(sock, from, load, "❌ No pude descargar el video.\nPuede ser privado, eliminado o bloqueado.")
        }

        const sizeMB = fs.statSync(result.file).size / 1024 / 1024

        if (sizeMB > MAX_MB) {
            limpiar()
            return edit(sock, from, load, `❌ El video pesa demasiado: ${sizeMB.toFixed(1)} MB\nMáximo permitido: ${MAX_MB} MB`)
        }

        await edit(sock, from, load, `✅ Completado\n▰▰▰▰▰▰▰▰▰▰ 100%`)

        await sleep(1500)

        await sock.sendMessage(from, {
            video: fs.readFileSync(result.file),
            mimetype: "video/mp4",
            caption: "✅ Video de Instagram descargado"
        }, { quoted: msg })

        limpiar()

    } catch (err) {
        console.log("IG ERROR:", err)
        limpiar()

        await sock.sendMessage(from, {
            text: "❌ Error descargando el video de Instagram."
        }, { quoted: msg })
    }
}

function descargarInstagram(url) {
    return new Promise((resolve) => {
        const output = path.join(DIR, "ig_%(id)s.%(ext)s")

        const yt = spawn("yt-dlp", [
            "--no-playlist",
            "--merge-output-format", "mp4",
            "-f", "mp4/best",
            "-o", output,
            url
        ])

        yt.stdout.on("data", d => {
            console.log("yt-dlp:", d.toString())
        })

        yt.stderr.on("data", d => {
            console.log("yt-dlp:", d.toString())
        })

        yt.on("close", code => {
            console.log("🔚 Instagram terminó:", code)

            const file = fs.readdirSync(DIR)
                .map(f => path.join(DIR, f))
                .find(f =>
                    f.endsWith(".mp4") ||
                    f.endsWith(".mkv") ||
                    f.endsWith(".webm")
                )

            resolve({
                ok: code === 0 && !!file,
                file
            })
        })

        yt.on("error", err => {
            console.log("yt-dlp IG error:", err.message)
            resolve({ ok: false, file: null })
        })
    })
}

function isInstagramUrl(url = "") {
    return /instagram\.com\/(p|reel|tv|stories)\//i.test(url)
}

function limpiar() {
    try {
        if (!fs.existsSync(DIR)) return

        fs.readdirSync(DIR).forEach(file => {
            try {
                fs.unlinkSync(path.join(DIR, file))
            } catch {}
        })
    } catch {}
}

async function edit(sock, to, msg, text) {
    try {
        await sock.sendMessage(to, {
            text,
            edit: msg.key
        })
    } catch {}
}
