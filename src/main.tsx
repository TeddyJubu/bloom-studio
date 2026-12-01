import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { App } from "./App"
import "./styles/theme.css"
import "./styles/refine.css"
import "./styles/gallery.css"
import "./styles/chat.css"

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>)
