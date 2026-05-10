class NetworkManager {
    constructor() {
        this.ws = null;
        this.roomId = null;
        this.playerId = null;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.listeners = {};
        this.connectionState = 'disconnected';
    }

    connect() {
        return new Promise((resolve, reject) => {
            const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            const host = window.location.host || 'localhost:3000';
            const wsUrl = `${protocol}//${host}`;

            try {
                this.ws = new WebSocket(wsUrl);
            } catch (e) {
                reject(new Error('WebSocket连接失败'));
                return;
            }

            this.ws.onopen = () => {
                console.log('WebSocket连接成功');
                this.connectionState = 'connected';
                this.reconnectAttempts = 0;
                this.emit('connected');
                resolve();
            };

            this.ws.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    console.log('收到消息:', data);
                    this.handleMessage(data);
                } catch (e) {
                    console.error('消息解析失败:', e);
                }
            };

            this.ws.onerror = (error) => {
                console.error('WebSocket错误:', error);
                this.emit('error', error);
            };

            this.ws.onclose = () => {
                console.log('WebSocket连接关闭');
                this.connectionState = 'disconnected';
                this.emit('disconnected');
                this.attemptReconnect();
            };
        });
    }

    attemptReconnect() {
        if (this.reconnectAttempts < this.maxReconnectAttempts && this.roomId) {
            this.reconnectAttempts++;
            console.log(`尝试重连 (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);
            setTimeout(() => {
                this.connect().then(() => {
                    if (this.roomId) {
                        this.joinRoom(this.roomId);
                    }
                });
            }, 2000);
        }
    }

    handleMessage(data) {
        switch (data.type) {
            case 'room_created':
                this.roomId = data.roomId;
                this.playerId = data.playerId;
                this.emit('roomCreated', data);
                break;
            case 'room_joined':
                this.roomId = data.roomId;
                this.playerId = data.playerId;
                this.emit('roomJoined', data);
                break;
            case 'player_joined':
                this.emit('playerJoined', data);
                break;
            case 'game_start':
                this.emit('gameStart', data);
                break;
            case 'game_state':
                this.emit('gameState', data);
                break;
            case 'score_update':
                this.emit('scoreUpdate', data);
                break;
            case 'paddle_update':
                this.emit('paddleUpdate', data);
                break;
            case 'ball_reset':
                this.emit('ballReset', data);
                break;
            case 'game_over':
                this.emit('gameOver', data);
                break;
            case 'player_left':
                this.emit('playerLeft', data);
                break;
            case 'error':
                this.emit('error', data);
                break;
        }
    }

    send(message) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(message));
        } else {
            console.error('WebSocket未连接');
        }
    }

    createRoom() {
        this.send({ type: 'create_room' });
    }

    joinRoom(roomId) {
        this.send({ type: 'join_room', roomId: roomId.toUpperCase() });
    }

    sendInput(direction) {
        this.send({ type: 'player_input', direction });
    }

    restartGame() {
        this.send({ type: 'restart_game' });
    }

    on(event, callback) {
        if (!this.listeners[event]) {
            this.listeners[event] = [];
        }
        this.listeners[event].push(callback);
    }

    off(event, callback) {
        if (this.listeners[event]) {
            this.listeners[event] = this.listeners[event].filter(cb => cb !== callback);
        }
    }

    emit(event, data) {
        if (this.listeners[event]) {
            this.listeners[event].forEach(callback => callback(data));
        }
    }

    disconnect() {
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
        this.roomId = null;
        this.playerId = null;
        this.connectionState = 'disconnected';
    }
}

const network = new NetworkManager();
