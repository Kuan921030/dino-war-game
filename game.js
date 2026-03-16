const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Make canvas fill most of the viewport
canvas.width = window.innerWidth - 40;
canvas.height = Math.min(window.innerHeight - 120, 480);

// Keep canvas responsive on resize
window.addEventListener('resize', () => {
    canvas.width = window.innerWidth - 40;
    canvas.height = Math.min(window.innerHeight - 120, 480);
});

class Dino {
    constructor(x, groundY) {
        this.x = x;
        this.groundY = groundY;
        this.width = 180;     // 120 × 1.5
        this.bodyHeight = 160; // 80 × 2
        this.legHeight = 40;   // 20 × 2
        // Total height keeps logic structurally the same
        this.height = this.bodyHeight + this.legHeight;
        this.y = groundY - this.height;

        // Physics properties
        this.dy = 0;
        this.gravity = 0.5; // 1.2x longer airtime: 2*20/0.5 = 80 frames (vs 2*20/0.6 = 66.7)
        this.jumpVelocity = -20; // Increased for extra height
        this.isJumping = false;
        this.isDucking = false;

        // Internal states
        this.state = 'running'; // 'running', 'jumping', 'crouching', 'dead'

        // Setup animation
        this.runFrames = 2;
        this.currentFrame = 0;
        this.lastFrameTime = 0;
        this.frameInterval = 120; // 120ms animation loop

        // Sprite References
        this.sprites = dinoSprites;
    }

    draw(ctx) {
        // If image hasn't finished downloading yet natively, fall back to box renderer
        if (!this.sprites.run_1.complete || this.sprites.run_1.naturalWidth === 0) {
            this.drawFallback(ctx);
            return;
        }

        let imgToDraw = null;
        let drawWidth = this.width;
        let drawHeight = this.height;
        let drawX = this.x;
        let drawY = this.y;

        if (this.state === 'dead') {
            imgToDraw = this.sprites.dead;
        } else if (this.state === 'jumping') {
            imgToDraw = this.sprites.jump;
        } else if (this.state === 'crouching') {
            const duckWidth = 255;
            const duckHeight = 130; // 65% of 200px standing height — natural crouch proportion
            drawWidth = duckWidth;
            drawHeight = duckHeight;
            drawY = this.groundY - duckHeight;
            imgToDraw = this.currentFrame === 0 ? this.sprites.duck_1 : this.sprites.duck_2;
        } else {
            // running
            imgToDraw = this.currentFrame === 0 ? this.sprites.run_1 : this.sprites.run_2;
        }

        // Render the transparent image mapped exactly across the hitbox area
        if (imgToDraw) {
            ctx.drawImage(imgToDraw, drawX, drawY, drawWidth, drawHeight);
        }
    }

    // Original basic shape rendering to use while images are pre-loading
    drawFallback(ctx) {
        ctx.fillStyle = '#333';

        if (this.isDucking) {
            // Ducking stance: wider and shorter
            const duckWidth = 55;
            const duckHeight = 20; // 20 body + 10 legs = 30 total
            const currentY = this.groundY - duckHeight - this.legHeight;

            // Main ducking body
            ctx.fillRect(this.x, currentY, duckWidth, duckHeight);

            // Eye
            ctx.fillStyle = '#fff';
            ctx.fillRect(this.x + 40, currentY + 5, 5, 5);

            // Animated legs
            ctx.fillStyle = '#333';
            if (this.currentRunFrame === 0) {
                ctx.fillRect(this.x + 10, currentY + duckHeight, 10, 5);
                ctx.fillRect(this.x + 30, currentY + duckHeight, 10, 10);
            } else {
                ctx.fillRect(this.x + 10, currentY + duckHeight, 10, 10);
                ctx.fillRect(this.x + 30, currentY + duckHeight, 10, 5);
            }
            // Arm
            ctx.fillRect(this.x + duckWidth, currentY + 10, 10, 5);

        } else {
            // Normal standing body
            ctx.fillRect(this.x, this.y, this.width, this.bodyHeight);

            // Draw an eye
            ctx.fillStyle = '#fff';
            ctx.fillRect(this.x + 25, this.y + 10, 5, 5);

            // Draw animated legs
            ctx.fillStyle = '#333';

            if (this.isJumping) {
                // Legs tuck in when jumping
                ctx.fillRect(this.x + 5, this.y + this.bodyHeight, 10, 5);
                ctx.fillRect(this.x + 25, this.y + this.bodyHeight, 10, 5);
            } else {
                // Running animation
                if (this.currentRunFrame === 0) {
                    ctx.fillRect(this.x + 5, this.y + this.bodyHeight, 10, 5); // left leg up
                    ctx.fillRect(this.x + 25, this.y + this.bodyHeight, 10, 10); // right leg down
                } else {
                    ctx.fillRect(this.x + 5, this.y + this.bodyHeight, 10, 10); // left leg down
                    ctx.fillRect(this.x + 25, this.y + this.bodyHeight, 10, 5); // right leg up
                }
            }

            // Add a simple arm
            ctx.fillRect(this.x + 35, this.y + 25, 15, 5);
        }
    }

