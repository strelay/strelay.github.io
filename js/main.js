(function () {
    "use strict";

    var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    var mobileQuery = window.matchMedia("(max-width: 860px)");

    function onMediaChange(query, handler) {
        if (query.addEventListener) {
            query.addEventListener("change", handler);
        } else if (query.addListener) {
            query.addListener(handler);
        }
    }

    function clamp(value, min, max) {
        return Math.min(max, Math.max(min, value));
    }

    /* Document progress bar */

    function initProgress() {
        var root = document.documentElement;

        function update() {
            var max = root.scrollHeight - window.innerHeight;
            var progress = max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
            root.style.setProperty("--scroll-progress", progress.toFixed(4));
        }

        window.addEventListener("scroll", update, { passive: true });
        window.addEventListener("resize", update);
        window.addEventListener("load", update);
        update();
    }

    /* Pinned horizontal product rail */

    function initRail() {
        var section = document.querySelector(".rail-section");
        var track = document.querySelector(".rail-track");
        var dot = document.querySelector(".rail-progress-dot");

        if (!section || !track) return;

        var current = 0;
        var target = 0;
        var running = false;
        var frameId = null;

        function isStacked() {
            return mobileQuery.matches || reduceMotion.matches;
        }

        function updateTarget() {
            if (isStacked()) {
                target = 0;
                return;
            }

            var rect = section.getBoundingClientRect();
            var distance = section.offsetHeight - window.innerHeight;
            target = distance > 0 ? clamp(-rect.top / distance, 0, 1) : 0;
        }

        function loop() {
            if (!running) return;

            current += (target - current) * 0.11;
            if (Math.abs(target - current) < 0.0005) current = target;

            track.style.transform = "translate3d(" + (-current * 100).toFixed(3) + "vw, 0, 0)";
            if (dot) dot.style.left = (current * 100).toFixed(3) + "%";

            frameId = window.requestAnimationFrame(loop);
        }

        function start() {
            if (running) return;
            running = true;
            frameId = window.requestAnimationFrame(loop);
        }

        function stop() {
            running = false;
            if (frameId) window.cancelAnimationFrame(frameId);
            frameId = null;
        }

        function syncMode() {
            updateTarget();

            if (isStacked()) {
                stop();
                current = 0;
                target = 0;
                track.style.transform = "";
                if (dot) dot.style.left = "0%";
                return;
            }

            start();
        }

        window.addEventListener("scroll", function () {
            updateTarget();
            if (!isStacked()) start();
        }, { passive: true });

        var panels = track.querySelectorAll(".rail-panel");
        Array.prototype.forEach.call(track.querySelectorAll("a"), function (link) {
            link.addEventListener("focus", function () {
                if (isStacked()) return;

                var panel = link.closest(".rail-panel");
                var index = Array.prototype.indexOf.call(panels, panel);
                if (index < 0) return;

                var distance = section.offsetHeight - window.innerHeight;
                if (distance <= 0) return;

                window.scrollTo({
                    top: section.offsetTop + distance * (index / Math.max(1, panels.length - 1)),
                    behavior: "smooth"
                });
            });
        });

        window.addEventListener("resize", syncMode);
        onMediaChange(mobileQuery, syncMode);
        onMediaChange(reduceMotion, syncMode);
        syncMode();
    }

    /* Trailing signal cursor */

    function initCursor() {
        if (mobileQuery.matches || reduceMotion.matches) return;
        if (window.matchMedia("(hover: none)").matches) return;

        var cursor = document.querySelector(".cursor");
        if (!cursor) return;

        var x = window.innerWidth / 2;
        var y = window.innerHeight / 2;
        var targetX = x;
        var targetY = y;
        var active = false;

        window.addEventListener("pointermove", function (event) {
            targetX = event.clientX;
            targetY = event.clientY;
            if (!active) {
                active = true;
                cursor.classList.add("is-active");
            }
        }, { passive: true });

        Array.prototype.forEach.call(document.querySelectorAll("a, button"), function (element) {
            element.addEventListener("pointerenter", function () {
                cursor.classList.add("is-link");
            });
            element.addEventListener("pointerleave", function () {
                cursor.classList.remove("is-link");
            });
        });

        window.addEventListener("pointerdown", function () {
            cursor.classList.add("is-down");
        });

        window.addEventListener("pointerup", function () {
            cursor.classList.remove("is-down");
        });

        function loop() {
            x += (targetX - x) * 0.18;
            y += (targetY - y) * 0.18;
            cursor.style.transform = "translate3d(" + x + "px, " + y + "px, 0) translate(-50%, -50%)";
            window.requestAnimationFrame(loop);
        }

        loop();
    }

    /* Particle relay mark */

    function initParticleMark() {
        if (reduceMotion.matches) return;

        var visual = document.querySelector(".hero-visual");
        var canvas = document.querySelector(".hero-canvas");
        var image = document.querySelector(".hero-mark-static");

        if (!visual || !canvas || !image) return;

        var context = canvas.getContext("2d");
        if (!context) return;

        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        var width = 0;
        var height = 0;
        var centerX = 0;
        var centerY = 0;
        var markSize = 0;
        var particles = [];
        var pathPoints = [];
        var pointer = { x: 0, y: 0, active: false };
        var running = false;
        var frameId = null;
        var ready = false;
        var startedAt = performance.now();
        var particleCount = mobileQuery.matches ? 1800 : 5200;

        function buildChannelPath() {
            var svgNS = "http://www.w3.org/2000/svg";
            var svg = document.createElementNS(svgNS, "svg");
            var path = document.createElementNS(svgNS, "path");

            svg.setAttribute("viewBox", "0 0 120 120");
            svg.style.position = "absolute";
            svg.style.width = "0";
            svg.style.height = "0";
            svg.style.overflow = "hidden";
            path.setAttribute("d", "M 18 28 C 34 28 38 44 46 52 L 74 68 C 82 76 86 92 102 92");
            svg.appendChild(path);
            document.body.appendChild(svg);

            var length = path.getTotalLength();
            for (var i = 0; i <= 48; i += 1) {
                var point = path.getPointAtLength(length * (i / 48));
                pathPoints.push({ x: point.x / 120, y: point.y / 120 });
            }

            document.body.removeChild(svg);
        }

        function resize() {
            var rect = visual.getBoundingClientRect();
            if (!rect.width || !rect.height) return;

            width = rect.width;
            height = rect.height;
            centerX = width / 2;
            centerY = height / 2;
            markSize = Math.min(width, height);

            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            context.setTransform(dpr, 0, 0, dpr, 0, 0);

            for (var i = 0; i < particles.length; i += 1) {
                var particle = particles[i];
                particle.tx = centerX + (particle.nx - 0.5) * markSize;
                particle.ty = centerY + (particle.ny - 0.5) * markSize;
            }
        }

        function buildTargets() {
            var sampleSize = 640;
            var offscreen = document.createElement("canvas");
            offscreen.width = sampleSize;
            offscreen.height = sampleSize;
            var offContext = offscreen.getContext("2d");

            if (!offContext) return;

            offContext.drawImage(image, 0, 0, sampleSize, sampleSize);
            var pixels = offContext.getImageData(0, 0, sampleSize, sampleSize).data;
            var points = [];

            for (var y = 0; y < sampleSize; y += 4) {
                for (var x = 0; x < sampleSize; x += 4) {
                    var alpha = pixels[(y * sampleSize + x) * 4 + 3];
                    if (alpha > 120) {
                        points.push({ x: x / sampleSize, y: y / sampleSize });
                    }
                }
            }

            if (!points.length) return;

            for (var i = points.length - 1; i > 0; i -= 1) {
                var j = Math.floor(Math.random() * (i + 1));
                var swap = points[i];
                points[i] = points[j];
                points[j] = swap;
            }

            particles = [];
            for (var p = 0; p < particleCount; p += 1) {
                var target = points[p % points.length];
                var alphaValue = Math.random() * 0.5 + 0.45;
                particles.push({
                    x: Math.random() * width,
                    y: Math.random() * height,
                    vx: 0,
                    vy: 0,
                    nx: target.x + (Math.random() - 0.5) * 0.01,
                    ny: target.y + (Math.random() - 0.5) * 0.01,
                    tx: 0,
                    ty: 0,
                    size: Math.random() * 2.4 + 1.4,
                    phase: Math.random() * Math.PI * 2,
                    style: "rgba(244, 241, 233, " + alphaValue.toFixed(3) + ")"
                });
            }

            resize();
            ready = true;
            visual.classList.add("is-live");
            start();
        }

        function pointOnPath(progress) {
            var exact = clamp(progress, 0, 1) * (pathPoints.length - 1);
            var from = Math.floor(exact);
            var to = Math.min(pathPoints.length - 1, from + 1);
            var mix = exact - from;

            return {
                x: centerX + ((pathPoints[from].x * (1 - mix) + pathPoints[to].x * mix) - 0.5) * markSize,
                y: centerY + ((pathPoints[from].y * (1 - mix) + pathPoints[to].y * mix) - 0.5) * markSize
            };
        }

        function drawPathLine() {
            context.strokeStyle = "rgba(43, 69, 255, 0.16)";
            context.lineWidth = 1.5;
            context.beginPath();

            for (var i = 0; i < pathPoints.length; i += 1) {
                var x = centerX + (pathPoints[i].x - 0.5) * markSize;
                var y = centerY + (pathPoints[i].y - 0.5) * markSize;
                if (i === 0) context.moveTo(x, y);
                else context.lineTo(x, y);
            }

            context.stroke();
        }

        function draw(timestamp) {
            if (!running) return;

            context.clearRect(0, 0, width, height);

            var time = timestamp - startedAt;
            var hero = visual.closest(".hero");
            var heroHeight = hero ? hero.offsetHeight : window.innerHeight;
            var scatter = clamp(window.scrollY / Math.max(1, heroHeight), 0, 1);

            for (var i = 0; i < particles.length; i += 1) {
                var particle = particles[i];
                var idleX = Math.sin(time * 0.0008 + particle.phase) * 0.28;
                var idleY = Math.cos(time * 0.0006 + particle.phase) * 0.28;

                var ax = (particle.tx - particle.x) * 0.035;
                var ay = (particle.ty - particle.y) * 0.035;

                if (pointer.active) {
                    var dx = particle.x - pointer.x;
                    var dy = particle.y - pointer.y;
                    var distanceSquared = dx * dx + dy * dy;
                    var radius = 100;

                    if (distanceSquared < radius * radius && distanceSquared > 1) {
                        var distance = Math.sqrt(distanceSquared);
                        var force = (1 - distance / radius) * 1.8;
                        ax += (dx / distance) * force;
                        ay += (dy / distance) * force;
                    }
                }

                if (scatter > 0) {
                    var outX = particle.x - centerX;
                    var outY = particle.y - centerY;
                    var outDistance = Math.sqrt(outX * outX + outY * outY) || 1;
                    ax += (outX / outDistance) * scatter * 0.11;
                    ay += (outY / outDistance) * scatter * 0.11;
                }

                particle.vx = (particle.vx + ax) * 0.9;
                particle.vy = (particle.vy + ay) * 0.9;
                particle.x += particle.vx + idleX;
                particle.y += particle.vy + idleY;

                context.fillStyle = particle.style;
                context.fillRect(particle.x, particle.y, particle.size, particle.size);
            }

            drawPathLine();

            var progress = (time * 0.00018) % 1;
            for (var trail = 3; trail >= 1; trail -= 1) {
                var trailPoint = pointOnPath(progress - trail * 0.012);
                context.fillStyle = "rgba(43, 69, 255, " + (0.12 * (4 - trail)).toFixed(2) + ")";
                context.beginPath();
                context.arc(trailPoint.x, trailPoint.y, 3, 0, Math.PI * 2);
                context.fill();
            }

            var signalPoint = pointOnPath(progress);
            context.fillStyle = "#2B45FF";
            context.beginPath();
            context.arc(signalPoint.x, signalPoint.y, 4.2, 0, Math.PI * 2);
            context.fill();

            context.beginPath();
            context.arc(centerX, centerY, markSize * 0.075, 0, Math.PI * 2);
            context.fill();

            frameId = window.requestAnimationFrame(draw);
        }

        function start() {
            if (running || !ready) return;
            running = true;
            startedAt = performance.now();
            frameId = window.requestAnimationFrame(draw);
        }

        function stop() {
            running = false;
            if (frameId) window.cancelAnimationFrame(frameId);
            frameId = null;
        }

        buildChannelPath();

        if (image.complete && image.naturalWidth) {
            buildTargets();
        } else {
            image.addEventListener("load", buildTargets, { once: true });
        }

        visual.addEventListener("pointermove", function (event) {
            var rect = canvas.getBoundingClientRect();
            pointer.x = event.clientX - rect.left;
            pointer.y = event.clientY - rect.top;
            pointer.active = true;
        }, { passive: true });

        visual.addEventListener("pointerleave", function () {
            pointer.active = false;
        });

        var resizeTimer = null;
        window.addEventListener("resize", function () {
            window.clearTimeout(resizeTimer);
            resizeTimer = window.setTimeout(resize, 160);
        });

        if ("IntersectionObserver" in window) {
            var observer = new IntersectionObserver(function (entries) {
                if (entries[0].isIntersecting) start();
                else stop();
            }, { threshold: 0.01 });

            observer.observe(visual);
        }

        onMediaChange(reduceMotion, function () {
            if (reduceMotion.matches) {
                stop();
                visual.classList.remove("is-live");
            }
        });
    }

    /* Mobile product reveals */

    function initReveals() {
        var panels = document.querySelectorAll(".rail-panel");
        if (!panels.length) return;

        document.documentElement.classList.add("reveal-ready");

        if (!("IntersectionObserver" in window) || reduceMotion.matches) {
            Array.prototype.forEach.call(panels, function (panel) {
                panel.classList.add("is-visible");
            });
            return;
        }

        var observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.classList.add("is-visible");
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.16 });

        Array.prototype.forEach.call(panels, function (panel) {
            observer.observe(panel);
        });
    }

    initProgress();
    initRail();
    initCursor();
    initParticleMark();
    initReveals();
})();
