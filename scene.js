import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RapierPhysics } from "three/addons/physics/RapierPhysics.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

let physics, characterController;
let player, landscape, movement, goal, follow;

var dir = new THREE.Vector3;
var a = new THREE.Vector3;
var b = new THREE.Vector3;
var coronaSafetyDistance = 0.3;

const scene = new THREE.Scene();
scene.background = new THREE.Color("#7061a4");

const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  100,
);
camera.position.set(0, 3, 10);

// light

const ambient = new THREE.HemisphereLight(0x555555, 0xffffff);

scene.add(ambient);

const light = new THREE.DirectionalLight(0xffffff, 4);

light.position.set(0, 12.5, 12.5);
light.castShadow = true;
light.shadow.radius = 3;
light.shadow.blurSamples = 8;
light.shadow.mapSize.width = 1024;
light.shadow.mapSize.height = 1024;

const size = 10;
light.shadow.camera.left = -size;
light.shadow.camera.bottom = -size;
light.shadow.camera.right = size;
light.shadow.camera.top = size;
light.shadow.camera.near = 1;
light.shadow.camera.far = 50;

scene.add(light);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
// renderer.shadowMap.enabled = true
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

async function initPhysics() {
  physics = await RapierPhysics();

  physics.addScene(scene);

  addCharacterController();
  addLandscape();
}

//floor
const geometry = new THREE.BoxGeometry(100, 0.1, 100);
const material = new THREE.MeshStandardMaterial({ color: 0xffffff });

const ground = new THREE.Mesh(geometry, material);
ground.receiveShadow = true;

ground.position.y = -0.1;
ground.userData.physics = { mass: 0 };

scene.add(ground);

// function addFloor() {

// const floor = new THREE.Object3D();
// scene.add(floor);

// const loader = new GLTFLoader();

//     loader.load("./landscape.glb", function (gltf) {

//         const model = gltf.scene;
//         model.scale.set(0.5, 0.5, 0.5);

//         model.traverse((child) => {
//             if (child.isMesh) {
//                 child.castShadow = true;
//                 child.receiveShadow = true;
//             }
//         });

//         floor.add(model);

//     });
//     floor.receiveShadow = true;
//     floor.position.y = -0.50;
//     floor.userData.physics = {mass: 0};

//     const colliderDesc = physics.RAPIER.ColliderDesc.heightfield(2, 30)

//         floor.userData.collider = physics.world.createCollider(colliderDesc);

//     scene.add(floor);
// }

initPhysics();

// Movement input
movement = { acceleration: 0, steering: 0 };
let speed = 0;
let verticalVelocity = 0;
const gravity = -10;

const MAX_SPEED = 8;
const MAX_REVERSE_SPEED = -3;
const ACCELERATION = 5;
const BRAKING = 8;
const FRICTION = 2;
const TURN_SPEED = 2.5;

window.addEventListener("keydown", (event) => {
  switch (event.key.toLowerCase()) {
    case "z":
    case "w":
    case "arrowup":
      movement.acceleration = 1;
      break;

    case "s":
    case "arrowdown":
      movement.acceleration = -1;
      break;

    case "q":
    case "a":
    case "arrowleft":
      movement.steering = 1;
      break;

    case "d":
    case "arrowright":
      movement.steering = -1;
      break;
  }
});

window.addEventListener("keyup", (event) => {
  switch (event.key.toLowerCase()) {
    case "z":
    case "w":
    case "arrowup":
    case "s":
    case "arrowdown":
      movement.acceleration = 0;
      break;

    case "q":
    case "a":
    case "arrowleft":
    case "d":
    case "arrowright":
      movement.steering = 0;
      break;
  }
});

function addCharacterController() {
  player = new THREE.Object3D();
  scene.add(player);

  const loader = new GLTFLoader();

  loader.load("./car.glb", function (gltf) {
    const model = gltf.scene;
    model.scale.set(0.5, 0.5, 0.5);
    model.position.set(0, -0.5, 0);

    model.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });

    player.add(model);
  });

  // Character Controller
  characterController = physics.world.createCharacterController(0.01);

  characterController.setApplyImpulsesToDynamicBodies(true);
  characterController.setCharacterMass(3);

  // Collider
  const colliderDesc = physics.RAPIER.ColliderDesc.cuboid(
    1, // largeur / 2
    1, // hauteur / 2
    2, // longueur / 2
  ).setTranslation(0, 1.5, 0);

  player.userData.collider = physics.world.createCollider(colliderDesc);

  player.position.set(0, 0, 0);
}

