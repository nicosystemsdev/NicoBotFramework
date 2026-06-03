const axios = require("axios")

module.exports = async (sock, msg, args) => {

    const from = msg.key.remoteJid
    const url = args[0]

    if (!url) {
        return sock.sendMessage(from, 
            { text: "❌ Usa: .webimg https://pagina.com" }, 
            { quoted: msg }
        )
    }

    try {

        const { data } = await axios.get(url)

        // 🔥 buscar imágenes con regex
        const matches = data.match(/https?:\/\/[^"']+\.(jpg|jpeg|png|webp)/g)

        if (!matches || matches.length === 0) {
            return sock.sendMessage(from, {
                text: "❌ No encontré imágenes en esa página"
            }, { quoted: msg })
        }

        // enviar máximo 3
        for (let i = 0; i < Math.min(3, matches.length); i++) {
            await sock.sendMessage(from, {
                image: { url: matches[i] },
                caption: "🌐 Imagen encontrada"
            }, { quoted: msg })
        }

    } catch (err) {
        console.log(err)
        sock.sendMessage(from, {
            text: "❌ Error al analizar la página"
        }, { quoted: msg })
    }
}
