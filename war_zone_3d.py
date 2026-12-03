"""
WAR ZONE 3D — Full 3D First-Person Shooter in Python
Engine: Ursina (Panda3D + OpenGL) + Pygame Mixer (procedural audio)
Zero external asset dependencies: all 3D models, textures, and sounds are generated procedurally.

Install:
    pip install ursina panda3d pygame PyOpenGL numpy
Run:
    python war_zone_3d.py
"""

import io
import math
import random
import struct
import wave
from dataclasses import dataclass

import pygame
from ursina import (
    AmbientLight,
    Button,
    Color,
    DirectionalLight,
    Entity,
    Sky,
    Slider,
    Text,
    Ursina,
    Vec2,
    Vec3,
    application,
    camera,
    color,
    destroy,
    held_keys,
    invoke,
    mouse,
    raycast,
    scene,
    time,
    window,
)
from ursina.prefabs.first_person_controller import FirstPersonController


# ---------------------------------------------------------------------------
# 1. Procedural Pygame Sound Synthesizer (Zero external WAV/MP3 files)
# ---------------------------------------------------------------------------
def build_wav_bytes(freq_start: float, freq_end: float, duration: float, noise_mix: float = 0.65) -> bytes:
    sample_rate = 22050
    num_samples = int(sample_rate * duration)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        frames = bytearray()
        for i in range(num_samples):
            t = i / sample_rate
            env = math.exp(-t * (6.5 / max(0.05, duration)))
            freq = freq_start + (freq_end - freq_start) * (i / max(1, num_samples))
            tone = math.sin(2.0 * math.pi * freq * t)
            noise = random.uniform(-1.0, 1.0)
            sample = ((1.0 - noise_mix) * tone + noise_mix * noise) * env
            val = max(-32767, min(32767, int(sample * 24000)))
            frames.extend(struct.pack("<h", val))
        wf.writeframes(bytes(frames))
    return buf.getvalue()


class SoundBank:
    def __init__(self) -> None:
        self.enabled = True
        self.volume = 0.7
        self.sounds: dict[str, pygame.mixer.Sound] = {}
        try:
            pygame.mixer.init(frequency=22050, size=-16, channels=1, buffer=512)
            self.sounds["ak47"] = pygame.mixer.Sound(io.BytesIO(build_wav_bytes(160, 45, 0.16, 0.72)))
            self.sounds["m4a1"] = pygame.mixer.Sound(io.BytesIO(build_wav_bytes(210, 60, 0.12, 0.70)))
            self.sounds["pistol"] = pygame.mixer.Sound(io.BytesIO(build_wav_bytes(260, 80, 0.10, 0.60)))
            self.sounds["sniper"] = pygame.mixer.Sound(io.BytesIO(build_wav_bytes(140, 30, 0.42, 0.80)))
            self.sounds["shotgun"] = pygame.mixer.Sound(io.BytesIO(build_wav_bytes(120, 35, 0.28, 0.85)))
            self.sounds["reload"] = pygame.mixer.Sound(io.BytesIO(build_wav_bytes(480, 320, 0.11, 0.20)))
            self.sounds["hit"] = pygame.mixer.Sound(io.BytesIO(build_wav_bytes(1100, 620, 0.06, 0.10)))
            self.sounds["hurt"] = pygame.mixer.Sound(io.BytesIO(build_wav_bytes(120, 50, 0.18, 0.40)))
        except Exception:
            self.enabled = False

    def play(self, name: str) -> None:
        if not self.enabled or name not in self.sounds:
            return
        snd = self.sounds[name]
        snd.set_volume(self.volume)
        snd.play()


# ---------------------------------------------------------------------------
# 2. Weapon & Difficulty Configurations
# ---------------------------------------------------------------------------
@dataclass
class WeaponConfig:
    key: str
    name: str
    damage: int
    pellets: int
    fire_rate: float
    reload_time: float
    mag_size: int
    reserve_start: int
    spread: float
    recoil: float
    ads_fov: float
    automatic: bool


