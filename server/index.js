const express = require('express');
const { WebSocketServer } = require('ws');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const http = require('http');

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

app.use(express.static(path.join(__dirname, '..')));
app.use('/css', express.static(path.join(__dirname, '../css')));
app.use('/js', express.static(path.join(__dirname, '../js')));

const rooms = new Map();

const WINNING_SCORE = 11;
const GAME_WIDTH = 800;
const GAME_HEIGHT = 500;
const PADDLE_WIDTH = 100;
const PADDLE_HEIGHT = 15;
const BALL_RADIUS = 10;
const PADDLE_SPEED = 8;
const BALL_SPEED = 5;
const SPEED_INCREMENT = 1.05;

function createInitialBall() {
    const angle = (Math.random() * Math.PI / 2) - Math.PI / 4;
    const direction = Math.random() > 0.5 ? 1 : -1;
    return {
        x: GAME_WIDTH / 2,
        y: GAME_HEIGHT / 2,
        vx: Math.cos(angle) * BALL_SPEED * direction,
        vy: Math.sin(angle) * BALL_SPEED,
        radius: BALL_RADIUS
    };
}

function createGameState() {
    return {
        ball: createInitialBall(),
        paddles: {
            player1: { x: GAME_WIDTH / 2 - PADDLE_WIDTH / 2, score: 0 },
            player2: { x: GAME_WIDTH / 2 - PADDLE_WIDTH / 2, score: 0 }
        },
        status: 'waiting'
    };
}

function createRoom(ws) {
    const roomId = uuidv4().substring(0, 6).toUpperCase();
    const room = {
        id: roomId,
        players: [ws],
        state: createGameState(),
        gameLoop: null,
        lastUpdate: Date.now()
    };
    ws.roomId = roomId;
    ws.playerId = 1;
    rooms.set(roomId, room);
    return room;
}

function joinRoom(ws, roomId) {
    const room = rooms.get(roomId);
    if (!room) {
        ws.send(JSON.stringify({ type: 'error', message: '房间不存在' }));
        return null;
    }
    if (room.players.length >= 2) {
        ws.send(JSON.stringify({ type: 'error', message: '房间已满' }));
        return null;
    }
    if (room.status === 'playing') {
        ws.send(JSON.stringify({ type: 'error', message: '游戏已开始' }));
        return null;
    }
    room.players.push(ws);
    ws.roomId = roomId;
    ws.playerId = 2;
    return room;
}

function broadcast(room, message, exclude = null) {
    room.players.forEach(player => {
        if (player !== exclude && player.readyState === 1) {
            player.send(JSON.stringify(message));
        }
    });
}

function checkPaddleCollision(ball, paddle) {
    return ball.x + ball.radius > paddle.x &&
           ball.x - ball.radius < paddle.x + PADDLE_WIDTH &&
           ball.y + ball.radius > 0 &&
           ball.y - ball.radius < PADDLE_HEIGHT;
}

function updateGame(room) {
    const state = room.state;
    if (state.status !== 'playing') return;

    const ball = state.ball;
    const paddles = state.paddles;

    ball.x += ball.vx;
    ball.y += ball.vy;

    if (ball.x - ball.radius <= 0) {
        paddles.player2.score++;
        broadcast(room, { type: 'score_update', score: { player1: paddles.player1.score, player2: paddles.player2.score }});
        if (checkWin(paddles)) {
            endGame(room);
        } else {
            resetBall(state);
        }
        return;
    }
    if (ball.x + ball.radius >= GAME_WIDTH) {
        paddles.player1.score++;
        broadcast(room, { type: 'score_update', score: { player1: paddles.player1.score, player2: paddles.player2.score }});
        if (checkWin(paddles)) {
            endGame(room);
        } else {
            resetBall(state);
        }
        return;
    }

    if (ball.y - ball.radius <= 0) {
        ball.vy = Math.abs(ball.vy);
        ball.y = ball.radius;
    }
    if (ball.y + ball.radius >= GAME_HEIGHT - PADDLE_HEIGHT) {
        if (checkPaddleCollision(ball, paddles.player1)) {
            const hitPos = (ball.x - paddles.player1.x) / PADDLE_WIDTH;
            const angle = (hitPos - 0.5) * Math.PI / 3;
            const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy) * SPEED_INCREMENT;
            ball.vx = Math.sin(angle) * speed;
            ball.vy = -Math.abs(Math.cos(angle) * speed);
            ball.y = GAME_HEIGHT - PADDLE_HEIGHT - ball.radius;
        }
    }
    if (ball.y - ball.radius <= PADDLE_HEIGHT) {
        if (checkPaddleCollision(ball, paddles.player2)) {
            const hitPos = (ball.x - paddles.player2.x) / PADDLE_WIDTH;
            const angle = (hitPos - 0.5) * Math.PI / 3;
            const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy) * SPEED_INCREMENT;
            ball.vx = Math.sin(angle) * speed;
            ball.vy = Math.abs(Math.cos(angle) * speed);
            ball.y = PADDLE_HEIGHT + ball.radius;
        }
    }

    broadcast(room, {
        type: 'game_state',
        ball: { x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy },
        paddles: {
            player1: { x: paddles.player1.x },
            player2: { x: paddles.player2.x }
        }
    });
}

