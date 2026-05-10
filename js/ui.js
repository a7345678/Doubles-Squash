class UIController {
    constructor() {
        this.screens = {
            menu: document.getElementById('menu-screen'),
            waiting: document.getElementById('waiting-screen'),
            game: document.getElementById('game-screen'),
            result: document.getElementById('result-screen')
        };
        
        this.elements = {
            createRoomBtn: document.getElementById('create-room-btn'),
            joinRoomBtn: document.getElementById('join-room-btn'),
            roomCodeInput: document.getElementById('room-code-input'),
            displayRoomCode: document.getElementById('display-room-code'),
            currentRoomCode: document.getElementById('current-room-code'),
            scorePlayer1: document.getElementById('score-player1'),
            scorePlayer2: document.getElementById('score-player2'),
            gameCanvas: document.getElementById('game-canvas'),
            gameOverlay: document.getElementById('game-overlay'),
            overlayTitle: document.getElementById('overlay-title'),
            overlayMessage: document.getElementById('overlay-message'),
            restartBtn: document.getElementById('restart-btn'),
            leaveBtn: document.getElementById('leave-btn'),
            playAgainBtn: document.getElementById('play-again-btn'),
            backMenuBtn: document.getElementById('back-menu-btn'),
            resultTitle: document.getElementById('result-title'),
            finalScorePlayer1: document.getElementById('final-score-player1'),
            finalScorePlayer2: document.getElementById('final-score-player2'),
            winnerText: document.getElementById('winner-text')
        };

        this.game = null;
        this.currentScreen = 'menu';
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.setupNetworkListeners();
    }

    setupEventListeners() {
        this.elements.createRoomBtn.addEventListener('click', () => this.handleCreateRoom());
        this.elements.joinRoomBtn.addEventListener('click', () => this.handleJoinRoom());
        this.elements.roomCodeInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.handleJoinRoom();
            }
        });
        this.elements.restartBtn.addEventListener('click', () => this.handleRestart());
        this.elements.leaveBtn.addEventListener('click', () => this.handleLeave());
        this.elements.playAgainBtn.addEventListener('click', () => this.handlePlayAgain());
        this.elements.backMenuBtn.addEventListener('click', () => this.handleBackToMenu());

        const urlParams = new URLSearchParams(window.location.search);
        const roomCode = urlParams.get('room');
        if (roomCode) {
            this.elements.roomCodeInput.value = roomCode;
            setTimeout(() => this.handleJoinRoom(), 500);
        }
    }

    setupNetworkListeners() {
        network.on('connected', () => {
            console.log('已连接到服务器');
        });

        network.on('roomCreated', (data) => {
            this.showScreen('waiting');
            this.elements.displayRoomCode.textContent = data.roomId;
            const shareUrl = `${window.location.origin}${window.location.pathname}?room=${data.roomId}`;
            console.log('分享链接:', shareUrl);
        });

        network.on('roomJoined', (data) => {
            console.log('加入房间成功:', data);
        });

        network.on('playerJoined', (data) => {
            console.log('玩家加入:', data);
        });

        network.on('gameStart', (data) => {
            this.startGame(data);
        });

        network.on('gameState', (data) => {
            if (this.game) {
                this.game.updateFromServer(data);
            }
        });

        network.on('scoreUpdate', (data) => {
            if (this.game) {
                this.game.updateScore('player1', data.score.player1);
                this.game.updateScore('player2', data.score.player2);
                this.updateScoreDisplay(data.score.player1, data.score.player2);
            }
        });

        network.on('paddleUpdate', (data) => {
            if (this.game) {
                const playerKey = `player${data.playerId}`;
                this.game.state.paddles[playerKey].x = data.x;
            }
        });

        network.on('ballReset', (data) => {
            if (this.game) {
                this.game.state.ball.x = data.ball.x;
                this.game.state.ball.y = data.ball.y;
                this.game.state.ball.vx = data.ball.vx;
                this.game.state.ball.vy = data.ball.vy;
                this.game.trailPositions = [];
            }
        });

        network.on('gameOver', (data) => {
            this.handleGameOver(data);
        });

        network.on('playerLeft', (data) => {
            this.showOverlay('玩家离开', `${data.playerId === 1 ? '玩家1' : '玩家2'}离开了游戏`);
        });

        network.on('error', (data) => {
            console.error('错误:', data.message);
            alert(data.message);
        });

        network.on('disconnected', () => {
            console.log('与服务器断开连接');
        });
    }

    async handleCreateRoom() {
        try {
            await network.connect();
            network.createRoom();
        } catch (error) {
            console.error('连接失败:', error);
            alert('无法连接到服务器，请确保服务器正在运行');
        }
    }

    async handleJoinRoom() {
        const roomCode = this.elements.roomCodeInput.value.trim().toUpperCase();
        if (!roomCode) {
            alert('请输入房间号');
            return;
        }

        try {
            await network.connect();
            network.joinRoom(roomCode);
        } catch (error) {
            console.error('连接失败:', error);
            alert('无法连接到服务器，请确保服务器正在运行');
        }
    }

    startGame(data) {
        this.showScreen('game');
        this.elements.currentRoomCode.textContent = network.roomId;
        
        this.game = new SquashGame(this.elements.gameCanvas);
        
        if (data.state) {
            this.game.state = data.state;
            this.updateScoreDisplay(data.state.paddles.player1.score, data.state.paddles.player2.score);
        }
        
        this.hideOverlay();
        this.game.start();
    }

    updateScoreDisplay(player1Score, player2Score) {
        this.elements.scorePlayer1.textContent = player1Score;
        this.elements.scorePlayer2.textContent = player2Score;
    }

    handleGameOver(data) {
        if (this.game) {
            this.game.stop();
        }
        
        const myPlayerId = network.playerId;
        const isWinner = data.winner === myPlayerId;
        
        this.showScreen('result');
        this.elements.finalScorePlayer1.textContent = data.finalScore.player1;
        this.elements.finalScorePlayer2.textContent = data.finalScore.player2;
        
        if (isWinner) {
            this.elements.resultTitle.textContent = '🎉 胜利!';
            this.elements.winnerText.textContent = '恭喜你赢得了比赛!';
        } else {
            this.elements.resultTitle.textContent = '游戏结束';
            this.elements.winnerText.textContent = `玩家${data.winner}赢得了比赛`;
        }
    }

    handleRestart() {
        if (this.game) {
            this.game.stop();
        }
        network.restartGame();
    }

    handleLeave() {
        if (this.game) {
            this.game.stop();
            this.game = null;
        }
        network.disconnect();
        this.showScreen('menu');
        this.elements.roomCodeInput.value = '';
    }

    handlePlayAgain() {
        network.restartGame();
    }

    handleBackToMenu() {
        if (this.game) {
            this.game.stop();
            this.game = null;
        }
        network.disconnect();
        this.showScreen('menu');
        this.elements.roomCodeInput.value = '';
        window.history.pushState({}, '', window.location.pathname);
    }

    showScreen(screenName) {
        Object.keys(this.screens).forEach(key => {
            this.screens[key].classList.remove('active');
        });
        this.screens[screenName].classList.add('active');
        this.currentScreen = screenName;
    }

    showOverlay(title, message) {
        this.elements.overlayTitle.textContent = title;
        this.elements.overlayMessage.textContent = message;
        this.elements.gameOverlay.classList.add('visible');
    }

    hideOverlay() {
        this.elements.gameOverlay.classList.remove('visible');
    }
}

let ui;
document.addEventListener('DOMContentLoaded', () => {
    ui = new UIController();
});
