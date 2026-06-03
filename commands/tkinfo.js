const axios = require("axios")

module.exports = async (sock, msg, args = []) => {
    const from = msg.key.remoteJid

    const input = args.join(" ").trim()

    if (!input) {
        return sock.sendMessage(from, {
            text: "❌ Usa:\n.tkinfo usuario\n.tkinfo @usuario\n.tkinfo https://www.tiktok.com/@usuario"
        }, { quoted: msg })
    }

    const username = extractUsername(input)

    if (!username) {
        return sock.sendMessage(from, {
            text: "❌ No pude detectar el usuario de TikTok."
        }, { quoted: msg })
    }

    let loading

    try {
        loading = await sock.sendMessage(from, {
            text: `🔎 Buscando cuenta de TikTok...\n👤 @${username}`
        }, { quoted: msg })

        const data = await getTikTokInfo(username)

        if (!data || !data.user) {
            return sock.sendMessage(from, {
                text: "❌ No encontré esa cuenta o TikTok bloqueó la consulta."
            }, { quoted: msg })
        }

        const user = data.user
        const stats = data.stats || {}

        const nickname = user.nickname || "Sin nombre"
        const uniqueId = user.uniqueId || username
        const bio = user.signature || "Sin biografía"
        const verified = user.verified ? "✅ Sí" : "❌ No"
        const privateAccount = user.privateAccount ? "🔒 Sí" : "🔓 No"
        const region = user.region || "Desconocida"

        const followers = formatNumber(stats.followerCount || 0)
        const following = formatNumber(stats.followingCount || 0)
        const likes = formatNumber(stats.heartCount || stats.heart || 0)
        const videos = formatNumber(stats.videoCount || 0)
        const friends = formatNumber(stats.friendCount || 0)
        const diggs = formatNumber(stats.diggCount || 0)

        const userId = user.id || "Desconocido"
        const secUid = user.secUid || "No disponible"

        const avatar =
            user.avatarLarger ||
            user.avatarMedium ||
            user.avatarThumb ||
            null

        const text =
`📱 *TikTok Info*

👤 Usuario: @${uniqueId}
🏷️ Nombre: ${nickname}

👥 Seguidores: ${followers}
➡️ Siguiendo: ${following}
❤️ Likes: ${likes}
🎬 Videos: ${videos}
🤝 Amigos: ${friends}
👍 Me gusta dados: ${diggs}

✅ Verificado: ${verified}
🔐 Privada: ${privateAccount}
🌍 Región: ${region}

🆔 ID: ${userId}

📝 Bio:
${bio}

🔗 Perfil:
https://www.tiktok.com/@${uniqueId}`

        try {
            if (loading) {
                await sock.sendMessage(from, {
                    text: "✅ Cuenta encontrada.\n📦 Preparando información...",
                    edit: loading.key
                })
            }
        } catch {}

        if (avatar) {
            return sock.sendMessage(from, {
                image: { url: avatar },
                caption: text
            }, { quoted: msg })
        }

        return sock.sendMessage(from, {
            text
        }, { quoted: msg })

    } catch (err) {
        console.log("TKINFO ERROR:", err.response?.data || err.message)

        return sock.sendMessage(from, {
            text: "❌ Error obteniendo información de TikTok.\nPuede que la API esté caída, la cuenta sea privada o TikTok haya bloqueado la consulta."
        }, { quoted: msg })
    }
}

function extractUsername(input = "") {
    let text = input.trim()

    // quitar espacios
    text = text.replace(/\s+/g, "")

    // si es URL tipo https://www.tiktok.com/@usuario
    const urlMatch = text.match(/tiktok\.com\/@([a-zA-Z0-9._]+)/i)
    if (urlMatch) {
        return cleanUsername(urlMatch[1])
    }

    // si viene tipo vm.tiktok.com o link corto, no trae usuario directo
    if (/vm\.tiktok\.com|vt\.tiktok\.com/i.test(text)) {
        return null
    }

    // si viene con @
    if (text.startsWith("@")) {
        return cleanUsername(text.slice(1))
    }

    // usuario normal
    return cleanUsername(text)
}

function cleanUsername(username = "") {
    return username
        .replace("@", "")
        .replace(/[^\w._]/g, "")
        .trim()
}

async function getTikTokInfo(username) {
    const res = await axios.get("https://www.tikwm.com/api/user/info", {
        params: {
            unique_id: username
        },
        timeout: 15000,
        headers: {
            "User-Agent": "Mozilla/5.0"
        }
    })

    if (res.data?.code !== 0 && res.data?.code !== 200) {
        console.log("TikWM respuesta:", res.data)
    }

    return res.data?.data || null
}

function formatNumber(num) {
    num = Number(num) || 0

    if (num >= 1000000000) {
        return (num / 1000000000).toFixed(1).replace(".0", "") + "B"
    }

    if (num >= 1000000) {
        return (num / 1000000).toFixed(1).replace(".0", "") + "M"
    }

    if (num >= 1000) {
        return (num / 1000).toFixed(1).replace(".0", "") + "K"
    }

    return num.toString()
}
