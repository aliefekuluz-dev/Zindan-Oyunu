# Dungeon Game

A browser-based 3D multiplayer dungeon escape game built with Three.js and WebRTC (PeerJS).

## Features

- **Automatic Global Lobby:** Players joining the site are placed into the same dungeon instance without setting up a server or entering room codes.
- **Dungeon Atmosphere:** Handheld torch, lighting, and a dark dungeon environment.
- **Objective & Escape:** Find the key in the dungeon and reach the exit door to escape.
- **Live Chat:** Chat box with an online player counter, name changing, minimize toggle, and unread message notifications.
- **PC and Mobile Support:**
  - **PC:** Move with `WASD` / arrow keys, sprint with `Shift`, jump with `Space`, switch camera with `C` / `V`, look around with the mouse (`ESC` to release pointer lock).
  - **Mobile:** On-screen joystick, jump button, and touch look controls.

## Project Structure

- `index.html` — Game scene, controls, chat, and multiplayer logic.
- `config.ini` — Project configuration file.
- `Engine/` — Engine files.
- `content/` — Three.js scripts, `.glb` models (`torch.glb`, `key.glb`), textures, and audio files.

## Deployment

The project runs as static files and can be hosted directly on GitHub Pages.