    update(timestamp) {
        // Animation update based on real time
        if (timestamp - this.lastFrameTime > this.frameInterval) {
            // Alternate between frame 0 and 1
            this.currentFrame = (this.currentFrame + 1) % 2;
            this.lastFrameTime = timestamp;
        }

        // Apply gravity to velocity
        this.dy += this.gravity;
        // Apply velocity to position
        this.y += this.dy;

        // Ground collision detection (smooth landing)
        if (this.y + this.height >= this.groundY) {
            this.y = this.groundY - this.height;
            this.dy = 0;

            // Resolve jump state when we hit ground
            if (this.state === 'jumping' && !this.isDucking) {
                this.state = 'running';
            } else if (this.state === 'jumping' && this.isDucking) {
                this.state = 'crouching';
            }

            this.isJumping = false;
        }
    }

    jump() {
        if (!this.isJumping && !this.isDucking && this.state !== 'dead') {
            this.dy = this.jumpVelocity;
            this.isJumping = true;
            this.state = 'jumping';
        }
    }

    duck(isDucking) {
        if (this.state === 'dead') return;

        if (!this.isJumping) {
            this.isDucking = isDucking;
            this.state = isDucking ? 'crouching' : 'running';
        } else {
            // If we are mid-air, remember duck intention for fast-fall mechanics (optional) or just hitbox
            this.isDucking = isDucking;
        }
    }

    die() {
        this.state = 'dead';
    }

    // Helper for precise collision boxes based on state
    getHitbox() {
        if (this.isDucking) {
            const duckWidth = 255;
            const duckHeight = 130; // 65% of standing height
            return {
                x: this.x,
                y: this.groundY - duckHeight,
                width: duckWidth,
                height: duckHeight
            };
        }
        return {
            x: this.x,
            y: this.y,
            width: this.width,
            height: this.height
        };
    }
}

class Cloud {
    constructor(canvasWidth, height) {
        this.x = canvasWidth + Math.random() * 200;
        this.y = Math.random() * (height - 100);
        this.width = 40 + Math.random() * 30; // Random width
        this.speed = 1 + Math.random(); // Very slow speed
    }

    draw(ctx) {
        ctx.fillStyle = '#ffffff'; // White for sky clouds

        // Draw a simple cloud structure (multiple stacked rectangles)
        ctx.fillRect(this.x, this.y, this.width, 10);
        ctx.fillRect(this.x + 10, this.y - 10, this.width - 20, 10);
        ctx.fillRect(this.x + 5, this.y + 10, this.width - 10, 10);
    }

    update() {
        this.x -= this.speed;
    }

    isOffScreen() {
        return this.x + this.width < 0; // Account for cloud shape
    }
}

class Mountain {
    constructor(canvasWidth, groundY) {
        this.x = canvasWidth;
        this.y = groundY - 80 - Math.random() * 40; // Base peak height
        this.width = 150 + Math.random() * 200; // Wide base
    }

