const axios = require("axios")

module.exports = async (sock, msg, args) => {

    const from = msg.key.remoteJid
    const query = args.join(" ")

    if (!query) {
        return sock.sendMessage(from, 
            { text: "❌ Usa: .img perro" }, 
            { quoted: msg }
        )
    }

    try {

        // 🔥 API alternativa (sí funciona)
        const res = await axios.get(`https://api.unsplash.com/search/photos`, {
            params: {
                query,
                per_page: 3
            },
            headers: {
                Authorization: "Client-ID YOUR_ACCESS_KEY"
            }
        })

        const results = res.data.results

        if (!results || results.length === 0) {
            return sock.sendMessage(from, 
                { text: "❌ No encontré imágenes" }, 
                { quoted: msg }
            )
        }

        for (let img of results) {
            await sock.sendMessage(from, {
                image: { url: img.urls.regular },
                caption: `🔎 ${query}`
            }, { quoted: msg })
        }

    } catch (err) {
        console.log(err)
        sock.sendMessage(from, 
            { text: "❌ Error buscando imágenes" }, 
            { quoted: msg }
        )
    }
}
