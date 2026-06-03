const gTTS = require('gtts')
const fs = require('fs')
const { exec } = require('child_process')

module.exports = async (sock, msg, args) => {

    const from = msg.key.remoteJid
    const text = args.join(" ")

    if (!text) {
        return sock.sendMessage(from, {
            text: "❌ Usa: .tts texto"
        }, { quoted: msg })
    }

    const mp3 = `tts_${Date.now()}.mp3`
    const opus = `tts_${Date.now()}.opus`

    try {

        const tts = new gTTS(text, 'es')

        // 🔥 crear mp3 correctamente
        await new Promise((resolve, reject) => {
            tts.save(mp3, (err) => {
                if (err) reject(err)
                else resolve()
            })
        })

        if (!fs.existsSync(mp3)) {
            return sock.sendMessage(from, {
                text: "❌ Error generando audio"
            }, { quoted: msg })
        }

        // 🔥 convertir a formato WhatsApp (CLAVE)
        exec(`ffmpeg -i ${mp3} -vn -c:a libopus -b:a 128k ${opus}`, async (err) => {

            fs.unlinkSync(mp3)

            if (err || !fs.existsSync(opus)) {
                return sock.sendMessage(from, {
                    text: "❌ Error convirtiendo audio"
                }, { quoted: msg })
            }

            await sock.sendMessage(from, {
                audio: fs.readFileSync(opus),
                mimetype: 'audio/ogg; codecs=opus',
                ptt: true
            }, { quoted: msg })

            fs.unlinkSync(opus)
        })

    } catch (e) {
        console.log(e)
        sock.sendMessage(from, {
            text: "❌ Error en TTS"
        }, { quoted: msg })
    }
}