WEAPONS: dict[str, WeaponConfig] = {
    "ak47": WeaponConfig("ak47", "AK-47", 34, 1, 0.115, 1.7, 30, 150, 0.025, 1.8, 58, True),
    "m4a1": WeaponConfig("m4a1", "M4A1", 28, 1, 0.088, 1.5, 30, 180, 0.018, 1.2, 56, True),
    "pistol": WeaponConfig("pistol", "Pistol", 27, 1, 0.18, 1.1, 15, 90, 0.014, 1.4, 65, False),
    "sniper": WeaponConfig("sniper", "Sniper Rifle", 120, 1, 0.95, 2.2, 5, 30, 0.002, 4.2, 32, False),
    "shotgun": WeaponConfig("shotgun", "Shotgun", 19, 7, 0.72, 1.9, 8, 48, 0.065, 3.6, 62, False),
}

WEAPON_SLOTS = ["ak47", "m4a1", "pistol", "sniper", "shotgun"]

DIFFICULTIES = {
    "Recruit": {"hp": 0.8, "dmg": 0.65, "speed": 0.88},
    "Veteran": {"hp": 1.0, "dmg": 1.0, "speed": 1.0},
    "Hardcore": {"hp": 1.35, "dmg": 1.45, "speed": 1.15},
}


