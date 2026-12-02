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
            if (element.classList.contains("sprig-button")) return;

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

    /* Dot-matrix relay mark */

    function initDotMark() {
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
        var dotStep = 0;
        var dots = [];
        var pathPoints = [];
        var pointer = { x: 0, y: 0, active: false };
        var running = false;
        var frameId = null;
        var ready = false;
        var startedAt = performance.now();
        var dotsAcross = 84;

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
            dotStep = markSize / dotsAcross;

            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            context.setTransform(dpr, 0, 0, dpr, 0, 0);

            for (var i = 0; i < dots.length; i += 1) {
                var dot = dots[i];
                dot.tx = centerX + (dot.nx - 0.5) * markSize;
                dot.ty = centerY + (dot.ny - 0.5) * markSize;
                dot.radius = dotStep * dot.scale * 0.5;
            }
        }

        function buildDots() {
            var sampleSize = 640;
            var offscreen = document.createElement("canvas");
            offscreen.width = sampleSize;
            offscreen.height = sampleSize;
            var offContext = offscreen.getContext("2d");

            if (!offContext) return;

            offContext.drawImage(image, 0, 0, sampleSize, sampleSize);
            var pixels = offContext.getImageData(0, 0, sampleSize, sampleSize).data;

            dots = [];

            for (var row = 0; row < dotsAcross; row += 1) {
                for (var col = 0; col < dotsAcross; col += 1) {
                    var nx = (col + 0.5) / dotsAcross;
                    var ny = (row + 0.5) / dotsAcross;
                    var px = Math.min(sampleSize - 1, Math.round(nx * sampleSize));
                    var py = Math.min(sampleSize - 1, Math.round(ny * sampleSize));
                    var alpha = pixels[(py * sampleSize + px) * 4 + 3];

                    var dx = nx - 0.5;
                    var dy = ny - 0.5;

                    if (alpha > 120 && dx * dx + dy * dy > 0.115 * 0.115) {
                        dots.push({
                            nx: nx,
                            ny: ny,
                            x: 0,
                            y: 0,
                            tx: 0,
                            ty: 0,
                            vx: 0,
                            vy: 0,
                            radius: 0,
                            scale: 0.62,
                            phase: Math.random() * Math.PI * 2
                        });
                    }
                }
            }

            if (!dots.length) return;

            resize();

            for (var i = 0; i < dots.length; i += 1) {
                var dot = dots[i];
                dot.x = dot.tx + (Math.random() - 0.5) * markSize * 0.55;
                dot.y = dot.ty + (Math.random() - 0.5) * markSize * 0.55;
            }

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
            context.strokeStyle = "rgba(43, 69, 255, 0.18)";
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

            context.beginPath();
            for (var i = 0; i < dots.length; i += 1) {
                var dot = dots[i];
                var idleX = Math.sin(time * 0.0008 + dot.phase) * 0.18;
                var idleY = Math.cos(time * 0.0006 + dot.phase) * 0.18;

                var ax = (dot.tx - dot.x) * 0.045;
                var ay = (dot.ty - dot.y) * 0.045;

                if (pointer.active) {
                    var dx = dot.x - pointer.x;
                    var dy = dot.y - pointer.y;
                    var distanceSquared = dx * dx + dy * dy;
                    var radius = 100;

                    if (distanceSquared < radius * radius && distanceSquared > 1) {
                        var distance = Math.sqrt(distanceSquared);
                        var force = (1 - distance / radius) * 1.8;
                        ax += (dx / distance) * force;
                        ay += (dy / distance) * force;
                    }
                }

                dot.vx = (dot.vx + ax) * 0.86;
                dot.vy = (dot.vy + ay) * 0.86;
                dot.x += dot.vx + idleX;
                dot.y += dot.vy + idleY;

                context.moveTo(dot.x + dot.radius, dot.y);
                context.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2);
            }
            context.fillStyle = "rgba(244, 241, 233, 0.86)";
            context.fill();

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
            buildDots();
        } else {
            image.addEventListener("load", buildDots, { once: true });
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

    /* Sprig click animations */

    function initSprig() {
        var button = document.querySelector(".sprig-button");
        if (!button) return;

        var mascot = button.querySelector(".mascot");
        if (!mascot) return;

        var states = ["is-hop", "is-wiggle", "is-signature"];
        var stateIndex = 0;
        var timer = null;

        function clearState() {
            mascot.classList.remove("is-hop", "is-wiggle", "is-signature");
        }

        button.addEventListener("click", function () {
            window.clearTimeout(timer);
            clearState();
            mascot.classList.remove("is-idle");
            void mascot.getBoundingClientRect();

            var state = states[stateIndex % states.length];
            stateIndex += 1;
            button.classList.add("is-playing");
            mascot.classList.add(state);

            timer = window.setTimeout(function () {
                mascot.classList.remove(state);
                mascot.classList.add("is-idle");
                button.classList.remove("is-playing");
            }, 900);
        });

        button.addEventListener("pointerup", function () {
            button.blur();
        });
    }

    initCursor();
    initDotMark();
    initSprig();
})();
