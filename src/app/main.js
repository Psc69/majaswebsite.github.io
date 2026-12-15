import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const sunflowerModel = '/models/sunflower/rose%20in%20pot%20minecraft.glb';
const beeModel = '/models/bee/minecraft%20bee.glb';

const isAlphaTrue = true;

function init() {
   const scene = new THREE.Scene();
   const container = document.getElementById('three-container');
   if (!container) {
      console.error('three-container not found');
      return;
   }
   const containerSize = container.getBoundingClientRect();
   const camera = new THREE.PerspectiveCamera(75, containerSize.width / containerSize.height, 0.1, 1000);
   const renderer = new THREE.WebGLRenderer({ 
      alpha: isAlphaTrue, antialias: true 
   });
   renderer.setSize(containerSize.width, containerSize.height);
   renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

   let object;
   let controls = new OrbitControls(camera, renderer.domElement);
   const loader = new GLTFLoader();
   const raycaster = new THREE.Raycaster();
   const pointer = new THREE.Vector2();
   const interactiveObjects = [];
   let selectedObject = null;

   function registerInteractiveObject(objectToRegister) {
      objectToRegister.traverse((child) => {
         if (child.isMesh) {
            interactiveObjects.push(child);
         }
      });
   }

   function handlePointerDown(event) {
      if (event.pointerType === 'mouse' && event.button !== 0) {
         return;
      }

      event.preventDefault();

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const intersects = raycaster.intersectObjects(interactiveObjects, true);

      if (intersects.length > 0) {
         const hitObject = intersects[0].object;
         selectedObject = hitObject;

         const selectionLabel = hitObject.userData?.selectionLabel || hitObject.name || 'unknown';
         if (selectionLabel === 'sunflower') {
            console.log('Sunflower touched');
            bloomAmount = 1;
            if (flowerPollen) {
               flowerPollen.visible = true;
               flowerPollen.material.opacity = 1;
            }

         } else if (selectionLabel === 'bee') {
            openBee();
         } else if (selectionLabel === 'postcard') {
            openPostcard();
         } else {
            console.log('Selected interactive mesh:', selectionLabel);
         }
      } else if (selectedObject) {
         selectedObject = null;
      }
   }

   function renderobj(modelPath, objectLabel = 'interactive-object', onLoaded = null) {
      const objToRender = modelPath || null;

         if (objToRender) {
            loader.load(
               objToRender,
               function(gltf) {
                  object = gltf.scene;
                  object.traverse((child) => {
                     if (child.isMesh) {
                        child.name = objectLabel;
                        child.userData.selectionLabel = objectLabel;
                     }
                  });
                  registerInteractiveObject(object);
                  scene.add(object);
                  if (onLoaded) {
                     onLoaded(object);
                  }
                  return object;
               },
               function(xhr) {
                  console.log((xhr.loaded / xhr.total * 100) + '% loaded');
               },
               function(error) {
                  console.error(error);
               }
            );
         } else {
            const cube = new THREE.Mesh(
               new THREE.BoxGeometry(1,1,1),
               new THREE.MeshStandardMaterial({color: 0x00ff00})
            );
            cube.name = objectLabel;
            cube.userData.selectionLabel = objectLabel;
            scene.add(cube);
            registerInteractiveObject(cube);

            const errorText = document.createElement('div');
            errorText.id = 'errorText';
            errorText.textContent = 'No model found! - selecting test cube...';
            container.appendChild(errorText);

            return cube;
         }
   }

   //objects & settings
   let sunflowerRender = null;
   let beeRender = null;
   let beeTrail = null;
   const beeTrailPositions = [];
   let beeTrailLastSample = 0;
   let flowerPollen = null;
   let bloomAmount = 0;
   let beeOrbitAngle = 0;
   let previousAnimationTime = null;
   let beePulseElapsed = null;
   const beeBaseScale = 2;

   renderobj(sunflowerModel, 'sunflower', (loadedObject) => {
      sunflowerRender = loadedObject;
      let sunflowerScale = 3.5;
      sunflowerRender.scale.set(sunflowerScale, sunflowerScale, sunflowerScale);

      const pollenPositions = [];
      for (let i = 0; i < 36; i += 1) {
         const angle = (i / 36) * Math.PI * 2;
         const radius = 0.35 + (i % 5) * 0.08;
         pollenPositions.push(
            Math.cos(angle) * radius,
            0.6 + (i % 7) * 0.06,
            Math.sin(angle) * radius
         );
      }

      const pollenGeometry = new THREE.BufferGeometry();
      pollenGeometry.setAttribute(
         'position',
         new THREE.Float32BufferAttribute(pollenPositions, 3)
      );
      flowerPollen = new THREE.Points(
         pollenGeometry,
         new THREE.PointsMaterial({
            color: 0xffd86b,
            size: 0.035,
            transparent: true,
            opacity: 0,
            depthWrite: false
         })
      );
      flowerPollen.visible = false;
      scene.add(flowerPollen);
   });

   renderobj(beeModel, 'bee', (loadedObject) => {
      beeRender = loadedObject;
      beeRender.scale.setScalar(beeBaseScale);

      beeTrail = new THREE.Line(
         new THREE.BufferGeometry(),
         new THREE.LineBasicMaterial({
            color: 0xffd86b,
            transparent: true,
            opacity: 0.7,
            depthWrite: false
         })
      );
      scene.add(beeTrail);
   });

   let beeGame = null;

   function createBeeGame() {
      const dialog = document.createElement('dialog');
      dialog.className = 'bee-game-dialog';
      dialog.innerHTML = `
         <section class="bee-game-panel" aria-labelledby="bee-game-title">
            <header class="bee-game-header">
               <h2 id="bee-game-title">Bienen CATCH!</h2>
               <button class="bee-game-close" type="button" aria-label="Close game">×</button>
            </header>
            <p class="bee-game-instructions">Fange so viele Biene wie du kannst!!1!</p>
            <div class="bee-game-stats">
               <span>Punkte: <strong class="bee-game-score">0</strong></span>
               <span>Zeit: <strong class="bee-game-time">15</strong>s</span>
            </div>
            <div class="bee-game-arena">
               <button class="bee-game-target" type="button" aria-label="Catch the bee!" hidden>🐝</button>
            </div>
            <p class="bee-game-message" aria-live="polite">Bereit?</p>
            <button class="bee-game-restart" type="button" hidden>Spiel nochmal?</button>
         </section>
      `;

      const arena = dialog.querySelector('.bee-game-arena');
      const target = dialog.querySelector('.bee-game-target');
      const scoreDisplay = dialog.querySelector('.bee-game-score');
      const timeDisplay = dialog.querySelector('.bee-game-time');
      const message = dialog.querySelector('.bee-game-message');
      const restartButton = dialog.querySelector('.bee-game-restart');
      let score = 0;
      let secondsLeft = 15;
      let timer = null;
      let isPlaying = false;

      function moveTarget() {
         const maxX = Math.max(0, arena.clientWidth - target.offsetWidth);
         const maxY = Math.max(0, arena.clientHeight - target.offsetHeight);
         target.style.left = `${Math.random() * maxX}px`;
         target.style.top = `${Math.random() * maxY}px`;
      }

      function startGame() {
         window.clearInterval(timer);
         score = 0;
         secondsLeft = 15;
         isPlaying = true;
         scoreDisplay.textContent = score;
         timeDisplay.textContent = secondsLeft;
         message.textContent = 'Niemand schafft 35 Punkte frs...';
         restartButton.hidden = true;
         target.hidden = false;
         moveTarget();

         timer = window.setInterval(() => {
            secondsLeft -= 1;
            timeDisplay.textContent = secondsLeft;
            if (secondsLeft === 0) {
               window.clearInterval(timer);
               isPlaying = false;
               target.hidden = true;
               message.innerHTML = `Zeit ist um! Du hast ${score} ${score === 1 ? 'Biene' : 'Bienen'}!<br>${score >= 35 ? 'Du hast es frs geschafft :o' : 'Ich wusste du schaffst es nicht....'}`;
               restartButton.hidden = false;
            }
         }, 1000);
      }

      target.addEventListener('click', () => {
         if (!isPlaying) {
            return;
         }
         score += 1;
         scoreDisplay.textContent = score;
         moveTarget();
      });

      dialog.querySelector('.bee-game-close').addEventListener('click', () => {
         dialog.close();
      });
      dialog.querySelector('.bee-game-restart').addEventListener('click', startGame);
      dialog.addEventListener('click', (event) => {
         if (event.target === dialog) {
            dialog.close();
         }
      });
      dialog.addEventListener('close', () => {
         window.clearInterval(timer);
         isPlaying = false;
      });
      document.body.appendChild(dialog);

      return { dialog, startGame };
   }

   function openBee() {
      if (beePulseElapsed === null) {
         beePulseElapsed = 0;
      }
      if (!beeGame) {
         beeGame = createBeeGame();
      }
      if (!beeGame.dialog.open) {
         beeGame.dialog.showModal();
         beeGame.startGame();
         beeGame.dialog.querySelector('.bee-game-close').focus();
      }
   }

   //add renderer to DOM
   document.getElementById("three-container").appendChild(renderer.domElement);
   renderer.domElement.style.touchAction = 'none';
   renderer.domElement.addEventListener('pointerdown', handlePointerDown);

   //camera settings
   const cameraBaseY = 2;
   camera.position.set(0, cameraBaseY, 5);

   //controls settings
   const target = new THREE.Vector3(0, 0, 0);
   controls.target.copy(target);
   controls.update();

   controls.minDistance = 2;
   controls.maxDistance = 10;

   controls.maxPolarAngle = Math.PI / 2;
   controls.minPolarAngle = 0.5;

   //topLight
   const topLight = new THREE.DirectionalLight(0xFFF0CC, 3);

   topLight.position.set(10, 10, 10); //top-left~
   topLight.castShadow = true;
   scene.add(topLight);

   //bottom Light
   const botLight = new THREE.DirectionalLight(0xffffff, 0.25);
   botLight.position.set(-10,-10,-10);
   botLight.castShadow = false;
   scene.add(botLight);

   //ambientLight
   const ambientLight = new THREE.HemisphereLight(0xffffff, 0x8c7c60, 1.25);
   scene.add(ambientLight);

   function animate(time) {
      requestAnimationFrame(animate);
      const deltaTime = previousAnimationTime === null
         ? 0
         : Math.min(time - previousAnimationTime, 50);
      previousAnimationTime = time;
      //------add stuff here------
      if (beeRender) {
         const flightSpeed = 0.0008;
         beeOrbitAngle += deltaTime * flightSpeed;
         beeRender.position.x = Math.sin(beeOrbitAngle) * 1.55;
         beeRender.position.z = Math.cos(beeOrbitAngle) * 1.15;
         beeRender.position.y = 1.25 + Math.sin(time * 0.0025) * 0.22;
         beeRender.rotation.y = -Math.atan2(
            beeRender.position.z,
            beeRender.position.x
         ) + Math.PI;

         if (beeTrail && time - beeTrailLastSample >= 45) {
            beeTrailPositions.push(beeRender.position.clone());
            beeTrail.geometry.setFromPoints(beeTrailPositions);
            beeTrailLastSample = time;
         }

         if (beePulseElapsed !== null) {
            beePulseElapsed += deltaTime;
            const progress = Math.min(beePulseElapsed / (900/2), 1);
            const scale = beeBaseScale * (1 + Math.sin(progress * Math.PI) * 0.5);
            beeRender.scale.setScalar(scale);
            if (progress === 1) {
               beePulseElapsed = null;
               beeRender.scale.setScalar(beeBaseScale);
            }
         }
      }

      if (sunflowerRender) {
         bloomAmount *= 0.985;
         const bloomScale = 3.5 * (1 + bloomAmount * 0.12);
         sunflowerRender.scale.set(bloomScale, bloomScale, bloomScale);
         sunflowerRender.rotation.z = Math.sin(time * 0.0012) * 0.025;

         if (flowerPollen) {
            flowerPollen.position.copy(sunflowerRender.position);
            flowerPollen.rotation.y = time * 0.0005;
            flowerPollen.material.opacity *= 0.97;
            if (flowerPollen.material.opacity < 0.02) {
               flowerPollen.visible = false;
            }
         }
      }
      //--------------------------
      controls.update();
      renderer.render(scene, camera);
   }

   animate();

   window.addEventListener("resize", function() {
      const newContainerSize = container.getBoundingClientRect();
      camera.aspect = newContainerSize.width / newContainerSize.height;
      camera.updateProjectionMatrix();
      renderer.setSize(newContainerSize.width, newContainerSize.height);
   });
}

window.addEventListener('DOMContentLoaded', init);
