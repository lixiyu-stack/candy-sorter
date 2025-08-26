class CandyClassificationGame {
    constructor() {
        this.score = 0;
        this.timeLeft = 60;
        this.gameRunning = false;
        this.gamePaused = false;
        this.candyTimer = null;
        this.gameTimer = null;
        this.candies = [];
        this.draggedCandy = null;
        this.candyLifespan = 8000; // 糖果生命周期8秒
        this.candiesPerSpawn = 1; // 每次生成的糖果数量（每局随机设定）
        
        // 游戏统计
        this.stats = {
            totalCandies: 0,
            correctCount: 0,
            incorrectCount: 0,
            timeoutCount: 0
        };
        
        // 触摸相关
        this.touchStartX = 0;
        this.touchStartY = 0;
        this.isDragging = false;
        
        this.initializeGame();
        this.bindEvents();
        this.showLoadingScreen();
    }

    showLoadingScreen() {
        const loadingScreen = document.getElementById('loadingScreen');
        setTimeout(() => {
            loadingScreen.style.display = 'none';
            this.showGameTip();
        }, 2000);
    }

    showGameTip() {
        const gameTip = document.getElementById('gameTip');
        gameTip.style.display = 'flex';
    }

    initializeGame() {
        this.updateUI();
        this.hideGameInstructions();
    }

    hideGameInstructions() {
        const instructions = document.getElementById('gameInstructions');
        if (instructions) {
            instructions.style.display = 'none';
        }
    }

    bindEvents() {
        // 开始游戏按钮
        document.getElementById('startBtn').addEventListener('click', () => {
            this.startGame();
        });

        // 暂停按钮
        document.getElementById('pauseBtn').addEventListener('click', () => {
            this.togglePause();
        });

        // 重新开始按钮
        document.getElementById('restartBtn').addEventListener('click', () => {
            this.restartGame();
        });

        // 再玩一次按钮
        document.getElementById('playAgainBtn').addEventListener('click', () => {
            this.restartGame();
        });

        // 分享按钮
        document.getElementById('shareBtn').addEventListener('click', () => {
            this.shareScore();
        });

        // 关闭提示按钮
        document.getElementById('closeTipBtn').addEventListener('click', () => {
            document.getElementById('gameTip').style.display = 'none';
        });

        // 拖拽事件
        this.bindDragEvents();
        
        // 触摸事件
        this.bindTouchEvents();
        
        // 防止页面滚动
        document.addEventListener('touchmove', (e) => {
            if (this.gameRunning) {
                e.preventDefault();
            }
        }, { passive: false });
        
        // 防止双击缩放
        document.addEventListener('dblclick', (e) => {
            e.preventDefault();
        });
    }

    bindTouchEvents() {
        const candyArea = document.getElementById('candyDropArea');
        
        candyArea.addEventListener('touchstart', (e) => {
            if (!this.gameRunning || this.gamePaused) return;
            
            const touch = e.touches[0];
            this.touchStartX = touch.clientX;
            this.touchStartY = touch.clientY;
            
            const candy = this.getCandyAtPosition(touch.clientX, touch.clientY);
            if (candy) {
                this.startTouchDrag(candy, touch);
            }
        });
        
        candyArea.addEventListener('touchmove', (e) => {
            if (!this.isDragging || !this.gameRunning || this.gamePaused) return;
            
            e.preventDefault();
            const touch = e.touches[0];
            this.updateTouchDrag(touch);
        });
        
        candyArea.addEventListener('touchend', (e) => {
            if (!this.isDragging || !this.gameRunning || this.gamePaused) return;
            
            const touch = e.changedTouches[0];
            this.endTouchDrag(touch);
        });
    }

    getCandyAtPosition(x, y) {
        const candyArea = document.getElementById('candyDropArea');
        const areaRect = candyArea.getBoundingClientRect();
        const relativeX = x - areaRect.left;
        const relativeY = y - areaRect.top;
        
        return this.candies.find(candy => {
            const candyRect = candy.getBoundingClientRect();
            const candyAreaRect = candyArea.getBoundingClientRect();
            const candyX = candyRect.left - candyAreaRect.left + candyRect.width / 2;
            const candyY = candyRect.top - candyAreaRect.top + candyRect.height / 2;
            
            const distance = Math.sqrt(
                Math.pow(relativeX - candyX, 2) + Math.pow(relativeY - candyY, 2)
            );
            
            return distance <= candyRect.width / 2;
        });
    }

    startTouchDrag(candy, touch) {
        this.draggedCandy = candy;
        this.isDragging = true;
        candy.classList.add('dragging');
        
        // 清除膨胀定时器
        if (candy.expandTimer) {
            clearInterval(candy.expandTimer);
            candy.expandTimer = null;
        }
        
        // 重置糖果样式
        candy.style.transform = '';
        candy.style.filter = '';
        candy.style.animation = '';
        
        // 设置触摸样式
        candy.style.zIndex = '1000';
        candy.style.pointerEvents = 'none';
    }

    updateTouchDrag(touch) {
        if (!this.draggedCandy) return;
        
        const candyArea = document.getElementById('candyDropArea');
        const areaRect = candyArea.getBoundingClientRect();
        const candyWidth = this.draggedCandy.offsetWidth || 40;
        const candyHeight = this.draggedCandy.offsetHeight || 40;
        
        const x = touch.clientX - areaRect.left - candyWidth / 2;
        const y = touch.clientY - areaRect.top - candyHeight / 2;
        
        this.draggedCandy.style.left = Math.max(0, Math.min(x, areaRect.width - candyWidth)) + 'px';
        this.draggedCandy.style.top = Math.max(0, Math.min(y, areaRect.height - candyHeight)) + 'px';
        
        // 检查是否悬停在分类区域上
        this.checkDropZoneHover(touch);
    }

    checkDropZoneHover(touch) {
        const dropZones = document.querySelectorAll('.drop-zone');
        dropZones.forEach(zone => {
            const rect = zone.getBoundingClientRect();
            if (touch.clientX >= rect.left && touch.clientX <= rect.right &&
                touch.clientY >= rect.top && touch.clientY <= rect.bottom) {
                zone.classList.add('drag-over');
            } else {
                zone.classList.remove('drag-over');
            }
        });
    }

    endTouchDrag(touch) {
        if (!this.draggedCandy) return;
        
        // 检查是否在分类区域上释放
        const dropZone = this.getDropZoneAtPosition(touch.clientX, touch.clientY);
        if (dropZone) {
            this.handleDrop(null, dropZone);
        } else {
            // 如果没有在分类区域释放，重置糖果位置和状态
            this.draggedCandy.classList.remove('dragging');
            this.draggedCandy.style.zIndex = '';
            this.draggedCandy.style.pointerEvents = '';
            this.draggedCandy = null;
            this.isDragging = false;
        }
        
        // 清除所有悬停效果
        document.querySelectorAll('.drop-zone').forEach(zone => {
            zone.classList.remove('drag-over');
        });
    }

    getDropZoneAtPosition(x, y) {
        const dropZones = document.querySelectorAll('.drop-zone');
        for (let zone of dropZones) {
            const rect = zone.getBoundingClientRect();
            if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
                return zone;
            }
        }
        return null;
    }

    bindDragEvents() {
        // 为分类区域添加拖拽事件
        const dropZones = document.querySelectorAll('.drop-zone');
        dropZones.forEach(zone => {
            zone.addEventListener('dragover', (e) => {
                e.preventDefault();
                if (!this.gamePaused) {
                    zone.classList.add('drag-over');
                }
            });

            zone.addEventListener('dragleave', () => {
                zone.classList.remove('drag-over');
            });

            zone.addEventListener('drop', (e) => {
                e.preventDefault();
                zone.classList.remove('drag-over');
                if (!this.gamePaused) {
                    this.handleDrop(e, zone);
                }
            });
        });
    }

    startGame() {
        this.gameRunning = true;
        this.gamePaused = false;
        this.score = 0;
        this.timeLeft = 60;
        
        // 重置统计
        this.stats = {
            totalCandies: 0,
            correctCount: 0,
            incorrectCount: 0,
            timeoutCount: 0
        };
        
        // 每局随机提高每次生成数量：2~4个
        this.candiesPerSpawn = Math.floor(Math.random() * 3) + 2;
        
        document.getElementById('startBtn').style.display = 'none';
        document.getElementById('pauseBtn').style.display = 'inline-block';
        document.getElementById('restartBtn').style.display = 'inline-block';
        
        // 开始生成糖果，每2秒生成一批
        this.candyTimer = setInterval(() => {
            if (!this.gamePaused) {
                for (let i = 0; i < this.candiesPerSpawn; i++) {
                    this.generateCandy();
                }
            }
        }, 2000);
        
        // 开始倒计时
        this.gameTimer = setInterval(() => {
            if (!this.gamePaused) {
                this.timeLeft--;
                this.updateUI();
                
                if (this.timeLeft <= 0) {
                    this.endGame();
                }
            }
        }, 1000);
        
        this.updateUI();
    }

    togglePause() {
        this.gamePaused = !this.gamePaused;
        const pauseBtn = document.getElementById('pauseBtn');
        
        if (this.gamePaused) {
            pauseBtn.textContent = '继续';
            pauseBtn.classList.add('paused');
            // 暂停时停止所有糖果的膨胀动画
            this.candies.forEach(candy => {
                if (candy.expandTimer) {
                    clearInterval(candy.expandTimer);
                    candy.expandTimer = null;
                }
            });
            // 暂停时重置拖拽状态
            if (this.draggedCandy) {
                this.draggedCandy.classList.remove('dragging');
                this.draggedCandy.style.zIndex = '';
                this.draggedCandy.style.pointerEvents = '';
                this.draggedCandy = null;
                this.isDragging = false;
            }
        } else {
            pauseBtn.textContent = '暂停';
            pauseBtn.classList.remove('paused');
            // 继续时重新启动所有糖果的膨胀动画
            this.candies.forEach(candy => {
                if (!candy.expandTimer && this.gameRunning) {
                    this.setCandyLifespan(candy);
                }
            });
        }
    }

    generateCandy() {
        if (!this.gameRunning || this.gamePaused) return;

        const candyDropArea = document.getElementById('candyDropArea');
        const candy = document.createElement('div');
        candy.className = 'candy';
        
        // 生成随机酸甜程度 (0-100)
        const flavorLevel = Math.floor(Math.random() * 101);
        
        // 根据酸甜程度确定糖果类型和样式
        let candyType, candyEmoji;
        if (flavorLevel <= 14) {
            candyType = 'extreme-sour';
            candyEmoji = '🍋'; // 柠檬
        } else if (flavorLevel <= 28) {
            candyType = 'sour';
            candyEmoji = '🍊'; // 橙子
        } else if (flavorLevel <= 42) {
            candyType = 'slightly-sour';
            candyEmoji = '🍎'; // 苹果
        } else if (flavorLevel <= 56) {
            candyType = 'moderate';
            candyEmoji = '🍌'; // 香蕉
        } else if (flavorLevel <= 70) {
            candyType = 'slightly-sweet';
            candyEmoji = '🍑'; // 桃子
        } else if (flavorLevel <= 84) {
            candyType = 'sweet';
            candyEmoji = '🍓'; // 草莓
        } else {
            candyType = 'extreme-sweet';
            candyEmoji = '🍇'; // 葡萄
        }
        
        candy.classList.add(candyType);
        candy.textContent = candyEmoji;
        candy.dataset.flavorLevel = flavorLevel;
        candy.dataset.type = candyType;
        
        // 随机位置（从顶部掉落）
        const maxX = candyDropArea.clientWidth - 50;
        const x = Math.random() * maxX;
        candy.style.left = x + 'px';
        candy.style.top = '-50px'; // 从顶部开始
        
        // 添加拖拽事件
        candy.draggable = true;
        candy.addEventListener('dragstart', (e) => {
            if (!this.gamePaused) {
                this.startDrag(e, candy);
            }
        });
        
        candy.addEventListener('dragend', () => {
            this.endDrag();
        });
        
        candyDropArea.appendChild(candy);
        this.candies.push(candy);
        this.stats.totalCandies++;
        
        // 添加掉落动画
        this.animateCandyDrop(candy);
        
        // 设置糖果生命周期，超时未处理则扣分
        this.setCandyLifespan(candy);
    }

    animateCandyDrop(candy) {
        const candyDropArea = document.getElementById('candyDropArea');
        const maxY = candyDropArea.clientHeight - 50;
        const targetY = Math.random() * maxY;
        
        // 使用CSS动画让糖果掉落
        candy.style.transition = 'top 3s ease-in';
        setTimeout(() => {
            candy.style.top = targetY + 'px';
        }, 100);
    }

    setCandyLifespan(candy) {
        const startTime = Date.now();
        const endTime = startTime + this.candyLifespan;
        
        // 膨胀动画定时器
        const expandTimer = setInterval(() => {
            if (!this.gameRunning || !this.candies.includes(candy) || this.gamePaused) {
                clearInterval(expandTimer);
                return;
            }
            
            const elapsed = Date.now() - startTime;
            const remaining = Math.max(0, this.candyLifespan - elapsed);
            const progress = elapsed / this.candyLifespan;
            
            // 膨胀效果
            const scale = 1 + progress * 0.8; // 最大膨胀到1.8倍
            candy.style.transform = `scale(${scale})`;
            
            // 颜色变化（越来越红）
            const redIntensity = Math.min(255, 200 + progress * 55);
            candy.style.filter = `brightness(1.2) saturate(1.5) hue-rotate(${progress * 30}deg)`;
            
            // 添加抖动效果（接近超时时）
            if (progress > 0.7) {
                candy.style.animation = `shake ${0.5 - progress * 0.3}s infinite`;
            }
            
            // 超时处理
            if (elapsed >= this.candyLifespan) {
                clearInterval(expandTimer);
                this.explodeCandy(candy);
            }
        }, 100);
        
        // 保存定时器引用
        candy.expandTimer = expandTimer;
    }

    explodeCandy(candy) {
        if (!this.gameRunning || !this.candies.includes(candy) || this.gamePaused) return;

        // 扣分
        this.score = Math.max(0, this.score - 3);
        this.stats.timeoutCount++;
        this.updateUI();
        
        // 获取糖果位置
        const rect = candy.getBoundingClientRect();
        const candyArea = document.getElementById('candyDropArea');
        const areaRect = candyArea.getBoundingClientRect();
        
        // 移除糖果
        candy.remove();
        this.candies = this.candies.filter(c => c !== candy);
        
        // 创建爆炸效果
        this.createExplosion(rect.left - areaRect.left, rect.top - areaRect.top, candy.dataset.type);
    }

    createExplosion(x, y, candyType) {
        const candyArea = document.getElementById('candyDropArea');
        const juiceColors = this.getJuiceColors(candyType);
        
        // 创建多个果汁滴
        for (let i = 0; i < 8; i++) {
            const juice = document.createElement('div');
            juice.className = 'juice-drop';
            juice.style.cssText = `
                position: absolute;
                left: ${x + 25}px;
                top: ${y + 25}px;
                width: 8px;
                height: 8px;
                border-radius: 50%;
                background: ${juiceColors[i % juiceColors.length]};
                z-index: 1000;
                pointer-events: none;
            `;
            
            candyArea.appendChild(juice);
            
            // 随机方向散落
            const angle = (i * 45 + Math.random() * 30) * Math.PI / 180;
            const distance = 50 + Math.random() * 100;
            const endX = x + 25 + Math.cos(angle) * distance;
            const endY = y + 25 + Math.sin(angle) * distance;
            
            // 散落动画
            setTimeout(() => {
                juice.style.transition = 'all 1s ease-out';
                juice.style.left = endX + 'px';
                juice.style.top = endY + 'px';
                juice.style.opacity = '0';
                juice.style.transform = 'scale(0.5)';
                
                // 移除果汁滴
                setTimeout(() => {
                    juice.remove();
                }, 1000);
            }, i * 50);
        }
    }

    getJuiceColors(candyType) {
        const colorMap = {
            'extreme-sour': ['#e74c3c', '#c0392b', '#a93226'],
            'sour': ['#f39c12', '#e67e22', '#d35400'],
            'slightly-sour': ['#e67e22', '#d35400', '#ba4a00'],
            'moderate': ['#f1c40f', '#f39c12', '#e67e22'],
            'slightly-sweet': ['#f8c471', '#f39c12', '#e67e22'],
            'sweet': ['#e91e63', '#c2185b', '#ad1457'],
            'extreme-sweet': ['#9c27b0', '#7b1fa2', '#6a1b9a']
        };
        return colorMap[candyType] || ['#ff6b6b', '#ee5a52', '#d63031'];
    }

    startDrag(e, candy) {
        if (!this.gameRunning || this.gamePaused) return;
        
        this.draggedCandy = candy;
        this.isDragging = true;
        candy.classList.add('dragging');
        e.dataTransfer.setData('text/plain', candy.dataset.flavorLevel);
        
        // 清除膨胀定时器（因为正在处理）
        if (candy.expandTimer) {
            clearInterval(candy.expandTimer);
            candy.expandTimer = null;
        }
        
        // 重置糖果样式
        candy.style.transform = '';
        candy.style.filter = '';
        candy.style.animation = '';
    }

    endDrag() {
        if (this.draggedCandy) {
            this.draggedCandy.classList.remove('dragging');
            this.draggedCandy = null;
            this.isDragging = false;
        }
    }

    handleDrop(e, dropZone) {
        if (!this.draggedCandy || !this.gameRunning || this.gamePaused) return;

        const targetType = dropZone.dataset.type;
        const candyType = this.draggedCandy.dataset.type;
        const flavorLevel = parseInt(this.draggedCandy.dataset.flavorLevel);
        
        // 检查分类是否正确
        let isCorrect = false;
        if (targetType === 'extreme-sour' && flavorLevel <= 14) {
            isCorrect = true;
        } else if (targetType === 'sour' && flavorLevel > 14 && flavorLevel <= 28) {
            isCorrect = true;
        } else if (targetType === 'slightly-sour' && flavorLevel > 28 && flavorLevel <= 42) {
            isCorrect = true;
        } else if (targetType === 'moderate' && flavorLevel > 42 && flavorLevel <= 56) {
            isCorrect = true;
        } else if (targetType === 'slightly-sweet' && flavorLevel > 56 && flavorLevel <= 70) {
            isCorrect = true;
        } else if (targetType === 'sweet' && flavorLevel > 70 && flavorLevel <= 84) {
            isCorrect = true;
        } else if (targetType === 'extreme-sweet' && flavorLevel > 84) {
            isCorrect = true;
        }
        
        // 更新分数和统计
        if (isCorrect) {
            this.score += 10;
            this.stats.correctCount++;
            this.draggedCandy.classList.add('correct');
        } else {
            this.score = Math.max(0, this.score - 5); // 扣分但不低于0
            this.stats.incorrectCount++;
            this.draggedCandy.classList.add('incorrect');
        }
        
        // 清除膨胀定时器
        if (this.draggedCandy.expandTimer) {
            clearInterval(this.draggedCandy.expandTimer);
            this.draggedCandy.expandTimer = null;
        }
        
        // 立即移除糖果，避免重复分类
        this.draggedCandy.remove();
        this.candies = this.candies.filter(c => c !== this.draggedCandy);
        
        // 重置拖拽状态
        this.draggedCandy = null;
        this.isDragging = false;
        
        this.updateUI();
    }

    shareScore() {
        const shareText = `我在糖果分类游戏中获得了 ${this.score} 分！🍬 快来挑战我吧！`;
        
        if (navigator.share) {
            navigator.share({
                title: '糖果分类游戏',
                text: shareText,
                url: window.location.href
            }).catch(err => {
                this.fallbackShare(shareText);
            });
        } else {
            this.fallbackShare(shareText);
        }
    }

    fallbackShare(shareText) {
        if (navigator.clipboard) {
            navigator.clipboard.writeText(shareText).then(() => {
                alert('成绩已复制到剪贴板！');
            }).catch(() => {
                this.copyToClipboard(shareText);
            });
        } else {
            this.copyToClipboard(shareText);
        }
    }

    copyToClipboard(text) {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        document.body.appendChild(textArea);
        textArea.select();
        try {
            document.execCommand('copy');
            alert('成绩已复制到剪贴板！');
        } catch (err) {
            alert('复制失败，请手动复制：' + text);
        }
        document.body.removeChild(textArea);
    }

    endGame() {
        this.gameRunning = false;
        this.gamePaused = false;
        clearInterval(this.candyTimer);
        clearInterval(this.gameTimer);
        
        // 清除所有糖果的膨胀定时器
        this.candies.forEach(candy => {
            if (candy.expandTimer) {
                clearInterval(candy.expandTimer);
            }
        });
        
        // 清除所有糖果
        this.candies.forEach(candy => candy.remove());
        this.candies = [];
        
        // 重置拖拽状态
        this.draggedCandy = null;
        this.isDragging = false;
        
        // 更新最终统计
        document.getElementById('finalCandyCount').textContent = this.stats.totalCandies;
        document.getElementById('correctCount').textContent = this.stats.correctCount;
        document.getElementById('incorrectCount').textContent = this.stats.incorrectCount;
        document.getElementById('timeoutCount').textContent = this.stats.timeoutCount;
        
        // 显示游戏结束弹窗
        const modal = document.getElementById('gameOverModal');
        const finalScore = document.getElementById('finalScore');
        finalScore.textContent = this.score;
        modal.style.display = 'flex';
    }

    restartGame() {
        this.gameRunning = false;
        this.gamePaused = false;
        clearInterval(this.candyTimer);
        clearInterval(this.gameTimer);
        
        // 清除所有糖果的膨胀定时器
        this.candies.forEach(candy => {
            if (candy.expandTimer) {
                clearInterval(candy.expandTimer);
            }
        });
        
        // 清除所有糖果
        this.candies.forEach(candy => candy.remove());
        this.candies = [];
        
        // 重置拖拽状态
        this.draggedCandy = null;
        this.isDragging = false;
        
        // 重置状态
        this.score = 0;
        this.timeLeft = 60;
        
        // 重置统计
        this.stats = {
            totalCandies: 0,
            correctCount: 0,
            incorrectCount: 0,
            timeoutCount: 0
        };
        
        // 重置UI
        document.getElementById('startBtn').style.display = 'inline-block';
        document.getElementById('pauseBtn').style.display = 'none';
        document.getElementById('restartBtn').style.display = 'none';
        document.getElementById('gameOverModal').style.display = 'none';
        
        this.updateUI();
    }

    updateUI() {
        document.getElementById('score').textContent = this.score;
        document.getElementById('timer').textContent = this.timeLeft;
    }
}

// 初始化游戏
document.addEventListener('DOMContentLoaded', () => {
    new CandyClassificationGame();
});
