import * as THREE from "three";
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RapierPhysics } from 'three/addons/physics/RapierPhysics.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; 

let physics, characterController;
let player, movement;

const scene = new THREE.Scene;
scene.background = new THREE.Color('#7061a4')

const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    100
);
camera.position.set( 0, 3, 10 );

// light

const ambient = new THREE.HemisphereLight( 0x555555, 0xFFFFFF );

scene.add( ambient );

const light = new THREE.DirectionalLight( 0xffffff, 4 );

light.position.set( 0, 12.5, 12.5 );
light.castShadow = true;
light.shadow.radius = 3;
light.shadow.blurSamples = 8;
light.shadow.mapSize.width = 1024;
light.shadow.mapSize.height = 1024;

const size = 10;
light.shadow.camera.left = - size;
light.shadow.camera.bottom = - size;
light.shadow.camera.right = size;
light.shadow.camera.top = size;
light.shadow.camera.near = 1;
light.shadow.camera.far = 50;

scene.add( light );


const renderer = new THREE.WebGLRenderer({
    antialias: true,
})
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
// renderer.shadowMap.enabled = true
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls( camera, renderer.domElement );

async function initPhysics() {
    physics = await RapierPhysics();

    physics.addScene(scene);

    addCharacterController();
}


//floor

function addFloor() {

const floor = new THREE.Object3D();
scene.add(floor);

const loader = new GLTFLoader();

    loader.load("./landscape.glb", function (gltf) {

        const model = gltf.scene;
        model.scale.set(0.5, 0.5, 0.5);

        model.traverse((child) => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
            }
        });

        floor.add(model);

    });
    floor.receiveShadow = true;
    floor.position.y = -0.50;
    floor.userData.physics = {mass: 0};
        
    const colliderDesc = physics.RAPIER.ColliderDesc.heightfield(2, 30)


        floor.userData.collider = physics.world.createCollider(colliderDesc);

    scene.add(floor);
}



initPhysics();

// Movement input
movement = { acceleration: 0, steering: 0 };
let speed = 0
let verticalVelocity = 0;
const gravity = -10;

const MAX_SPEED = 8;
const MAX_REVERSE_SPEED = -3;
const ACCELERATION = 5;
const BRAKING = 8;
const FRICTION = 2;
const TURN_SPEED = 2.5;

window.addEventListener('keydown', (event) => {

    switch (event.key.toLowerCase()) {

        case 'z':
        case 'w':
        case 'arrowup':
            movement.acceleration = 1;
            break;

        case 's':
        case 'arrowdown':
            movement.acceleration = -1;
            break;

        case 'q':
        case 'a':
        case 'arrowleft':
            movement.steering = 1;
            break;

        case 'd':
        case 'arrowright':
            movement.steering = -1;
            break;
    }

});

window.addEventListener('keyup', (event) => {

    switch (event.key.toLowerCase()) {

        case 'z':
        case 'w':
        case 'arrowup':
        case 's':
        case 'arrowdown':
            movement.acceleration = 0;
            break;

        case 'q':
        case 'a':
        case 'arrowleft':
        case 'd':
        case 'arrowright':
            movement.steering = 0;
            break;
    }

});


for ( let i = 0; i < 10; i ++ ) addBody( Math.random() > 0.7 );

function random(min, max){
    return Math.random() * (max - min) + min;
}

function addCharacterController() {

    player = new THREE.Object3D();
    scene.add(player);

    const loader = new GLTFLoader();

    loader.load("./car.glb", function (gltf) {

        const model = gltf.scene;
        model.scale.set(0.5, 0.5, 0.5);

        model.traverse((child) => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
            }
        });

        player.add(model);

    });
    loader.load("./landscape.glb", function (gltf) {

        const ground = gltf.scene;
        ground.scale.set(0.5, 0.5, 0.5);

        ground.traverse((child) => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
            }
        });

        player.add(ground);
        
        ground.receiveShadow = true;

				ground.position.y = - 0.25;
				ground.userData.physics = { mass: 0 };

    });


    // Character Controller
    characterController = physics.world.createCharacterController(0.01);

    characterController.setApplyImpulsesToDynamicBodies(true);
    characterController.setCharacterMass(3);

    // Collider
    const colliderDesc = physics.RAPIER.ColliderDesc
        .capsule(0.5, 0.3)
        .setTranslation(0, 1.1, 0);

    player.userData.collider = physics.world.createCollider(colliderDesc);

    player.position.set(0, 1.1, 0);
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
        direction.z * speed * delta
    );

    // Calcul des collisions
    characterController.computeColliderMovement(
        player.userData.collider,
        moveVector
    );

    // Déplacement corrigé par les collisions
    const translation = characterController.computedMovement();

    const position = player.userData.collider.translation();

    const newPosition = {
        x: position.x + translation.x,
        y: position.y + translation.y,
        z: position.z + translation.z
    };

    // Mise à jour du collider
    player.userData.collider.setTranslation(newPosition);

    // Mise à jour du modèle 3D
    player.position.set(
        newPosition.x,
        newPosition.y,
        newPosition.z
    );

    // Détection du sol
    if (characterController.computedGrounded()) {
        verticalVelocity = 0;
    }

    console.log({
    y: player.position.y,
    grounded: characterController.computedGrounded(),
    verticalVelocity: verticalVelocity
});
}

function addBody(fixed = true){
    const geometry = (fixed) ? new THREE.BoxGeometry(1, 1, 1) : new THREE.SphereGeometry(0.25);
    const material = new THREE.MeshStandardMaterial({color: fixed ? 0xFF0000 : 0x00FF00});

    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;

    mesh.position.set(random(- 10, 10), 0.5, random(-10, 10));

    mesh.userData.physics = {mass: fixed ? 0 : 0.5, restitution: fixed ? 0 : 0.3};

    scene.add(mesh);
}

renderer.setAnimationLoop((time) => {

    if (physics && characterController){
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

        speed = THREE.MathUtils.clamp(
            speed,
            MAX_REVERSE_SPEED,
            MAX_SPEED
        );

        const rotateFactor = THREE.MathUtils.clamp(
            Math.abs(speed) / 2,
            0, 
            1
        );

        player.rotation.y += movement.steering * TURN_SPEED * rotateFactor * deltaTime * Math.sign(speed);


        updatePlayer(deltaTime);
    }

    controls.update();
    renderer.render(scene, camera);
});



window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix(); //important 

    renderer.setSize(window.innerWidth, window.innerHeight);
});