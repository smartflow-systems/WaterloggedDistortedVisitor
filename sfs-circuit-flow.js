/**
 * SFS CIRCUIT-FLOW ANIMATION
 * Gold particle-network background with twinkling sparkles.
 * Retuned to match the SmartFlowSite live background effect
 * (sfs-kit/sfs-bg.js): gold rgb(244, 194, 13) on the page's
 * warm near-black background, rendered at full strength.
 *
 * Usage:
 * <canvas id="sfs-circuit"></canvas>
 * <script src="path/to/sfs-circuit-flow.js"></script>
 */

(function() {
  'use strict';

  /* ---------- CONFIG (matches SmartFlowSite sfs-bg.js) ---------- */
  const CONFIG = {
    nodeCount:          45,        // number of drifting nodes
    connectionDistance: 160,       // max px distance for lines
    nodeSpeed:          0.28,      // max drift speed (per-node speed is 0.4x–1x of this, ~0.11–0.28 px/frame)
    nodeRadius:         2.2,       // dot size (px)
    nodeAlpha:          0.30,      // node fill opacity
    goldAlpha:          0.14,      // base opacity for lines (fades to 0 at connectionDistance)
    sparkleCount:       60,        // static twinkling stars
    sparkleMaxRadius:   1.6,       // max sparkle size (px)
    sparkleSpeed:       0.008,     // twinkle pulsation speed
    mobileBreakpoint:   768,       // px — halve nodes/sparkles below this
    pauseOnHide:        true,      // save CPU when tab hidden
  };
  /* -------------------------------------------------------------- */

  const GOLD = '244, 194, 13'; // #F4C20D

  function rand(min, max) { return min + Math.random() * (max - min); }

  const CircuitFlow = {
    canvas: null,
    ctx: null,
    nodes: [],
    sparkles: [],
    animId: null,
    running: false,
    config: CONFIG,

    init() {
      this.canvas = document.getElementById('sfs-circuit');
      if (!this.canvas) {
        console.warn('SFS Circuit: Canvas element #sfs-circuit not found');
        return;
      }

      this.ctx = this.canvas.getContext('2d');
      this.resize();
      this.buildNodes();
      this.buildSparkles();
      this.setupEventListeners();
      this.running = true;
      this.tick();
    },

    resize() {
      this.canvas.width = window.innerWidth;
      this.canvas.height = window.innerHeight;
    },

    buildNodes() {
      const count = window.innerWidth < this.config.mobileBreakpoint
        ? Math.ceil(this.config.nodeCount / 2)
        : this.config.nodeCount;
      this.nodes = [];
      for (let i = 0; i < count; i++) {
        const angle = rand(0, Math.PI * 2);
        const speed = rand(this.config.nodeSpeed * 0.4, this.config.nodeSpeed);
        this.nodes.push({
          x:  rand(0, this.canvas.width),
          y:  rand(0, this.canvas.height),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
        });
      }
    },

    buildSparkles() {
      const count = window.innerWidth < this.config.mobileBreakpoint
        ? Math.ceil(this.config.sparkleCount / 2)
        : this.config.sparkleCount;
      this.sparkles = [];
      for (let i = 0; i < count; i++) {
        this.sparkles.push({
          x:     rand(0, this.canvas.width),
          y:     rand(0, this.canvas.height),
          r:     rand(0.3, this.config.sparkleMaxRadius),
          phase: rand(0, Math.PI * 2),
          speed: rand(this.config.sparkleSpeed * 0.5, this.config.sparkleSpeed * 1.5),
        });
      }
    },

    draw() {
      const ctx = this.ctx;
      const W = this.canvas.width;
      const H = this.canvas.height;
      ctx.clearRect(0, 0, W, H);

      /* — Twinkle sparkles — */
      for (const s of this.sparkles) {
        s.phase += s.speed;
        const brightness = 0.5 + 0.5 * Math.sin(s.phase);
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * brightness, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(' + GOLD + ', ' + (brightness * 0.45) + ')';
        ctx.fill();
      }

      /* — Particle network — */
      const maxDist = this.config.connectionDistance;
      const maxDistSq = maxDist * maxDist;

      for (let i = 0; i < this.nodes.length; i++) {
        const n = this.nodes[i];

        /* Move, bouncing off edges */
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < 0 || n.x > W) n.vx *= -1;
        if (n.y < 0 || n.y > H) n.vy *= -1;

        /* Connections */
        for (let j = i + 1; j < this.nodes.length; j++) {
          const other = this.nodes[j];
          const dx = other.x - n.x;
          const dy = other.y - n.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < maxDistSq) {
            const alpha = (1 - Math.sqrt(distSq) / maxDist) * this.config.goldAlpha;
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(other.x, other.y);
            ctx.strokeStyle = 'rgba(' + GOLD + ', ' + alpha + ')';
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }

        /* Node dot */
        ctx.beginPath();
        ctx.arc(n.x, n.y, this.config.nodeRadius, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(' + GOLD + ', ' + this.config.nodeAlpha + ')';
        ctx.fill();
      }
    },

    tick() {
      if (!this.running) return;
      this.draw();
      this.animId = requestAnimationFrame(() => this.tick());
    },

    setupEventListeners() {
      let resizeTimer;
      window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          this.resize();
          this.buildNodes();
          this.buildSparkles();
        }, 120);
      });

      // Pause when the tab is hidden, resume when visible again
      if (this.config.pauseOnHide) {
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) {
            this.running = false;
            cancelAnimationFrame(this.animId);
          } else if (this.canvas) {
            this.running = true;
            this.tick();
          }
        });
      }
    },

    // Public API
    setConfig(options) {
      Object.assign(this.config, options);
      this.buildNodes();
      this.buildSparkles();
    },

    pause() {
      this.running = false;
      cancelAnimationFrame(this.animId);
    },

    resume() {
      if (!this.running && this.canvas) {
        this.running = true;
        this.tick();
      }
    },

    destroy() {
      this.pause();
      this.nodes = [];
      this.sparkles = [];
      if (this.canvas) {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      }
    }
  };

  // Auto-initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => CircuitFlow.init());
  } else {
    CircuitFlow.init();
  }

  // Export to window
  window.SFSCircuitFlow = CircuitFlow;

})();
