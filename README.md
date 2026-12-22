# Orbit — Scientific Calculator

Orbit is a browser-based scientific calculator built with **React** and a standalone **Java calculation engine**. The frontend manages the interface and user interaction; mathematical expression parsing and evaluation are performed by the Java backend.

## Screenshots

### Calculator interface

| Light theme | Dark theme |
|---|---|
| ![Orbit calculator in light theme](screenshots/interface/light/orbit-interface-light-01.png) | ![Orbit calculator in dark theme](screenshots/interface/dark/orbit-interface-dark-01.png) |

### Scientific calculations

| Light theme | Dark theme |
|---|---|
| ![Orbit scientific calculation in light theme](screenshots/scientific-calculations/light/orbit-scientific-light-01.png) | ![Orbit scientific calculation in dark theme](screenshots/scientific-calculations/dark/orbit-scientific-dark-01.png) |

More screenshots are available under [`screenshots/`](screenshots/).

## Features

- Arithmetic, parentheses, powers, modulo, and factorials
- Trigonometric, inverse trigonometric, and hyperbolic functions
- DEG, RAD, and GRAD angle modes
- Square roots, cube roots, logarithms, exponentials, and rounding functions
- Mathematical constants including π and e
- `Ans` memory for the previous answer
- Local calculation history
- Keyboard input and on-screen keypad
- Copy-result interaction
- Light and dark themes
- Responsive layout

## Architecture

```text
orbit/
├── backend/
│   ├── java/
│   │   └── CalculatorServer.java
│   └── build/                 # Generated Java classes (not committed)
├── frontend/
│   ├── src/
│   │   ├── main.jsx
│   │   └── style.css
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   └── vite.config.js
├── docs/
│   └── JAVA_GUIDE.md
├── screenshots/
├── scripts/
│   └── start-java.ps1
├── .gitignore
├── LICENSE
└── README.md
```

## Technology

**Frontend:** React, Vite, Tailwind CSS, Lucide React

**Backend:** Java 8+, JDK built-in `HttpServer`, custom recursive-descent expression parser

## Requirements

- Node.js and npm
- JDK 8 or newer, with `java` and `javac` available on `PATH`
- PowerShell (for the supplied Windows startup script)

## Run locally

Run the frontend and backend in separate terminals.

### 1. Start the Java backend

From the project root:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-java.ps1
```

The script compiles `backend/java/CalculatorServer.java` into the generated `backend/build/` directory and starts the API on `127.0.0.1:8082`.

To use a different port:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-java.ps1 -Port 8082
```

### 2. Install frontend dependencies

In a second terminal:

```powershell
cd frontend
npm install
```

### 3. Start the frontend

From the `frontend/` directory:

```powershell
npm run dev
```

Open the local URL printed by Vite, normally `http://localhost:5173`.

The Vite development server proxies `/api` requests to the Java backend at `http://127.0.0.1:8082`. Keep the backend running while using the calculator.

## Production build

From the `frontend/` directory:

```powershell
npm run build
```

Vite writes the production frontend to `frontend/dist/`. To preview that build locally:

```powershell
npm run preview
```

The Java backend remains a separate local process; this repository does not include a hosted deployment.

## API

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Returns the backend health response |
| `POST` | `/api/evaluate` | Evaluates an expression and returns the result |

Example request body:

```json
{
  "expression": "sin(30) + 2^2",
  "angleMode": "DEG"
}
```

Supported angle modes are `DEG`, `RAD`, and `GRAD`.

## Implementation notes

- The Java server binds to `127.0.0.1`, so it is intended for local use.
- Expression parsing and numerical evaluation happen in Java, not in the browser.
- Java calculations use IEEE 754 `double` precision.
- Calculation history and theme preference are stored in browser local storage.
- The detailed Java source walkthrough is in [`docs/JAVA_GUIDE.md`](docs/JAVA_GUIDE.md).

## License

Copyright (c) 2026 Kingshuk Majee. All rights reserved.

Orbit is distributed under the terms in [`LICENSE`](LICENSE). No permission to copy, modify, redistribute, or use this software is granted except as expressly authorized in writing by the copyright holder.