function updatePlayer(delta) {
  // GRAVITY
  verticalVelocity += gravity * delta;

  // HORIZONTAL MOVEMENT
  const direction = new THREE.Vector3(0, 0, -1);
  direction.applyQuaternion(player.quaternion);

  // Combinaison des deux déplacements
  const moveVector = new physics.RAPIER.Vector3(
    direction.x * speed * delta,
    verticalVelocity * delta,
    direction.z * speed * delta,
  );

  // Calcul des collisions
  characterController.computeColliderMovement(
    player.userData.collider,
    moveVector,
  );

  // Déplacement corrigé par les collisions
  const translation = characterController.computedMovement();

  const position = player.userData.collider.translation();

  const newPosition = {
    x: position.x + translation.x,
    y: position.y + translation.y,
    z: position.z + translation.z,
  };

  // Mise à jour du collider
  player.userData.collider.setTranslation(newPosition);

  // Mise à jour du modèle 3D
  player.position.set(newPosition.x, newPosition.y, newPosition.z);

  // Détection du sol
  if (characterController.computedGrounded()) {
    verticalVelocity = 0;
  }
}

function addLandscape() {
  landscape = new THREE.Object3D();
  scene.add(landscape);

  const loader = new GLTFLoader();

  loader.load("./landscape.glb", function (gltf) {
    const model = gltf.scene;

    model.scale.set(0.5, 0.5, 0.5);
    model.rotateY(-Math.PI / 2);

    model.updateMatrixWorld(true);

    model.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;

        const geometry = child.geometry;

        const vertices = geometry.attributes.position.array;

        let indices;

        if (geometry.index) {
          indices = geometry.index.array;
        } else {
          indices = Array.from(
            { length: geometry.attributes.position.count },
            (_, i) => i,
          );
        }

        const worldVertices = [];

        const vertex = new THREE.Vector3();

        for (let i = 0; i < vertices.length; i += 3) {
          vertex.set(vertices[i], vertices[i + 1], vertices[i + 2]);

          vertex.applyMatrix4(child.matrixWorld);

          worldVertices.push(vertex.x, vertex.y, vertex.z);
        }

        // Création du collider trimesh
        const colliderDesc = physics.RAPIER.ColliderDesc.trimesh(
          new Float32Array(worldVertices),
          new Uint32Array(indices),
        );

        // Collider statique
        physics.world.createCollider(colliderDesc);
      }
    });

    landscape.add(model);
  });
}

goal = new THREE.Object3D();
follow = new THREE.Object3D();
goal.position.z = -coronaSafetyDistance;
goal.add(camera);

renderer.setAnimationLoop((time) => {
  if (physics && characterController) {
    const deltaTime = 1 / 60;

    // acceleration & braking

    if (movement.acceleration > 0) {
      speed += ACCELERATION * deltaTime;
    } else if (movement.acceleration < 0) {
      if (speed > 0.1) {
        speed -= BRAKING * deltaTime;
      } else {
        speed -= ACCELERATION * deltaTime;
      }
    } else {
      if (speed > 0) {
        speed = Math.max(0, speed - FRICTION * deltaTime);
      } else if (speed < 0) {
        speed = Math.min(0, speed + FRICTION * deltaTime);
      }
    }

    speed = THREE.MathUtils.clamp(speed, MAX_REVERSE_SPEED, MAX_SPEED);

    a.lerp(player.position, 0.4);
    b.copy(goal.position);
    dir.copy( a ).sub( b ).normalize();
    const dis = a.distanceTo( b ) - coronaSafetyDistance;
    goal.position.addScaledVector( dir, dis );

    const rotateFactor = THREE.MathUtils.clamp(Math.abs(speed) / 2, 0, 1);

    player.rotation.y +=
      movement.steering *
      TURN_SPEED *
      rotateFactor *
      deltaTime *
      Math.sign(speed);

    updatePlayer(deltaTime);
    camera.lookAt( player.position );
  }

  controls.update();
  renderer.render(scene, camera);
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix(); //important

  renderer.setSize(window.innerWidth, window.innerHeight);
});