    draw(ctx, isNightMode) {
        ctx.fillStyle = isNightMode ? '#2a2a2a' : '#c2b280'; // Dark grey or distant sand/light brown

        ctx.beginPath();
        ctx.moveTo(this.x, this.groundY); // Bottom left
        ctx.lineTo(this.x + this.width / 2, this.y); // Peak
        ctx.lineTo(this.x + this.width, this.groundY); // Bottom right
        ctx.fill();
    }

    update(currentSpeed) {
        // Mountains move slower than ground, creating parallax
        this.x -= currentSpeed * 0.3;
    }

    isOffScreen() {
        return this.x + this.width < 0;
    }
}

class FighterJet {
    constructor(canvasWidth, height) {
        this.width = 40;
        this.height = 10;
        // Fly high in the sky (top quarter of canvas)
        this.y = Math.random() * (height / 4) + 10;

        // Randomly spawn from left flying right, or right flying left
        this.direction = Math.random() > 0.5 ? 1 : -1;
        this.x = this.direction === 1 ? -this.width - 50 : canvasWidth + 50;

        // Jets fly very fast
        this.speed = (3 + Math.random() * 3) * this.direction;
    }

    draw(ctx, isNightMode) {
        ctx.fillStyle = isNightMode ? '#333333' : '#666666'; // Dark silhouette

        // Draw jet silhouette (delta wing style)
        ctx.beginPath();
        if (this.direction === 1) {
            // Pointing right ->
            ctx.moveTo(this.x, this.y); // Bottom left (engine)
            ctx.lineTo(this.x + this.width, this.y + this.height / 2); // Nose
            ctx.lineTo(this.x, this.y + this.height); // Top left (engine)
            ctx.lineTo(this.x + this.width * 0.3, this.y + this.height / 2); // Inset
        } else {
            // Pointing left <-
            ctx.moveTo(this.x + this.width, this.y); // Bottom right
            ctx.lineTo(this.x, this.y + this.height / 2); // Nose
            ctx.lineTo(this.x + this.width, this.y + this.height); // Top right
            ctx.lineTo(this.x + this.width * 0.7, this.y + this.height / 2); // Inset
        }
        ctx.fill();

        // Thruster flame
        ctx.fillStyle = '#ff5500';
        if (this.direction === 1) {
            ctx.fillRect(this.x - 5 - Math.random() * 5, this.y + this.height / 2 - 1, 5 + Math.random() * 5, 2);
        } else {
            ctx.fillRect(this.x + this.width, this.y + this.height / 2 - 1, 5 + Math.random() * 5, 2);
        }
    }

    update() {
        this.x += this.speed;
    }

    isOffScreen(canvasWidth) {
        if (this.direction === 1) {
            return this.x > canvasWidth + 100;
        } else {
            return this.x + this.width < -100;
        }
    }
}

class BgMissile {
    constructor(canvasWidth, groundY) {
        // Spawns from the ground in the background, angled upwards
        this.x = Math.random() * canvasWidth;
        this.y = groundY;

        // Angle points slightly inward depending on which half of the screen it spawns on
        this.dx = (this.x > canvasWidth / 2 ? -1 : 1) * (0.5 + Math.random());
        this.dy = -(2 + Math.random() * 3); // Shoots up

        // Trail points
        this.trail = [];
    }

    draw(ctx, isNightMode) {
        // Draw the trail
        ctx.beginPath();
        for (let i = 0; i < this.trail.length; i++) {
            const point = this.trail[i];
            if (i === 0) ctx.moveTo(point.x, point.y);
            else ctx.lineTo(point.x, point.y);
        }

        // Trail fades out
        ctx.strokeStyle = isNightMode ? 'rgba(200, 200, 200, 0.4)' : 'rgba(100, 100, 100, 0.4)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Draw the bright missile tip
        ctx.fillStyle = '#ffaa00';
        ctx.beginPath();
        ctx.arc(this.x, this.y, 2, 0, Math.PI * 2);
        ctx.fill();
    }

