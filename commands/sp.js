const axios = require("axios")
const fs = require("fs")
const path = require("path")
const { spawn } = require("child_process")

const TMP_DIR = "./tmp_stickers"

// Key pública de Tenor
const TENOR_KEY = "LIVDSRZULELA"

// Máximo recomendado para no saturar
const MAX_STICKERS = 15

module.exports = async (sock, msg, args = []) => {
    const from = msg.key.remoteJid

    if (!args.length) {
        return sock.sendMessage(from, {
            text: "❌ Usa:\n.sp Goku\n.sp Goku 8\n.sp gato bailando 9"
        }, { quoted: msg })
    }

    let cantidad = 5
    const last = args[args.length - 1]

    if (!isNaN(last)) {
        cantidad = parseInt(last)
        args.pop()
    }

    if (cantidad < 1) cantidad = 1
    if (cantidad > MAX_STICKERS) cantidad = MAX_STICKERS

    const query = args.join(" ").trim()

    if (!query) {
        return sock.sendMessage(from, {
            text: "❌ Escribe qué sticker quieres buscar.\nEjemplo: .sp Goku 10"
        }, { quoted: msg })
    }

    if (!fs.existsSync(TMP_DIR)) fs.mkdirSync(TMP_DIR)
    limpiarTmp()

    let loading

    try {
        loading = await sock.sendMessage(from, {
            text: `🔎 Buscando stickers...\n📌 Tema: ${query}\n📦 Cantidad: ${cantidad}`
        }, { quoted: msg })

        const gifs = await buscarTenor(query, cantidad)

        if (!gifs.length) {
            return sock.sendMessage(from, {
                text: "❌ No encontré stickers de eso. Prueba otro nombre."
            }, { quoted: msg })
        }

        await sock.sendMessage(from, {
            text: `✅ Encontré ${gifs.length} resultados.\n⚙️ Convirtiendo rápido...`,
            edit: loading.key
        })

        let enviados = 0

        for (let i = 0; i < gifs.length; i++) {
            const gifUrl = gifs[i]

            try {
                const input = path.join(TMP_DIR, `input_${Date.now()}_${i}.gif`)
                const output = path.join(TMP_DIR, `sticker_${Date.now()}_${i}.webp`)

                const gifData = await axios.get(gifUrl, {
                    responseType: "arraybuffer",
                    timeout: 15000,
                    headers: {
                        "User-Agent": "Mozilla/5.0"
                    }
                })

                fs.writeFileSync(input, Buffer.from(gifData.data))

                const ok = await convertToSticker(input, output)

                safeDelete(input)

                if (!ok || !fs.existsSync(output)) {
                    continue
                }

                const size = fs.statSync(output).size

                if (size < 1000) {
                    safeDelete(output)
                    continue
                }

                await sock.sendMessage(from, {
                    sticker: fs.readFileSync(output)
                }, { quoted: msg })

                enviados++

                safeDelete(output)

                // más rápido, pero con pausa mínima para no saturar
                await sleep(350)

            } catch (e) {
                console.log("Error sticker:", e.message)
            }
        }

        limpiarTmp()

        if (enviados === 0) {
            return sock.sendMessage(from, {
                text: "❌ Encontré resultados, pero no pude convertirlos.\nRevisa ffmpeg."
            }, { quoted: msg })
        }

        await sock.sendMessage(from, {
            text: `✅ Stickers enviados: ${enviados}/${cantidad}`
        }, { quoted: msg })

    } catch (err) {
        console.log("SP ERROR:", err.response?.data || err.message)

        limpiarTmp()

        await sock.sendMessage(from, {
            text: "❌ Error buscando stickers."
        }, { quoted: msg })
    }
}

async function buscarTenor(query, cantidad) {
    const url = "https://g.tenor.com/v1/search"

    const res = await axios.get(url, {
        params: {
            key: TENOR_KEY,
            q: query,
            limit: cantidad,
            media_filter: "minimal"
        },
        timeout: 12000,
        headers: {
            "User-Agent": "Mozilla/5.0"
        }
    })

    const results = res.data?.results || []

    return results
        .map(item => {
            return (
                item.media?.[0]?.tinygif?.url ||
                item.media?.[0]?.gif?.url ||
                item.media?.[0]?.mediumgif?.url
            )
        })
        .filter(Boolean)
}

function convertToSticker(input, output) {
    return new Promise((resolve) => {
        const ffmpeg = spawn("ffmpeg", [
            "-y",
            "-i", input,

            // más rápido y menos pesado
            "-t", "4",

            // SIN bordes blancos:
            // escala llenando 512x512 y recorta al centro
            "-vf",
            "fps=12,scale=512:512:force_original_aspect_ratio=increase,crop=512:512",

            "-an",
            "-loop", "0",
            "-lossless", "0",
            "-compression_level", "6",
            "-q:v", "50",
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

function limpiarTmp() {
    try {
        if (!fs.existsSync(TMP_DIR)) return

        fs.readdirSync(TMP_DIR).forEach(file => {
            safeDelete(path.join(TMP_DIR, file))
        })
    } catch {}
}

function safeDelete(file) {
    try {
        if (fs.existsSync(file)) fs.unlinkSync(file)
    } catch {}
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms))
}
