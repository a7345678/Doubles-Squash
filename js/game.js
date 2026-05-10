class SquashGame {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.isRunning = false;
        this.animationId = null;
        
        this.GAME_WIDTH = 800;
        this.GAME_HEIGHT = 500;
        this.PADDLE_WIDTH = 100;
        this.PADDLE_HEIGHT = 15;
        this.BALL_RADIUS = 10;
        
        this.colors = {
            background: '#0d1b2a',
            court: '#1b2838',
            centerLine: 'rgba(255, 255, 255, 0.2)',
            player1: '#e63946',
            player2: '#4895ef',
            ball: '#ffd60a',
            ballGlow: 'rgba(255, 214, 10, 0.4)',
            paddleGlow1: 'rgba(230, 57, 70, 0.5)',
            paddleGlow2: 'rgba(72, 149, 239, 0.5)'
        };

        this.state = {
            ball: {
                x: this.GAME_WIDTH / 2,
                y: this.GAME_HEIGHT / 2,
                vx: 0,
                vy: 0,
                radius: this.BALL_RADIUS
            },
            paddles: {
                player1: {
                    x: this.GAME_WIDTH / 2 - this.PADDLE_WIDTH / 2,
                    y: this.GAME_HEIGHT - this.PADDLE_HEIGHT - 10
                },
                player2: {
                    x: this.GAME_WIDTH / 2 - this.PADDLE_WIDTH / 2,
                    y: 10
                }
            },
            score: {
                player1: 0,
                player2: 0
            }
        };

        this.lastTime = 0;
        this.trailPositions = [];
        this.maxTrailLength = 8;

        this.setupEventListeners();
    }

    setupEventListeners() {
        document.addEventListener('keydown', (e) => this.handleKeyDown(e));
        document.addEventListener('keyup', (e) => this.handleKeyUp(e));
    }

    handleKeyDown(e) {
        if (!this.isRunning) return;
        
        const myPlayerId = network.playerId;
        
        if (myPlayerId === 1) {
            if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
                network.sendInput('left');
            } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
                network.sendInput('right');
            }
        } else if (myPlayerId === 2) {
            if (e.key === 'ArrowLeft') {
                network.sendInput('left');
            } else if (e.key === 'ArrowRight') {
                network.sendInput('right');
            }
        }
    }

    handleKeyUp(e) {
        if (!this.isRunning) return;
    }

    updateFromServer(data) {
        if (data.ball) {
            this.state.ball.x = data.ball.x;
            this.state.ball.y = data.ball.y;
            this.state.ball.vx = data.ball.vx;
            this.state.ball.vy = data.ball.vy;
        }
        if (data.paddles) {
            if (data.paddles.player1) {
                this.state.paddles.player1.x = data.paddles.player1.x;
            }
            if (data.paddles.player2) {
                this.state.paddles.player2.x = data.paddles.player2.x;
            }
        }
        if (data.score) {
            this.state.score.player1 = data.score.player1;
            this.state.score.player2 = data.score.player2;
        }
    }

    updateScore(player, score) {
        this.state.score[player] = score;
    }

    reset() {
        this.state.ball.x = this.GAME_WIDTH / 2;
        this.state.ball.y = this.GAME_HEIGHT / 2;
        this.state.ball.vx = 0;
        this.state.ball.vy = 0;
        this.state.paddles.player1.x = this.GAME_WIDTH / 2 - this.PADDLE_WIDTH / 2;
        this.state.paddles.player2.x = this.GAME_WIDTH / 2 - this.PADDLE_WIDTH / 2;
        this.state.score.player1 = 0;
        this.state.score.player2 = 0;
        this.trailPositions = [];
    }

    start() {
        this.isRunning = true;
        this.lastTime = performance.now();
        this.gameLoop();
    }

    stop() {
        this.isRunning = false;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
    }

    gameLoop() {
        if (!this.isRunning) return;
        
        const currentTime = performance.now();
        const deltaTime = currentTime - this.lastTime;
        this.lastTime = currentTime;

        this.update(deltaTime);
        this.render();

        this.animationId = requestAnimationFrame(() => this.gameLoop());
    }

    update(deltaTime) {
        if (this.state.ball.vx !== 0 || this.state.ball.vy !== 0) {
            this.trailPositions.push({
                x: this.state.ball.x,
                y: this.state.ball.y
            });
            
            if (this.trailPositions.length > this.maxTrailLength) {
                this.trailPositions.shift();
            }
        }
    }

    render() {
        this.ctx.fillStyle = this.colors.background;
        this.ctx.fillRect(0, 0, this.GAME_WIDTH, this.GAME_HEIGHT);

        this.drawCourt();
        this.drawCenterLine();
        this.drawTrail();
        this.drawPaddle(this.state.paddles.player2, this.colors.player2, this.colors.paddleGlow2);
        this.drawPaddle(this.state.paddles.player1, this.colors.player1, this.colors.paddleGlow1);
        this.drawBall();
    }

    drawCourt() {
        this.ctx.fillStyle = this.colors.court;
        this.ctx.fillRect(5, 5, this.GAME_WIDTH - 10, this.GAME_HEIGHT - 10);
        
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(5, 5, this.GAME_WIDTH - 10, this.GAME_HEIGHT - 10);

        this.ctx.strokeStyle = 'rgba(255, 107, 53, 0.3)';
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.moveTo(this.GAME_WIDTH / 2, 0);
        this.ctx.lineTo(this.GAME_WIDTH / 2, this.GAME_HEIGHT);
        this.ctx.stroke();
    }

    drawCenterLine() {
        this.ctx.strokeStyle = this.colors.centerLine;
        this.ctx.lineWidth = 2;
        this.ctx.setLineDash([10, 10]);
        this.ctx.beginPath();
        this.ctx.moveTo(0, this.GAME_HEIGHT / 2);
        this.ctx.lineTo(this.GAME_WIDTH, this.GAME_HEIGHT / 2);
        this.ctx.stroke();
        this.ctx.setLineDash([]);
    }

    drawPaddle(paddle, color, glowColor) {
        this.ctx.shadowColor = glowColor;
        this.ctx.shadowBlur = 20;
        
        this.ctx.fillStyle = color;
        this.ctx.beginPath();
        this.ctx.roundRect(paddle.x, paddle.y, this.PADDLE_WIDTH, this.PADDLE_HEIGHT, 5);
        this.ctx.fill();

        const gradient = this.ctx.createLinearGradient(paddle.x, paddle.y, paddle.x, paddle.y + this.PADDLE_HEIGHT);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0.2)');
        this.ctx.fillStyle = gradient;
        this.ctx.beginPath();
        this.ctx.roundRect(paddle.x, paddle.y, this.PADDLE_WIDTH, this.PADDLE_HEIGHT, 5);
        this.ctx.fill();

        this.ctx.shadowBlur = 0;
    }

    drawTrail() {
        if (this.trailPositions.length < 2) return;

        for (let i = 0; i < this.trailPositions.length - 1; i++) {
            const alpha = (i / this.trailPositions.length) * 0.5;
            const size = (i / this.trailPositions.length) * this.BALL_RADIUS;
            
            this.ctx.fillStyle = `rgba(255, 214, 10, ${alpha})`;
            this.ctx.beginPath();
            this.ctx.arc(
                this.trailPositions[i].x,
                this.trailPositions[i].y,
                size,
                0,
                Math.PI * 2
            );
            this.ctx.fill();
        }
    }

    drawBall() {
        this.ctx.shadowColor = this.colors.ballGlow;
        this.ctx.shadowBlur = 25;

        const gradient = this.ctx.createRadialGradient(
            this.state.ball.x - 3,
            this.state.ball.y - 3,
            0,
            this.state.ball.x,
            this.state.ball.y,
            this.BALL_RADIUS
        );
        gradient.addColorStop(0, '#fff');
        gradient.addColorStop(0.3, this.colors.ball);
        gradient.addColorStop(1, '#cc9900');

        this.ctx.fillStyle = gradient;
        this.ctx.beginPath();
        this.ctx.arc(
            this.state.ball.x,
            this.state.ball.y,
            this.BALL_RADIUS,
            0,
            Math.PI * 2
        );
        this.ctx.fill();

        this.ctx.shadowBlur = 0;
    }
}