    update() {
        // Save current position to trail
        this.trail.push({ x: this.x, y: this.y });

        // Keep trail length manageable (dissipates over time)
        if (this.trail.length > 50) {
            this.trail.shift();
        }

        // Apply velocities (slowly accelerates upwards)
        this.dy *= 1.02;
        this.x += this.dx;
        this.y += this.dy;
    }

    isOffScreen() {
        // Offscreen when high up in the sky, well above the canvas
        return this.y < -100;
    }
}

class Missile {
    constructor(canvasWidth, groundY, speed) {
        this.width = 75; // Up from 50
        this.height = 22; // Up from 15
        this.x = canvasWidth;

        // Duck hitbox top at groundY-130. Missile bottom at groundY-160 → 30px clearance.
        this.y = groundY - 160 - this.height;

        this.speed = speed * 1.3; // Missiles fly faster than birds and ground
        this.passed = false;

        // Flicker state for the thruster
        this.isThrusterBright = false;
    }

    draw(ctx, isNightMode) {
        // Draw the missile body (pill shape)
        ctx.fillStyle = isNightMode ? '#888' : '#666';
        ctx.beginPath();
        ctx.roundRect(this.x, this.y, this.width, this.height, 8);
        ctx.fill();

        // Draw the red tip
        ctx.fillStyle = '#cc0000';
        ctx.beginPath();
        ctx.roundRect(this.x - 5, this.y + 2, 10, this.height - 4, 4);
        ctx.fill();

        // Draw the thruster flame (animates back and forth)
        this.isThrusterBright = !this.isThrusterBright;
        ctx.fillStyle = this.isThrusterBright ? '#ff9900' : '#ff3300';

        ctx.beginPath();
        ctx.moveTo(this.x + this.width, this.y + 2); // Top right of missile
        ctx.lineTo(this.x + this.width + 15 + Math.random() * 5, this.y + this.height / 2); // Flame tip
        ctx.lineTo(this.x + this.width, this.y + this.height - 2); // Bottom right of missile
        ctx.fill();

        // Tiny fin
        ctx.fillStyle = '#444';
        ctx.fillRect(this.x + this.width - 15, this.y - 4, 10, 4); // Top fin
    }

    update(currentSpeed, timestamp) {
        this.x -= this.speed;
    }

    isOffScreen() {
        return this.x + this.width + 20 < 0; // Account for flame length
    }
}

class Obstacle {
    constructor(canvasWidth, groundY, speed) {
        // Randomize dimensions to add variety, scaled up structurally 1.5x
        this.width = 30 + Math.random() * 25; // narrow trunk — keep height tall
        this.height = 120 + Math.random() * 60; // tall cactus stays

        this.x = canvasWidth;
        this.y = groundY - this.height;
        this.speed = speed;
        this.color = '#38c01cff';
        this.passed = false;
    }

    draw(ctx) {
        ctx.fillStyle = this.color;

        // Main trunk
        ctx.fillRect(this.x + this.width / 4, this.y, this.width / 2, this.height);

        // Left branch
        if (this.width > 25) {
            ctx.fillRect(this.x, this.y + this.height / 3, this.width / 4, this.height / 3);
            ctx.fillRect(this.x, this.y + this.height / 3 - 10, this.width / 4, 10);
        }

        // Right branch
        if (this.width > 30) {
            ctx.fillRect(this.x + this.width * 0.75, this.y + this.height / 2, this.width / 4, this.height / 4);
            ctx.fillRect(this.x + this.width * 0.75, this.y + this.height / 2 - 15, this.width / 4, 15);
        }

        // Some spikes (darker green)
        ctx.fillStyle = '#228B22';
        ctx.fillRect(this.x + this.width * 0.4, this.y + 10, 2, 2);
        ctx.fillRect(this.x + this.width * 0.6, this.y + 20, 2, 2);
        if (this.height > 40) {
            ctx.fillRect(this.x + this.width * 0.4, this.y + 30, 2, 2);
        }
    }

