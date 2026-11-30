import * as THREE from "three";

/* AWARDS - Three.js Paper Effect */
(() => {
    const stage = document.querySelector("#awards .award-stage");
    const paper = document.querySelector("#awards .award-paper");
    const image = paper?.querySelector("img");

    if (!stage || !paper || !image) return;

    const media = window.matchMedia("(min-width: 769px)");

    let cleanup = null;

    function initPaper() {
        if (cleanup || !media.matches) return;
        if (!image.complete || !image.naturalWidth) return;

        /* 펄럭임 설정 */
        const settings = {
            speed: 2.2,
            amplitude: 0.65,
            frequency: 6.0,
            ripple: 0.08,
            twist: 0.15,
            sway: 0.04,

            scrollSensitivity: 1.5,
            maxVelocity: 3.0,
            damping: 0.035,
            idleMotion: 0.12,

            /* Canvas 확장 비율 */
            canvasScaleX: 2.0,
            canvasScaleY: 1.3,
        };

        /* Scene */
        const scene = new THREE.Scene();

        const ratio = image.naturalWidth / image.naturalHeight;

        const planeWidth = 2;
        const planeHeight = planeWidth / ratio;

        /* Camera */
        const camera = new THREE.PerspectiveCamera(35, ratio, 0.1, 200);

        const fov = THREE.MathUtils.degToRad(camera.fov);

        const distance = planeHeight / (2 * Math.tan(fov / 2));

        camera.position.set(0, 0, distance);
        camera.lookAt(0, 0, 0);

        /* Renderer */
        let renderer;

        try {
            renderer = new THREE.WebGLRenderer({
                alpha: true,
                antialias: true,
            });
        } catch (error) {
            console.warn("Three.js 초기화 실패", error);
            return;
        }

        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

        renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;

        paper.appendChild(renderer.domElement);

        /* Texture */
        const texture = new THREE.Texture(image);

        texture.colorSpace = THREE.SRGBColorSpace;

        texture.anisotropy = renderer.capabilities.getMaxAnisotropy();

        texture.needsUpdate = true;

        /* Geometry */
        const geometry = new THREE.PlaneGeometry(planeWidth, planeHeight, 48, 120);

        const position = geometry.attributes.position;

        position.setUsage(THREE.DynamicDrawUsage);

        const original = new Float32Array(position.array);

        /* Material */
        const material = new THREE.MeshPhongMaterial({
            map: texture,
            side: THREE.DoubleSide,
            transparent: true,
            shininess: 4,
            specular: 0x111111,
        });

        const mesh = new THREE.Mesh(geometry, material);

        mesh.frustumCulled = false;

        scene.add(mesh);

        /* Lighting */
        const ambientLight = new THREE.AmbientLight(0xffffff, 1.4);

        scene.add(ambientLight);

        const directionalLight = new THREE.DirectionalLight(0xffffff, 1.6);

        directionalLight.position.set(-3, 4, 5);

        scene.add(directionalLight);

        /* Animation State */
        let frame = null;
        let visible = false;
        let started = false;

        let lastScroll = window.scrollY;
        let lastTime = 0;

        let velocity = 0;
        let wavePower = 0;
        let phase = 0;

        /* Canvas 영역 확장 및 반응형 대응 */
        function resize() {
            const width = paper.clientWidth;
            const height = paper.clientHeight;

            if (!width || !height) return;

            const renderWidth = Math.round(width * settings.canvasScaleX);

            const renderHeight = Math.round(height * settings.canvasScaleY);

            /* 기존 이미지 크기 유지 */
            camera.setViewOffset(
                width,
                height,
                -(renderWidth - width) / 2,
                -(renderHeight - height) / 2,
                renderWidth,
                renderHeight,
            );

            camera.updateProjectionMatrix();

            renderer.setSize(renderWidth, renderHeight, false);

            /* 확장된 Canvas 위치 */
            const canvas = renderer.domElement;

            canvas.style.width = `${renderWidth}px`;
            canvas.style.height = `${renderHeight}px`;

            canvas.style.left = `${-(renderWidth - width) / 2}px`;

            canvas.style.top = `${-(renderHeight - height) / 2}px`;

            renderer.render(scene, camera);
        }

        /* GSAP 종이 펼침 상태 확인 */
        function getRevealProgress() {
            const clip = getComputedStyle(paper).clipPath;

            if (clip === "none") return 1;

            const match = clip.match(/inset\(([^)]+)\)/);

            if (!match) return 1;

            const values = match[1].trim().split(/\s+/);

            let bottom;

            if (values.length >= 3) {
                bottom = values[2];
            } else {
                bottom = values[0];
            }

            const value = parseFloat(bottom);

            if (!Number.isFinite(value)) return 0;

            const percentage = bottom.endsWith("%") ? value : (value / paper.clientHeight) * 100;

            return THREE.MathUtils.clamp(1 - percentage / 100, 0, 1);
        }

        /* 종이 펄럭임 Animation */
        function render(time) {
            frame = null;

            if (!visible || !media.matches) return;

            const delta = lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 1 / 60;

            lastTime = time;

            /* 스크롤 속도 계산 */
            const currentScroll = window.scrollY;

            const scrollDelta = currentScroll - lastScroll;

            lastScroll = currentScroll;

            const scrollSpeed = Math.abs(scrollDelta) / delta / 1000;

            /* 종이 펼침 진행률 */
            const revealProgress = getRevealProgress();

            const isRevealing = revealProgress > 0.001;

            /* 펼쳐지기 시작하면 펄럭임 활성화 */
            if (isRevealing) {
                started = true;
            } else {
                started = false;
            }

            /* 스크롤에 따른 강도 */
            const targetVelocity = started
                ? Math.min(scrollSpeed * settings.scrollSensitivity, settings.maxVelocity)
                : 0;

            /* 자연스러운 관성 */
            const damping = 1 - Math.pow(1 - settings.damping, delta * 60);

            velocity = THREE.MathUtils.lerp(velocity, targetVelocity, damping);

            const targetPower = started ? settings.idleMotion + velocity : 0;

            wavePower = THREE.MathUtils.lerp(wavePower, targetPower, damping);

            /* 물결 흐름 */
            phase += delta * settings.speed * (1 + velocity * 0.5);

            /* 종이 표면 변형 */
            for (let i = 0; i < position.count; i++) {
                const x = original[i * 3];
                const y = original[i * 3 + 1];

                /* 상단 0 / 하단 1 */
                const weight = (planeHeight / 2 - y) / planeHeight;

                /* 하단으로 갈수록 강한 굴곡 */
                const strength = Math.pow(weight, 0.85);

                /* 메인 물결 */
                const mainWave = Math.sin(weight * settings.frequency - phase) * settings.amplitude;

                /* 불규칙한 잔물결 */
                const secondaryWave =
                    Math.sin(weight * 11.0 + x * 1.8 - phase * 1.3) * settings.ripple;

                /* 좌우 비틀림 */
                const twist = Math.sin(weight * 4.5 - phase * 0.7) * x * settings.twist;

                /* 좌우 흔들림 */
                const sway = Math.sin(weight * 3.0 - phase * 0.8) * settings.sway;

                /* 깊이 변화 */
                const z = (mainWave + secondaryWave + twist) * strength * wavePower;

                /* 상하 굴곡 */
                const verticalBend = Math.sin(weight * 5.0 - phase) * 0.06 * strength * wavePower;

                /* 과도한 원근 왜곡 방지 */
                const safeZ = THREE.MathUtils.clamp(z, -distance * 0.3, distance * 0.3);

                position.setXYZ(i, x + sway * strength * wavePower, y + verticalBend, safeZ);
            }

            position.needsUpdate = true;

            geometry.computeVertexNormals();

            renderer.render(scene, camera);

            frame = requestAnimationFrame(render);
        }

        /* 화면 진입 감지 */
        const observer = new IntersectionObserver(
            (entries) => {
                visible = entries[0].isIntersecting;

                if (visible && frame === null) {
                    lastScroll = window.scrollY;
                    lastTime = 0;

                    frame = requestAnimationFrame(render);
                } else if (!visible && frame !== null) {
                    cancelAnimationFrame(frame);

                    frame = null;
                    lastTime = 0;
                    velocity = 0;
                    wavePower = 0;
                }
            },
            {
                threshold: 0,
            },
        );

        /* 반응형 크기 감지 */
        const resizeObserver = new ResizeObserver(resize);

        resizeObserver.observe(paper);

        resize();

        renderer.render(scene, camera);

        paper.classList.add("is-three-ready");

        observer.observe(stage);

        /* 모바일 전환 시 제거 */
        cleanup = () => {
            visible = false;

            if (frame !== null) {
                cancelAnimationFrame(frame);
                frame = null;
            }

            observer.disconnect();
            resizeObserver.disconnect();

            geometry.dispose();
            material.dispose();
            texture.dispose();

            renderer.dispose();

            renderer.domElement.remove();

            paper.classList.remove("is-three-ready");

            cleanup = null;
        };
    }

    /* 769px 이상에서만 활성화 */
    function update() {
        if (media.matches) {
            initPaper();
        } else if (cleanup) {
            cleanup();
        }
    }

    media.addEventListener("change", update);

    /* 이미지 로딩 완료 후 실행 */
    if (image.complete) {
        update();
    } else {
        image.addEventListener("load", update, {
            once: true,
        });
    }
})();
