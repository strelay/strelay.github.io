(function () {
    var root = document.documentElement;
    var ticking = false;

    function update() {
        var max = root.scrollHeight - window.innerHeight;
        var progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
        root.style.setProperty("--scroll-progress", progress.toFixed(4));
        ticking = false;
    }

    function requestUpdate() {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(update);
    }

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);
    window.addEventListener("load", update);

    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(update);
    }

    update();
})();
