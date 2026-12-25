/* ============================================================================
   SMART ECO-FRIENDLY CLASSROOM — THREE.JS 3D VISUALIZATION
   Procedural textures (zero external asset paths, 100% Vercel-compatible).
   Features: Interactive Orbit Camera, 12 Desks, Animated Door, Walking Students,
   4 Emissive LED Tube Lights, 2 Spinning Ceiling Fans, Dynamic Sunlight & Sky,
   and Wall-Mounted PIR Motion Sensor.
   ============================================================================ */

(function (global) {
  'use strict';

  const SHIRT_COLORS = [
    0x10b981, 0x0ea5e9, 0x6366f1, 0xf59e0b, 0xec4899, 0x14b8a6,
    0x8b5cf6, 0x3b82f6, 0xef4444, 0x84cc16, 0x06b6d4, 0xd97706
  ];
  const SKIN_TONES = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
  const HAIR_COLORS = [0x1e293b, 0x3b2f2f, 0x111827, 0x4a3728];

  class Classroom3D {
    constructor(containerEl, simulation) {
      this.container = containerEl;
      this.sim = simulation;

      // Scene objects
      this.scene = null;
      this.camera = null;
      this.renderer = null;
      this.animFrameId = null;
      this.clock = new THREE.Clock();

      // Dynamic refs
      this.fans = [];
      this.fanSpeed = 0;
      this.lightTubes = [];
      this.roomPointLights = [];
      this.ambientLight = null;
      this.sunDirLight = null;
      this.windowSkies = [];
      this.sunBeams = [];
      this.doorPivot = null;
      this.doorAngle = 0;
      this.pirLedMesh = null;
      this.pirLedLight = null;

      // Seats & Students
      this.seats = [];
      this.activeStudents = []; // { mesh, seatIndex, state, waypoints, legL, legR, sittingOffset }

      // Custom Orbit Camera State
      this.camTarget = new THREE.Vector3(0, 1.3, 0.2);
      this.camSpherical = { radius: 13.8, theta: 0.62, phi: 1.05 };
      this.targetSpherical = { radius: 13.8, theta: 0.62, phi: 1.05 };
      this.isDragging = false;
      this.prevPointer = { x: 0, y: 0 };

      this.init();
      this.bindSimulation();
      this.animate();
    }

    init() {
      const width = this.container.clientWidth || 720;
      const height = this.container.clientHeight || 480;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0xeef8f3);

      this.camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
      this.updateCameraTransform(true);

      this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      this.renderer.setSize(width, height);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.container.appendChild(this.renderer.domElement);

      this.setupLighting();
      this.buildRoomShell();
      this.buildBlackboardAndTeacherArea();
      this.buildWindowsAndSunbeams();
      this.buildDoorAndPIR();
      this.buildDesksAndChairs();
      this.buildCeilingLightsAndFans();
      this.setupPointerControls();
      this.setupResizeObserver();
    }

    // ---- Procedural Canvas Textures ----
    createFloorTexture() {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#e7dfcf';
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = '#d4cab6';
      ctx.lineWidth = 2;
      const step = 64;
      for (let i = 0; i <= 512; i += step) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 512);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(512, i);
        ctx.stroke();
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(3, 3);
      return tex;
    }

    createBoardTexture() {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 360;
      const ctx = canvas.getContext('2d');

      // Deep green chalkboard
      ctx.fillStyle = '#144530';
      ctx.fillRect(0, 0, 1024, 360);

      // Subtle chalk dust gradient
      const grad = ctx.createRadialGradient(512, 180, 40, 512, 180, 500);
      grad.addColorStop(0, 'rgba(255,255,255,0.06)');
      grad.addColorStop(1, 'rgba(0,0,0,0.12)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1024, 360);

      ctx.fillStyle = '#ecfdf5';
      ctx.font = 'bold 42px Inter, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SMART ECO-FRIENDLY CLASSROOM', 512, 85);

      ctx.fillStyle = '#a7f3d0';
      ctx.font = '26px Inter, Arial, sans-serif';
      ctx.fillText('EVS Project: Automatic Energy Saving IoT System', 512, 132);

      // Diagram boxes
      ctx.strokeStyle = '#6ee7b7';
      ctx.lineWidth = 3;
      const boxes = [
        { x: 110, y: 185, w: 210, h: 85, title: 'PIR + LDR + DHT11', sub: 'Smart Sensors' },
        { x: 405, y: 185, w: 215, h: 85, title: 'IoT Controller', sub: 'Auto Decision Logic' },
        { x: 705, y: 185, w: 210, h: 85, title: 'Lights & Fans', sub: 'Zero Wastage' }
      ];
      boxes.forEach((b) => {
        ctx.strokeRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 21px Inter, Arial, sans-serif';
        ctx.fillText(b.title, b.x + b.w / 2, b.y + 38);
        ctx.fillStyle = '#a7f3d0';
        ctx.font = '18px Inter, Arial, sans-serif';
        ctx.fillText(b.sub, b.x + b.w / 2, b.y + 66);
      });

      // Arrows
      ctx.fillStyle = '#6ee7b7';
      ctx.font = 'bold 34px Arial';
      ctx.fillText('→', 362, 238);
      ctx.fillText('→', 662, 238);

      ctx.fillStyle = '#d1fae5';
      ctx.font = 'italic 20px Inter, Arial, sans-serif';
      ctx.fillText('"Save Energy Today, Sustain Tomorrow"', 512, 322);

      return new THREE.CanvasTexture(canvas);
    }

    setupLighting() {
      this.ambientLight = new THREE.AmbientLight(0xffffff, 0.45);
      this.scene.add(this.ambientLight);

      this.sunDirLight = new THREE.DirectionalLight(0xfff7dc, 0.55);
      this.sunDirLight.position.set(-10, 8, 2);
      this.sunDirLight.castShadow = true;
      this.sunDirLight.shadow.mapSize.width = 1024;
      this.sunDirLight.shadow.mapSize.height = 1024;
      this.sunDirLight.shadow.camera.near = 1;
      this.sunDirLight.shadow.camera.far = 30;
      this.sunDirLight.shadow.camera.left = -8;
      this.sunDirLight.shadow.camera.right = 8;
      this.sunDirLight.shadow.camera.top = 8;
      this.sunDirLight.shadow.camera.bottom = -8;
      this.scene.add(this.sunDirLight);

      // Subtle fill light from front-right for clarity
      const fill = new THREE.DirectionalLight(0xd1fae5, 0.25);
      fill.position.set(8, 6, 8);
      this.scene.add(fill);
    }

    buildRoomShell() {
      // Base platform
      const baseGeo = new THREE.BoxGeometry(11.6, 0.25, 10.6);
      const baseMat = new THREE.MeshStandardMaterial({ color: 0xd1e7dd, roughness: 0.8 });
      const base = new THREE.Mesh(baseGeo, baseMat);
      base.position.set(0, -0.13, 0);
      base.receiveShadow = true;
      this.scene.add(base);

      // Classroom Floor
      const floorGeo = new THREE.PlaneGeometry(11, 10);
      const floorMat = new THREE.MeshStandardMaterial({
        map: this.createFloorTexture(),
        roughness: 0.78
      });
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      this.scene.add(floor);

      const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4faf7, roughness: 0.85 });
      const accentTrimMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.6 });

      // Front Wall (Z = -5)
      const frontWall = new THREE.Mesh(new THREE.BoxGeometry(11.2, 4.2, 0.2), wallMat);
      frontWall.position.set(0, 2.1, -5.05);
      frontWall.receiveShadow = true;
      this.scene.add(frontWall);

      // Green baseboard trim on front wall
      const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(11, 0.16, 0.24), accentTrimMat);
      frontTrim.position.set(0, 0.08, -5.02);
      this.scene.add(frontTrim);

      // Left Wall (X = -5.5) with cutouts built from segments around 2 windows
      // Bottom dado (y: 0 -> 1.1)
      const leftBottom = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.1, 10.2), wallMat);
      leftBottom.position.set(-5.55, 0.55, 0);
      leftBottom.receiveShadow = true;
      this.scene.add(leftBottom);

      // Top lintel (y: 3.3 -> 4.2)
      const leftTop = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.9, 10.2), wallMat);
      leftTop.position.set(-5.55, 3.75, 0);
      this.scene.add(leftTop);

      // Vertical pillars between windows: Z ranges [-5,-3.3], [-0.3,0.9], [3.9,5.1]
      const pillars = [
        { z: -4.15, len: 1.7 },
        { z: 0.3, len: 1.2 },
        { z: 4.5, len: 1.2 }
      ];
      pillars.forEach((p) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.2, p.len), wallMat);
        pillar.position.set(-5.55, 2.2, p.z);
        pillar.receiveShadow = true;
        this.scene.add(pillar);
      });

      // Right Wall front section (holds door & PIR sensor)
      // Segment from Z = -5.0 to Z = -4.2
      const rightFrontPillar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.2, 0.9), wallMat);
      rightFrontPillar.position.set(5.55, 2.1, -4.6);
      this.scene.add(rightFrontPillar);

      // Lintel above door (Z = -4.15 to -2.65, Y = 2.6 to 4.2)
      const doorLintel = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.6, 1.5), wallMat);
      doorLintel.position.set(5.55, 3.4, -3.4);
      this.scene.add(doorLintel);

      // Wall section after door for PIR sensor (Z = -2.65 to -1.5)
      const pirWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.2, 1.2), wallMat);
      pirWall.position.set(5.55, 2.1, -2.05);
      this.scene.add(pirWall);

      // Low cutaway right & back walls for unobstructed 3D viewing
      const rightCutaway = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.55, 6.5), wallMat);
      rightCutaway.position.set(5.55, 0.275, 1.8);
      this.scene.add(rightCutaway);

      const backCutaway = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.55, 0.2), wallMat);
      backCutaway.position.set(0, 0.275, 5.05);
      this.scene.add(backCutaway);
    }

    buildBlackboardAndTeacherArea() {
      // Chalkboard frame
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 });
      const frame = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.95, 0.1), frameMat);
      frame.position.set(0, 2.15, -4.92);
      this.scene.add(frame);

      // Chalkboard surface
      const boardMat = new THREE.MeshStandardMaterial({
        map: this.createBoardTexture(),
        roughness: 0.85
      });
      const board = new THREE.Mesh(new THREE.PlaneGeometry(5.25, 1.72), boardMat);
      board.position.set(0, 2.15, -4.86);
      this.scene.add(board);

      // Chalk tray
      const tray = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.08, 0.18), frameMat);
      tray.position.set(0, 1.15, -4.84);
      this.scene.add(tray);

      // Teacher Desk
      const woodMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.6 });
      const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 });
      const tDeskTop = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.85), woodMat);
      tDeskTop.position.set(-2.6, 0.82, -3.55);
      tDeskTop.castShadow = true;
      tDeskTop.receiveShadow = true;
      this.scene.add(tDeskTop);

      const tDeskBody = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.78, 0.72), darkWoodMat);
      tDeskBody.position.set(-2.6, 0.39, -3.55);
      tDeskBody.castShadow = true;
      this.scene.add(tDeskBody);

      // Mini Laptop on Teacher Desk
      const laptopMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.4, roughness: 0.4 });
      const laptopBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.28), laptopMat);
      laptopBase.position.set(-2.4, 0.875, -3.55);
      this.scene.add(laptopBase);

      const laptopScreen = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.28, 0.02),
        new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x064e3b, emissiveIntensity: 0.6 })
      );
      laptopScreen.position.set(-2.4, 1.01, -3.69);
      laptopScreen.rotation.x = 0.2;
      this.scene.add(laptopScreen);

      // Potted Eco Plant near front-left corner
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.18, 0.38, 12),
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 })
      );
      pot.position.set(-4.7, 0.19, -4.3);
      pot.castShadow = true;
      this.scene.add(pot);

      const foliageMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.75 });
      const leaf1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32), foliageMat);
      leaf1.position.set(-4.7, 0.56, -4.3);
      leaf1.castShadow = true;
      this.scene.add(leaf1);
      const leaf2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22), foliageMat);
      leaf2.position.set(-4.52, 0.75, -4.25);
      this.scene.add(leaf2);
    }

    buildWindowsAndSunbeams() {
      const windowZCenters = [-1.8, 2.4];
      const frameMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.32,
        roughness: 0.1,
        metalness: 0.1
      });

      windowZCenters.forEach((zc) => {
        // Window glass
        const glass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.15, 2.95), glassMat);
        glass.position.set(-5.55, 2.2, zc);
        this.scene.add(glass);

        // Mullions (frame bars)
        const midV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 0.08), frameMat);
        midV.position.set(-5.55, 2.2, zc);
        this.scene.add(midV);
        const midH = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 3.0), frameMat);
        midH.position.set(-5.55, 2.2, zc);
        this.scene.add(midH);

        // Outdoor Sky Backdrop behind window
        const skyMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, side: THREE.DoubleSide });
        const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.2), skyMat);
        skyPlane.rotation.y = Math.PI / 2;
        skyPlane.position.set(-5.72, 2.2, zc);
        this.scene.add(skyPlane);
        this.windowSkies.push(skyMat);

        // Slanted volumetric sunbeam mesh
        const beamMat = new THREE.MeshBasicMaterial({
          color: 0xfef08a,
          transparent: true,
          opacity: 0.08,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const beam = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.6), beamMat);
        beam.position.set(-3.8, 1.35, zc);
        beam.rotation.z = -0.58;
        beam.rotation.y = Math.PI / 2;
        this.scene.add(beam);
        this.sunBeams.push(beamMat);
      });
    }

    buildDoorAndPIR() {
      // Door pivot at hinge (X = 5.5, Z = -4.15)
      this.doorPivot = new THREE.Group();
      this.doorPivot.position.set(5.5, 0, -4.15);

      const doorMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.6 });
      const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.55, 1.4), doorMat);
      doorMesh.position.set(0, 1.275, 0.7);
      doorMesh.castShadow = true;
      this.doorPivot.add(doorMesh);

      // Door handle
      const handleMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.7, roughness: 0.25 });
      const handle = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), handleMat);
      handle.position.set(-0.08, 1.15, 1.25);
      this.doorPivot.add(handle);

      this.scene.add(this.doorPivot);

      // Wall-Mounted PIR Motion Sensor above/beside doorway
      const pirBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.24, 0.24),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 })
      );
      pirBody.position.set(5.42, 2.75, -2.15);
      this.scene.add(pirBody);

      const pirDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2 })
      );
      pirDome.position.set(5.35, 2.75, -2.15);
      this.scene.add(pirDome);

      // PIR Status LED
      const ledMat = new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 0.3
      });
      this.pirLedMesh = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), ledMat);
      this.pirLedMesh.position.set(5.35, 2.86, -2.15);
      this.scene.add(this.pirLedMesh);

      this.pirLedLight = new THREE.PointLight(0x10b981, 0, 2.5);
      this.pirLedLight.position.set(5.2, 2.86, -2.15);
      this.scene.add(this.pirLedLight);
    }

    buildDesksAndChairs() {
      const colX = [-3.3, -1.1, 1.1, 3.3];
      const rowZ = [-1.1, 1.1, 3.3];

      const deskTopMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55 });
      const legMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5, roughness: 0.5 });
      const chairMat = new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.6 });

      let seatIndex = 0;
      rowZ.forEach((z) => {
        colX.forEach((x) => {
          const group = new THREE.Group();
          group.position.set(x, 0, z);

          // Desk tabletop
          const top = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.06, 0.65), deskTopMat);
          top.position.set(0, 0.76, 0);
          top.castShadow = true;
          top.receiveShadow = true;
          group.add(top);

          // 4 Desk legs
          const legOffsets = [
            [-0.6, -0.26], [0.6, -0.26],
            [-0.6, 0.26], [0.6, 0.26]
          ];
          legOffsets.forEach(([lx, lz]) => {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.75, 8), legMat);
            leg.position.set(lx, 0.375, lz);
            group.add(leg);
          });

          // Chair behind desk (Z + 0.52)
          const seat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.05, 0.48), chairMat);
          seat.position.set(0, 0.45, 0.52);
          seat.castShadow = true;
          group.add(seat);

          const back = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.48, 0.05), chairMat);
          back.position.set(0, 0.68, 0.74);
          back.castShadow = true;
          group.add(back);

          const cLegs = [[-0.22, 0.32], [0.22, 0.32], [-0.22, 0.72], [0.22, 0.72]];
          cLegs.forEach(([cx, cz]) => {
            const cl = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.44, 6), legMat);
            cl.position.set(cx, 0.22, cz);
            group.add(cl);
          });

          this.scene.add(group);
          this.seats.push({
            index: seatIndex++,
            x,
            z,
            seatZ: z + 0.5,
            occupied: false
          });
        });
      });
    }

    buildCeilingLightsAndFans() {
      // Minimalist open ceiling beams so top view stays unobstructed
      const beamMat = new THREE.MeshStandardMaterial({ color: 0xe2efe8, roughness: 0.7 });
      [-1.5, 2.0].forEach((bz) => {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(11.1, 0.14, 0.2), beamMat);
        beam.position.set(0, 4.12, bz);
        this.scene.add(beam);
      });

      // 4 Ceiling LED Tube Lights
      const lightPositions = [
        [-2.6, 3.98, -1.5],
        [2.6, 3.98, -1.5],
        [-2.6, 3.98, 2.0],
        [2.6, 3.98, 2.0]
      ];
      const housingMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.4, roughness: 0.4 });

      lightPositions.forEach(([lx, ly, lz]) => {
        const housing = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.07, 0.22), housingMat);
        housing.position.set(lx, ly + 0.04, lz);
        this.scene.add(housing);

        const tubeMat = new THREE.MeshStandardMaterial({
          color: 0xe2e8f0,
          emissive: 0xfffbeb,
          emissiveIntensity: 0
        });
        const tube = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.06, 0.14), tubeMat);
        tube.position.set(lx, ly - 0.01, lz);
        this.scene.add(tube);
        this.lightTubes.push(tubeMat);
      });

      // 2 Room PointLights representing ceiling illumination
      [-1.5, 2.0].forEach((lz) => {
        const pt = new THREE.PointLight(0xfffbeb, 0, 14, 1.3);
        pt.position.set(0, 3.6, lz);
        this.scene.add(pt);
        this.roomPointLights.push(pt);
      });

      // 2 Ceiling Fans
      const fanPositions = [
        [0, 3.72, -1.5],
        [0, 3.72, 2.0]
      ];
      const fanBodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.3, roughness: 0.35 });
      const bladeMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.45 });

      fanPositions.forEach(([fx, fy, fz]) => {
        // Downrod
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 8), fanBodyMat);
        rod.position.set(fx, fy + 0.21, fz);
        this.scene.add(rod);

        // Rotating rotor group
        const rotor = new THREE.Group();
        rotor.position.set(fx, fy, fz);

        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 16), fanBodyMat);
        rotor.add(hub);

        for (let b = 0; b < 3; b++) {
          const bladePivot = new THREE.Group();
          bladePivot.rotation.y = (b * Math.PI * 2) / 3;
          const blade = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.025, 0.18), bladeMat);
          blade.position.set(0.68, 0, 0);
          blade.rotation.x = 0.12; // aerodynamic pitch
          blade.castShadow = true;
          bladePivot.add(blade);
          rotor.add(bladePivot);
        }

        this.scene.add(rotor);
        this.fans.push(rotor);
      });
    }

    // ---- 3D Student Avatar Factory ----
    createStudentMesh(colorIdx) {
      const group = new THREE.Group();
      const shirtColor = SHIRT_COLORS[colorIdx % SHIRT_COLORS.length];
      const skinColor = SKIN_TONES[colorIdx % SKIN_TONES.length];
      const hairColor = HAIR_COLORS[colorIdx % HAIR_COLORS.length];

      const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.65 });
      const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
      const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.6 });
      const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.8 });

      // Legs
      const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.65, 8), pantsMat);
      legL.position.set(-0.1, 0.325, 0);
      legL.castShadow = true;
      group.add(legL);

      const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.65, 8), pantsMat);
      legR.position.set(0.1, 0.325, 0);
      legR.castShadow = true;
      group.add(legR);

      // Torso
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.52, 0.22), shirtMat);
      torso.position.set(0, 0.9, 0);
      torso.castShadow = true;
      group.add(torso);

      // Backpack
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.36, 0.14),
        new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.7 })
      );
      pack.position.set(0, 0.92, -0.17);
      group.add(pack);

      // Head
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), skinMat);
      head.position.set(0, 1.34, 0);
      head.castShadow = true;
      group.add(head);

      // Hair
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.168, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
      hair.position.set(0, 1.36, 0);
      group.add(hair);

      return { group, legL, legR };
    }

    spawnStudent() {
      const freeSeat = this.seats.find((s) => !s.occupied);
      if (!freeSeat) return;
      freeSeat.occupied = true;

      const { group, legL, legR } = this.createStudentMesh(freeSeat.index);
      group.position.set(6.5, 0, -3.4);
      this.scene.add(group);

      // Waypoints: Doorway -> Right Aisle -> Row Aisle -> Seat
      const waypoints = [
        new THREE.Vector3(4.5, 0, -3.4),
        new THREE.Vector3(4.5, 0, freeSeat.seatZ),
        new THREE.Vector3(freeSeat.x, 0, freeSeat.seatZ)
      ];

      this.activeStudents.push({
        mesh: group,
        legL,
        legR,
        seat: freeSeat,
        state: 'entering',
        waypoints,
        walkPhase: Math.random() * Math.PI * 2
      });
    }

    despawnStudent() {
      // Prefer a student who is already seated or entering (not already exiting)
      const candidates = this.activeStudents.filter((s) => s.state !== 'exiting');
      if (candidates.length === 0) return;
      const st = candidates[candidates.length - 1];
      st.state = 'exiting';
      st.seat.occupied = false;
      st.mesh.position.y = 0; // stand up

      st.waypoints = [
        new THREE.Vector3(4.5, 0, st.seat.seatZ),
        new THREE.Vector3(4.5, 0, -3.4),
        new THREE.Vector3(6.8, 0, -3.4)
      ];
    }

    clearAllStudentsImmediate() {
      for (const st of this.activeStudents) {
        this.scene.remove(st.mesh);
      }
      this.activeStudents = [];
      this.seats.forEach((s) => (s.occupied = false));
    }

    // ---- Sync with Simulation Engine ----
    bindSimulation() {
      this.sim.subscribe((eventType, state, payload) => {
        if (eventType === 'reset') {
          this.clearAllStudentsImmediate();
        } else if (eventType === 'student_enter') {
          const count = (payload && payload.count) || 1;
          for (let i = 0; i < count; i++) {
            setTimeout(() => this.spawnStudent(), i * 260);
          }
        } else if (eventType === 'student_exit') {
          const count = (payload && payload.count) || 1;
          for (let i = 0; i < count; i++) {
            setTimeout(() => this.despawnStudent(), i * 180);
          }
        }
      });
    }

    // ---- Camera Presets & Orbit Interaction ----
    setCameraPreset(preset) {
      if (preset === 'overview') {
        this.targetSpherical = { radius: 13.8, theta: 0.62, phi: 1.05 };
      } else if (preset === 'front') {
        this.targetSpherical = { radius: 11.5, theta: 0.0, phi: 1.25 };
      } else if (preset === 'window') {
        this.targetSpherical = { radius: 12.2, theta: 1.15, phi: 1.12 };
      } else if (preset === 'top') {
        this.targetSpherical = { radius: 14.5, theta: 0.18, phi: 0.42 };
      }
    }

    updateCameraTransform(immediate = false) {
      const lerpFactor = immediate ? 1 : 0.1;
      this.camSpherical.radius += (this.targetSpherical.radius - this.camSpherical.radius) * lerpFactor;
      this.camSpherical.theta += (this.targetSpherical.theta - this.camSpherical.theta) * lerpFactor;
      this.camSpherical.phi += (this.targetSpherical.phi - this.camSpherical.phi) * lerpFactor;

      const { radius, theta, phi } = this.camSpherical;
      this.camera.position.x = this.camTarget.x + radius * Math.sin(phi) * Math.sin(theta);
      this.camera.position.y = this.camTarget.y + radius * Math.cos(phi);
      this.camera.position.z = this.camTarget.z + radius * Math.sin(phi) * Math.cos(theta);
      this.camera.lookAt(this.camTarget);
    }

    setupPointerControls() {
      const dom = this.renderer.domElement;

      const onDown = (clientX, clientY) => {
        this.isDragging = true;
        this.prevPointer = { x: clientX, y: clientY };
      };
      const onMove = (clientX, clientY) => {
        if (!this.isDragging) return;
        const dx = clientX - this.prevPointer.x;
        const dy = clientY - this.prevPointer.y;
        this.prevPointer = { x: clientX, y: clientY };

        this.targetSpherical.theta -= dx * 0.007;
        this.targetSpherical.phi = Math.max(0.32, Math.min(1.42, this.targetSpherical.phi - dy * 0.006));
      };
      const onUp = () => {
        this.isDragging = false;
      };

      dom.addEventListener('mousedown', (e) => onDown(e.clientX, e.clientY));
      window.addEventListener('mousemove', (e) => onMove(e.clientX, e.clientY));
      window.addEventListener('mouseup', onUp);

      dom.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) onDown(e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: true });
      dom.addEventListener('touchmove', (e) => {
        if (e.touches.length === 1) onMove(e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: true });
      dom.addEventListener('touchend', onUp);

      dom.addEventListener('wheel', (e) => {
        e.preventDefault();
        this.targetSpherical.radius = Math.max(7.5, Math.min(20, this.targetSpherical.radius + e.deltaY * 0.008));
      }, { passive: false });
    }

    setupResizeObserver() {
      const onResize = () => {
        const w = this.container.clientWidth;
        const h = this.container.clientHeight;
        if (w > 0 && h > 0) {
          this.camera.aspect = w / h;
          this.camera.updateProjectionMatrix();
          this.renderer.setSize(w, h);
        }
      };
      if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(onResize).observe(this.container);
      } else {
        window.addEventListener('resize', onResize);
      }
    }

    // ---- Main Animation Loop ----
    animate() {
      this.animFrameId = requestAnimationFrame(() => this.animate());
      const dt = Math.min(this.clock.getDelta(), 0.05);
      const state = this.sim.state;

      this.updateCameraTransform(false);

      // 1. Dynamic Sunlight & Sky
      const sunNorm = state.sunlightLux / 1000; // 0 to 1
      this.sunDirLight.intensity = 0.15 + sunNorm * 1.15;
      this.ambientLight.intensity = 0.25 + sunNorm * 0.35 + (state.lightsOn ? 0.22 : 0);

      const skyColor = new THREE.Color().lerpColors(
        new THREE.Color(0x1e293b), // dark evening/cloudy
        new THREE.Color(0x7dd3fc), // bright sunny sky
        sunNorm
      );
      this.windowSkies.forEach((mat) => mat.color.copy(skyColor));

      const beamOpacity = Math.max(0, (sunNorm - 0.25) * 0.28);
      this.sunBeams.forEach((mat) => {
        mat.opacity = beamOpacity;
      });

      // 2. Ceiling LED Lights
      const targetLightIntensity = state.lightsOn ? 0.95 : 0;
      const targetEmissive = state.lightsOn ? 1.2 : 0.0;
      this.roomPointLights.forEach((pt) => {
        pt.intensity += (targetLightIntensity - pt.intensity) * 0.12;
      });
      this.lightTubes.forEach((mat) => {
        mat.emissiveIntensity += (targetEmissive - mat.emissiveIntensity) * 0.12;
      });

      // 3. Ceiling Fans Smooth Spin
      const targetFanSpeed = state.fansOn ? 11.5 : 0;
      this.fanSpeed += (targetFanSpeed - this.fanSpeed) * 0.045;
      this.fans.forEach((rotor) => {
        rotor.rotation.y += this.fanSpeed * dt;
      });

      // 4. PIR Sensor LED Pulse
      if (state.pirMotionDetected) {
        const pulse = 1.0 + Math.sin(performance.now() * 0.015) * 0.5;
        this.pirLedMesh.material.emissiveIntensity = pulse;
        this.pirLedLight.intensity = 1.2;
      } else {
        this.pirLedMesh.material.emissiveIntensity = 0.15;
        this.pirLedLight.intensity = 0;
      }

      // 5. Update Walking / Seated Students & Door Animation
      let anyoneNearDoor = false;
      const walkSpeed = 3.2;

      for (let i = this.activeStudents.length - 1; i >= 0; i--) {
        const st = this.activeStudents[i];
        const pos = st.mesh.position;

        // Check doorway proximity
        if (pos.x > 3.6 && pos.z < -2.2) {
          anyoneNearDoor = true;
        }

        if (st.waypoints.length > 0) {
          const target = st.waypoints[0];
          const dx = target.x - pos.x;
          const dz = target.z - pos.z;
          const dist = Math.hypot(dx, dz);

          if (dist < 0.12) {
            pos.x = target.x;
            pos.z = target.z;
            st.waypoints.shift();

            if (st.waypoints.length === 0) {
              if (st.state === 'entering') {
                st.state = 'seated';
                st.mesh.rotation.y = Math.PI; // face front board
                st.mesh.position.y = -0.22;   // sit on chair
                st.legL.rotation.x = 0;
                st.legR.rotation.x = 0;
              } else if (st.state === 'exiting') {
                this.scene.remove(st.mesh);
                this.activeStudents.splice(i, 1);
                continue;
              }
            }
          } else {
            const step = Math.min(dist, walkSpeed * dt);
            pos.x += (dx / dist) * step;
            pos.z += (dz / dist) * step;
            st.mesh.rotation.y = Math.atan2(dx, dz);

            // Walking animation
            st.walkPhase += dt * 11;
            st.legL.rotation.x = Math.sin(st.walkPhase) * 0.45;
            st.legR.rotation.x = -Math.sin(st.walkPhase) * 0.45;
          }
        }
      }

      // Smoothly swing door open/closed
      const targetDoorAngle = anyoneNearDoor ? -1.3 : 0;
      this.doorAngle += (targetDoorAngle - this.doorAngle) * 0.12;
      if (this.doorPivot) {
        this.doorPivot.rotation.y = this.doorAngle;
      }

      this.renderer.render(this.scene, this.camera);
    }
  }

  global.Classroom3D = Classroom3D;
})(window);
