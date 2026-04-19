# KilnSpec Design Language

**Philosophy:** Sleek, fluid, and high-contrast. The UI should feel like a premium command center. We are trading the "raw paper" look for a sophisticated **Dark Mode default** that uses your specific purple and blue tones to signify AI intelligence.

---

## Color Palette (Your Selection)

- **Pale Sky:** `hex=#C9E0EB; RGB=201, 224, 235` — **Primary Text / Highlights**
- **Dusty Denim:** `hex=#7392B5; RGB=115, 146, 181` — **Secondary Text / Muted Borders**
- **Deep Lilac:** `hex=#8350C4; RGB=131, 80, 196` — **Primary Accent / Active Agent States**
- **Midnight Violet:** `hex=#402B47; RGB=64, 43, 71` — **Surface / Sidebar / Card Backgrounds**
- **Shadow Grey:** `hex=#262423; RGB=38, 36, 35` — **Main App Background**

---

## Typography (Assistant-UI Style)

To match the "Sleek/ChatGPT" look, we will move away from All-Caps Industrial and toward high-legibility tech fonts.

- **Display/Headers:** `Geist Sans` or `Inter` (Weight 600). Clean, geometric, and modern.
- **Body/UI:** `Geist Sans` (Weight 400). Extremely readable for long PRDs.
- **Code/Technical Data:** `Geist Mono` or `JetBrains Mono`. Used for the outputs and agent logs.

---

## Component Patterns (Assistant-UI Integration)

### 1. The Master Orchestrator Chat (Center Panel)
Using the **Assistant-UI** layout, the chat flow should feel lightweight.
* **User Messages:** Clear, simple text against the `Shadow Grey` background.
* **Orchestrator Messages:** Subtly contained in a `Midnight Violet` bubble with a soft `1px` border of `Dusty Denim`.
* **Generative UI (The Specialist Reports):** When an agent (e.g., Risk Analyst) reports back, Assistant-UI will render a **Custom Tool Card**.

### 2. Interactive Specialist Cards
* **Background:** `Midnight Violet`.
* **Border:** `1px solid #7392B5` (Dusty Denim).
* **Accent Glow:** When a specialist is active, the card gets a soft outer glow of `Deep Lilac`.
* **Corner Radius:** `12px` (Sleek/Modern) instead of the old 0px (Brutalist).

---

## Agent Status Indicators

Since we are in a sleek dark-mode environment, the agents should look like status "pills" in the sidebar.

| Agent | State | Color Representation |
| :--- | :--- | :--- |
| **Feasibility** | Running | **Deep Lilac** (Pulsing Glow) |
| **Architecture** | Pending | **Dusty Denim** (Low Opacity) |
| **Risk** | Warning | **Deep Lilac** (Solid) |
| **Execution** | Done | **Pale Sky** (Bright/Crisp) |

---

## Tailwind CSS Configuration

Replace your previous config with this to lock in the new palette:

```js
theme: {
  extend: {
    colors: {
      bg: {
        main: '#262423',      // Shadow Grey
        surface: '#402B47',   // Midnight Violet
      },
      text: {
        primary: '#C9E0EB',   // Pale Sky
        secondary: '#7392B5', // Dusty Denim
      },
      brand: {
        accent: '#8350C4',    // Deep Lilac
        muted: '#7392B5',     // Dusty Denim
      }
    },
    borderRadius: {
      'chat': '16px',
      'button': '8px',
    },
    boxShadow: {
      'agent-glow': '0 0 15px rgba(131, 80, 196, 0.4)', // Deep Lilac Glow
    }
  }
}
```

---

## Layout Structure (ChatGPT Style)

1.  **Left Sidebar (`Midnight Violet`):** History and "New Session" button.
2.  **Main Chat Area (`Shadow Grey`):** The thread managed by **Assistant-UI**.
3.  **The "Spine" Effect:** As you discussed for *Spinairy*, use a thin vertical line of `Deep Lilac` that connects the messages, showing the "life thread" of the project generation.
4.  **Right Panel (Floating or Fixed):** A "Blueprint Preview" in `Midnight Violet` where the PRD and UML diagrams appear as they are finalized.

### The "One Thing"
The user should feel like they are inside a high-end **IDE (Integrated Development Environment)**. The combination of the deep purple surfaces (`Midnight Violet`) and the sharp blue-white text (`Pale Sky`) makes the technical documentation feel like it's being "forged" in a digital lab rather than just typed in a document.
