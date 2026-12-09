<div align="center">

# cinder

**A glassmorphic web browser powered by Ultraviolet, BareMux, and Wisp.**

[![GitHub Stars](https://img.shields.io/github/stars/drakebrodsky/cinder?style=flat-square&label=Stars&color=111111)](https://github.com/drakebrodsky/cinder/stargazers)
[![React](https://img.shields.io/badge/React-18.3-111111?style=flat-square&logo=react&logoColor=white)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-5.4-111111?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-111111?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Node.js](https://img.shields.io/badge/Node.js-20+-111111?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-111111?style=flat-square)](LICENSE)

<br>

![cinder Start Hub](assets/cinder-home.png?v=2)

</div>

---

## Overview

**Cinder** is a self-hosted web browser built with React, Tailwind CSS, and Framer Motion. It pairs a customizable glassmorphic interface with a built-in proxy stack (`Ultraviolet` + `BareMux` with `Epoxy` or `Libcurl` transports over `Wisp`) so web pages load cleanly inside tabs without iframe restrictions.

## Features

| Category | Capabilities |
| :--- | :--- |
| **Themes & Appearance** | 8 curated presets (Obsidian, Rosé Pine, Midnight Abyss, Cinder Ember, Nebula Violet, Verdant, Nordic Frost, Pure OLED), custom accent/base colors, custom wallpaper URLs with dimming controls, glass blur levels, architectural grid, edge glow sweep, and ambient aurora orbs |
| **Tabs & Workspace** | Collapsible vertical sidebar, toggleable horizontal tab bar, drag-and-drop tab reordering, tab pinning, side-by-side split view, and automatic session restore |
| **Navigation & Command Palette** | Global `Ctrl+K` command palette for tabs, themes, actions, and pages, plus an omnibar with live DuckDuckGo autocomplete, 5 search engines, HTTP-to-HTTPS upgrades, and tracker parameter stripping |
| **Userscripts & Dev Tools** | `cinder://extensions` manager for injecting custom CSS and JavaScript into proxied pages, slide-over **Inspect** drawer (`Ctrl+Shift+I`) for formatted HTML source, speed metrics, and JS heap stats, plus a toggleable FPS/Heap **Debug HUD** |
| **Proxy & Deployment** | Express + `wisp-server-node` backend serving Ultraviolet and BareMux with switchable `Epoxy` and `Libcurl` transports, custom Wisp URL configuration, and `Dockerfile`, `render.yaml`, and `railway.json` configs |

## Quick Start

### Local Development

```bash
git clone https://github.com/drakebrodsky/cinder.git
cd cinder
npm install
npm run build
npm start
```

Open **`http://localhost:8080`** in your browser.

### Docker & Cloud Hosting

```bash
docker build -t cinder .
docker run -p 8080:8080 cinder
```

Deployment manifests are also included for **Render** (`render.yaml`) and **Railway** (`railway.json`).

## Project Structure

```text
cinder/
├── assets/                 # README preview assets
├── public/                 # Service Worker (sw.js), UV config, SVG favicon
├── server/
│   └── index.js            # Express server, Wisp WebSocket upgrade, search suggest API
├── src/
│   ├── components/         # Sidebar, HorizontalTabBar, AddressBar, StartHub, SettingsPage, ExtensionsPage, CommandPalette, InspectDrawer, DebugHud
│   ├── hooks/              # useTabs (tab state, history stack, split view, session persistence, URL normalization)
│   ├── proxy.js            # Service Worker & BareMux (Epoxy / Libcurl) transport bootstrap
│   ├── themes.js           # Theme presets and CSS variable helpers
│   └── App.jsx             # Main browser shell and internal pages (cinder://)
├── Dockerfile
├── render.yaml
├── railway.json
└── vite.config.js
```

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + K` | Open global Command Palette |
| `Ctrl + L` | Focus address bar |
| `Ctrl + Shift + I` | Toggle Inspect drawer |
| `F11` | Toggle viewport fullscreen |

## Star History

<div align="center">

[![Star History Chart](https://app.repohistory.com/api/svg?repo=drakebrodsky/cinder&type=Date&background=0D1117&color=f88d62)](https://app.repohistory.com/star-history)

</div>

## License

Released under the [MIT License](LICENSE).