function checkWin(paddles) {
    return (paddles.player1.score >= WINNING_SCORE || paddles.player2.score >= WINNING_SCORE) &&
           Math.abs(paddles.player1.score - paddles.player2.score) >= 2;
}

function endGame(room) {
    room.state.status = 'ended';
    const winner = room.state.paddles.player1.score > room.state.paddles.player2.score ? 1 : 2;
    broadcast(room, {
        type: 'game_over',
        winner: winner,
        finalScore: {
            player1: room.state.paddles.player1.score,
            player2: room.state.paddles.player2.score
        }
    });
    if (room.gameLoop) {
        clearInterval(room.gameLoop);
        room.gameLoop = null;
    }
}

function resetBall(state) {
    state.ball = createInitialBall();
    broadcast(state.room ? state : { state, players: [] }, {
        type: 'ball_reset',
        ball: { x: state.ball.x, y: state.ball.y, vx: state.ball.vx, vy: state.ball.vy }
    });
}

function startGame(room) {
    room.state = createGameState();
    room.state.status = 'playing';
    room.gameLoop = setInterval(() => updateGame(room), 1000 / 60);
    broadcast(room, { type: 'game_start', state: room.state });
}

wss.on('connection', (ws) => {
    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            switch (data.type) {
                case 'create_room': {
                    const room = createRoom(ws);
                    ws.send(JSON.stringify({
                        type: 'room_created',
                        roomId: room.id,
                        playerId: 1
                    }));
                    break;
                }
                case 'join_room': {
                    const room = joinRoom(ws, data.roomId);
                    if (room) {
                        ws.send(JSON.stringify({
                            type: 'room_joined',
                            roomId: room.id,
                            playerId: 2
                        }));
                        room.players[0].send(JSON.stringify({
                            type: 'player_joined',
                            playerId: 2
                        }));
                        setTimeout(() => startGame(room), 1000);
                    }
                    break;
                }
                case 'player_input': {
                    const room = rooms.get(ws.roomId);
                    if (room && room.state.status === 'playing') {
                        const paddle = ws.playerId === 1 ? room.state.paddles.player1 : room.state.paddles.player2;
                        if (data.direction === 'left') {
                            paddle.x = Math.max(0, paddle.x - PADDLE_SPEED);
                        } else if (data.direction === 'right') {
                            paddle.x = Math.min(GAME_WIDTH - PADDLE_WIDTH, paddle.x + PADDLE_SPEED);
                        }
                        broadcast(room, {
                            type: 'paddle_update',
                            playerId: ws.playerId,
                            x: paddle.x
                        }, ws);
                    }
                    break;
                }
                case 'restart_game': {
                    const room = rooms.get(ws.roomId);
                    if (room && room.state.status === 'ended') {
                        startGame(room);
                    }
                    break;
                }
            }
        } catch (e) {
            console.error('消息处理错误:', e);
        }
    });

    ws.on('close', () => {
        const room = rooms.get(ws.roomId);
        if (room) {
            broadcast(room, { type: 'player_left', playerId: ws.playerId });
            if (room.gameLoop) {
                clearInterval(room.gameLoop);
            }
            rooms.delete(ws.roomId);
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`服务器运行在 http://localhost:${PORT}`);
});