    update(currentSpeed) {
        // Move obstacle leftwards based on current game speed
        this.x -= currentSpeed;
    }

    isOffScreen() {
        return this.x + this.width < 0;
    }
}

class Bird {
    constructor(canvasWidth, groundY, speed) {
        this.width = 46;
        this.height = 34;
        this.x = canvasWidth;

        // Duck hitbox top now at groundY-130. Low bird bottom at groundY-160 → 30px gap.
        const bands = [
            groundY - 160,  // Low  — duckable (30px gap above 130px duck head)
            groundY - 230,  // Mid  — must jump
            groundY - 300   // High — run under
        ];
        const chosen = bands[Math.floor(Math.random() * bands.length)];
        this.y = chosen - this.height;

        this.speed = speed * 1.1; // Birds fly slightly faster than ground speed
        this.passed = false;

        // Animation
        this.flapFrames = [0, 1];
        this.currentFrame = 0;
        this.lastFrameTime = 0;
        this.frameInterval = 150; // Slower flap than running
    }

    draw(ctx, isNightMode) {
        ctx.fillStyle = isNightMode ? '#dddddd' : '#555555';

        if (this.currentFrame === 0) {
            // Wings up
            ctx.fillRect(this.x, this.y + 15, this.width, 10); // Body
            ctx.fillRect(this.x + 10, this.y, 20, 15); // Wing up
            ctx.fillRect(this.x - 5, this.y + 15, 15, 5); // Beak
        } else {
            // Wings down
            ctx.fillRect(this.x, this.y + 10, this.width, 10); // Body
            ctx.fillRect(this.x + 10, this.y + 20, 20, 15); // Wing down
            ctx.fillRect(this.x - 5, this.y + 10, 15, 5); // Beak
        }
    }

    update(currentSpeed, timestamp) {
        this.x -= this.speed;

        if (timestamp - this.lastFrameTime > this.frameInterval) {
            this.currentFrame = (this.currentFrame + 1) % this.flapFrames.length;
            this.lastFrameTime = timestamp;
        }
    }

    isOffScreen() {
        return this.x + this.width < 0;
    }
}

class Game {
    constructor() {
        this.groundY = canvas.height - 30;
        this.dino = new Dino(50, this.groundY);
        this.obstacles = [];
        this.clouds = [];
        this.mountains = [];
        this.bgElements = []; // For jets, trails, etc
        this.score = 0;
        this.highScore = Number(localStorage.getItem('dinoHighScore')) || 0;
        this.frames = 0;
        this.gameSpeed = 5;
        this.gameState = 'START'; // 'START', 'PLAYING', 'GAMEOVER'
        this.nextSpawnFrame = 0;
        this.groundOffsetX = 0;

        // Feature flags
        this.isNightMode = false;

        this.bindEvents();
    }

    bindEvents() {
        // Keydown handlers
        const handleKeyDown = (e) => {
            if (e.code === 'Space' || e.code === 'ArrowUp') {
                e.preventDefault();
                this.handleJumpInput();
            } else if (e.code === 'ArrowDown') {
                e.preventDefault();
                if (this.gameState === 'PLAYING') {
                    this.dino.duck(true);
                }
            } else if (e.code === 'KeyR') {
                e.preventDefault();
                if (this.gameState === 'GAMEOVER') {
                    this.handleJumpInput(); // Treat R as the restart trigger
                }
            }
        };

        // Keyup handler
        const handleKeyUp = (e) => {
            if (e.code === 'ArrowDown') {
                this.dino.duck(false);
            }
        };

        // Touch/Click handlers
        const handleTouchAction = (e) => {
            if (e.type === 'touchstart') e.preventDefault(); // prevent scroll
            this.handleJumpInput();
        };

        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);