# ---------------------------------------------------------------------------
# 3. Procedural 3D Weapon Viewmodels + Player Hands
# ---------------------------------------------------------------------------
class WeaponViewmodel(Entity):
    def __init__(self) -> None:
        super().__init__(parent=camera.ui, position=(0.35, -0.32, 0))
        self.root3d = Entity(parent=camera, position=(0.26, -0.24, 0.48))
        self.models: dict[str, Entity] = {}
        self.active = "ak47"
        self.recoil_offset = 0.0
        self.reload_anim = 0.0
        self._build_all_weapons()
        self.select("ak47")

    def _add_arms(self, parent_ent: Entity, two_handed: bool = True) -> None:
        sleeve = Color(0.24, 0.28, 0.21, 1)
        glove = Color(0.12, 0.12, 0.13, 1)
        Entity(parent=parent_ent, model="cube", color=sleeve, scale=(0.08, 0.08, 0.34), position=(0.06, -0.11, -0.2), rotation=(18, -12, 0))
        Entity(parent=parent_ent, model="cube", color=glove, scale=(0.07, 0.08, 0.09), position=(0.0, -0.07, -0.08))
        if two_handed:
            Entity(parent=parent_ent, model="cube", color=sleeve, scale=(0.08, 0.08, 0.36), position=(-0.14, -0.11, 0.08), rotation=(15, 25, 0))
            Entity(parent=parent_ent, model="cube", color=glove, scale=(0.07, 0.07, 0.1), position=(-0.02, -0.02, 0.22))

    def _build_all_weapons(self) -> None:
        steel = Color(0.18, 0.2, 0.22, 1)
        dark = Color(0.09, 0.1, 0.11, 1)
        wood = Color(0.45, 0.23, 0.11, 1)
        tan = Color(0.56, 0.49, 0.36, 1)

        # AK-47
        ak = Entity(parent=self.root3d)
        Entity(parent=ak, model="cube", color=steel, scale=(0.05, 0.07, 0.30))
        Entity(parent=ak, model="cube", color=wood, scale=(0.045, 0.08, 0.22), position=(0, -0.02, -0.24))
        Entity(parent=ak, model="cube", color=wood, scale=(0.05, 0.055, 0.20), position=(0, 0.0, 0.22))
        Entity(parent=ak, model="cube", color=dark, scale=(0.02, 0.02, 0.42), position=(0, 0.015, 0.36))
        Entity(parent=ak, model="cube", color=dark, scale=(0.035, 0.16, 0.06), position=(0, -0.11, 0.05), rotation=(18, 0, 0))
        self._add_arms(ak, True)
        self.models["ak47"] = ak

        # M4A1
        m4 = Entity(parent=self.root3d)
        Entity(parent=m4, model="cube", color=steel, scale=(0.05, 0.07, 0.28))
        Entity(parent=m4, model="cube", color=dark, scale=(0.055, 0.06, 0.24), position=(0, 0.01, 0.24))
        Entity(parent=m4, model="cube", color=dark, scale=(0.02, 0.02, 0.36), position=(0, 0.012, 0.40))
        Entity(parent=m4, model="cube", color=tan, scale=(0.045, 0.09, 0.18), position=(0, -0.01, -0.24))
        Entity(parent=m4, model="cube", color=tan, scale=(0.035, 0.15, 0.06), position=(0, -0.10, 0.06))
        Entity(parent=m4, model="cube", color=dark, scale=(0.04, 0.04, 0.09), position=(0, 0.055, 0.02))
        self._add_arms(m4, True)
        self.models["m4a1"] = m4

        # Pistol
        pi = Entity(parent=self.root3d)
        Entity(parent=pi, model="cube", color=dark, scale=(0.035, 0.035, 0.20), position=(0, 0, 0.04))
        Entity(parent=pi, model="cube", color=steel, scale=(0.037, 0.035, 0.21), position=(0, 0.03, 0.04))
        Entity(parent=pi, model="cube", color=dark, scale=(0.032, 0.11, 0.048), position=(0, -0.06, -0.03), rotation=(-15, 0, 0))
        self._add_arms(pi, False)
        self.models["pistol"] = pi

        # Sniper Rifle
        sn = Entity(parent=self.root3d)
        Entity(parent=sn, model="cube", color=tan, scale=(0.05, 0.065, 0.42))
        Entity(parent=sn, model="cube", color=dark, scale=(0.022, 0.022, 0.62), position=(0, 0.02, 0.48))
        Entity(parent=sn, model="cube", color=dark, scale=(0.042, 0.042, 0.28), position=(0, 0.075, 0.05))
        Entity(parent=sn, model="cube", color=steel, scale=(0.045, 0.09, 0.24), position=(0, -0.02, -0.30))
        self._add_arms(sn, True)
        self.models["sniper"] = sn

        # Shotgun
        sg = Entity(parent=self.root3d)
        Entity(parent=sg, model="cube", color=steel, scale=(0.054, 0.07, 0.26))
        Entity(parent=sg, model="cube", color=dark, scale=(0.028, 0.028, 0.50), position=(0, 0.02, 0.36))
        Entity(parent=sg, model="cube", color=dark, scale=(0.054, 0.05, 0.19), position=(0, -0.015, 0.28))
        Entity(parent=sg, model="cube", color=dark, scale=(0.045, 0.09, 0.24), position=(0, -0.03, -0.24))
        self._add_arms(sg, True)
        self.models["shotgun"] = sg

    def select(self, key: str) -> None:
        self.active = key
        for k, ent in self.models.items():
            ent.enabled = k == key

    def kick(self, amount: float) -> None:
        self.recoil_offset = min(0.16, self.recoil_offset + amount * 0.04)

    def animate(self, aiming: bool, reloading: bool, moving: bool) -> None:
        self.recoil_offset = max(0.0, self.recoil_offset - time.dt * 0.45)
        target_x = 0.0 if aiming else 0.26
        target_y = -0.14 if aiming else -0.24
        if reloading:
            self.reload_anim += time.dt * 8.0
            target_y -= abs(math.sin(self.reload_anim)) * 0.14
        else:
            self.reload_anim = 0.0
        bob = math.sin(time.time() * 10.0) * (0.012 if moving and not aiming else 0.002)
        self.root3d.x += (target_x - self.root3d.x) * min(1.0, time.dt * 12)
        self.root3d.y += (target_y + bob - self.root3d.y) * min(1.0, time.dt * 12)
        self.root3d.z = 0.48 - self.recoil_offset


