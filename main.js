import * as THREE from 'three';
import Stats from 'three/addons/libs/stats.module.js';
import { GUI } from 'three/addons/libs/lil-gui.module.min.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let camera, scene, renderer, model;
let container, stats, clock, gui;
let mixer, actions;
let activeAction, previousAction;

init();

function init(){
    container = document.createElement('div');
    document.body.appendChild(container);

    // DICHIARAZIONE CAMERA
    camera = new THREE.PerspectiveCamera(20,
        window.innerWidth / window.innerHeight,
        0.25, 100);
    camera.position.set(0, 3, 25);
    camera.lookAt(0,4,0);
    clock = new THREE.Clock();

    // DICHIARAZIONE SCENA
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x101010);
    scene.fog = new THREE.Fog(0x101010, 20, 100);

    // DICHIARAZIONE LUCI
    
    // Ambient Light 
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.05);
    scene.add(ambientLight);

    // Spot Light
    const spotLight = new THREE.SpotLight(0xffaa33, 600); // Warm color, High intensity
    
    spotLight.position.set(15, 9, -6); 
    
    spotLight.target.position.set(-10, 5, -8);
    scene.add(spotLight.target);

    // Fill Light
    const fillLight = new THREE.DirectionalLight(0xffeebb, 2);
    
    fillLight.position.set(15, 2, 10);
    
    fillLight.castShadow = false; 

    scene.add(fillLight);
    
    // Shadow Settings (Crucial for the effect)
    spotLight.castShadow = true;
    spotLight.angle = Math.PI / 8; // Narrow beam (30 degrees) like a window shaft
    spotLight.penumbra = 0.5;      // Soft edges
    spotLight.distance = 100;      // How far the light reaches
    spotLight.decay = 1;           // Physics-based light falloff

    // Increase shadow resolution so it doesn't look blocky
    spotLight.shadow.mapSize.width = 2048;
    spotLight.shadow.mapSize.height = 2048;
    spotLight.shadow.bias = -0.0001; // Fixes "shadow acne" patterns

    scene.add(spotLight);

    // Optional: Add a helper to see where the light is pointing (Delete this line later)
    // const lightHelper = new THREE.SpotLightHelper(spotLight);
    // scene.add(lightHelper);

    // DICHIARAZIONE SUOLO
    const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(100,100),
        new THREE.MeshPhongMaterial({ color: 0xcbcbcb, depthWrite: false }),
    );
    mesh.rotation.x = -Math.PI / 2;
    scene.add(mesh);

    const grid = new THREE.GridHelper(200, 40, 0x000000, 0x000000);
    grid.material.opacity = 0.2;
    grid.material.transparent = true;
    scene.add(grid);

    // --- LOAD THE ROOM (ENVIRONMENT) ---
const roomLoader = new GLTFLoader();
roomLoader.load(
    '/scena madre animazione v16.glb', 
    function(gltf){
        const room = gltf.scene;
        
        // Adjust Scale if needed (Start with 1, change to 10 if it looks tiny)
        room.scale.set(100, 100, 100); 
        
        // Lower the room if it's floating, or adjust position
        room.position.set(0, 0, -5);
        
        room.rotation.y = Math.PI;

        room.traverse((child) => {
            if (child instanceof THREE.Mesh) {
                child.castShadow = true;
                child.receiveShadow = true;
            }
        });

        scene.add(room);
    },
    undefined,
    function (e) { console.error(e); }
);

    // DICHIARAZIONE MODELLO
    const loader = new GLTFLoader();
    loader.load(
        '/lego_jesus_v1.glb', 
        function(gltf){
            model = gltf.scene;
            model.position.set(6, 0, -5)
            model.scale.set(11000,11000,11000);
            model.rotation.y = -Math.PI / 2;

            model.traverse((child) => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;

                if (child.material) {
                    child.material.metalness = 0;
                    child.material.roughness = 0.5;
                } 
            }
            });

            scene.add(model);
            createGUI(model, gltf.animations);
        },
        undefined,
        function (e) {
            console.error(e);
        }
    );

    // DICHIARAZIONE RENDERER
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setAnimationLoop(animate);
    container.appendChild(renderer.domElement);

    // AGGIUNGERE IL RIDIMENSIONAMENTO DELL'IMMAGINE
    window.addEventListener('resize', onWindowResize );

    stats = new Stats();
    container.appendChild(stats.dom);
}

function onWindowResize(){
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize( window.innerWidth, window.innerHeight );
}

function createGUI (model, animations ) {
    // 1. UPDATE THESE NAMES EXACTLY AS SEEN IN THE VIEWER
    const states = ['t pose', 'walking', 'silly dancing'];
    const emotes = []; // We leave this empty since you don't have jump/wave/etc yet

    gui = new GUI();
    mixer = new THREE.AnimationMixer (model );
    actions = {};
    
    // Set the default starting state
    const api = { state: states[0] }; 

    for (let i=0; i < animations.length; i++){
        const clip = animations[i];
        const action = mixer.clipAction(clip);
        actions[clip.name] = action;
        
        // Logic: If it's an emote, play once. If it's a state, loop.
        // Since your emotes array is empty, everything will loop by default.
        if (emotes.indexOf(clip.name ) >= 0) {
            action.clampWhenFinished = true;
            action.loop = THREE.LoopOnce;
        }
    }

    // --- STATES FOLDER (Looping animations) ---
    const statesFolder = gui.addFolder( 'States' ); 
    const clipCtrl = statesFolder.add(api, 'state').options (states ); 
    
    clipCtrl.onChange (function() {
        fadeToAction(api.state, 0.5);
    });
    statesFolder.open(); 

    // --- EMOTES FOLDER (Empty for now, but kept for future use) ---
    // Only creates the folder if you actually add names to the 'emotes' array later
    if (emotes.length > 0) {
        const emoteFolder = gui.addFolder('Emotes' );
        
        function createEmoteCallback(name) {
            api [name] = function () {
                fadeToAction(name, 0.2);
                mixer.addEventListener('finished', restoreState);
            };
            emoteFolder.add(api, name);
        }

        function restoreState() {
            mixer.removeEventListener('finished', restoreState);
            if (api.state) {
                fadeToAction(api.state, 0.2);
            }
        }

        for (let i=0; i < emotes.length; i++){
            createEmoteCallback(emotes[i]);
        }
    }

    // Start the first animation
    activeAction = actions[states[0]];
    if (activeAction) {
        activeAction.play();
    }
}

function fadeToAction (name, duration) {
    const newAction = actions [name];
    if (!newAction) {
        console.warn(`Animation "${name}" not found`);
        return;
    }
    
    previousAction = activeAction;
    activeAction = newAction;
    
    if (previousAction && previousAction !== activeAction) {
        previousAction.fadeOut(duration);
    }
    
    activeAction.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(duration).play();
}

function animate() {
    const dt = clock.getDelta();
    if ( mixer ) mixer.update(dt);
    renderer.render (scene, camera);
}

