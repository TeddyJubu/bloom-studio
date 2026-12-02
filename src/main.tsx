// First: it sets the layer order that Arc's CSS, which comes with App, relies on.
import "./styles/theme.css"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { App } from "./App"
import "./styles/arc.css"
import "./styles/refine.css"
import "./styles/glass.css"
import "./styles/gallery.css"
import "./styles/chat.css"
import "./styles/history.css"
import "./styles/popups.css"

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>)