# ---------------------------------------------------------------------------
# 4. 3D Enemy Soldier Entity & AI
# ---------------------------------------------------------------------------
class EnemySoldier(Entity):
    def __init__(self, pos: Vec3, archetype: str, diff_cfg: dict, on_shoot, on_die) -> None:
        super().__init__(position=pos, collider="box")
        self.archetype = archetype
        self.on_shoot = on_shoot
        self.on_die = on_die
        base_hp = 180 if archetype == "heavy" else 85 if archetype == "sniper" else 100
        self.hp = int(base_hp * diff_cfg["hp"])
        self.speed = (2.8 if archetype == "heavy" else 3.8 if archetype == "sniper" else 4.6) * diff_cfg["speed"]
        self.damage = int((14 if archetype == "heavy" else 26 if archetype == "sniper" else 10) * diff_cfg["dmg"])
        self.cooldown = random.uniform(0.8, 1.8)
        self.strafe_dir = random.choice([-1, 1])

        uniform = Color(0.22, 0.24, 0.27, 1) if archetype == "heavy" else Color(0.35, 0.32, 0.22, 1)
        vest = Color(0.14, 0.15, 0.16, 1)
        visor = Color(0.9, 0.2, 0.2, 1) if archetype == "heavy" else Color(0.2, 0.7, 0.95, 1) if archetype == "sniper" else Color(0.85, 0.55, 0.15, 1)

        # Composite 3D soldier parts
        Entity(parent=self, model="cube", color=uniform, scale=(0.55, 0.75, 0.32), position=(0, 1.05, 0))
        Entity(parent=self, model="cube", color=vest, scale=(0.58, 0.52, 0.36), position=(0, 1.10, 0))
        Entity(parent=self, model="cube", color=Color(0.72, 0.54, 0.42, 1), scale=(0.30, 0.30, 0.30), position=(0, 1.58, 0))
        Entity(parent=self, model="cube", color=vest, scale=(0.35, 0.18, 0.35), position=(0, 1.70, 0))
        Entity(parent=self, model="cube", color=visor, scale=(0.28, 0.08, 0.06), position=(0, 1.59, 0.15))
        Entity(parent=self, model="cube", color=uniform, scale=(0.18, 0.65, 0.20), position=(-0.15, 0.34, 0))
        Entity(parent=self, model="cube", color=uniform, scale=(0.18, 0.65, 0.20), position=(0.15, 0.34, 0))
        Entity(parent=self, model="cube", color=Color(0.12, 0.12, 0.14, 1), scale=(0.07, 0.09, 0.70), position=(0.2, 1.15, 0.38))

    def take_damage(self, dmg: int) -> None:
        self.hp -= dmg
        self.blink(color.white, duration=0.06)
        if self.hp <= 0:
            self.on_die(self)
            destroy(self)

    def ai_update(self, player_pos: Vec3) -> None:
        to_player = Vec3(player_pos.x - self.x, 0, player_pos.z - self.z)
        dist = to_player.length()
        if dist < 0.01:
            return
        self.look_at_2d(player_pos, axis="y")
        fwd = to_player.normalized()
        side = Vec3(-fwd.z, 0, fwd.x) * self.strafe_dir

        desired_min = 20 if self.archetype == "sniper" else 10
        move_vec = Vec3(0, 0, 0)
        if dist > desired_min:
            move_vec += fwd
        elif dist < desired_min - 4:
            move_vec -= fwd * 0.6
        move_vec += side * 0.55

        step = move_vec.normalized() * self.speed * time.dt
        hit = raycast(self.position + Vec3(0, 1.0, 0), step.normalized(), distance=0.8, ignore=(self,))
        if not hit.hit:
            self.position += step

        self.cooldown -= time.dt
        if self.cooldown <= 0 and dist < 52:
            self.cooldown = 2.4 if self.archetype == "sniper" else 1.25
            los = raycast(self.position + Vec3(0, 1.5, 0), (player_pos + Vec3(0, 1.4, 0) - (self.position + Vec3(0, 1.5, 0))).normalized(), distance=dist, ignore=(self,))
            if not los.hit or los.distance >= dist - 1.5:
                self.on_shoot(self.damage)


