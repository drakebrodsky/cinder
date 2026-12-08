<div align="center">

# cinder

**A minimal, glassmorphic web browser powered by Ultraviolet, BareMux, and Wisp.**

[![React](https://img.shields.io/badge/React-18.3-111111?style=flat-square&logo=react&logoColor=white)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-5.4-111111?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-111111?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Node.js](https://img.shields.io/badge/Node.js-20+-111111?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-111111?style=flat-square)](LICENSE)

<br>

![cinder Start Hub](assets/cinder-home.png)

</div>

---

## Overview

**Cinder** is a self-hosted, dark-first web browser built with React and Framer Motion. It pairs a distraction-free glassmorphic shell with a built-in encrypted proxy backend (Ultraviolet + Epoxy over Wisp) so pages load cleanly inside tabs without iframe restrictions.

## Features

| Category | Capabilities |
| :--- | :--- |
| **Tab Management** | Collapsible vertical sidebar, toggleable Chrome-style horizontal tab bar, drag-and-drop reordering, tab pinning, and side-by-side split view |
| **Omnibar & Search** | Live DuckDuckGo autocomplete, 5 selectable search engines, automatic HTTP-to-HTTPS upgrades, and URL tracker stripping (`utm_*`, `fbclid`, `gclid`) |
| **Start Hub** | Glassmorphic new-tab hub with customizable bookmark tiles and keyboard shortcuts (`Ctrl+K`, `Ctrl+L`) |
| **Developer Tools** | Slide-over **Inspect** drawer (`Ctrl+Shift+I`) with formatted HTML source, TTFB/FCP speed metrics, JS heap stats, plus an optional FPS/Heap **Debug HUD** |
| **Proxy Engine** | Self-contained Express + wisp-server-node backend serving Ultraviolet and BareMux/Epoxy with required COOP/COEP headers |

## Quick Start

### Local Development

```bash
git clone [https://github.com/drakebrodsky/cinder.git](https://github.com/drakebrodsky/cinder.git)
cd cinder
npm install
npm run build
npm start
