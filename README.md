# Orbit — Scientific Calculator

A scientific calculator with a React interface and a standalone Java calculation engine. Orbit supports expression-based calculations, multiple angle modes, calculation history, and a clean interface with light and dark themes.

## Preview

### Interface

**Light mode**

![Orbit light interface](screenshots/interface/light%20mode/Screenshot%202026-12-20%20131905.png)

**Dark mode**

![Orbit dark interface](screenshots/interface/dark%20mode/Screenshot%202026-12-20%20131924.png)

### Scientific calculations

**Light mode**

![Scientific calculation — light mode](screenshots/scientific%20calculations/light%20mode/Screenshot%202026-12-20%20132003.png)

**Dark mode**

![Scientific calculation — dark mode](screenshots/scientific%20calculations/dark%20mode/Screenshot%202026-12-20%20132022.png)

Additional screenshots are available in the `screenshots/` directory.

## Features

- Arithmetic operations, parentheses, powers, and modulo
- Factorials
- Trigonometric and inverse trigonometric functions
- Hyperbolic functions
- Square roots and cube roots
- Logarithms, exponentials, and rounding functions
- Constants: π and e
- DEG, RAD, and GRAD angle modes
- Calculation history stored locally in the browser
- Working memory for the last answer (`Ans`)
- Copy result to clipboard
- Keyboard input and calculator keypad
- Light and dark themes
- Responsive interface

## Technology Stack

**Frontend**
- React
- Vite
- JavaScript
- Tailwind CSS
- Lucide React

**Backend**
- Java 8+
- JDK built-in `HttpServer`
- Custom recursive-descent expression parser

## How It Works

Orbit separates the user interface from the calculation engine.

1. The React frontend handles expression input, display, themes, and calculation history.
2. The frontend sends calculation requests to the Java backend through the `/api` endpoints.
3. The Java engine parses and evaluates the mathematical expression.
4. The backend returns the result as JSON, which the frontend displays.

Calculations use Java's `double` precision. The expression parser is implemented in `java/CalculatorServer.java`.

## Getting Started

### Prerequisites

- Node.js and npm
- JDK 8 or newer
- Git (optional)

### 1. Install dependencies

Open a terminal in the project directory:

```powershell
npm install
```

### 2. Start the Java calculation engine

Open a second terminal in the project directory:

```powershell
javac --release 8 -d out java\CalculatorServer.java
java -cp out CalculatorServer 8082
```

The Java API will listen on:

```text
http://localhost:8082
```

### 3. Start the frontend

In the first terminal:

```powershell
npm run dev
```

Open the local URL printed by Vite, usually:

```text
http://localhost:5173
```

**Port configuration:** The Vite proxy is currently configured for port `8082`. If you choose another Java server port, update the proxy target in `vite.config.js` to match it.

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Checks whether the Java engine is responding |
| POST | `/api/evaluate` | Evaluates a mathematical expression |

Example evaluation request:

```json
{
  "expression": "sin(30) + 2^2",
  "angleMode": "DEG"
}
```

The evaluation endpoint accepts `DEG`, `RAD`, and `GRAD` angle modes.

## Project Structure

```text
scientific-calculator/
├── java/
│   └── CalculatorServer.java
├── src/
│   ├── main.jsx
│   └── style.css
├── screenshots/
│   ├── interface/
│   └── scientific calculations/
├── .gitignore
├── index.html
├── JAVA_GUIDE.md
├── package.json
├── package-lock.json
├── postcss.config.js
├── start-java.ps1
├── tailwind.config.js
└── vite.config.js
```

## Java Source Guide

For a detailed explanation of the Java server, API routes, expression parser, and calculation logic, see [`JAVA_GUIDE.md`](JAVA_GUIDE.md).

## Notes

- The Java backend binds to the local loopback interface (`127.0.0.1`).
- Calculation history and theme preferences are stored in browser local storage.
- The Java engine must be running for calculations to work.
- This project is a local application; it does not currently include a hosted backend or deployment configuration.

---

**Orbit — Scientific Calculator**  
Built with React and Java.