        canvas.addEventListener('touchstart', handleTouchAction, { passive: false });
        canvas.addEventListener('click', handleTouchAction);
    }

    handleJumpInput() {
        if (this.gameState === 'START' || this.gameState === 'GAMEOVER') {
            this.reset();
            this.gameState = 'PLAYING';
        } else if (this.gameState === 'PLAYING') {
            this.dino.jump();
        }
    }

    spawnObstacle() {
        // Frequency and gap math
        let spawnInterval = 120 - this.gameSpeed * 2;
        if (spawnInterval < 80) spawnInterval = 80; // wider gap so player can react

        if (this.frames >= this.nextSpawnFrame) {
            // Once game speed passes a threshold, birds and missiles can spawn
            const displayScore = Math.floor(this.score + this.frames / 10);

            if (displayScore > 300) {
                const rand = Math.random();
                if (rand < 0.15) {
                    // 15% chance for a Missile (high speed, strict duck height)
                    this.obstacles.push(new Missile(canvas.width, this.groundY, this.gameSpeed));
                } else if (rand < 0.35) {
                    // 20% chance for a Bird (random heights)
                    this.obstacles.push(new Bird(canvas.width, this.groundY, this.gameSpeed));
                } else {
                    // 65% chance for standard Cactus
                    this.obstacles.push(new Obstacle(canvas.width, this.groundY, this.gameSpeed));
                }
            } else {
                this.obstacles.push(new Obstacle(canvas.width, this.groundY, this.gameSpeed));
            }

            this.nextSpawnFrame = this.frames + Math.floor(spawnInterval + Math.random() * 100);
        }
    }

    checkCollisions(obstacle) {
        // AABB Collision detection (Axis-Aligned Bounding Box)
        const dinoBox = this.dino.getHitbox();

        if (
            dinoBox.x < obstacle.x + obstacle.width &&
            dinoBox.x + dinoBox.width > obstacle.x &&
            dinoBox.y < obstacle.y + obstacle.height &&
            dinoBox.y + dinoBox.height > obstacle.y
        ) {
            this.gameState = 'GAMEOVER';
            this.dino.die(); // Force dead sprite

            // Check and set High Score
            const finalScore = Math.floor(this.score + this.frames / 10);
            if (finalScore > this.highScore) {
                this.highScore = finalScore;
                localStorage.setItem('dinoHighScore', this.highScore);
            }
        }
    }

    drawGround() {
        // Move ground offset based on game speed backwards
        this.groundOffsetX -= this.gameSpeed;
        if (this.groundOffsetX <= -canvas.width) {
            this.groundOffsetX = 0;
        }

        // Draw solid ground area (Earth color)
        ctx.fillStyle = '#8B4513'; // SaddleBrown
        ctx.fillRect(0, this.groundY, canvas.width, canvas.height - this.groundY);

        // Draw solid ground line (Darker brown)
        ctx.fillStyle = '#654321'; // Dark brown
        ctx.fillRect(0, this.groundY, canvas.width, 4);

        // Draw moving ground texture
        ctx.fillStyle = '#A0522D'; // Sienna

        // Draw twice to create a seamless scrolling effect
        for (let i = 0; i < 2; i++) {
            const currentOffset = this.groundOffsetX + (i * canvas.width);

            // Draw pseudo-random specks across the width of the canvas segment
            for (let j = 0; j < 30; j++) {
                // Fixed pseudo-random positions for consistency across frames
                const speckX = (j * 37) % canvas.width;
                const speckY = this.groundY + 5 + (j % 5) * 4;

                ctx.fillRect(currentOffset + speckX, speckY, 4, 2);
            }
        }
    }

    drawScore() {
        const displayScore = Math.floor(this.score + this.frames / 10);

        ctx.fillStyle = '#535353'; // Minimalist dark grey
        ctx.font = 'bold 20px "Courier New", Courier, monospace'; // Monospace retro font
        ctx.textAlign = 'right';

        // Pad score with zeros
        const paddedScore = String(displayScore).padStart(5, '0');
        const paddedHighScore = String(this.highScore).padStart(5, '0');

        ctx.fillText(`HI ${paddedHighScore}  ${paddedScore}`, canvas.width - 20, 40);
        ctx.textAlign = 'left'; // reset
    }

    drawStartScreen() {
        this.drawGround();
        this.dino.drawFallback(ctx); // Use fallback for start screen so it displays without animation

        ctx.fillStyle = '#535353';
        ctx.textAlign = 'center';

        ctx.font = 'bold 36px "Courier New", Courier, monospace';
        ctx.fillText('Stinosour Iran War Run', canvas.width / 2, canvas.height / 2 - 40);

        ctx.font = '20px "Courier New", Courier, monospace';
        ctx.fillText('PRESS SPACE TO START', canvas.width / 2, canvas.height / 2 + 10);

        ctx.font = '14px "Courier New", Courier, monospace';
        ctx.fillText('Space / ArrowUp = Jump', canvas.width / 2, canvas.height / 2 + 40);
        ctx.fillText('ArrowDown = Duck', canvas.width / 2, canvas.height / 2 + 60);

        ctx.textAlign = 'left';
    }

    drawGameOver() {
        // Draw the exact frame it died on
        this.drawGround();
        for (let obs of this.obstacles) obs.draw(ctx);
        for (let cloud of this.clouds) cloud.draw(ctx);
        this.dino.draw(ctx);
        this.drawScore();

        // Overlay Game Over Text
        ctx.fillStyle = '#535353';
        ctx.textAlign = 'center';

        ctx.font = 'bold 36px "Courier New", Courier, monospace';
        ctx.fillText('Game Over', canvas.width / 2, canvas.height / 2 - 20);

        ctx.font = '20px "Courier New", Courier, monospace';
        ctx.fillText('Press R to restart', canvas.width / 2, canvas.height / 2 + 30);

        ctx.textAlign = 'left'; // reset
    }

    update(timestamp) {
        if (this.gameState === 'START') {
            // Clear the canvas
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            this.drawStartScreen();
            return;
        } else if (this.gameState === 'GAMEOVER') {
            return; // We only need to draw once on Game Over
        }

        // --- PLAYING STATE ---
        const displayScore = Math.floor(this.score + this.frames / 10);

        // Day / Night Toggle logic (every 500 points)
        const cyclePeriod = Math.floor(displayScore / 500);
        this.isNightMode = (cyclePeriod % 2 === 1);

        // Clear screen with sky color dependant on mode
        ctx.fillStyle = this.isNightMode ? '#111111' : '#87CEEB';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Spawn and update clouds dynamically
        if (Math.random() < 0.01 && this.clouds.length < 5) {
            this.clouds.push(new Cloud(canvas.width, this.groundY));
        }

        // Spawn and update parallax mountains
        if (Math.random() < 0.005 && this.mountains.length < 3) {
            const m = new Mountain(canvas.width, this.groundY);
            m.groundY = this.groundY; // Bind ground context for rendering
            this.mountains.push(m);
        }

        // Spawn background ambiance (Jets and Bg Missiles)
        if (Math.random() < 0.002 && this.bgElements.filter(e => e instanceof FighterJet).length < 2) {
            this.bgElements.push(new FighterJet(canvas.width, canvas.height));
        }
        if (Math.random() < 0.005 && this.bgElements.filter(e => e instanceof BgMissile).length < 4) {
            this.bgElements.push(new BgMissile(canvas.width, this.groundY));
        }

        // Render environments layer-by-layer (back to front)

        // 1. Mountains (deepest parallax)
        for (let i = 0; i < this.mountains.length; i++) {
            const mountain = this.mountains[i];
            mountain.update(this.gameSpeed);
            mountain.draw(ctx, this.isNightMode);
            if (mountain.isOffScreen()) {
                this.mountains.splice(i, 1);
                i--;
            }
        }

        // 2. Background Battlefield Elements
        for (let i = 0; i < this.bgElements.length; i++) {
            const el = this.bgElements[i];
            el.update();
            el.draw(ctx, this.isNightMode);
            if (el.isOffScreen(canvas.width)) {
                this.bgElements.splice(i, 1);
                i--;
            }
        }

        // 3. Clouds
        for (let i = 0; i < this.clouds.length; i++) {
            const cloud = this.clouds[i];
            cloud.update();
            // Draw darker clouds in night mode
            ctx.fillStyle = this.isNightMode ? '#444444' : '#ffffff';
            ctx.fillRect(cloud.x, cloud.y, cloud.width, 10);
            ctx.fillRect(cloud.x + 10, cloud.y - 10, cloud.width - 20, 10);
            ctx.fillRect(cloud.x + 5, cloud.y + 10, cloud.width - 10, 10);

            if (cloud.isOffScreen()) {
                this.clouds.splice(i, 1);
                i--;
            }
        }

        this.drawGround();
        this.drawScore();

        // Pass timestamp to dino for frame-based animation
        this.dino.update(timestamp);

        // Dino inversion and blend mode logic
        if (this.isNightMode) {
            ctx.save();
            ctx.filter = 'invert(1)';
            ctx.globalCompositeOperation = 'screen'; // Erases black background after inversion
            this.dino.draw(ctx);
            ctx.restore();
        } else {
            ctx.save();
            ctx.globalCompositeOperation = 'multiply'; // Erases white background natively
            this.dino.draw(ctx);
            ctx.restore();
        }

        // Spawn new obstacles randomly (Cactus or Birds)
        this.spawnObstacle();

        // Update and draw obstacles, check collisions
        for (let i = 0; i < this.obstacles.length; i++) {
            const obs = this.obstacles[i];

            obs.update(this.gameSpeed, timestamp); // Timestamp used for Bird animations

            // Render specific obstacle colors based on day/night mode
            if (obs instanceof Obstacle && this.isNightMode) {
                // Dimmer cactus in night mode
                const originalColor = obs.color;
                obs.color = '#1e660f';
                obs.draw(ctx);
                obs.color = originalColor; // Restore
            } else {
                obs.draw(ctx, this.isNightMode);
            }

            this.checkCollisions(obs);

            // Score tracking for passing obstacles
            if (!obs.passed && obs.x + obs.width < this.dino.x) {
                obs.passed = true;
                this.score += 20; // Bonus for clearing obstacle
            }

            // Remove off-screen obstacles
            if (obs.isOffScreen()) {
                this.obstacles.splice(i, 1);
                i--;
            }
        }

        // Increase game speed gradually (velocity multiplier over time)
        if (this.frames > 0 && this.frames % 500 === 0 && this.gameSpeed < 15) {
            this.gameSpeed += 0.5;
        }

        this.frames++;
    }

    reset() {
        this.dino = new Dino(50, this.groundY);
        this.obstacles = [];
        this.clouds = [];
        this.mountains = [];
        this.bgElements = [];
        this.score = 0;
        this.frames = 0;
        this.gameSpeed = 5;
        this.nextSpawnFrame = 0;
        this.groundOffsetX = 0;
        this.isNightMode = false;
    }

    start() {
        const gameLoop = (timestamp) => {
            this.update(timestamp);
            requestAnimationFrame(gameLoop);
        };
        requestAnimationFrame(gameLoop);
    }
}

// Global dictionary to store processed sprites
const dinoSprites = {
    run_1: new Image(),
    run_2: new Image(),
    duck_1: new Image(),
    duck_2: new Image(),
    jump: new Image(),
    dead: new Image()
};

// Set sources to load natively in the background
dinoSprites.run_1.src = './assets/run_1.jpg';
dinoSprites.run_2.src = './assets/run_2.jpg';
dinoSprites.duck_1.src = './assets/duck_1.jpg';
dinoSprites.duck_2.src = './assets/duck_2.jpg';
dinoSprites.jump.src = './assets/jump.jpg';
dinoSprites.dead.src = './assets/dead.jpg';

// Initialize and start the game immediately
const game = new Game();
game.start();