# ---------------------------------------------------------------------------
# 5. Main Game Application (WAR ZONE 3D)
# ---------------------------------------------------------------------------
class WarZone3D:
    def __init__(self) -> None:
        self.app = Ursina(title="WAR ZONE 3D", borderless=False)
        window.fullscreen = False
        window.exit_button.visible = False

        self.sound = SoundBank()
        self.state = "menu"  # menu | playing | paused | victory | gameover
        self.difficulty_name = "Veteran"
        self.fov_base = 78
        self.sensitivity = 40.0

        self.hp = 100
        self.armor = 100
        self.wave = 1
        self.max_waves = 5
        self.kills = 0
        self.score = 0
        self.active_weapon = "ak47"
        self.ammo = {k: [w.mag_size, w.reserve_start] for k, w in WEAPONS.items()}
        self.fire_timer = 0.0
        self.reload_timer = 0.0
        self.reloading = False
        self.enemies: list[EnemySoldier] = []

        self._setup_lighting_and_sky()
        self._build_military_base()
        self._setup_player()
        self._setup_hud()
        self._setup_menus()
        self._show_menu()

    def _setup_lighting_and_sky(self) -> None:
        Sky(color=Color(0.76, 0.71, 0.61, 1))
        sun = DirectionalLight(shadows=True)
        sun.look_at(Vec3(1, -1.5, 1))
        AmbientLight(color=Color(0.55, 0.58, 0.64, 1))
        scene.fog_color = Color(0.76, 0.71, 0.61, 1)
        scene.fog_density = 0.008

    def _build_military_base(self) -> None:
        # Ground + Asphalt Roads
        Entity(model="plane", scale=(240, 1, 240), color=Color(0.52, 0.46, 0.36, 1), texture="white_cube", texture_scale=(40, 40), collider="box")
        Entity(model="cube", scale=(10, 0.05, 110), position=(0, 0.02, 0), color=Color(0.18, 0.20, 0.23, 1), collider="box")
        Entity(model="cube", scale=(110, 0.05, 10), position=(0, 0.03, 0), color=Color(0.18, 0.20, 0.23, 1), collider="box")

        concrete = Color(0.49, 0.48, 0.45, 1)
        metal = Color(0.30, 0.35, 0.32, 1)
        crate_col = Color(0.32, 0.37, 0.24, 1)
        olive = Color(0.29, 0.33, 0.23, 1)

        # Command HQ (West) with interior rooms & doorways
        Entity(model="cube", scale=(14, 0.2, 14), position=(-24, 0.1, -10), color=concrete, collider="box")
        Entity(model="cube", scale=(14, 0.3, 14), position=(-24, 4.2, -10), color=concrete, collider="box")
        Entity(model="cube", scale=(0.5, 4.1, 14), position=(-30.7, 2.05, -10), color=concrete, collider="box")
        Entity(model="cube", scale=(14, 4.1, 0.5), position=(-24, 2.05, -16.7), color=concrete, collider="box")
        Entity(model="cube", scale=(0.5, 4.1, 5.2), position=(-17.2, 2.05, -14.4), color=concrete, collider="box")
        Entity(model="cube", scale=(0.5, 4.1, 5.2), position=(-17.2, 2.05, -5.6), color=concrete, collider="box")
        Entity(model="cube", scale=(14, 4.1, 0.5), position=(-24, 2.05, -3.2), color=concrete, collider="box")

        # Steel Hangar (East)
        Entity(model="cube", scale=(0.5, 5.2, 18), position=(17.2, 2.6, -12), color=metal, collider="box")
        Entity(model="cube", scale=(0.5, 5.2, 18), position=(30.7, 2.6, -12), color=metal, collider="box")
        Entity(model="cube", scale=(14, 0.3, 18), position=(24, 5.3, -12), color=metal, collider="box")

        # Watchtowers
        for wx, wz in [(-34, -36), (34, -36)]:
            Entity(model="cube", scale=(4.2, 8.0, 4.2), position=(wx, 4.0, wz), color=Color(0.22, 0.24, 0.27, 1), collider="box")

        # Military Vehicles (Humvee & Truck)
        for vx, vz in [(-11.5, 13), (11.5, -24)]:
            Entity(model="cube", scale=(2.3, 1.1, 4.6), position=(vx, 0.85, vz), color=olive, collider="box")
            Entity(model="cube", scale=(2.1, 0.8, 2.2), position=(vx, 1.75, vz), color=olive, collider="box")

        # Helipad + Military Helicopter
        Entity(model="cube", scale=(14, 0.1, 14), position=(26, 0.05, 24), color=Color(0.23, 0.25, 0.28, 1), collider="box")
        Entity(model="cube", scale=(2.3, 1.8, 5.2), position=(26, 1.6, 24), color=olive, collider="box")
        Entity(model="cube", scale=(0.6, 0.7, 4.4), position=(26, 1.8, 28.5), color=olive, collider="box")
        Entity(model="cube", scale=(8.5, 0.08, 0.35), position=(26, 3.0, 24), color=Color(0.15, 0.15, 0.15, 1))

        # Tactical Crates & Concrete Barriers
        for cx, cz in [(-7.5, 19), (7.5, 19), (0, 10), (-8, -14), (8, -14), (0, -24)]:
            Entity(model="cube", scale=(3.2, 1.15, 0.8), position=(cx, 0.58, cz), color=concrete, collider="box")
        for cx, cz in [(-7.5, 24), (8.2, 23), (-14, 4.5), (14, -5), (19, -15)]:
            Entity(model="cube", scale=(1.4, 1.4, 1.4), position=(cx, 0.7, cz), color=crate_col, collider="box")

        # Perimeter Walls
        for px, pz, sx, sz in [(0, -54, 108, 0.6), (0, 54, 108, 0.6), (-54, 0, 0.6, 108), (54, 0, 0.6, 108)]:
            Entity(model="cube", scale=(sx, 3.0, sz), position=(px, 1.5, pz), color=concrete, collider="box")

    def _setup_player(self) -> None:
        self.player = FirstPersonController(position=(0, 1, 26), speed=6.5, jump_height=2.2)
        self.player.cursor.visible = False
        self.player.enabled = False
        self.viewmodel = WeaponViewmodel()
        self.viewmodel.root3d.enabled = False

    def _setup_hud(self) -> None:
        self.hud_root = Entity(parent=camera.ui, enabled=False)
        self.crosshair_h = Entity(parent=self.hud_root, model="quad", scale=(0.018, 0.0025), color=color.white)
        self.crosshair_v = Entity(parent=self.hud_root, model="quad", scale=(0.0025, 0.018), color=color.white)
        self.hp_text = Text(parent=self.hud_root, text="HP 100  |  AP 100", position=(-0.84, -0.43), scale=1.3, color=color.white)
        self.ammo_text = Text(parent=self.hud_root, text="AK-47  30 / 150", position=(0.45, -0.43), scale=1.3, color=color.amber)
        self.wave_text = Text(parent=self.hud_root, text="WAVE 1 / 5  |  KILLS 0", position=(-0.84, 0.45), scale=1.2, color=color.white)

    def _setup_menus(self) -> None:
        self.menu_panel = Entity(parent=camera.ui)
        Text(parent=self.menu_panel, text="WAR ZONE 3D", origin=(0, 0), y=0.30, scale=3.0, color=color.amber)
        Button(parent=self.menu_panel, text="PLAY (VETERAN)", scale=(0.35, 0.07), y=0.10, color=color.dark_gray, on_click=lambda: self.start_game("Veteran"))
        Button(parent=self.menu_panel, text="DIFFICULTY: HARDCORE", scale=(0.35, 0.06), y=0.01, color=color.dark_gray, on_click=lambda: self.start_game("Hardcore"))
        Button(parent=self.menu_panel, text="SETTINGS", scale=(0.35, 0.06), y=-0.08, color=color.dark_gray, on_click=self._show_settings)
        Button(parent=self.menu_panel, text="QUIT", scale=(0.35, 0.06), y=-0.17, color=color.red, on_click=application.quit)

        self.pause_panel = Entity(parent=camera.ui, enabled=False)
        Text(parent=self.pause_panel, text="PAUSED", origin=(0, 0), y=0.22, scale=2.4)
        Button(parent=self.pause_panel, text="RESUME", scale=(0.32, 0.06), y=0.06, on_click=self.resume_game)
        Button(parent=self.pause_panel, text="RESTART", scale=(0.32, 0.06), y=-0.02, on_click=lambda: self.start_game(self.difficulty_name))
        Button(parent=self.pause_panel, text="SETTINGS", scale=(0.32, 0.06), y=-0.10, on_click=self._show_settings)
        Button(parent=self.pause_panel, text="MAIN MENU", scale=(0.32, 0.06), y=-0.18, on_click=self._show_menu)

        self.settings_panel = Entity(parent=camera.ui, enabled=False)
        Text(parent=self.settings_panel, text="SETTINGS", origin=(0, 0), y=0.28, scale=2.2)
        self.vol_slider = Slider(parent=self.settings_panel, min=0, max=1, default=0.7, text="Sound Volume", y=0.12, on_value_changed=self._on_vol)
        self.fov_slider = Slider(parent=self.settings_panel, min=65, max=105, default=78, text="FOV", y=0.0, on_value_changed=self._on_fov)
        Button(parent=self.settings_panel, text="TOGGLE FULLSCREEN", scale=(0.34, 0.06), y=-0.12, on_click=self._toggle_fullscreen)
        Button(parent=self.settings_panel, text="BACK", scale=(0.28, 0.06), y=-0.22, on_click=self._close_settings)

        self.outcome_panel = Entity(parent=camera.ui, enabled=False)
        self.outcome_title = Text(parent=self.outcome_panel, text="", origin=(0, 0), y=0.18, scale=2.6)
        Button(parent=self.outcome_panel, text="PLAY AGAIN", scale=(0.32, 0.07), y=0.0, on_click=lambda: self.start_game(self.difficulty_name))
        Button(parent=self.outcome_panel, text="MAIN MENU", scale=(0.32, 0.06), y=-0.10, on_click=self._show_menu)

    def _on_vol(self) -> None:
        self.sound.volume = self.vol_slider.value

    def _on_fov(self) -> None:
        self.fov_base = int(self.fov_slider.value)
        camera.fov = self.fov_base

    def _toggle_fullscreen(self) -> None:
        window.fullscreen = not window.fullscreen

    def _show_settings(self) -> None:
        self.menu_panel.enabled = False
        self.pause_panel.enabled = False
        self.settings_panel.enabled = True

    def _close_settings(self) -> None:
        self.settings_panel.enabled = False
        if self.state == "paused":
            self.pause_panel.enabled = True
        else:
            self.menu_panel.enabled = True

    def _show_menu(self) -> None:
        self.state = "menu"
        self.player.enabled = False
        self.viewmodel.root3d.enabled = False
        self.hud_root.enabled = False
        self.pause_panel.enabled = False
        self.outcome_panel.enabled = False
        self.menu_panel.enabled = True
        mouse.locked = False

    def start_game(self, diff_name: str) -> None:
        self.difficulty_name = diff_name
        self.hp = 100
        self.armor = 100
        self.wave = 1
        self.kills = 0
        self.score = 0
        self.ammo = {k: [w.mag_size, w.reserve_start] for k, w in WEAPONS.items()}
        for e in list(self.enemies):
            destroy(e)
        self.enemies.clear()

        self.player.position = Vec3(0, 1, 26)
        self.player.enabled = True
        self.viewmodel.root3d.enabled = True
        self.viewmodel.select("ak47")
        self.active_weapon = "ak47"

        self.menu_panel.enabled = False
        self.pause_panel.enabled = False
        self.outcome_panel.enabled = False
        self.settings_panel.enabled = False
        self.hud_root.enabled = True
        self.state = "playing"
        mouse.locked = True
        self._spawn_wave(1)

    def resume_game(self) -> None:
        self.state = "playing"
        self.pause_panel.enabled = False
        self.hud_root.enabled = True
        self.player.enabled = True
        mouse.locked = True

    def _spawn_wave(self, wave_num: int) -> None:
        self.wave = wave_num
        spawns = [Vec3(-40, 0, -40), Vec3(0, 0, -44), Vec3(40, 0, -40), Vec3(-42, 0, 0), Vec3(42, 0, 0)]
        diff_cfg = DIFFICULTIES[self.difficulty_name]
        count = 4 + wave_num * 2
        for i in range(count):
            arch = "heavy" if i % 5 == 4 else "sniper" if i % 4 == 3 else "assault"
            pos = spawns[i % len(spawns)] + Vec3(random.uniform(-2, 2), 0, random.uniform(-2, 2))
            self.enemies.append(EnemySoldier(pos, arch, diff_cfg, self._on_player_hurt, self._on_enemy_die))

    def _on_player_hurt(self, dmg: int) -> None:
        if self.state != "playing":
            return
        self.sound.play("hurt")
        if self.armor > 0:
            absorbed = min(self.armor, int(dmg * 0.65))
            self.armor -= absorbed
            dmg -= absorbed
        self.hp = max(0, self.hp - dmg)
        if self.hp <= 0:
            self._end_game(False)

    def _on_enemy_die(self, enemy: EnemySoldier) -> None:
        if enemy in self.enemies:
            self.enemies.remove(enemy)
        self.kills += 1
        self.score += 100
        if not self.enemies:
            if self.wave >= self.max_waves:
                self._end_game(True)
            else:
                invoke(self._spawn_wave, self.wave + 1, delay=2.0)

    def _end_game(self, victory: bool) -> None:
        self.state = "victory" if victory else "gameover"
        self.player.enabled = False
        self.viewmodel.root3d.enabled = False
        self.hud_root.enabled = False
        self.outcome_title.text = "MISSION COMPLETE" if victory else "KIA — GAME OVER"
        self.outcome_title.color = color.green if victory else color.red
        self.outcome_panel.enabled = True
        mouse.locked = False

    def _shoot(self) -> None:
        cfg = WEAPONS[self.active_weapon]
        mag, reserve = self.ammo[self.active_weapon]
        if mag <= 0:
            self._start_reload()
            return
        self.ammo[self.active_weapon][0] -= 1
        self.fire_timer = cfg.fire_rate
        self.sound.play(cfg.key)
        self.viewmodel.kick(cfg.recoil)
        camera.rotation_x -= cfg.recoil * 0.5

        for _ in range(cfg.pellets):
            spread_dir = camera.forward + Vec3(
                random.uniform(-cfg.spread, cfg.spread),
                random.uniform(-cfg.spread, cfg.spread),
                random.uniform(-cfg.spread, cfg.spread),
            )
            hit = raycast(camera.world_position, spread_dir.normalized(), distance=140, ignore=(self.player,))
            if hit.hit and isinstance(hit.entity, EnemySoldier):
                self.sound.play("hit")
                hit.entity.take_damage(cfg.damage)

    def _start_reload(self) -> None:
        cfg = WEAPONS[self.active_weapon]
        mag, reserve = self.ammo[self.active_weapon]
        if self.reloading or mag >= cfg.mag_size or reserve <= 0:
            return
        self.reloading = True
        self.reload_timer = cfg.reload_time
        self.sound.play("reload")

    def input(self, key: str) -> None:
        if key == "escape":
            if self.state == "playing":
                self.state = "paused"
                self.player.enabled = False
                self.hud_root.enabled = False
                self.pause_panel.enabled = True
                mouse.locked = False
            elif self.state == "paused":
                self.resume_game()
        elif key == "f11":
            self._toggle_fullscreen()

        if self.state != "playing":
            return

        if key in ("1", "2", "3", "4", "5"):
            self.active_weapon = WEAPON_SLOTS[int(key) - 1]
            self.viewmodel.select(self.active_weapon)
            self.reloading = False
        elif key == "r":
            self._start_reload()
        elif key == "left mouse down" and not WEAPONS[self.active_weapon].automatic and self.fire_timer <= 0 and not self.reloading:
            self._shoot()

    def update(self) -> None:
        if self.state != "playing":
            return

        self.player.speed = 9.5 if held_keys["shift"] else 6.4
        aiming = bool(held_keys["right mouse"]) and not self.reloading
        cfg = WEAPONS[self.active_weapon]
        target_fov = cfg.ads_fov if aiming else self.fov_base
        camera.fov += (target_fov - camera.fov) * min(1.0, time.dt * 12)

        self.fire_timer = max(0.0, self.fire_timer - time.dt)
        if self.reloading:
            self.reload_timer -= time.dt
            if self.reload_timer <= 0:
                self.reloading = False
                mag, reserve = self.ammo[self.active_weapon]
                take = min(cfg.mag_size - mag, reserve)
                self.ammo[self.active_weapon] = [mag + take, reserve - take]
        elif cfg.automatic and held_keys["left mouse"] and self.fire_timer <= 0:
            self._shoot()

        moving = any(held_keys[k] for k in ("w", "a", "s", "d"))
        self.viewmodel.animate(aiming, self.reloading, moving)

        for e in list(self.enemies):
            e.ai_update(self.player.position)

        mag, reserve = self.ammo[self.active_weapon]
        self.hp_text.text = f"HP {self.hp}  |  AP {self.armor}"
        self.ammo_text.text = f"{cfg.name}  {mag} / {reserve}" + (" [RELOADING]" if self.reloading else "")
        self.wave_text.text = f"WAVE {self.wave}/{self.max_waves}  |  ENEMIES {len(self.enemies)}  |  KILLS {self.kills}"


if __name__ == "__main__":
    game = WarZone3D()

    def update() -> None:
        game.update()

    def input(key: str) -> None:
        game.input(key)

    game.app.run()
