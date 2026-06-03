process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0"

const { Aki } = require("aki-api")
const games = require("../lib/akiStore")

module.exports = async (sock, msg, args = []) => {
    const from = msg.key.remoteJid
    const sender = msg.key.participant || msg.key.remoteJid

    const input = args.join(" ").trim().toLowerCase()

    // =========================
    // CANCELAR PARTIDA
    // =========================
    if (input === "cancelar" || input === "salir" || input === "stop") {
        const game = games.get(from)

        if (!game) {
            return sock.sendMessage(from, {
                text: "❌ No hay partida activa."
            }, { quoted: msg })
        }

        if (game.player !== sender) {
            return sock.sendMessage(from, {
                text: "❌ Solo quien inició la partida puede cancelarla."
            }, { quoted: msg })
        }

        games.delete(from)

        return sock.sendMessage(from, {
            text: "🛑 Partida de Akinator cancelada."
        }, { quoted: msg })
    }

    // =========================
    // VER PREGUNTA ACTUAL
    // =========================
    if (input === "ver" || input === "pregunta") {
        const game = games.get(from)

        if (!game) {
            return sock.sendMessage(from, {
                text: "❌ No hay partida activa.\nUsa: .aki"
            }, { quoted: msg })
        }

        return sendQuestion(sock, from, msg, game)
    }

    // =========================
    // SI YA HAY PARTIDA
    // =========================
    if (games.has(from)) {
        const game = games.get(from)

        return sock.sendMessage(from, {
            text:
`🧞 Ya hay una partida activa.

Jugador: @${cleanNumber(game.player)}

Para responder, debes responder/citar el mensaje de la pregunta del bot con:

si
no
nose
probablemente
probablemente no

Para ver la pregunta:
.aki ver

Para cancelar:
.aki cancelar`,
            mentions: [game.player]
        }, { quoted: msg })
    }

    // =========================
    // INICIAR AKINATOR
    // =========================
    try {
        await sock.sendMessage(from, {
            text:
`🧞 *Akinator iniciado*

Piensa en un personaje real, ficticio, anime, famoso o histórico.

Voy a hacerte preguntas y debes responder *citando el mensaje de la pregunta*.

Respuestas válidas:
si
no
nose
probablemente
probablemente no`
        }, { quoted: msg })

        const aki = new Aki({ region: "es" })

        await aki.start()

        const game = {
            aki,
            player: sender,
            from,
            lastQuestionId: null,
            startedAt: Date.now()
        }

        games.set(from, game)

        await sendQuestion(sock, from, msg, game)

    } catch (err) {
        console.log("AKI START ERROR:", err)

        games.delete(from)

        await sock.sendMessage(from, {
            text: "❌ Error iniciando Akinator. Intenta otra vez."
        }, { quoted: msg })
    }
}

// =========================
// ENVIAR PREGUNTA
// =========================
async function sendQuestion(sock, from, msg, game) {
    const aki = game.aki

    const question = aki.question || "Pregunta no disponible"
    const step = aki.currentStep || 0
    const progress = Math.round(aki.progress || 0)

    const sent = await sock.sendMessage(from, {
        text:
`🧞 *Akinator*

❓ Pregunta ${step + 1}:
${question}

📊 Progreso: ${progress}%

Responde *citando este mensaje* con:

✅ si
❌ no
🤔 nose
👍 probablemente
👎 probablemente no

Cancelar:
.aki cancelar`,
        mentions: [game.player]
    }, { quoted: msg })

    game.lastQuestionId = sent.key.id
    games.set(from, game)
}

function cleanNumber(jid = "") {
    return jid.split("@")[0].split(":")[0]
}
