const fs = require("fs")
const path = require("path")

const DB_PATH = path.join(__dirname, "../data/tateti.json")

module.exports = async (sock, msg, args = []) => {
    const from = msg.key.remoteJid
    const sender = msg.key.participant || msg.key.remoteJid

    if (!from.endsWith("@g.us")) {
        return sock.sendMessage(from, {
            text: "❌ Este comando solo funciona en grupos."
        }, { quoted: msg })
    }

    const db = loadDB()

    if (!db[from]) db[from] = null

    const input = args[0]

    // =============================
    // MOVER FICHA
    // =============================
    if (input && /^[1-9]$/.test(input)) {
        const game = db[from]

        if (!game) {
            return sock.sendMessage(from, {
                text: "❌ No hay partida activa.\n\nUsa: .tateti @usuario"
            }, { quoted: msg })
        }

        if (![game.playerX, game.playerO].includes(sender)) {
            return sock.sendMessage(from, {
                text: "❌ Tú no estás jugando esta partida."
            }, { quoted: msg })
        }

        if (game.turn !== sender) {
            return sock.sendMessage(from, {
                text: "⏳ No es tu turno."
            }, { quoted: msg })
        }

        const pos = parseInt(input) - 1

        if (game.board[pos] !== null) {
            return sock.sendMessage(from, {
                text: "❌ Esa casilla ya está ocupada."
            }, { quoted: msg })
        }

        const symbol = sender === game.playerX ? "X" : "O"
        game.board[pos] = symbol

        const winner = checkWinner(game.board)

        if (winner) {
            const winnerUser = winner === "X" ? game.playerX : game.playerO

            await sock.sendMessage(from, {
                text:
`🏆 ¡Ganó @${cleanNumber(winnerUser)}!

${renderBoard(game.board)}

🎮 Partida terminada.`,
                mentions: [winnerUser]
            }, { quoted: msg })

            db[from] = null
            saveDB(db)
            return
        }

        if (game.board.every(cell => cell !== null)) {
            await sock.sendMessage(from, {
                text:
`🤝 Empate.

${renderBoard(game.board)}

🎮 Partida terminada.`
            }, { quoted: msg })

            db[from] = null
            saveDB(db)
            return
        }

        game.turn = sender === game.playerX ? game.playerO : game.playerX
        db[from] = game
        saveDB(db)

        return sock.sendMessage(from, {
            text:
`🎮 Ta Te Ti

${renderBoard(game.board)}

Turno de: @${cleanNumber(game.turn)}

Usa:
.tateti número

Ejemplo:
.tateti 5`,
            mentions: [game.turn]
        }, { quoted: msg })
    }

    // =============================
    // CANCELAR PARTIDA
    // =============================
    if (input && input.toLowerCase() === "cancelar") {
        const game = db[from]

        if (!game) {
            return sock.sendMessage(from, {
                text: "❌ No hay partida activa."
            }, { quoted: msg })
        }

        if (![game.playerX, game.playerO].includes(sender)) {
            return sock.sendMessage(from, {
                text: "❌ Solo los jugadores pueden cancelar la partida."
            }, { quoted: msg })
        }

        db[from] = null
        saveDB(db)

        return sock.sendMessage(from, {
            text: "🛑 Partida cancelada."
        }, { quoted: msg })
    }

    // =============================
    // VER PARTIDA ACTIVA
    // =============================
    if (input && input.toLowerCase() === "ver") {
        const game = db[from]

        if (!game) {
            return sock.sendMessage(from, {
                text: "❌ No hay partida activa."
            }, { quoted: msg })
        }

        return sock.sendMessage(from, {
            text:
`🎮 Ta Te Ti activo

${renderBoard(game.board)}

❌ X = @${cleanNumber(game.playerX)}
⭕ O = @${cleanNumber(game.playerO)}

Turno de: @${cleanNumber(game.turn)}`,
            mentions: [game.playerX, game.playerO, game.turn]
        }, { quoted: msg })
    }

    // =============================
    // INICIAR PARTIDA
    // =============================
    if (db[from]) {
        return sock.sendMessage(from, {
            text:
`❌ Ya hay una partida activa.

Usa:
.tateti ver

O para cancelar:
.tateti cancelar`
        }, { quoted: msg })
    }

    let rival = msg.message?.extendedTextMessage?.contextInfo?.participant

    if (!rival) {
        const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid
        if (mentioned && mentioned.length > 0) {
            rival = mentioned[0]
        }
    }

    if (!rival) {
        return sock.sendMessage(from, {
            text:
`❌ Debes responder o mencionar a alguien.

Ejemplo:
.tateti @usuario

O respondiendo a su mensaje:
.tateti`
        }, { quoted: msg })
    }

    if (rival === sender) {
        return sock.sendMessage(from, {
            text: "❌ No puedes jugar contra ti mismo."
        }, { quoted: msg })
    }

    const board = Array(9).fill(null)

    const game = {
        playerX: sender,
        playerO: rival,
        turn: sender,
        board,
        startedAt: Date.now()
    }

    db[from] = game
    saveDB(db)

    await sock.sendMessage(from, {
        text:
`🎮 Ta Te Ti iniciado

❌ X = @${cleanNumber(sender)}
⭕ O = @${cleanNumber(rival)}

${renderBoard(board)}

Empieza: @${cleanNumber(sender)}

Para jugar usa:
.tateti número

Ejemplo:
.tateti 5

Para cancelar:
.tateti cancelar`,
        mentions: [sender, rival]
    }, { quoted: msg })
}

// =============================
// FUNCIONES
// =============================

function renderBoard(board) {
    const b = board.map((cell, i) => cell || String(i + 1))

    return "```" + `
┌───┬───┬───┐
│ ${b[0]} │ ${b[1]} │ ${b[2]} │
├───┼───┼───┤
│ ${b[3]} │ ${b[4]} │ ${b[5]} │
├───┼───┼───┤
│ ${b[6]} │ ${b[7]} │ ${b[8]} │
└───┴───┴───┘
` + "```"
}

function checkWinner(board) {
    const wins = [
        [0, 1, 2],
        [3, 4, 5],
        [6, 7, 8],
        [0, 3, 6],
        [1, 4, 7],
        [2, 5, 8],
        [0, 4, 8],
        [2, 4, 6]
    ]

    for (const [a, b, c] of wins) {
        if (
            board[a] &&
            board[a] === board[b] &&
            board[a] === board[c]
        ) {
            return board[a]
        }
    }

    return null
}

function cleanNumber(jid = "") {
    return jid.split("@")[0].split(":")[0]
}

function loadDB() {
    try {
        if (!fs.existsSync("./data")) fs.mkdirSync("./data")

        if (!fs.existsSync(DB_PATH)) {
            fs.writeFileSync(DB_PATH, JSON.stringify({}, null, 2))
        }

        return JSON.parse(fs.readFileSync(DB_PATH))
    } catch {
        return {}
    }
}

function saveDB(db) {
    try {
        if (!fs.existsSync("./data")) fs.mkdirSync("./data")
        fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2))
    } catch (err) {
        console.log("Error guardando tateti:", err.message)
    }
}
